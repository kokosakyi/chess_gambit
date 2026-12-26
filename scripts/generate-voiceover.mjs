#!/usr/bin/env node
/**
 * Gemini 3.8 Flash TTS Voiceover Generator (Interactions API)
 * -----------------------------------------------------------
 * Generates expressive WAV voiceover tracks + word-level timing slots
 * for all 99 narration, checkpoint, and guided sparring clips into
 * `public/audio/italian-game/manifest.json` so the player automatically
 * upgrades from browser Web Speech to studio Gemini speech narration.
 *
 * Usage:
 *   GEMINI_API_KEY=... npm run generate:vo
 *   (or place GEMINI_API_KEY=... inside .env.local or .env)
 *
 * Optional env vars:
 *   GEMINI_TTS_MODEL=gemini-3.8-flash-tts      (or gemini-3.8-flash-lite-tts)
 *   GEMINI_TTS_VOICE=Kore                      (e.g., Kore, Puck, Charon, Aoede)
 *   GEMINI_TTS_CONCURRENCY=3                   (parallel requests, default 3)
 *   ONLY=hook-1-laser,setup-1-e4               (comma-separated clip ID filter)
 *   FORCE=1                                    (regenerate existing WAV clips)
 *   DRY_RUN=1                                  (prints clips without calling API)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ITALIAN_GAME_LESSON } from '../src/data/italianGameLesson.ts';
import { collectAllVoiceoverClips } from '../src/utils/audioClips.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'audio', 'italian-game');
const MANIFEST_PATH = path.join(OUT_DIR, 'manifest.json');

const TONE_STYLES = {
  narration: 'warm, engaging, clear conversational pacing',
  praise: 'upbeat, encouraging, warm conversational pacing',
  nudge: 'gentle, supportive, calm conversational pacing',
};

async function loadDotEnvKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  for (const filename of ['.env.local', '.env']) {
    try {
      const content = await fs.readFile(path.join(ROOT, filename), 'utf8');
      for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const match = /^GEMINI_API_KEY\s*=\s*(.+)$/.exec(trimmed);
        if (match) {
          return match[1].trim().replace(/^['"]|['"]$/g, '');
        }
      }
    } catch {
      // File not present; try next
    }
  }
  return '';
}

function wrapPcm16ToWav(pcmBuffer, sampleRate = 24000, channels = 1) {
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuffer.length, 40);
  return Buffer.concat([header, pcmBuffer]);
}

function ensureWavBuffer(rawBuffer, mimeType = '') {
  const isRiffWave =
    rawBuffer.length >= 44 &&
    rawBuffer.toString('ascii', 0, 4) === 'RIFF' &&
    rawBuffer.toString('ascii', 8, 12) === 'WAVE';
  if (isRiffWave) return rawBuffer;

  const rateMatch = /rate=(\d+)/i.exec(mimeType);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  return wrapPcm16ToWav(rawBuffer, sampleRate, 1);
}

/**
 * Parses a RIFF/WAVE buffer to determine exact duration in seconds.
 */
