# Phase 2 Implementation

## Summary

Phase 2 converts the repo from planning-only documents into a working monorepo foundation for the stock module. It establishes shared TypeScript packages, stock contracts, domain services, repository boundaries, a Fastify stock API, and a minimal Electron + React desktop shell.

## What Phase 2 Adds

### Monorepo scaffold

- `pnpm` workspace root
- `apps/api`
- `apps/desktop`
- `packages/contracts`
- `packages/domain`
- `packages/ui`
- `packages/config`

### Shared stock contracts

- Zod schemas for:
  - departments
  - parent items
  - stock SKUs
  - stock master filters
  - opening balance input
  - company/session headers used by the API foundation

### Stock domain layer

- 15% VAT price calculation from inclusive prices
- opening balance handling
- current on-hand snapshot updates
- stock code uniqueness enforcement
- barcode uniqueness enforcement
- deactivate-not-delete behavior

### Repository boundaries

The stock API is built against explicit repository interfaces rather than a direct database dependency:

- `DepartmentRepository`
- `ParentItemRepository`
- `StockSkuRepository`
- `StockTransactionRepository`
- `StockReadModelRepository`

### Collection structure direction

Company-scoped collections:

- `departments`
- `parent_items`
- `stock_skus`
- `stock_transactions`
- `suppliers`
- reserved future collections:
  - `invoice_lines`
  - `grv_lines`

Platform-scoped collections:

- `users`
- `companies`
- `user_companies`
- `sessions`
- `tenant_connections`

### API foundation

Implemented Fastify routes:

- `GET /health`
- `GET /api/v1/departments`
- `POST /api/v1/departments`
- `GET /api/v1/parent-items`
- `POST /api/v1/parent-items`
- `PATCH /api/v1/parent-items/:parentItemId`
- `GET /api/v1/stock-skus`
- `GET /api/v1/stock-skus/:skuId`
- `POST /api/v1/stock-skus`
- `PATCH /api/v1/stock-skus/:skuId`
- `POST /api/v1/stock-skus/:skuId/opening-balance`
- `POST /api/v1/stock-skus/:skuId/deactivate`
- `GET /api/v1/stock-skus/:skuId/history-summary`

### Desktop shell

- Electron main-process scaffold
- React + Vite renderer
- Carbon-based placeholder workbench screen
- Shared UI package usage through `@yabil/ui`

## Important Phase 2 Constraints

- The API currently uses in-memory repository adapters so the business logic can be tested and verified without MongoDB credentials
- The API shape and repository boundaries are ready for MongoDB Atlas adapters in the next phase
- Authentication is not fully implemented yet; the current API foundation uses request headers to simulate company/session context:
  - `x-company-id`
  - `x-user-role`

## Ready For Phase 3

Phase 3 can now focus on:

1. Replacing in-memory adapters with MongoDB-backed repositories
2. Implementing the real stock CRUD UI
3. Wiring desktop screens to the API
4. Expanding auth from session stubs to full login flows
