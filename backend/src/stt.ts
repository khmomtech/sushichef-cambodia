/**
 * Speech-to-text for customer voice notes.
 *
 * Telegram delivers a voice note as OGG/Opus, and Whisper accepts that container
 * as-is — which matters, because this machine has no ffmpeg. Any design that
 * needed a conversion step would work in one place and silently fail in another.
 *
 * Provider-agnostic in the same way as ai.ts: one multipart POST to an
 * OpenAI-compatible `/audio/transcriptions` endpoint, so Groq, OpenAI or a local
 * whisper.cpp server all work by changing environment variables only.
 *
 * Returns `null` on any failure so the caller can send the written "please type
 * it" notice instead — a voice note must never be met with silence.
 */

import { spawn } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';
import { aiConfig } from './ai';

export type SttConfig = {
  url: string;
  key: string;
  model: string;
  language?: string;
};

export function sttConfig(): SttConfig | null {
  const url = process.env.AI_STT_URL?.trim();
  const key = process.env.AI_STT_KEY?.trim();
  if (!url || !key) return null;
  return {
    url,
    key,
    model: process.env.AI_STT_MODEL?.trim() || 'whisper-large-v3-turbo',
    // Left unset on purpose: the customer may speak Khmer or English, and
    // telling the model the wrong one is worse than letting it detect.
    language: process.env.AI_STT_LANGUAGE?.trim() || undefined,
  };
}

export function sttEnabled(): boolean {
  return sttBackend() !== null;
}

/**
 * Google Cloud Speech v1. Chosen as the second backend because it is the only
 * mainstream vendor with a Khmer-specific model (`km-KH`), it accepts a plain
 * API key so no service-account exchange is needed, and this project already
 * has a Google Cloud project — so it costs no new account.
 */
export type GoogleSttConfig = {
  key: string;
  language: string;
  alternatives: string[];
  model?: string;
};

export function googleConfig(): GoogleSttConfig | null {
  const key = process.env.GOOGLE_STT_KEY?.trim();
  if (!key) return null;
  const alternatives = (process.env.GOOGLE_STT_ALTERNATIVES ?? 'en-US')
    .split(',')
    .map((code) => code.trim())
    .filter(Boolean);
  return {
    key,
    // Khmer by default: this is a Cambodian restaurant, and v1 cannot auto-detect,
    // so English is offered as an alternative rather than guessed at.
    language: process.env.GOOGLE_STT_LANGUAGE?.trim() || 'km-KH',
    alternatives,
    model: process.env.GOOGLE_STT_MODEL?.trim() || undefined,
  };
}

/**
 * Which provider `transcribe()` will use.
 *
 * Most explicit first: an AI_STT_* pair is a deliberate choice of transcriber, a
 * GOOGLE_STT_KEY is a deliberate choice of vendor. Gemini last because it needs
 * no new credential at all — it reuses AI_CHAT_URL/AI_API_KEY, so voice works
 * with a key the project already has.
 */
export function sttBackend(): 'whisper' | 'google' | 'gemini' | null {
  if (sttConfig()) return 'whisper';
  if (googleConfig()) return 'google';
  if (aiConfig()) return 'gemini';
  return null;
}

/** Whisper's own upload ceiling; anything larger is refused before the request. */
const MAX_BYTES = 20 * 1024 * 1024;

/**
 * Accept only Khmer or Latin script.
 *
 * Observed live: a Khmer voice note came back as *Armenian* — "Բարեւ ձեզ։ Ինչպե՞ս
 * կարող եմ օգնՁեզ։" — because the model guessed a language from the audio, and
 * the bot then answered in Armenian. A transcript in a script this restaurant
 * never uses is worse than no transcript: it turns into a fluent answer in the
 * wrong language. Rejecting it falls back to the written notice instead.
 *
 * 20% slack so a stray non-Latin character in an otherwise fine transcript does
 * not discard it.
 */
export function plausibleTranscript(text: string): boolean {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return false;
  // Allow-list by script property rather than by ratio: "café" is still Latin
  // (accepted) while a single Burmese letter is still the wrong script (rejected).
  // A ratio cannot tell those two apart — it let "Tar Maki ဈေး​ថ្លៃ ប៉ុណ្ណាន?" through
  // simply because the Burmese characters were a small minority.
  return letters.every((character) => /\p{Script=Latin}|\p{Script=Khmer}/u.test(character));
}

