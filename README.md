# Schobase v2 backend

An Express API for school management. It uses Prisma and PostgreSQL for schools, classes, students, teachers, and authentication.

## Local setup

Use Node.js 22.12 or later in the 22.x series, or Node.js 24 or later, and have a local PostgreSQL database ready.

1. Install the locked dependencies:

   ```sh
   npm ci
   ```

2. Copy [`.env.sample`](.env.sample) to `.env`. Set `DATABASE_URL` to the application's PostgreSQL connection string and `DIRECT_URL` to the direct connection used by Prisma CLI commands. For a local database without a pooler, both can use the same URL. Replace `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_SECRET` with different local secrets. Do not commit `.env`.

3. Generate the Prisma client and apply the committed migrations to the local database:

   ```sh
   npx prisma generate --config prisma7.config.ts
   npx prisma migrate deploy --config prisma7.config.ts
   ```

4. Start the server:

   ```sh
   npm start
   ```

   In another terminal, run `curl -fsS http://127.0.0.1:3000/health`. A successful response includes `"status":"ok"` and `"healthy":true`. This checks that the HTTP server is responding; it does not check database connectivity. If you set a different `PORT`, use it in the URL.

   To verify PostgreSQL separately, look for `Database connected successfully` in the startup terminal. If you see `Database connection error:`, check `DATABASE_URL` in `.env` and confirm PostgreSQL is running.

## Project layout

- [`server.js`](server.js) loads environment settings and starts the HTTP server.
- [`src/app.js`](src/app.js) sets up middleware, the health check, and the API routes.
- [`src/modules/`](src/modules/) contains the auth, school, class, student, and teacher modules.
- [`prisma/`](prisma/) contains the schema and migrations.
- [`docs/ApiReference.md`](docs/ApiReference.md) documents API endpoints and request details.
