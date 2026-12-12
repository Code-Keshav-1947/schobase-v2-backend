# Schobase v2 backend

An Express API for school management. It uses Prisma and PostgreSQL for schools, classes, students, teachers, and authentication.

## Local setup

Use Node.js 22.12 or later in the 22.x series, or Node.js 24 or later, and have a local PostgreSQL database ready.

1. Install the locked dependencies:

   ```sh
   npm ci
   ```

2. Copy [`.env.sample`](.env.sample) to `.env`. Set `DATABASE_URL` to the application's PostgreSQL connection string and `DIRECT_URL` to the direct connection used by Prisma CLI commands. For a local database without a pooler, both can use the same URL. Replace `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_SECRET` with different random secrets. `ACCESS_TOKEN_SECRET` must be at least 32 characters; the server refuses to start with an invalid environment. Set `CORS_ORIGIN` to the comma-separated frontend origin(s) and adjust `TRUST_PROXY` when the API runs behind a reverse proxy. Do not commit `.env`.

3. Generate the Prisma client and apply the committed migrations to the local database:

   ```sh
   npx prisma generate --config prisma7.config.ts
   npx prisma migrate deploy --config prisma7.config.ts
   ```

4. Start the server:

   ```sh
   npm start
   ```

   In another terminal, run `curl -fsS http://127.0.0.1:3000/health`. A successful response includes `"status":"ok"` and `"healthy":true`. This is the liveness probe and does not check database connectivity. If you set a different `PORT`, use it in the URL.

   For a database-aware readiness probe, run `curl -fsS http://127.0.0.1:3000/ready`. A successful check returns HTTP 200 with `ready: true` and `checks.database: "up"`; a failed or timed-out check returns HTTP 503 with `ready: false` and `checks.database: "down"`.

   Startup logs are structured JSON. Look for `{"event":"server.started"}` and `{"event":"db.connected"}`. If the database is unavailable, the HTTP server still starts and `/ready` returns HTTP 503 with `{"event":"db.connect_failed"}` in the logs; check `DATABASE_URL` and confirm PostgreSQL is running.

## Tests

Run the middleware and error-handling tests without a database:

```sh
npm test
```

## Production hardening

- Environment variables are validated once at startup with Zod. Missing or weak configuration fails fast with a readable error instead of failing later at request time.
- Every response carries an `X-Request-ID` header, and every request/error is logged as one structured JSON line for ingestion by log collectors.
- Security headers are applied globally, CORS is restricted to `CORS_ORIGIN`, request bodies are bounded by `BODY_LIMIT`, list-page sizes are capped at 100, and authentication endpoints have per-IP/identifier brute-force protection.
- `SIGTERM` and `SIGINT` trigger graceful shutdown: the HTTP server stops accepting connections, Prisma disconnects, and the process exits. A 10-second timeout forces exit if shutdown hangs.
- `GET /health` is a liveness probe; `GET /ready` is a readiness probe that checks PostgreSQL.
- The `/api/dev` helper routes are disabled by default outside development and can be enabled explicitly with `ENABLE_DEV_ROUTES=true`.
- The in-memory rate limiter is appropriate for a single instance. For multi-instance deployments, enforce rate limits at the gateway or back the limiter with Redis.

## Project layout

- [`server.js`](server.js) loads environment settings, connects Prisma, starts the HTTP server, and handles graceful shutdown.
- [`src/config/env.js`](src/config/env.js) validates and exposes environment configuration.
- [`src/app.js`](src/app.js) sets up middleware, health/readiness checks, and the API routes.
- [`src/middlewares/`](src/middlewares/) contains auth, validation, rate limiting, request logging, security headers, RBAC, and error handling.
- [`src/modules/`](src/modules/) contains the auth, school, class, student, and teacher modules.
- [`prisma/`](prisma/) contains the schema and migrations.
- [`docs/ApiReference.md`](docs/ApiReference.md) documents API endpoints and request details.
