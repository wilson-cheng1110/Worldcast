// Run with npm run test:integration; the runner supplies a local quickstart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const BRIDGE = process.env.TEST_BRIDGE_URL || 'http://127.0.0.1:4000';
const WM = process.env.TEST_WM_URL || 'http://127.0.0.1:5173';
let createdSignals = [];

function collectWS(predicate, timeoutMs) {
  let resolveReady;
  const ready = new Promise(resolve => { resolveReady = resolve; });
  const result = new Promise((resolve, reject) => {
    const ws = new WebSocket(BRIDGE.replace('http', 'ws'));
    const seen = [];
    ws.on('open', () => resolveReady?.());
    const t = setTimeout(() => { ws.close(); reject(new Error(`ws timeout after ${timeoutMs}ms; saw types: ${seen.map(m => m.type).join(',')}`)); }, timeoutMs);
    ws.on('message', (data) => {
      const msg = JSON.parse(data.toString());
      seen.push(msg);
      if (predicate(msg, seen)) { clearTimeout(t); ws.close(); resolve(seen); }
    });
    ws.on('error', (e) => { clearTimeout(t); reject(e); });
  });
  result.ready = ready;
  return result;
}

test('bridge is reachable', async () => {
  const res = await fetch(`${BRIDGE}/history`);
  assert.equal(res.ok, true);
  const list = await res.json();
  assert.ok(Array.isArray(list));
});

test('POST /predict triggers progress → complete WS', { timeout: 120_000 }, async () => {
  const event = {
    id: `wm_int_${Date.now()}`,
    title: 'Integration test event: hypothetical chip embargo',
    description: 'Country A bans semiconductor exports to Country B; supply chains brace for shock.',
    source: 'Test', published_at: new Date().toISOString(),
    region: 'TEST', category: 'geopolitics', url: 'https://example.com/it',
  };
  const wsP = collectWS((m) => m.type === 'complete' || m.type === 'error', 110_000);
  await wsP.ready;
  const r = await fetch(`${BRIDGE}/predict`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(event),
  });
  assert.equal(r.ok, true);
  const duplicate = await fetch(`${BRIDGE}/predict`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(event) });
  assert.equal(duplicate.status, 409, 'concurrent jobs must be rejected clearly');
  const seen = await wsP;
  const terminal = seen.find((m) => m.type === 'complete' || m.type === 'error');
  assert.equal(terminal.type, 'complete', `expected complete; got error: ${terminal.message}`);
  assert.ok(seen.some((m) => m.type === 'progress'), 'expected progress events');
  assert.ok(Array.isArray(terminal.signals) && terminal.signals.length > 0, 'expected nonempty signals on complete');
  createdSignals = terminal.signals;
});

test('inject matching event → signal_confirmed within 90s', { timeout: 100_000 }, async () => {
  assert.ok(createdSignals.length > 0, 'preceding simulation must create signals');
  const sig = createdSignals[0];
  const matchEvt = {
    id: `wm_match_${Date.now()}`,
    title: `Confirming event: ${sig.text}`,
    description: `Independent reporting confirms: ${sig.text}. Multiple sources report this happened today.`,
    source: 'Test', published_at: new Date().toISOString(),
    region: 'TEST', category: sig.category, url: 'https://example.com/match',
  };
  const wsP = collectWS((m) => m.type === 'signal_confirmed' && m.signal.id === sig.id, 90_000);
  await wsP.ready;
  await fetch(`${WM}/inject`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(matchEvt) });
  const seen = await wsP;
  const confirmed = seen.find((m) => m.type === 'signal_confirmed');
  assert.equal(confirmed.signal.status, 'confirmed');
  assert.ok(confirmed.score >= 0.8);
});
