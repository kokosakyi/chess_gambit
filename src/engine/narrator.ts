import type { AudioManifest, WordTiming } from '../types/lesson';
import { buildEstimatedWordTimings } from '../utils/cueTimeline';

export interface NarratorCallbacks {
  onProgress: (progress: number, activeWordIndex: number, currentSec: number, durationSec: number) => void;
  onComplete: () => void;
}

export interface PlayBeatOptions {
  beatId: string;
  text: string;
  estimatedDurationSec: number;
  speed: number;
  voiceMuted: boolean;
  startProgress?: number;
  manifest?: AudioManifest;
  callbacks: NarratorCallbacks;
}

/**
 * Unified Voiceover & Timeline Sync Controller.
 *
 * Uses studio MP3 + word-level timestamps when available in `/audio/.../manifest.json`,
 * and seamlessly falls back to browser Web Speech API + proportional word timing slots
 * driven by requestAnimationFrame so captions and visual cues never drift.
 */
export class NarratorController {
  private rafId: number | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private oneShotAudioEl: HTMLAudioElement | null = null;
  private currentOptions: PlayBeatOptions | null = null;
  private isPaused = false;
  private isStopped = true;
  private startPerfMs = 0;
  private pausedOffsetSec = 0;
  private timings: WordTiming[] = [];
  private effectiveDurationSec = 6;
  private runToken = 0;

  public playBeat(options: PlayBeatOptions): void {
    this.stop();
    this.runToken += 1;
    const token = this.runToken;

    this.currentOptions = options;
    this.isPaused = false;
    this.isStopped = false;

    const studioEntry = options.manifest?.[options.beatId];
    if (studioEntry && studioEntry.audioUrl) {
      this.playStudioAudio(studioEntry.audioUrl, studioEntry.wordTimings, studioEntry.durationSec, options, token);
      return;
    }

    // Prototype TTS mode: compute proportional word slots & sync clock
    const baseTimings = buildEstimatedWordTimings(options.text, options.estimatedDurationSec);
    this.timings = baseTimings;
    this.effectiveDurationSec = Math.max(1.5, options.estimatedDurationSec / options.speed);

    const startProg = Math.min(0.98, Math.max(0, options.startProgress ?? 0));
    this.pausedOffsetSec = startProg * this.effectiveDurationSec;
    this.startPerfMs = performance.now() - this.pausedOffsetSec * 1000;

    if (!options.voiceMuted && startProg < 0.85) {
      this.speakTextSlice(options.text, startProg, options.speed);
    }

    this.tickTimerLoop(token);
  }

  /**
   * Speak a short one-off coaching response (for checkpoints or sparring nudges)
   * without altering the lesson timeline clock. Prefers generated studio audio
   * when a matching clip exists in the manifest.
   */
  public speakOneShot(
    text: string,
    speed = 1,
    voiceMuted = false,
    clipId?: string,
    manifest?: AudioManifest
  ): void {
    this.stopOneShotAudio();
    this.cancelSpeech();
    if (voiceMuted) return;

    const studioEntry = clipId ? manifest?.[clipId] : undefined;
    if (studioEntry?.audioUrl && typeof Audio !== 'undefined') {
      const audio = new Audio(studioEntry.audioUrl);
      audio.playbackRate = speed;
      audio.muted = voiceMuted;
      this.oneShotAudioEl = audio;
      audio.addEventListener('ended', () => {
        if (this.oneShotAudioEl === audio) {
          this.oneShotAudioEl = null;
        }
      });
      void audio.play().catch(() => {
        if (this.oneShotAudioEl === audio) {
          this.oneShotAudioEl = null;
          this.speakOneShotFallback(text, speed);
        }
      });
      return;
    }

    this.speakOneShotFallback(text, speed);
  }

