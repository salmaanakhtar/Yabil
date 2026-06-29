# AGENTS.md

Update `AGENTS.md` first with confirmed product context, module scope, and agreed business rules before planning or implementation work begins.

## Project Snapshot

- Project name: `Yabil`
- Product type: desktop Sage-style accounting, warehouse, and distributor management system
- Current phase: Phase 2 implemented and verified locally
- Primary design source of truth: [`DESIGN.md`](./DESIGN.md)
- Primary planning source of truth for stock v1: [`STOCK_MODULE_SPEC.md`](./STOCK_MODULE_SPEC.md)
- Primary technical foundation source of truth: [`PHASE_1_FOUNDATION.md`](./PHASE_1_FOUNDATION.md)
- Primary implementation source of truth for Phase 2: [`PHASE_2_IMPLEMENTATION.md`](./PHASE_2_IMPLEMENTATION.md)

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
- Company isolation direction: one database per company
- Permissions direction for v1: basic roles
- Phase 1 selected stack:
  - desktop: Electron + React + TypeScript + Vite
  - UI system: Carbon-inspired UI using `@carbon/react`
  - backend API: Node.js + Fastify + TypeScript
  - shared validation/contracts: Zod
  - database access: official MongoDB Node.js driver on MongoDB Atlas
  - packaging/deployment: `electron-builder` for desktop and Dockerized backend deployment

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

## Near-Term Build Order

1. Replace in-memory stock repositories with MongoDB Atlas adapters
2. Build the real stock CRUD desktop workflows on top of the approved API contracts
3. Implement backend login and company-selection flows
4. Wire invoice and GRV modules into stock history and quantity movements
5. Expand role controls beyond the Phase 2 basic-role foundation
