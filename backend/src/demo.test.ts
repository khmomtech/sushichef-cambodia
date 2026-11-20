/**
 * Guards for the demo escape hatches.
 *
 * These are the only switches that weaken production behaviour, so the tests are
 * about refusing rather than enabling: a flag that is honoured in production is
 * worse than no flag at all.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceEnabled } from './demo';

function withEnv(values: Record<string, string | undefined>, run: () => void) {
  const saved = { DEMO_ADVANCE: process.env.DEMO_ADVANCE, NODE_ENV: process.env.NODE_ENV };
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    run();
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('advancing an order is off unless DEMO_ADVANCE is set', () => {
  withEnv({ DEMO_ADVANCE: undefined }, () => assert.equal(advanceEnabled(), false));
  // "0" and "true" are not "1": only the exact documented value counts.
  withEnv({ DEMO_ADVANCE: '0' }, () => assert.equal(advanceEnabled(), false));
  withEnv({ DEMO_ADVANCE: 'true' }, () => assert.equal(advanceEnabled(), false));
});

test('DEMO_ADVANCE is honoured for local runs', () => {
  withEnv({ DEMO_ADVANCE: '1', NODE_ENV: undefined }, () => assert.equal(advanceEnabled(), true));
  withEnv({ DEMO_ADVANCE: '1', NODE_ENV: 'development' }, () =>
    assert.equal(advanceEnabled(), true),
  );
});

test('DEMO_ADVANCE is never honoured in production', () => {
  // The gap that matters: someone copies a working demo .env onto a server.
  withEnv({ DEMO_ADVANCE: '1', NODE_ENV: 'production' }, () =>
    assert.equal(advanceEnabled(), false),
  );
});
