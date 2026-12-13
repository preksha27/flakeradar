# Flakeradar

A monorepo with a Fastify API (`apps/api`) and shared code (`packages/shared`).

## Requirements

- Node 26 (see `.nvmrc`)
- Docker with Docker Compose

## Getting started

```sh
cp .env.example .env   # once, then set JWT_SECRET (openssl rand -base64 48)
docker compose up -d
npm install
npm run migrate        # creates or updates the database tables
npm run dev
curl localhost:3000/health
```

## Auth endpoints

Both take JSON with `email` and `password`.

- `POST /auth/register`: `201` with the user. `409` if the email is taken. Passwords are 8 to 128
  characters and stored as argon2id hashes.
- `POST /auth/login`: `200` with a `token` (a JWT that expires after `JWT_EXPIRES_IN`). `401` for an
  unknown email or a wrong password.

Every error has this shape; `details` appears on validation errors:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Invalid request body", "details": [] } }
```

The `/health` endpoints are status reports, so their `503` keeps the `status` and `checks` shape.

Migrations are SQL files in `apps/api/migrations`, run by node-pg-migrate.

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

## Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every pull request and on pushes to
`main`: `npm ci`, lint, typecheck, test and build. A newer run cancels an outdated one.

## Branch protection

Set in GitHub under **Settings > Branches > Add classic branch protection rule**. On the free plan
this is only enforced for public repositories.

| Setting                                                                | Why                                              |
| ---------------------------------------------------------------------- | ------------------------------------------------ |
| Branch name pattern: `main`                                            | Applies the rule to `main`                       |
| Require a pull request before merging (required approvals off if solo) | Every change is visible and checked before merge |
| Require status checks to pass: `CI`                                    | Broken code cannot be merged                     |
| Require branches to be up to date before merging                       | CI tests your change together with latest `main` |
| Do not allow bypassing the above settings                              | The rules apply to admins, including you         |
| Leave "Allow force pushes" off                                         | Shared history cannot be rewritten or lost       |
| Leave "Allow deletions" off                                            | `main` cannot be deleted by accident             |
