# Phase 3 Implementation

## Summary

Phase 3 turns the stock module from a scaffold into a real working product slice. It adds Mongo-backed repository support to the API, wires the desktop app to live stock endpoints, and delivers actual stock maintenance workflows for departments, parent items, SKUs, opening balances, and SKU deactivation.

Phase 3 keeps the Phase 2 in-memory path for local development and automated testing, while making MongoDB the real persistence path when `MONGODB_URI` is configured.

## What Phase 3 Adds

### Mongo-backed persistence

- Official MongoDB driver added to the API
- Company-aware tenant provider for resolving company databases
- Mongo-backed stock repository implementation for:
  - departments
  - parent items
  - stock SKUs
  - stock transactions
  - stock master read models
- Repository runtime factory that selects:
  - MongoDB-backed repositories when `MONGODB_URI` is present
  - in-memory repositories otherwise

### Seeded runtime data

- The API now seeds a default demo company dataset for local development
- Seed includes:
  - one department
  - one parent item
  - one SKU
  - one opening balance entry

This gives the stock master a usable starting point without manual setup every time a developer starts the app.

### Real stock desktop workflow

The desktop app now uses live API data instead of a hard-coded sample row.

Implemented UI workflows:

- stock master listing with live query data
- search by description / stock code / barcode
- filter by department
- filter by status
- row selection and item detail viewing
- create department
- create parent item
- create SKU
- edit SKU
- record opening balance
- deactivate SKU

### Stock detail experience

Selecting a row loads the live SKU detail and history summary from the API.

The detail panel now shows:

- parent item
- department
- stock code
- barcode
- supplier reference
- packaging
- base UOM
- conversion factor
- last cost
- current on hand
- first sold
- last sold
- first purchase
- last purchase
- variant attributes

### Desktop/API contract wiring

- Desktop API client added for stock routes
- Shared contracts from `@yabil/contracts` are used for request and response validation
- Desktop requests send the current company and role headers expected by the API foundation

## Verification Completed

Phase 3 was verified with:

- `npm run typecheck`
- `npm run test`
- `npm run build`

Additional runtime smoke verification completed:

- built API started successfully and returned:
  - `GET /health` -> `200`
  - `GET /api/v1/stock-skus?status=active&sortBy=stockCode` -> `200`
- desktop Vite server started successfully and served the app shell at `http://127.0.0.1:4173`

### Automated test coverage added

- existing domain tests remain green
- existing in-memory API tests remain green
- new Mongo-backed API integration tests now verify:
  - stock master reads through Mongo persistence
  - SKU deactivation persists through Mongo persistence

## Notes

- Login and company-selection flows are still a later phase
- The desktop app currently uses the seeded demo company context for local development
- MongoDB Atlas becomes the active persistence path as soon as `MONGODB_URI` is configured