export async function transcribe(
  audio: Uint8Array,
  filename: string,
  mimeType: string,
): Promise<string | null> {
  if (audio.length === 0 || audio.length > MAX_BYTES) {
    console.warn(`[stt] refusing ${audio.length} bytes`);
    return null;
  }
  const backend = sttBackend();
  const text =
    backend === 'whisper'
      ? await viaWhisper(audio, filename, mimeType)
      : backend === 'google'
        ? await viaGoogle(audio, filename, mimeType)
        : backend === 'gemini'
          ? await viaGemini(audio, filename, mimeType)
          : null;
  if (!text) return null;
  if (!plausibleTranscript(text)) {
    console.warn(`[stt] discarding a transcript in an unexpected script: ${text.slice(0, 60)}`);
    return null;
  }
  return text;
}

/**
 * Which language to tell the transcriber to expect.
 *
 * Left open by default because the bot is bilingual, but `AI_STT_LANGUAGE=km`
 * pins it: telling the model exactly one language removes the guess that turned
 * a Khmer clip into Armenian. Set it if the group is Khmer-speaking.
 */
function transcriptionLanguageHint(): string {
  const pinned = process.env.AI_STT_LANGUAGE?.trim().toLowerCase();
  if (pinned === 'km') return 'The speaker is speaking Khmer: write Khmer script only.';
  if (pinned === 'en') return 'The speaker is speaking English: write ordinary Latin letters only.';
  return 'The speaker is speaking either Khmer or English, so use the script they used: Khmer script for Khmer speech, ordinary Latin letters for English.';
}

/**
 * Gemini, through the same OpenAI-compatible chat endpoint the answers already
 * use — so transcription costs no extra credential.
 *
 * Its `input_audio` is strict: the API answers
 * `Invalid audio format "ogg" ... Valid formats are: [wav, mp3]`. A Telegram
 * voice note is always OGG/Opus, so the clip is re-encoded first.
 */
