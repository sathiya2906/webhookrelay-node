import crypto from 'node:crypto';

export function signPayload(secret, timestamp, rawBody) {
  const mac = crypto.createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
  return `t=${timestamp},v1=${mac}`;
}

export function verifySignature(secret, header, rawBody, toleranceSec = 300, nowSec = Math.floor(Date.now() / 1000)) {
  if (!header || typeof header !== 'string') return false;
  const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=').map((s) => s.trim())));
  const ts = Number(parts.t);
  if (!Number.isFinite(ts) || !parts.v1) return false;
  if (Math.abs(nowSec - ts) > toleranceSec) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${ts}.${rawBody}`).digest('hex');
  const a = Buffer.from(parts.v1, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export function backoffDelayMs(attempt, baseMs = 200, capMs = 10_000) {
  return Math.min(capMs, baseMs * Math.pow(2, Math.max(0, attempt - 1)));
}

export class RelayQueue {
  constructor(maxAttempts = 3) {
    this.maxAttempts = maxAttempts;
    this.pending = [];
    this.delivered = [];
    this.deadLetters = [];
    this.nextId = 1;
  }

  enqueue(eventType, targetUrl, payload) {
    const item = {
      id: this.nextId++,
      eventType,
      targetUrl,
      payload,
      attempts: 0,
      status: 'pending',
    };
    this.pending.push(item);
    return item;
  }

  processNext(deliverFn) {
    const item = this.pending.shift();
    if (!item) return null;
    item.attempts += 1;
    const ok = deliverFn(item);
    if (ok) {
      item.status = 'delivered';
      this.delivered.push(item);
    } else if (item.attempts >= this.maxAttempts) {
      item.status = 'dead_letter';
      this.deadLetters.push(item);
    } else {
      item.nextDelayMs = backoffDelayMs(item.attempts);
      this.pending.push(item);
    }
    return item;
  }

  snapshot() {
    return {
      pending: this.pending.length,
      delivered: this.delivered.length,
      deadLetters: this.deadLetters.length,
    };
  }
}
