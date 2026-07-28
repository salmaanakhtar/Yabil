# AGENTS.md

Update `AGENTS.md` first with confirmed product context, module scope, and agreed business rules before planning or implementation work begins.

## Project Snapshot

- Project name: `Yabil`
- Product type: desktop Sage-style accounting, warehouse, and distributor management system
- Current phase: stock, GRV, Sales Order, Invoice, and debtor/creditor reporting v1 are implemented
- Primary design source of truth: [`DESIGN.md`](./DESIGN.md)
- Primary planning source of truth for stock v1: [`STOCK_MODULE_SPEC.md`](./STOCK_MODULE_SPEC.md)
- Primary technical foundation source of truth: [`PHASE_1_FOUNDATION.md`](./PHASE_1_FOUNDATION.md)
- Primary implementation source of truth for Phase 2: [`PHASE_2_IMPLEMENTATION.md`](./PHASE_2_IMPLEMENTATION.md)
- Primary implementation source of truth for Phase 3: [`PHASE_3_IMPLEMENTATION.md`](./PHASE_3_IMPLEMENTATION.md)
- Primary implementation source of truth for Phase 4: [`PHASE_4_IMPLEMENTATION.md`](./PHASE_4_IMPLEMENTATION.md)
- Primary implementation source of truth for Phase 5: [`PHASE_5_IMPLEMENTATION.md`](./PHASE_5_IMPLEMENTATION.md)
- Pilot readiness reference: [`PILOT_READINESS.md`](./PILOT_READINESS.md)
- Primary forward roadmap for Phases 6 to 8: [`PHASE_6_TO_8_ROADMAP.md`](./PHASE_6_TO_8_ROADMAP.md)
- Primary implementation reference for GRV v1: [`GRV_MODULE_SPEC.md`](./GRV_MODULE_SPEC.md)
- Primary implementation reference for Sales Orders and Invoices v1: [`SALES_ORDER_INVOICE_SPEC.md`](./SALES_ORDER_INVOICE_SPEC.md)
- Primary implementation reference for debtor and creditor reporting: [`DEBTOR_CREDITOR_REPORTING_SPEC.md`](./DEBTOR_CREDITOR_REPORTING_SPEC.md)

## Current Product Direction

- Core system areas:
  - stock and product management
  - debtors and creditors tracking/automation
  - invoices, GRVs, and sales orders
- First functional module to define: stock/product management
- Do not start with app scaffolding or feature coding until the relevant module spec is decision-complete

## Agreed Sales Document Context

- Customers are company-scoped debtor masters with contact details, billing/delivery addresses, VAT number, default P1-P5 tier, editable opening balance, and active/inactive lifecycle
- Customer outstanding balance is opening balance plus issued Invoice inclusive totals; payments, credit notes, payment terms, and credit limits are deferred
- Sales Orders are editable quotes with a required customer reference; they do not reserve or move stock
- Customer price tiers prefill Sales Order lines and authorised per-line inclusive price overrides are retained as document snapshots
- Sales Orders have no expiry, cancellation, or manual deletion workflow
- Confirming a Sales Order atomically creates a final Invoice, updates stock and sales summaries, increases customer balance, and deletes the source Sales Order
- Invoices are created only by conversion and are immutable: no standalone creation, editing, voiding, or deletion in v1
- A shared per-company document sequence uses `SO-` and `INV-` prefixes
- Invoice prices record last-sale data but never change live SKU P1-P5 values
- Sales Order and Invoice PDFs should follow the supplied approved legacy layouts
- Sales Order and Invoice PDF generation is complete; both documents support A4 preview and download
- Company document profile, bank details, warehouse code, and Shop-to-Shop QR content are company-level constants copied from the approved layouts
- Customer document fields belong on the customer profile alongside contact, billing, and delivery details; comparable supplier-profile fields should be added where missing
- Sales representative, terms, line box counts, total weight, discount, and signature details must be supported where the approved layouts require them
- Document discounts are entered VAT-exclusive; VAT and inclusive totals are calculated after the discount
- Sales representative defaults to the signed-in user but is editable on the Sales Order; warehouse code defaults to the company-layout constant `01`
- Sales line box count defaults to ordered quantity but is editable; line weight starts at zero until richer SKU weight maintenance is added
- Invoice signatures remain printable blank signature lines in v1
- Sales Order and Invoice records must snapshot the customer and document fields used when the document is created or issued

