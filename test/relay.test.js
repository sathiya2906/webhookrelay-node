import test from 'node:test';
import assert from 'node:assert/strict';
import { RelayQueue, backoffDelayMs, signPayload, verifySignature } from '../src/relay.js';

test('HMAC signature verification passes and blocks replay/tampering', () => {
  const secret = 's3cr3t';
  const body = JSON.stringify({ event: 'order.paid' });
  const now = 1_700_000_000;
  const sig = signPayload(secret, now, body);
  assert.equal(verifySignature(secret, sig, body, 300, now + 10), true);
  assert.equal(verifySignature(secret, sig, body + ' ', 300, now + 10), false);
  assert.equal(verifySignature(secret, sig, body, 300, now + 500), false);
});

test('RelayQueue retries with exponential backoff and routes failures to DLQ', () => {
  const q = new RelayQueue(3);
  q.enqueue('invoice.created', 'https://example.com/hook', { id: 101 });
  let calls = 0;
  assert.equal(q.processNext(() => (++calls >= 2)).status, 'pending');
  assert.equal(backoffDelayMs(1), 200);
  assert.equal(backoffDelayMs(2), 400);
  assert.equal(q.processNext(() => true).status, 'delivered');

  q.enqueue('invoice.failed', 'https://example.com/down', { id: 102 });
  assert.equal(q.processNext(() => false).status, 'pending');
  assert.equal(q.processNext(() => false).status, 'pending');
  assert.equal(q.processNext(() => false).status, 'dead_letter');
  assert.deepEqual(q.snapshot(), { pending: 0, delivered: 1, deadLetters: 1 });
});
