# Yabil

`Yabil` is a desktop Sage-style accounting, warehouse, and distributor management system.

## Current Status

- Phase 1 foundation is locked in [`PHASE_1_FOUNDATION.md`](./PHASE_1_FOUNDATION.md)
- Stock/product management is the first functional module
- Phase 2 established the monorepo, shared contracts, stock domain layer, and stock API foundation
- Phase 3 adds Mongo-backed repository support and a live stock master desktop workflow
- Phase 4 adds authenticated desktop login, company selection, session refresh, and role-aware stock access
- Phase 5 adds tenant-aware bootstrap and first-admin setup for fresh installations
- Phase 6 wires derived stock state and transaction-ready history into the stock module
- Phase 7 adds stock-manager permissions, broader role coverage, and hardening
- Phase 8 expands pilot/demo stock seeding and pilot-readiness documentation

## Workspace Layout

```text
apps/
  api/
  desktop/
packages/
  config/
  contracts/
  domain/
  ui/
```

## Scripts

```bash
pnpm install
pnpm build
pnpm test
pnpm test:e2e:headed
pnpm typecheck
pnpm dev:api
pnpm dev:desktop
```

`pnpm test:e2e:headed` builds the workspace, starts an isolated seeded local API, and opens the Electron desktop app for Playwright-driven coverage of stock, suppliers/creditors, GRVs, customers/debtors, sales orders, and invoices. It does not use production credentials or data.

## Desktop Launcher

[`scripts/run-yabil-desktop.ps1`](./scripts/run-yabil-desktop.ps1) is the click-to-run desktop launcher. Each launch fast-forwards a clean local `main` checkout from GitHub, restores the lockfile-pinned dependencies, rebuilds the Electron app against the production API, and opens it. A Windows shortcut named `Yabil Desktop` can point to this script so the installed developer checkout always opens the newest published `main` build.

The launcher intentionally stops if the checkout has uncommitted changes; it never overwrites local work.

## Local Runtime Defaults

- API base URL: `http://localhost:3000/api/v1`
- demo seeding is opt-in through `YABIL_SEED_DEMO_DATA=true`
- without demo seeding, a fresh system starts in the Phase 5 bootstrap flow

## Environment Setup

For local development, keep secrets in untracked env files:

- API env template: [`apps/api/.env.example`](./apps/api/.env.example)
- Desktop env template: [`apps/desktop/.env.example`](./apps/desktop/.env.example)

Current API runtime behavior:

- with `MONGODB_URI` set, the API uses MongoDB-backed repositories
- without `MONGODB_URI`, the API falls back to the in-memory demo path
- without platform records, the API reports `bootstrap_required` until the first company and admin are created
- local API development reads `apps/api/.env.local` automatically
- Vite desktop development reads `apps/desktop/.env.local` automatically
- `apps/desktop/.env.local` may point either at the local API or the hosted API, so switch `VITE_API_BASE_URL` intentionally before testing

## Shared Backend Deployment Direction

The intended production shape is:

- Electron desktop installs on each device
- one shared Fastify backend hosted on Vercel
- MongoDB Atlas as the central database

This lets multiple desktop installs connect to the same live company data.

Current verified production API alias:

- `https://yabil-api.vercel.app/api/v1`

Pilot readiness reference:

- [`PILOT_READINESS.md`](./PILOT_READINESS.md)

Phase 4 implementation reference:

- [`PHASE_4_IMPLEMENTATION.md`](./PHASE_4_IMPLEMENTATION.md)

Phase 5 implementation reference:

- [`PHASE_5_IMPLEMENTATION.md`](./PHASE_5_IMPLEMENTATION.md)

## Vercel Backend Setup

Recommended deployment flow for the API:

1. Create a Vercel project for this repository with the root directory set to `apps/api`.
2. Add `MONGODB_URI` in the Vercel project environment variables.
3. Add the optional setup and demo-seed variables from [`apps/api/.env.example`](./apps/api/.env.example) if you want to override bootstrap or enable demo data.
4. Set `YABIL_ALLOWED_ORIGINS` to include your local development origins and any allowed hosted client origins.
5. Deploy the Fastify API.
6. Build the Electron app with `VITE_API_BASE_URL` pointing at the deployed backend URL, for example `https://your-api-domain.vercel.app/api/v1`.

## Security Note

Do not commit Atlas credentials into the repository or `.env.example` files. Keep live credentials in local env files and in Vercel project secrets only.
