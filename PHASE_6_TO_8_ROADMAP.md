# Phase 6 To 8 Roadmap

## Summary

This roadmap updates the older post-Phase-5 planning threads into one current sequence that matches the codebase, `AGENTS.md`, and `STOCK_MODULE_SPEC.md`.

Phases 1 to 5 are complete. The stock module already has:

- a working desktop shell
- authenticated access
- company selection
- Mongo-backed persistence
- bootstrap/setup flow
- stock maintenance for departments, parent items, SKUs, opening balances, and deactivation
- stock master and item-detail UI with live API wiring

The next phases should not restart already completed work. They should complete the stock module to a pilot-ready standard and prepare clean integration points for later transaction modules.

## Post-Stock Transaction Sequence

The stock phases are complete. The next feature stream begins with GRVs, followed by Sales Orders and then Invoices. GRV v1 introduces supplier records, posted goods-received documents, stock receipt reconciliation, effective-dated price changes, and desktop workspaces. The detailed GRV rules live in [`GRV_MODULE_SPEC.md`](./GRV_MODULE_SPEC.md).

GRV v1 is now complete. The active delivery adds customer/debtor masters, editable Sales Order quotes, and atomic Sales Order-to-Invoice conversion. Invoice posting will issue stock, retain sales-price history, and update the customer balance; Sales Order and Invoice PDFs remain deferred pending approved layouts.

## Current State To Build From

Already present in the project:

- stock master current-on-hand display
- history-summary API shape for first/last sold and first/last purchase
- opening balance flow as the live starting stock mechanism
- admin versus standard-user role behavior
- single-company session context inside a multi-company system
- MongoDB Atlas tenant isolation direction

Still incomplete or intentionally deferred:

- invoice-driven stock reduction
- GRV-driven stock increase
- richer permission controls beyond the basic role split
- fuller supplier workflows
- pilot-grade regression coverage and hardening

## Phase 6

### Name

Derived stock state and transaction-ready history

### Goal

Make stock state and stock-history summary fields reliable and implementation-ready before full invoice and GRV modules exist.

### Why This Is Phase 6

Older planning described Phase 6 as wiring invoice and GRV modules directly into stock. Current project state suggests a better immediate step: finish the stock-side derived-state model and transaction hooks first, so later invoice and GRV work plugs into a stable contract instead of changing stock behavior midstream.

### Scope

- finalize how `currentOnHand` is derived from stock transactions
- formalize movement source types such as:
  - opening balance
  - future invoice issue
  - future GRV receipt
  - future manual adjustment if retained for later
- ensure stock history summary values are computed consistently:
  - `firstSoldAt`
  - `lastSoldAt`
  - `firstPurchasedAt`
  - `lastPurchasedAt`
  - `currentOnHand`
- keep the stock detail UI contract stable even when no invoice or GRV data exists yet
- add the stock-side service boundaries that later invoice and GRV modules will call
- define what “posted” transaction status means for stock-affecting events

### Deliverables

- backend stock movement/domain rules documented in code and tests
- transaction-source model extended for future invoice and GRV linkage
- reliable stock summary calculation path
- stable desktop/API response contract for stock detail and stock master quantity
- implementation note for how later invoice and GRV modules publish stock-affecting events

### Out Of Scope

- full invoice entry screens
- full GRV entry screens
- broad accounting workflows outside stock state integration

### Exit Criteria

- opening balance and future movement types share one quantity-derivation path
- stock summary fields stay correct for SKUs with no sales/purchase history
- the API clearly supports future invoice and GRV movement ingestion without redesign
- desktop stock detail does not need contract changes when invoice/GRV modules start

## Phase 7

### Name

Permissions, testing, and hardening

### Goal

Expand the access model beyond the current basic-role foundation while bringing the stock module to a much safer regression-tested state.

### Why This Is Phase 7

There were two earlier threads here:

- expand role controls
- testing and hardening

These now belong together. Once the stock-state model is stable, permission expansion should be implemented with strong coverage instead of being added first and tested later.

### Scope

- move beyond only `admin` and `standard_user` at the behavior level
- define stock-specific permission capabilities such as:
  - view stock master
  - view item detail
  - create departments
  - create/edit parent items
  - create/edit SKUs
  - record opening balances
  - deactivate/reactivate SKUs
- decide whether Phase 7 introduces named roles, permission bundles, or both
- expand automated coverage for:
  - validation rules
  - VAT-inclusive to VAT-exclusive price calculation
  - stock code uniqueness
  - barcode uniqueness
  - opening balance behavior
  - inactive SKU handling
  - current-on-hand derivation
  - company isolation
  - authenticated session behavior
  - role and permission enforcement
- review failure handling and messages for blocked actions

### Deliverables

- documented permission model for stock v1.5 / pilot scope
- backend authorization checks aligned to that model
- desktop UI gating aligned to backend rules
- stronger automated test matrix across API, domain, and desktop-critical flows
- hardened negative-path handling for invalid, cross-company, and unauthorized operations

### Out Of Scope

- enterprise-grade workflow approval chains
- highly granular accounting permissions outside stock-related scope

### Exit Criteria

- permission behavior is defined intentionally rather than inferred from two coarse roles
- unauthorized stock actions fail correctly in both backend and desktop UI
- high-risk stock regressions are covered by repeatable automated tests
- tenant isolation and role behavior are validated as part of the standard test suite

## Phase 8

### Name

Pilot-ready stock module completion

### Goal

Close the remaining UX, workflow, data, and documentation gaps so the stock module is ready for a real pilot and ready to connect cleanly to invoice and GRV modules afterward.

### Why This Is Phase 8

The two earlier directions here were:

- supplier and richer product maintenance workflows
- pilot-ready cleanup

Those should now be treated as one finishing phase. By this point the stock module should already be functionally stable; Phase 8 should make it operationally credible.

### Scope

- add supplier-facing maintenance improvements needed by the stock spec
- improve richer product maintenance workflows around:
  - supplier linkage
  - supplier reference defaults
  - parent-item defaults
  - SKU maintenance ergonomics
  - inactive/admin review flows
- seed useful sample/demo stock data for local development and review without forcing it into fresh production bootstrap paths
- run a UX review against `DESIGN.md`
- run a behavior review against `STOCK_MODULE_SPEC.md`
- close spec-versus-implementation gaps that block pilot confidence
- confirm the stock module presents the right API/event boundaries for later invoice and GRV integration

### Deliverables

- improved stock maintenance UX for real operators
- supplier workflow coverage appropriate to stock v1
- sample-data path for development, demos, and QA
- updated documentation reflecting actual stock behavior
- a pilot readiness checklist with any remaining known limitations called out explicitly

### Out Of Scope

- full invoice module implementation
- full GRV module implementation
- broader debtor/creditor accounting workflows

### Exit Criteria

- stock workflows are coherent enough for pilot users
- supplier and richer product maintenance gaps no longer block normal stock setup
- design and spec mismatches are reduced to known, intentional exceptions
- the project is ready to start invoice and GRV module implementation from a stable stock base

## Recommended Sequence After Phase 8

Once Phase 8 is complete, the next major implementation stream should be:

1. invoice issue workflows
2. GRV receipt workflows
3. stock-movement reconciliation against those transaction modules
4. broader accounting and debtor/creditor features

## Short Version

- Phase 6: finish stock-derived state and transaction-ready history contracts
- Phase 7: expand permissions and harden the module with deeper coverage
- Phase 8: complete pilot-ready stock workflows, supplier maintenance, and integration readiness