## Agreed Debtor And Creditor Context

- Customers and Suppliers are company-scoped trading profiles with financial reporting and payment activity
- Both profiles retain legal/trading, contact, VAT, address, status, note, and dated opening-balance data
- Customer debtor balances derive from opening balances, issued Invoices, and active customer payments
- Supplier creditor balances derive from opening balances, posted GRVs, and active supplier payouts
- Payments are VAT-neutral settlement records; they may remain on account or be allocated across invoices (customers) and posted GRVs (suppliers), but allocations may never exceed either the payment or document balance
- Voiding a payment reverses its settlement effect and preserves its allocation history; payments are never deleted
- Credit notes are immutable, invoice-linked customer documents; they may be partial, reduce the invoice/customer balance, and may return the credited SKU quantities to stock
- Exclusive and inclusive reporting is available; payment amounts are mirrored in both operational balance views
- Financials and activity appear inside Customer and Supplier detail tabs with lifetime, calendar-month, calendar-year, and custom date reporting
- Completed customer orders are reported from issued Invoices; converted Sales Orders remain deleted as agreed
- All signed-in users can view financial activity and create or void payments; profile and document maintenance permissions remain unchanged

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
- Stock master should fill the desktop page width with item detail shown beneath the table
- The stock page itself should not scroll; the stock table card and item-detail card may scroll internally when needed
- The stock workbench should not use a large page header or hero section; company and session controls should be compact inside the workspace
- The stock workbench should not show a dedicated top company/session card above the filters and stock panels
- Stock maintenance actions should use popup/modal forms instead of an inline editor area
- Parent-item creation should include the same SKU maintenance fields needed to create the first SKU in one flow
- Simplified size packaging entry should use:
  - quantity text such as `12x100` or `15`
  - a `UoM` dropdown
  - a unit price field
- Parent items should store reusable SKU defaults so future SKU creation auto-populates:
  - supplier reference
  - size and quantity data
  - costs
  - prices
- The stock master grid should visibly include `P1` through `P5` inclusive and exclusive values
- Stock master descriptions should prepend the parent item name for variant rows instead of showing parent item as a separate stock-master column
- The stock master table should support horizontal scrolling so columns remain readable instead of compressing
- The horizontal scroll interaction should be available directly inside the stock master panel area
- The stock master table should remain the main visual focus of the page
- Search, filters, company switching, and stock actions should be compressed into a compact nav bar directly above the stock master
- The item-detail panel should stay hidden until a stock row is selected
- When opened, the item-detail panel should occupy the lower half of the screen beneath the stock master
- The item-detail panel should support closing so the stock master returns to the full-height focus state
- The stock workspace should use the full desktop width instead of a narrow left-aligned content area
- The stock workbench should not show a company selector or company switch action inside the stock screen
- The stock create actions for department, parent item, and SKU should live inside the stock master card header
- The item-detail panel should remain fully visible within the viewport when opened and scroll internally if needed

## Data And Platform Direction