function getWavDurationSec(wavBuffer) {
  if (
    wavBuffer.length < 44 ||
    wavBuffer.toString('ascii', 0, 4) !== 'RIFF' ||
    wavBuffer.toString('ascii', 8, 12) !== 'WAVE'
  ) {
    return null;
  }
  let offset = 12;
  let byteRate = 0;
  let dataSize = 0;

  while (offset + 8 <= wavBuffer.length) {
    const chunkId = wavBuffer.toString('ascii', offset, offset + 4);
    const chunkSize = wavBuffer.readUInt32LE(offset + 4);
    if (chunkId === 'fmt ' && offset + 20 <= wavBuffer.length) {
      byteRate = wavBuffer.readUInt32LE(offset + 16);
    } else if (chunkId === 'data') {
      dataSize = chunkSize;
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  if (byteRate > 0 && dataSize > 0) {
    return Math.round((dataSize / byteRate) * 1000) / 1000;
  }
  return null;
}

function buildWordTimingsForAudio(text, durationSec) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const weights = words.map(
    (w) =>
      Math.max(2, w.replace(/[^a-zA-Z0-9]/g, '').length) +
      (/[.,!?;:—]$/.test(w) ? 3 : 0)
  );
  const totalWeight = weights.reduce((acc, v) => acc + v, 0);
  let cursor = 0;
  return words.map((word, idx) => {
    const slice = (weights[idx] / totalWeight) * durationSec;
    const startSec = Math.round(cursor * 1000) / 1000;
    const endSec =
      idx === words.length - 1
        ? durationSec
        : Math.round((cursor + slice) * 1000) / 1000;
    cursor += slice;
    return { word, startSec, endSec };
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithGeminiTts(clip, apiKey, options) {
  const endpoint = 'https://generativelanguage.googleapis.com/v1beta/interactions';
  const style =
    process.env.GEMINI_TTS_STYLE || TONE_STYLES[clip.tone] || TONE_STYLES.narration;

  const body = JSON.stringify({
    model: options.model,
    store: false,
    input: [
      {
        type: 'user_input',
        content: [
          {
            type: 'text',
            text: clip.text,
            annotations: [
              {
                type: 'speech_metadata',
                style,
              },
            ],
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [{ voice: options.voice }],
    },
  });

  const maxAttempts = 5;
  let lastError;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'x-goog-api-key': apiKey,
          'Content-Type': 'application/json',
        },
        body,
      });

      if (response.ok) {
        const payload = await response.json();
        const audioPart = payload.steps
          ?.filter((s) => s.type === 'model_output')
          .flatMap((s) => s.content ?? [])
          .filter((c) => c.type === 'audio')
          .at(-1);

        if (!audioPart?.data) {
          throw new Error(`No audio block returned for clip "${clip.id}"`);
        }

        const rawBuffer = Buffer.from(audioPart.data, 'base64');
        const wavBuffer = ensureWavBuffer(rawBuffer, audioPart.mime_type || '');
        const wavPath = path.join(OUT_DIR, `${clip.id}.wav`);
        await fs.writeFile(wavPath, wavBuffer);

        const durationSec = getWavDurationSec(wavBuffer) ?? 4.0;
        const wordTimings = buildWordTimingsForAudio(clip.text, durationSec);

        return {
          audioUrl: `/audio/italian-game/${clip.id}.wav`,
          durationSec,
          wordTimings,
        };
      }

      const errText = await response.text();
      const isDailyQuota =
        response.status === 429 && /per day|retry in \d+h/i.test(errText);
      const retryable =
        !isDailyQuota && (response.status === 429 || response.status >= 500);
      lastError = new Error(
        `Gemini TTS API error (${response.status}) for "${clip.id}": ${errText}`
      );
      if (isDailyQuota) {
        lastError.nonRetryable = true;
      }
      if (!retryable || attempt === maxAttempts) {
        throw lastError;
      }

      const retryAfterHeader = response.headers.get('retry-after');
      const retryAfterSec = retryAfterHeader ? Number(retryAfterHeader) : NaN;
      const delayMs = Number.isFinite(retryAfterSec)
        ? Math.min(30000, Math.max(1000, retryAfterSec * 1000))
        : Math.min(20000, 1000 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 500));
      console.warn(
        `  [Retry ${attempt}/${maxAttempts - 1}] ${clip.id} (${response.status}), waiting ${delayMs}ms...`
      );
      await sleep(delayMs);
    } catch (err) {
      lastError = err;
      const isApiNonRetryable =
        err?.nonRetryable === true ||
        (err instanceof Error &&
          /Gemini TTS API error \((?!429|5\d\d)\d+\)/.test(err.message));
      if (isApiNonRetryable || attempt === maxAttempts) {
        throw err;
      }
      const delayMs = Math.min(
        20000,
        1000 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 500)
      );
      console.warn(
        `  [Retry ${attempt}/${maxAttempts - 1}] ${clip.id} (${err.message}), waiting ${delayMs}ms...`
      );
      await sleep(delayMs);
    }
  }

  throw lastError;
}

