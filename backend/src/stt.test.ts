/**
 * Guards for the voice-note path.
 *
 * Speech-to-text is the one place where a wrong guess becomes a wrong *answer*:
 * a misheard "salmon" is a misheard price. So the checks here are about refusing
 * to run at all — no key, no audio, or an oversized clip — rather than about the
 * transcript's wording, which only a real recording can judge.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { googleConfig, plausibleTranscript, sttBackend, sttConfig, sttEnabled, transcribe } from './stt';

const KEYS = [
  'AI_STT_URL',
  'AI_STT_KEY',
  'AI_STT_MODEL',
  'AI_STT_LANGUAGE',
  'GOOGLE_STT_KEY',
  'GOOGLE_STT_LANGUAGE',
  'GOOGLE_STT_ALTERNATIVES',
  'AI_CHAT_URL',
  'AI_API_KEY',
  'AI_MODEL',
] as const;

function withEnv(values: Partial<Record<(typeof KEYS)[number], string>>, run: () => void | Promise<void>) {
  const saved = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));
  for (const key of KEYS) delete process.env[key];
  Object.assign(process.env, values);
  const restore = () => {
    for (const key of KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  };
  const result = run();
  if (result instanceof Promise) return result.finally(restore);
  restore();
  return result;
}

test('voice transcription is off until both a URL and a key are set', async () => {
  await withEnv({}, async () => {
    assert.equal(sttEnabled(), false);
    assert.equal(sttConfig(), null);
    // With no config this must return without attempting a request.
    assert.equal(await transcribe(new Uint8Array([1, 2, 3]), 'voice.ogg', 'audio/ogg'), null);
  });

  // A URL with no key is the half-configured state that would otherwise 401 on
  // every voice note and look like the provider was down.
  await withEnv({ AI_STT_URL: 'https://example.test/audio/transcriptions' }, async () => {
    assert.equal(sttEnabled(), false);
  });
});

test('the model defaults to whisper and an override is honoured', async () => {
  await withEnv({ AI_STT_URL: 'https://example.test/x', AI_STT_KEY: 'k' }, () => {
    assert.equal(sttConfig()?.model, 'whisper-large-v3-turbo');
    // Language is deliberately unset: it must stay undefined so the provider
    // auto-detects instead of forcing English onto a Khmer customer.
    assert.equal(sttConfig()?.language, undefined);
  });

  await withEnv(
    { AI_STT_URL: 'https://example.test/x', AI_STT_KEY: 'k', AI_STT_MODEL: 'whisper-1' },
    () => {
      assert.equal(sttConfig()?.model, 'whisper-1');
    },
  );
});

test('an empty clip is refused before it reaches the provider', async () => {
  await withEnv({ AI_STT_URL: 'https://example.test/x', AI_STT_KEY: 'k' }, async () => {
    assert.equal(await transcribe(new Uint8Array(0), 'voice.ogg', 'audio/ogg'), null);
  });
});

/**
 * Provider choice. The order matters: a voice note must be transcribed by the
 * provider the operator actually configured, and Gemini is the fallback that
 * needs no new credential.
 */
test('the backend falls back to the chat key when nothing else is configured', async () => {
  await withEnv({ AI_CHAT_URL: 'https://example.test/v1/chat/completions', AI_API_KEY: 'k' }, () => {
    assert.equal(sttBackend(), 'gemini');
    assert.equal(sttEnabled(), true);
  });
});

test('an explicit Google key wins over the chat key fallback', async () => {
  await withEnv(
    {
      AI_CHAT_URL: 'https://example.test/v1/chat/completions',
      AI_API_KEY: 'k',
      GOOGLE_STT_KEY: 'AIzaExample',
    },
    () => {
      assert.equal(sttBackend(), 'google');
      // Khmer first, English offered as the alternative — v1 cannot auto-detect.
      assert.equal(googleConfig()?.language, 'km-KH');
      assert.deepEqual(googleConfig()?.alternatives, ['en-US']);
    },
  );
});

test('an explicit transcriber wins over every fallback', async () => {
  await withEnv(
    {
      AI_CHAT_URL: 'https://example.test/v1/chat/completions',
      AI_API_KEY: 'chat-key',
      GOOGLE_STT_KEY: 'AIzaExample',
      AI_STT_URL: 'https://example.test/audio/transcriptions',
      AI_STT_KEY: 'whisper-key',
    },
    () => {
      assert.equal(sttBackend(), 'whisper');
      assert.equal(sttConfig()?.key, 'whisper-key');
    },
  );
});

test('a chat URL with no key is not a usable backend', async () => {
  await withEnv({ AI_CHAT_URL: 'https://example.test/v1/chat/completions' }, () => {
    assert.equal(sttBackend(), null);
    assert.equal(sttEnabled(), false);
  });
});

/**
 * Script guard. The first case is not hypothetical — it is the exact text the bot
 * produced from a Khmer voice note, and then answered in Armenian.
 */
test('a transcript in a script this restaurant never uses is discarded', () => {
  assert.equal(plausibleTranscript('Բարեւ ձեզ։ Ինչպե՞ս կարող եմ օգնՁեզ։'), false);
  assert.equal(plausibleTranscript('สวัสดีครับ'), false);
  assert.equal(plausibleTranscript('Здравствуйте'), false);
  assert.equal(plausibleTranscript('!!!'), false);
  // Observed when AI_STT_LANGUAGE=km was set: Burmese characters inside a Khmer
  // transcript. Mostly-Khmer is not good enough — the odd glyph is still wrong.
  assert.equal(plausibleTranscript('Tar Maki ဈေး​ថ្លៃ ប៉ុណ្ណាន?'), false);
});

test('Khmer and English transcripts are accepted', () => {
  assert.equal(plausibleTranscript('តើ Maki Cheese ថ្លៃប៉ុន្មាន'), true);
  assert.equal(plausibleTranscript('How much is the maki cheese?'), true);
  // A stray accent must not throw away an otherwise good transcript.
  assert.equal(plausibleTranscript('តើហាងបើកម៉ោងប៉ុន្មាន café'), true);
});
