# BertuAi

Cognitive web RPA. Decisions, environment, and the current slice are in [docs/roadmap.md](docs/roadmap.md).

## Quick path

1. Copy `.env.example` to `.env` and set `AUTH_USERNAME`, `AUTH_PASSWORD`, and `JWT_SECRET` (32+ characters)
2. `pnpm install`
3. `pnpm --filter @bertuai/api exec playwright install chromium`
4. `pnpm dev:api`
5. `pnpm dev:ui`
6. Open `http://localhost:5173` and sign in

`api` and `ui` are the apps. Shared domain rules live in `packages/domain`.

`pnpm test` runs the domain, the use cases, the HTTP edge, and the Playwright fixture.
