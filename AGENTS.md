# AGENTS.md

Update `AGENTS.md` first with confirmed product context, module scope, and agreed business rules before planning or implementation work begins.

## Project Snapshot

- Project name: `Yabil`
- Product type: desktop Sage-style accounting, warehouse, and distributor management system
- Current phase: Phase 4 implemented, with authenticated desktop login and company-selection flows verified locally and on Vercel
- Primary design source of truth: [`DESIGN.md`](./DESIGN.md)
- Primary planning source of truth for stock v1: [`STOCK_MODULE_SPEC.md`](./STOCK_MODULE_SPEC.md)
- Primary technical foundation source of truth: [`PHASE_1_FOUNDATION.md`](./PHASE_1_FOUNDATION.md)
- Primary implementation source of truth for Phase 2: [`PHASE_2_IMPLEMENTATION.md`](./PHASE_2_IMPLEMENTATION.md)
- Primary implementation source of truth for Phase 3: [`PHASE_3_IMPLEMENTATION.md`](./PHASE_3_IMPLEMENTATION.md)
- Primary implementation source of truth for Phase 4: [`PHASE_4_IMPLEMENTATION.md`](./PHASE_4_IMPLEMENTATION.md)

## Current Product Direction

- Core system areas:
  - stock and product management
  - debtors and creditors tracking/automation
  - invoices, GRVs, and sales orders
- First functional module to define: stock/product management
- Do not start with app scaffolding or feature coding until the relevant module spec is decision-complete

## Agreed Stock V1 Context

- The stock master lists sellable SKUs, not just parent items
- Each variant and pack-size combination is its own SKU and its own row in stock master
- Pricing uses `P1` to `P5`
- Selling prices are entered inclusive of tax
- Exclusive prices are auto-calculated
- VAT is fixed at `15%` in v1
- Starting stock is captured through opening balance entry
- SKUs are deactivated, not deleted
- Single warehouse in v1
- No batch, expiry, or serial tracking in v1

## Data And Platform Direction

- Desktop app with shared central data access
- Multi-user system
- Multi-company system
- Backend access pattern: `desktop app -> backend API -> MongoDB Atlas`
- Backend hosting direction: shared hosted API for Electron desktop installs
- Company isolation direction: one database per company
- Permissions direction for v1: basic roles
- Phase 3 delivery highlights:
  - MongoDB-backed stock repositories now exist alongside the in-memory development path
  - the desktop stock master is wired to the live API with create/edit/opening-balance/deactivate flows
  - the API seeds a demo company dataset by default for local development
  - the shared backend is deployed on Vercel and verified against MongoDB Atlas
- Phase 4 delivery highlights:
  - the desktop app now signs in through backend session endpoints instead of legacy stock headers
  - company selection, refresh, logout, and company switching are implemented in the desktop flow
  - basic role-aware desktop behavior is in place for admin versus standard-user stock access
  - the Vercel-hosted backend is verified with the Phase 4 session flow
- Phase 1 selected stack:
  - desktop: Electron + React + TypeScript + Vite
  - UI system: Carbon-inspired UI using `@carbon/react`
  - backend API: Node.js + Fastify + TypeScript
  - shared validation/contracts: Zod
  - database access: official MongoDB Node.js driver on MongoDB Atlas
  - packaging/deployment: `electron-builder` desktop installs and Vercel-hosted backend deployment

## Working Guidance For Agents

- Keep `AGENTS.md` short and operational
- Keep detailed module requirements in dedicated spec files, not here
- Use `DESIGN.md` for UI design decisions
- Update this file whenever major product decisions become settled
- When a module spec exists, treat that spec as the implementation reference

## Important Current References

- Design system: [`DESIGN.md`](./DESIGN.md)
- Stock module spec: [`STOCK_MODULE_SPEC.md`](./STOCK_MODULE_SPEC.md)
- Phase 1 foundation: [`PHASE_1_FOUNDATION.md`](./PHASE_1_FOUNDATION.md)
- Phase 2 implementation: [`PHASE_2_IMPLEMENTATION.md`](./PHASE_2_IMPLEMENTATION.md)
- Phase 3 implementation: [`PHASE_3_IMPLEMENTATION.md`](./PHASE_3_IMPLEMENTATION.md)
- Phase 4 implementation: [`PHASE_4_IMPLEMENTATION.md`](./PHASE_4_IMPLEMENTATION.md)
- Production API alias: `https://yabil-api.vercel.app/api/v1`

## Near-Term Build Order

1. Replace demo seeded data with tenant-aware bootstrap and admin setup workflows
2. Wire invoice and GRV modules into stock history and quantity movements
3. Expand role controls beyond the Phase 4 basic-role foundation
4. Add supplier and richer product maintenance workflows to the desktop UI
