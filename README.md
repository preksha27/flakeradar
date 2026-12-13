# Flakeradar

A monorepo with a Fastify API (`apps/api`) and shared code (`packages/shared`).

## Requirements

- Node 26 (see `.nvmrc`)
- Docker with Docker Compose

## Getting started

```sh
cp .env.example .env   # once, then adjust if you like
docker compose up -d
npm install
npm run dev
curl localhost:3000/health
```

## Health endpoints

- `GET /health/live`: `200` whenever the process can answer. Use it as a liveness probe.
- `GET /health/ready`: `200` with `"status": "ok"` when Postgres and Redis are reachable, `503` with
  `"status": "degraded"` when either is not. Use it as a readiness probe.
- `GET /health`: same as `/health/ready`.

## Scripts

| Command             | What it does                               |
| ------------------- | ------------------------------------------ |
| `npm run dev`       | Run the API and rebuild `shared` on change |
| `npm run build`     | Compile all workspaces to `dist/`          |
| `npm run typecheck` | Type-check without building the API        |
| `npm run lint`      | ESLint and a Prettier check                |
| `npm run format`    | Rewrite files with Prettier                |
| `npm test`          | Run the Vitest tests (Docker not needed)   |

To run the built API: `npm run build && npm start -w @flakeradar/api`.

## Configuration

The API reads its settings from the environment (`.env` in development) and refuses to start if they
are invalid. See `.env.example` for the variables.

A pre-commit hook lints and formats staged files. Stop the services with `docker compose down`; add
`-v` to also delete their data.
