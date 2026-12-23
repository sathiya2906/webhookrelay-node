# webhookrelay-node

Zero-dependency **Node.js** webhook relay engine featuring HMAC-SHA256 signing, constant-time replay-window verification (`crypto.timingSafeEqual`), exponential backoff retry scheduling, and dead-letter queue routing.

## Run & Test
```bash
npm test
npm start
```

## Free-Tier Note
Render Free Web Services sleep after inactivity (~30–60s cold start). Queue state is in-memory for lightweight demonstration.

## License
MIT License — Copyright (c) 2026 Sathiyapriya S.