async function loadExistingManifest() {
  try {
    const raw = await fs.readFile(MANIFEST_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function fileIsNonEmpty(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.size > 44;
  } catch {
    return false;
  }
}

async function flushManifest(manifest, orderedIds) {
  const ordered = {};
  for (const id of orderedIds) {
    if (manifest[id]) {
      ordered[id] = manifest[id];
    }
  }
  for (const [id, entry] of Object.entries(manifest)) {
    if (!ordered[id]) {
      ordered[id] = entry;
    }
  }
  await fs.writeFile(MANIFEST_PATH, JSON.stringify(ordered, null, 2), 'utf8');
}

async function main() {
  const allClips = collectAllVoiceoverClips(ITALIAN_GAME_LESSON);
  const orderedIds = allClips.map((c) => c.id);

  const onlyRaw = process.env.ONLY?.trim();
  const onlySet = onlyRaw
    ? new Set(onlyRaw.split(',').map((s) => s.trim()).filter(Boolean))
    : null;
  const targetClips = onlySet ? allClips.filter((c) => onlySet.has(c.id)) : allClips;

  console.log(
    `Found ${allClips.length} total voiceover clips (${targetClips.length} selected).`
  );
  console.log(`Target output directory: ${OUT_DIR}`);

  const apiKey = await loadDotEnvKey();

  if (process.env.DRY_RUN === '1' || !apiKey) {
    console.log(
      '\n[Dry Run] Set GEMINI_API_KEY (in env or .env.local) and run `npm run generate:vo` to synthesize Gemini 3.8 Flash TTS WAV files.'
    );
    for (const clip of targetClips) {
      console.log(`- ${clip.id} [${clip.tone}]: "${clip.text}"`);
    }
    return;
  }

  const options = {
    model: process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts',
    voice: process.env.GEMINI_TTS_VOICE || 'Kore',
  };
  const concurrency = Math.max(
    1,
    Math.min(8, Number(process.env.GEMINI_TTS_CONCURRENCY || 3))
  );
  const force = process.env.FORCE === '1';

  await fs.mkdir(OUT_DIR, { recursive: true });
  const manifest = await loadExistingManifest();

  const pending = [];
  for (const clip of targetClips) {
    const wavPath = path.join(OUT_DIR, `${clip.id}.wav`);
    if (!force && manifest[clip.id] && (await fileIsNonEmpty(wavPath))) {
      continue;
    }
    pending.push(clip);
  }

  const skippedCount = targetClips.length - pending.length;
  console.log(
    `Pending: ${pending.length} | Already cached: ${skippedCount} | Model: ${options.model} | Voice: ${options.voice} | Concurrency: ${concurrency}`
  );

  if (pending.length === 0) {
    await flushManifest(manifest, orderedIds);
    console.log('All selected clips are already generated.');
    return;
  }

  let nextIdx = 0;
  let completed = 0;
  let failedError = null;
  let writeChain = Promise.resolve();

  const scheduleFlush = () => {
    writeChain = writeChain.then(() => flushManifest(manifest, orderedIds));
    return writeChain;
  };

  async function worker() {
    while (true) {
      if (failedError) return;
      const myIdx = nextIdx++;
      if (myIdx >= pending.length) return;
      const clip = pending[myIdx];
      try {
        const entry = await generateWithGeminiTts(clip, apiKey, options);
        manifest[clip.id] = entry;
        completed++;
        console.log(
          `[${completed}/${pending.length}] Generated ${clip.id}.wav (${entry.durationSec}s)`
        );
        await scheduleFlush();
      } catch (err) {
        if (!failedError) failedError = err;
        return;
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, pending.length) }, () => worker())
  );
  await writeChain;

  if (failedError) {
    throw failedError;
  }

  console.log(
    `\nDone! Manifest now holds ${Object.keys(manifest).length} tracks at ${MANIFEST_PATH}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
