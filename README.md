# Yabil

`Yabil` is a desktop Sage-style accounting, warehouse, and distributor management system.

## Current Status

- Phase 1 foundation is locked in [`PHASE_1_FOUNDATION.md`](./PHASE_1_FOUNDATION.md)
- Stock/product management is the first functional module
- Phase 2 established the monorepo, shared contracts, stock domain layer, and stock API foundation
- Phase 3 adds Mongo-backed repository support and a live stock master desktop workflow
- Phase 4 adds authenticated desktop login, company selection, session refresh, and role-aware stock access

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
pnpm typecheck
pnpm dev:api
pnpm dev:desktop
```

## Local Runtime Defaults

- API base URL: `http://localhost:3000/api/v1`
- Demo company ID: `demo-company`
- API seeds a demo stock dataset by default for local development

## Environment Setup

For local development, keep secrets in untracked env files:

- API env template: [`apps/api/.env.example`](./apps/api/.env.example)
- Desktop env template: [`apps/desktop/.env.example`](./apps/desktop/.env.example)

Current API runtime behavior:

- with `MONGODB_URI` set, the API uses MongoDB-backed repositories
- without `MONGODB_URI`, the API falls back to the in-memory demo path
- local API development reads `apps/api/.env.local` automatically
- Vite desktop development reads `apps/desktop/.env.local` automatically

## Shared Backend Deployment Direction

The intended production shape is:

- Electron desktop installs on each device
- one shared Fastify backend hosted on Vercel
- MongoDB Atlas as the central database

This lets multiple desktop installs connect to the same live company data.

Current verified production API alias:

- `https://yabil-api.vercel.app/api/v1`

Phase 4 implementation reference:

- [`PHASE_4_IMPLEMENTATION.md`](./PHASE_4_IMPLEMENTATION.md)

## Vercel Backend Setup

Recommended deployment flow for the API:

1. Create a Vercel project for this repository with the root directory set to `apps/api`.
2. Add `MONGODB_URI` in the Vercel project environment variables.
3. Add the optional company bootstrap variables from [`apps/api/.env.example`](./apps/api/.env.example) if you want to override the demo defaults.
4. Set `YABIL_ALLOWED_ORIGINS` to include your local development origins and any allowed hosted client origins.
5. Deploy the Fastify API.
6. Build the Electron app with `VITE_API_BASE_URL` pointing at the deployed backend URL, for example `https://your-api-domain.vercel.app/api/v1`.

## Security Note

Do not commit Atlas credentials into the repository or `.env.example` files. Keep live credentials in local env files and in Vercel project secrets only.
