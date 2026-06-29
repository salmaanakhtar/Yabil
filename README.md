# Yabil

`Yabil` is a desktop Sage-style accounting, warehouse, and distributor management system.

## Current Status

- Phase 1 foundation is locked in [`PHASE_1_FOUNDATION.md`](./PHASE_1_FOUNDATION.md)
- Stock/product management is the first functional module
- Phase 2 scaffolds the monorepo, shared contracts, stock domain layer, and stock API foundation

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