  private speakOneShotFallback(text: string, speed: number): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = Math.min(1.5, Math.max(0.7, speed * 1.02));
      utter.pitch = 1.0;
      const voice = this.pickBestEnglishVoice();
      if (voice) utter.voice = voice;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis errors in headless/restricted browsers
    }
  }

  public pause(): void {
    if (this.isStopped || this.isPaused) return;
    this.isPaused = true;
    this.cancelRaf();

    if (this.audioEl) {
      this.audioEl.pause();
    } else {
      this.pausedOffsetSec = (performance.now() - this.startPerfMs) / 1000;
      this.cancelSpeech();
    }
  }

  public resume(): void {
    if (this.isStopped || !this.isPaused || !this.currentOptions) return;
    this.isPaused = false;
    const token = this.runToken;

    if (this.audioEl) {
      this.audioEl.muted = this.currentOptions.voiceMuted;
      this.audioEl.playbackRate = this.currentOptions.speed;
      void this.audioEl.play().catch(() => {});
      this.tickAudioLoop(token);
      return;
    }

    this.startPerfMs = performance.now() - this.pausedOffsetSec * 1000;
    const progress = Math.min(0.99, this.pausedOffsetSec / this.effectiveDurationSec);
    if (!this.currentOptions.voiceMuted && progress < 0.85) {
      this.speakTextSlice(this.currentOptions.text, progress, this.currentOptions.speed);
    }
    this.tickTimerLoop(token);
  }

  public setVoiceMuted(muted: boolean): void {
    if (this.currentOptions) {
      this.currentOptions.voiceMuted = muted;
    }
    if (this.oneShotAudioEl) {
      this.oneShotAudioEl.muted = muted;
    }
    if (this.audioEl) {
      this.audioEl.muted = muted;
    } else if (muted) {
      this.cancelSpeech();
    }
  }

  public setSpeed(speed: number): void {
    if (this.oneShotAudioEl) {
      this.oneShotAudioEl.playbackRate = speed;
    }
    if (!this.currentOptions) return;
    const prevSpeed = this.currentOptions.speed;
    this.currentOptions.speed = speed;

    if (this.audioEl) {
      this.audioEl.playbackRate = speed;
      return;
    }

    const elapsed = this.isPaused
      ? this.pausedOffsetSec
      : (performance.now() - this.startPerfMs) / 1000;
    const progress = Math.min(1, Math.max(0, elapsed / this.effectiveDurationSec));
    this.effectiveDurationSec = Math.max(1.5, this.currentOptions.estimatedDurationSec / speed);
    this.pausedOffsetSec = progress * this.effectiveDurationSec;
    this.startPerfMs = performance.now() - this.pausedOffsetSec * 1000;

    if (!this.isPaused && !this.currentOptions.voiceMuted && prevSpeed !== speed) {
      this.speakTextSlice(this.currentOptions.text, progress, speed);
    }
  }

  public stop(): void {
    this.runToken += 1;
    this.isStopped = true;
    this.isPaused = false;
    this.cancelRaf();
    this.cancelSpeech();
    this.stopOneShotAudio();
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
      this.audioEl = null;
    }
  }

  private stopOneShotAudio(): void {
    if (this.oneShotAudioEl) {
      this.oneShotAudioEl.pause();
      this.oneShotAudioEl.src = '';
      this.oneShotAudioEl = null;
    }
  }

  private playStudioAudio(
    audioUrl: string,
    timings: WordTiming[],
    durationSec: number,
    options: PlayBeatOptions,
    token: number
  ): void {
    const audio = new Audio(audioUrl);
    audio.playbackRate = options.speed;
    audio.muted = options.voiceMuted;
    this.audioEl = audio;
    this.timings = timings;
    this.effectiveDurationSec = durationSec;

    const startSec = (options.startProgress ?? 0) * durationSec;
    audio.currentTime = startSec;

    audio.addEventListener('ended', () => {
      if (this.runToken !== token || this.isStopped) return;
      options.callbacks.onProgress(1, Math.max(0, timings.length - 1), durationSec, durationSec);
      options.callbacks.onComplete();
    });

    void audio.play().catch(() => {
      // Fallback to timer loop if autoplay is blocked
      if (this.runToken === token && !this.isStopped) {
        this.audioEl = null;
        this.effectiveDurationSec = Math.max(1.5, durationSec / options.speed);
        this.startPerfMs = performance.now() - startSec * 1000;
        this.tickTimerLoop(token);
      }
    });

    this.tickAudioLoop(token);
  }

  private tickAudioLoop(token: number): void {
    const step = () => {
      if (this.runToken !== token || this.isStopped || this.isPaused || !this.audioEl || !this.currentOptions) {
        return;
      }
      const duration = this.audioEl.duration || this.effectiveDurationSec || 6;
      const cur = this.audioEl.currentTime;
      const progress = Math.min(1, Math.max(0, cur / duration));
      const wordIdx = this.findActiveWordIndex(cur, this.timings);
      this.currentOptions.callbacks.onProgress(progress, wordIdx, cur, duration);
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  private tickTimerLoop(token: number): void {
    const step = () => {
      if (this.runToken !== token || this.isStopped || this.isPaused || !this.currentOptions) {
        return;
      }
      const elapsedSec = (performance.now() - this.startPerfMs) / 1000;
      const progress = Math.min(1, Math.max(0, elapsedSec / this.effectiveDurationSec));
      const scaledTimelineSec = progress * this.currentOptions.estimatedDurationSec;
      const wordIdx = this.findActiveWordIndex(scaledTimelineSec, this.timings);

      this.currentOptions.callbacks.onProgress(
        progress,
        wordIdx,
        scaledTimelineSec,
        this.currentOptions.estimatedDurationSec
      );

      if (progress >= 1) {
        this.cancelRaf();
        this.currentOptions.callbacks.onComplete();
        return;
      }
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  private findActiveWordIndex(sec: number, timings: WordTiming[]): number {
    for (let i = 0; i < timings.length; i++) {
      if (sec >= timings[i].startSec && sec <= timings[i].endSec) {
        return i;
      }
    }
    return timings.length > 0 && sec > timings[timings.length - 1].endSec
      ? timings.length - 1
      : 0;
  }

  private speakTextSlice(text: string, startProgress: number, speed: number): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const words = text.trim().split(/\s+/);
      const startWordIdx = Math.floor(startProgress * words.length);
      const spokenText = startWordIdx > 0 ? words.slice(startWordIdx).join(' ') : text;
      if (!spokenText) return;

      const utter = new SpeechSynthesisUtterance(spokenText);
      utter.rate = Math.min(1.5, Math.max(0.7, speed * 1.03));
      utter.pitch = 1.0;
      const voice = this.pickBestEnglishVoice();
      if (voice) utter.voice = voice;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis restrictions
    }
  }

  private pickBestEnglishVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;

    const preferredNames = [
      'Google US English',
      'Microsoft Andrew',
      'Microsoft Aria',
      'Microsoft Guy',
      'Samantha',
      'Daniel',
      'Natural',
    ];

    for (const name of preferredNames) {
      const found = voices.find((v) => v.lang.startsWith('en') && v.name.includes(name));
      if (found) return found;
    }
    return voices.find((v) => v.lang.startsWith('en')) ?? voices[0];
  }

  private cancelSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  private cancelRaf(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
