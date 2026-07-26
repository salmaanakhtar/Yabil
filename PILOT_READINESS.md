# Pilot Readiness

## Summary

The stock module is now ready for pilot-style setup, review, and follow-on transaction integration.

This file captures the operator-facing state of the module after Phases 6 to 8 work, including what is ready now and what remains intentionally deferred.

## Ready Now

- desktop sign-in, bootstrap, and company selection flows
- MongoDB Atlas-backed tenant isolation through the shared API
- stock master with one row per sellable SKU
- parent item, SKU, department, opening balance, and deactivate workflows
- derived `currentOnHand`, `firstSoldAt`, `lastSoldAt`, `firstPurchasedAt`, and `lastPurchasedAt`
- stock-aware permission bundles for:
  - `admin`
  - `stock_manager`
  - `standard_user`
- pilot sample data path when `YABIL_SEED_DEMO_DATA=true`

## Demo And QA Seed Behavior

- demo data remains opt-in
- fresh bootstrap still does not force seeded users or seeded stock
- when demo seeding is enabled, the API seeds:
  - multi-company auth data
  - richer primary-company stock samples across multiple departments
  - trade-company stock samples
  - opening balances plus sample GRV and invoice-derived history movements
  - at least one inactive SKU for admin review and inactive filtering

## Known Intentional Limits

- no invoice capture UI yet
- no GRV capture UI yet
- no standalone supplier-maintenance module yet
- supplier workflow is still limited to per-SKU supplier reference capture
- single warehouse only
- no batch, expiry, serial, or bin tracking

## Local Runtime Note

- `apps/desktop/.env.local` controls which API the Vite desktop app targets
- local verification should point `VITE_API_BASE_URL` to `http://localhost:3000/api/v1`
- hosted verification should point `VITE_API_BASE_URL` to the deployed backend URL

## Next Build Stream

1. invoice issue workflows
2. GRV receipt workflows
3. transaction-module publication into stock movements
4. broader debtor, creditor, and accounting flows
