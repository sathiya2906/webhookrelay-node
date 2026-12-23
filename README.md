# webhookrelay-node

A zero-dependency **Node.js** webhook relay service implementing HMAC-SHA256 payload signing, constant-time replay-window verification, exponential backoff retries, and dead-letter queue (DLQ) inspection.

**Live API:** https://webhookrelay-node.onrender.com  
**Health Check:** https://webhookrelay-node.onrender.com/health

## Problem & Motivation
Webhook receivers face tampered payloads, replay attacks, and transient downstream outages. `webhookrelay-node` models the full lifecycle of reliable webhook delivery using strictly Node.js standard library modules (`node:http`, `node:crypto`, `node:test`).

## Delivery & Retry Flowchart
```mermaid
flowchart TD
  A["POST /events"] --> B{"Signature Header Present?"}
  B -->|Yes| C["verifySignature(): HMAC + Timestamp Window"]
  C -->|Tampered / Expired| D["HTTP 401 Invalid Signature"]
  C -->|Valid| E["Enqueue Event (pending)"]
  B -->|No| E
  E --> F["processNext(deliverFn)"]
  F -->|Success| G["Move to delivered[]"]
  F -->|Failure & attempts < max| H["Compute backoffDelayMs() & Re-queue"]
  F -->|Failure & attempts >= max| I["Promote to deadLetters[] (DLQ)"]
```

## Key Features
- **HMAC-SHA256 Signing:** Formats signatures as `t=<unix_ts>,v1=<hex_mac>`.
- **Timing-Safe Verification:** Uses `crypto.timingSafeEqual` to prevent timing side-channel attacks and rejects stale timestamps beyond the tolerance window (`300s`).
- **Exponential Backoff:** Caps delay cleanly via `min(capMs, baseMs * 2^(attempt - 1))`.
- **Dead-Letter Queue (DLQ):** Routes permanently failing deliveries into an inspectable `deadLetters` list returned by `GET /events`.

## Run & Test
```bash
npm test    # Runs built-in node:test suite
npm start   # Starts HTTP server on PORT (default 3000)
```

## Free-Tier Deployment Notes
Deployed on **Render Free Web Service**. Instances sleep after inactivity (~30–60s cold start), and queue state is kept in memory for demonstration.

## License
MIT License — Copyright (c) 2026 Sathiyapriya S.