async function viaGemini(
  audio: Uint8Array,
  filename: string,
  mimeType: string,
): Promise<string | null> {
  const config = aiConfig();
  if (!config) return null;

  const isDirectlyPlayable = /wav|mp3|mpeg|linear/.test(mimeType) || /\.(wav|mp3)$/i.test(filename);
  const wav = isDirectlyPlayable ? audio : await toWav(audio);
  if (!wav) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(config.url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(/\\.openai\\.azure\\.com/i.test(config.url)
          ? { 'api-key': config.key }
          : { authorization: `Bearer ${config.key}` }),
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: config.model,
        temperature: 0,
        max_tokens: 300,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Transcribe this audio exactly as spoken. ${transcriptionLanguageHint()} Write menu item names, brand names and order codes in their original Latin spelling — "Maki Cheese", "Salmon", "BKK1-251206-007" — never transliterate them into Khmer letters, because the answer is looked up by that exact name. Never translate, never answer, never label the language, and never output any other language or script. Output only the transcript. If there is no speech, output nothing.`,
              },
              {
                type: 'input_audio',
                input_audio: { data: Buffer.from(wav).toString('base64'), format: 'wav' },
              },
            ],
          },
        ],
      }),
    });
    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
      error?: { message?: string };
    };
    if (!response.ok) {
      console.warn(`[stt] gemini ${response.status} ${data.error?.message ?? ''}`.slice(0, 240));
      return null;
    }
    // Answers sometimes arrive wrapped in quotes or as a bare refusal sentence.
    const text = (data.choices?.[0]?.message?.content ?? '')
      .trim()
      .replace(/^["'“”]+|["'“”]+$/g, '')
      .trim();
    return text.length > 0 ? text : null;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`[stt] gemini request failed: ${reason}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Re-encode any container to 16 kHz mono WAV through the bundled ffmpeg.
 *
 * Bundled rather than assumed: `ffmpeg-static` ships the binary for the platform
 * it was installed on, so the same code works on this Mac and on a Linux server.
 * Piped through stdin/stdout so no temp file is written for a customer's voice.
 */
function toWav(audio: Uint8Array): Promise<Uint8Array | null> {
  // Captured first so the narrowing survives into the callback below.
  const binary = ffmpegPath;
  if (!binary) return Promise.resolve(null);
  return new Promise((resolve) => {
    const child = spawn(
      binary,
      ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-ar', '16000', '-ac', '1', '-f', 'wav', 'pipe:1'],
      { stdio: ['pipe', 'pipe', 'pipe'] },
    );
    const chunks: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
    child.on('error', (error: Error) => {
      console.warn(`[stt] ffmpeg unavailable: ${error.message}`);
      resolve(null);
    });
    child.on('close', (code: number | null) => {
      if (code !== 0 || chunks.length === 0) {
        console.warn(`[stt] ffmpeg exited ${code}`);
        resolve(null);
        return;
      }
      resolve(new Uint8Array(Buffer.concat(chunks)));
    });
    child.stdin.end(Buffer.from(audio));
  });
}

async function viaWhisper(
  audio: Uint8Array,
  filename: string,
  mimeType: string,
): Promise<string | null> {
  const config = sttConfig();
  if (!config) return null;

  const form = new FormData();
  // Node's Blob wants an ArrayBufferView; Buffer.from reuses the same memory
  // instead of copying a clip that can be several megabytes.
  const view = Buffer.from(audio.buffer, audio.byteOffset, audio.byteLength);
  form.append('file', new Blob([view], { type: mimeType }), filename);
  form.append('model', config.model);
  form.append('response_format', 'json');
  if (config.language) form.append('language', config.language);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);

  try {
    const response = await fetch(config.url, {
      method: 'POST',
      headers: { authorization: `Bearer ${config.key}` },
      body: form,
      signal: controller.signal,
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      console.warn(`[stt] ${response.status} ${detail.slice(0, 200)}`);
      return null;
    }
    const data = (await response.json()) as { text?: string };
    const text = data.text?.trim();
    return text && text.length > 0 ? text : null;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`[stt] request failed: ${reason}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * What Google needs told about the container, per format.
 *
 * A Telegram voice note is OGG/Opus at 48 kHz, and v1 will not guess that: if
 * `encoding` is omitted it only auto-detects WAV and FLAC, so an Opus clip comes
 * back as an empty result rather than an error. Stating it explicitly is the
 * difference between "no transcript" and a working voice reply.
 */
function googleAudioHints(mimeType: string, filename: string) {
  const name = filename.toLowerCase();
  if (/ogg|opus/.test(mimeType) || /\.(ogg|oga|opus)$/.test(name)) {
    return { encoding: 'OGG_OPUS', sampleRateHertz: 48_000 };
  }
  if (/wav|linear/.test(mimeType) || name.endsWith('.wav')) return { encoding: 'LINEAR16' };
  if (/mpeg|mp3/.test(mimeType) || name.endsWith('.mp3')) return { encoding: 'MP3' };
  if (/flac/.test(mimeType) || name.endsWith('.flac')) return { encoding: 'FLAC' };
  // Anything else (m4a/AAC is not supported by v1) is left to the API to reject,
  // which the caller turns into the written notice rather than silence.
  return {};
}

async function viaGoogle(
  audio: Uint8Array,
  filename: string,
  mimeType: string,
): Promise<string | null> {
  const config = googleConfig();
  if (!config) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(`https://speech.googleapis.com/v1/speech:recognize?key=${config.key}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        config: {
          languageCode: config.language,
          alternativeLanguageCodes: config.alternatives,
          enableAutomaticPunctuation: true,
          ...googleAudioHints(mimeType, filename),
          ...(config.model ? { model: config.model } : {}),
        },
        audio: { content: Buffer.from(audio).toString('base64') },
      }),
    });
    const data = (await response.json()) as {
      results?: { alternatives?: { transcript?: string }[] }[];
      error?: { message?: string };
    };
    if (!response.ok) {
      console.warn(`[stt] google ${response.status} ${data.error?.message ?? ''}`.slice(0, 300));
      return null;
    }
    const text = data.results?.[0]?.alternatives?.[0]?.transcript?.trim();
    return text && text.length > 0 ? text : null;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`[stt] google request failed: ${reason}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
