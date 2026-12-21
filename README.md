# Idempotency Key Simulation

A learning project demonstrating **idempotency keys** on a payment API built with **Express 5**, **TypeScript**, **Drizzle ORM**, **PostgreSQL**, **Zod**, **node-cron**, and **Vitest**.

## Features

- `POST /api/payments` with required `Idempotency-Key` header:
  - Canonical SHA-256 request hashing (`json-stable-stringify`).
  - Replays the stored response when the same key and payload are retried.
  - Returns `409 Conflict` when a key is reused with a different payload or is still being processed.
  - Saves `payments` and `idempotency_keys` atomically inside a single database transaction.
- `GET /api/payments/:id` with UUID validation.
- `GET /api/health` health check endpoint.
- Hourly cleanup job (`node-cron`) for expired idempotency keys (+24h TTL) with graceful shutdown (`SIGINT`/`SIGTERM`).
- Isolated unit tests using Vitest (no running PostgreSQL required).

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```

3. **Start PostgreSQL (Docker):**
   ```bash
   docker compose -f docker-compose.dev.yml up -d
   ```

4. **Run database migrations:**
   ```bash
   npx drizzle-kit migrate
   # or npm run db:migrate
   ```

5. **Start the development server:**
   ```bash
   npx tsx watch src/server.ts
   # or npm run dev
   ```

## Example Requests

**Create Payment:**
```bash
curl -X POST http://localhost:3000/api/payments \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000" \
  -d '{"amount": 50000, "currency": "idr"}'
```

**Get Payment by ID:**
```bash
curl http://localhost:3000/api/payments/<payment-id>
```

## Testing & Type Check

```bash
npm test             # Run all unit tests
npm run test:watch   # Run Vitest in watch mode
npx tsc --noEmit     # Type-check source files
```