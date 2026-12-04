#!/usr/bin/env node
/**
 * Hybrid Voiceover Pipeline Generator
 * -----------------------------------
 * Generates studio-quality MP3 voiceover segments + word-level timestamps
 * into `public/audio/italian/manifest.json` so the player automatically
 * upgrades from browser TTS to exact audio-clock synchronization.
 *
 * Usage (ElevenLabs with character-level timestamps):
 *   ELEVENLABS_API_KEY=sk-... node scripts/generate-voiceover.mjs
 *
 * Optional env vars:
 *   ELEVENLABS_VOICE_ID=... (defaults to "Adam" / popular narrator voice)
 *   DRY_RUN=1               (prints beat scripts without calling any API)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LESSON_FILE = path.join(ROOT, 'src', 'data', 'italianGameLesson.ts');
const OUT_DIR = path.join(ROOT, 'public', 'audio', 'italian');

async function extractBeatsFromLesson() {
  const source = await fs.readFile(LESSON_FILE, 'utf8');
  const beatsStart = source.indexOf('beats: [');
  const sparringStart = source.indexOf('sparringLines: [');
  const beatsSlice = source.slice(
    beatsStart >= 0 ? beatsStart : 0,
    sparringStart >= 0 ? sparringStart : source.length
  );
  const beats = [];
  const beatRegex = /id:\s*'((?:hook|setup|watchout|act4)-[^']+)'[\s\S]*?voiceover:\s*\n?\s*'([^']+)'/g;
  let match;
  while ((match = beatRegex.exec(beatsSlice)) !== null) {
    const [, id, voiceover] = match;
    beats.push({ id, voiceover });
  }
  return beats;
}

function charsToWordTimings(text, alignment) {
  const { characters, character_start_times_seconds, character_end_times_seconds } = alignment;
  const words = [];
  let current = '';
  let start = null;
  let end = 0;

  for (let i = 0; i < characters.length; i++) {
    const ch = characters[i];
    if (/\s/.test(ch)) {
      if (current) {
        words.push({ word: current, startSec: start, endSec: end });
        current = '';
        start = null;
      }
    } else {
      if (start === null) start = character_start_times_seconds[i];
      end = character_end_times_seconds[i];
      current += ch;
    }
  }
  if (current) {
    words.push({ word: current, startSec: start ?? 0, endSec: end });
  }
  return words;
}

async function generateWithElevenLabs(beat, apiKey, voiceId) {
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text: beat.voiceover,
      model_id: 'eleven_multilingual_v2',
      voice_settings: {
        stability: 0.48,
        similarity_boost: 0.78,
        style: 0.25,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`ElevenLabs API error (${response.status}): ${await response.text()}`);
  }

  const payload = await response.json();
  const audioBuffer = Buffer.from(payload.audio_base64, 'base64');
  const wordTimings = charsToWordTimings(beat.voiceover, payload.alignment);
  const durationSec = wordTimings.at(-1)?.endSec ?? 6;

  const mp3Path = path.join(OUT_DIR, `${beat.id}.mp3`);
  await fs.writeFile(mp3Path, audioBuffer);

  return {
    audioUrl: `/audio/italian/${beat.id}.mp3`,
    durationSec,
    wordTimings,
  };
}

async function main() {
  const beats = await extractBeatsFromLesson();
  console.log(`Found ${beats.length} narration beats in italianGameLesson.ts.`);

  if (process.env.DRY_RUN === '1' || !process.env.ELEVENLABS_API_KEY) {
    console.log('\n[Dry Run] Set ELEVENLABS_API_KEY to synthesize studio MP3 + word timings.');
    for (const beat of beats) {
      console.log(`- ${beat.id}: "${beat.voiceover}"`);
    }
    return;
  }

  const voiceId = process.env.ELEVENLABS_VOICE_ID || 'pNInz6obpgDQGcFmaJgB';
  await fs.mkdir(OUT_DIR, { recursive: true });
  const manifest = {};

  for (const beat of beats) {
    console.log(`Synthesizing ${beat.id}...`);
    manifest[beat.id] = await generateWithElevenLabs(
      beat,
      process.env.ELEVENLABS_API_KEY,
      voiceId
    );
  }

  await fs.writeFile(
    path.join(OUT_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  );
  console.log(`\nWrote ${Object.keys(manifest).length} beats to public/audio/italian/manifest.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
