import http from 'node:http';
import { RelayQueue, signPayload, verifySignature } from './relay.js';

const PORT = Number(process.env.PORT || 3000);
const SECRET = process.env.WEBHOOK_SECRET || 'dev-webhook-secret';
const queue = new RelayQueue(3);

function send(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer((req, res) => {
  if (req.url === '/health' && req.method === 'GET') {
    return send(res, 200, { status: 'ok', service: 'webhookrelay-node', stats: queue.snapshot() });
  }
  if (req.url === '/events' && req.method === 'GET') {
    return send(res, 200, { stats: queue.snapshot(), delivered: queue.delivered, deadLetters: queue.deadLetters });
  }
  if (req.url === '/events' && req.method === 'POST') {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      const sig = req.headers['x-webhook-signature'];
      if (sig && !verifySignature(SECRET, sig, raw)) {
        return send(res, 401, { error: 'invalid_signature' });
      }
      try {
        const body = JSON.parse(raw || '{}');
        const evt = queue.enqueue(body.eventType || 'generic.event', body.targetUrl || 'https://example.invalid', body.payload || {});
        const sampleSig = signPayload(SECRET, Math.floor(Date.now() / 1000), JSON.stringify(evt));
        return send(res, 202, { id: evt.id, status: evt.status, signaturePreview: sampleSig.slice(0, 26) + '...' });
      } catch {
        return send(res, 400, { error: 'invalid_json' });
      }
    });
    return;
  }
  return send(res, 404, { error: 'not_found' });
});

server.listen(PORT, () => {
  console.log(`webhookrelay-node listening on :${PORT}`);
});