- Desktop app with shared central data access
- Multi-user system
- Multi-company system
- Backend access pattern: `desktop app -> backend API -> MongoDB Atlas`
- Backend hosting direction: shared hosted API for Electron desktop installs
- Company isolation direction: one database per company
- Permissions direction for v1: basic roles
- Performance direction: MongoDB indexes are initialized once per warm API runtime; authenticated requests retain session-revocation validation without rebuilding the full user/company view; desktop reference data uses a short cache window and invalidates after mutations
- Production API deployment: the Vercel `api/v1/index.ts` function is explicitly pinned to the Mumbai region (`bom1`) in `vercel.json`; verify the deployed function region after every region-related release
- Release direction: Windows releases are versioned NSIS installers built in CI, published with their checksums and update metadata; installed desktop apps check the release feed and offer a verified update without requiring a manual reinstall
- Operational safeguards: production changes require an audit record, repeatable backup/restore evidence, protected API request limits, and automated regression coverage before release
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
- Phase 5 delivery highlights:
  - setup status and first-run bootstrap flows now exist on the shared backend
  - the desktop app can initialize the first company and first admin account before sign-in
  - company bootstrap follows the one-database-per-company tenant model
  - demo seed behavior is now opt-in instead of the default startup path
  - fresh systems now open into a setup flow rather than relying on seeded demo users
- Phase 6 delivery highlights:
  - stock quantity and history summary now derive from shared stock movement logic
  - future invoice issue and GRV receipt integration points now exist in the stock service and API
- Phase 7 delivery highlights:
  - stock-specific permission bundles now exist for `admin`, `stock_manager`, and `standard_user`
  - desktop and API stock actions are aligned to those permission rules
  - role, session, tenant, and stock hardening coverage is now part of the automated suite
- Phase 8 delivery highlights:
  - pilot demo seeding now creates a richer stock catalog across multiple departments and companies
  - stock pilot-readiness documentation now exists alongside the stock spec and roadmap
  - desktop auth permission checks now tolerate mixed older session payloads safely
- Phase 1 selected stack:
  - desktop: Electron + React + TypeScript + Vite
  - UI system: Carbon-inspired UI using `@carbon/react`
  - backend API: Node.js + Fastify + TypeScript
  - shared validation/contracts: Zod
  - database access: official MongoDB Node.js driver on MongoDB Atlas
  - packaging/deployment: `electron-builder` desktop installs and Vercel-hosted backend deployment

## Agreed GRV V1 Context

- GRVs are immediately posted receipts; there is no draft or approval state
- Each GRV is company-scoped and receives a sequential `GRV-000001` style number
- GRVs require a supplier and a supplier invoice or delivery-reference number
- Suppliers are managed in a dedicated Suppliers workspace with a unique code and name only
- A saved GRV updates on-hand quantity, purchase history, and SKU last cost
- Received costs support both VAT-exclusive and VAT-inclusive entry at fixed 15% VAT
- GRV line price changes are optional P1 to P5 inclusive-price updates with derived exclusive prices
- Price updates are preserved as effective-dated history and recalculate when a GRV is edited or voided
- GRVs can be edited or voided; voiding keeps the record and reverses its stock and price effects
- GRV v1 has no creditor balance, payment terms, or accounting journals
- GRV records must now support desktop PDF preview and download using the approved GRV layout at `C:\\Users\\akhta\\Downloads\\GRV.pdf`
- GRV PDF generation is complete: A4 preview/download uses stored receipt snapshots, displays voided status, and paginates long receipts
- Admins and stock managers can manage Suppliers and GRVs; standard users cannot access those workspaces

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
- Phase 5 implementation: [`PHASE_5_IMPLEMENTATION.md`](./PHASE_5_IMPLEMENTATION.md)
- Pilot readiness: [`PILOT_READINESS.md`](./PILOT_READINESS.md)
- Phase 6 to 8 roadmap: [`PHASE_6_TO_8_ROADMAP.md`](./PHASE_6_TO_8_ROADMAP.md)
- Sales Order and Invoice spec: [`SALES_ORDER_INVOICE_SPEC.md`](./SALES_ORDER_INVOICE_SPEC.md)
- GRV module spec: [`GRV_MODULE_SPEC.md`](./GRV_MODULE_SPEC.md)
- Production API alias: `https://yabil-api.vercel.app/api/v1`

## Near-Term Build Order

1. Sales orders: customer quotes and conversion-ready order records
2. Invoices: confirmed sales-order issue, stock reduction, and debtor integration
