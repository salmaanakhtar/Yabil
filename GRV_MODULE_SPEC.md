# GRV Module Specification

## Purpose

GRVs record goods received from a supplier. Saving a GRV posts it immediately: it increases stock, updates purchase history and SKU last cost, and can apply optional P1 to P5 selling-price updates.

## Scope

- Company-scoped supplier master with unique supplier code and name.
- Posted and voided GRV records with editable active records.
- SKU receipt lines, VAT-exclusive and VAT-inclusive costs, and P1 to P5 price updates.
- Stock and price-effect reconciliation when GRVs are created, edited, or voided.
- Supplier and GRV desktop workspaces with admin and stock-manager access.
- A4 GRV PDF preview and download using the approved accounting-document layout.

## Rules

- GRV numbers are automatic and sequential per company: `GRV-000001`.
- Supplier and supplier invoice/delivery reference are required.
- Received quantity must be greater than zero and refers to the SKU stock unit.
- VAT is fixed at 15%. Entering a cost inclusive or exclusive of VAT calculates the other value.
- P1 to P5 changes are optional and entered inclusive of VAT; exclusive prices are derived.
- Saving posts immediately. Editing reconciles the stock difference atomically. Voiding retains the record and reverses its stock and price effects.
- A reconciliation that would reduce stock below zero is rejected.
- Current price data is derived from the latest active price event by effective GRV date, then creation time.
- Creditor balances and unallocated supplier payouts are provided by the debtor/creditor reporting module. Payment allocation and journals remain out of scope.

## Document Shape

The header stores GRV number, supplier, supplier reference, received date/time, note, status, and totals. Each line stores the SKU identity and display snapshot, quantity, exclusive/inclusive unit costs, VAT rate, totals, and any price-tier updates. Stored line data is retained for future PDF rendering.

## PDF Output

- A GRV detail view provides PDF preview and download for both posted and voided records.
- The PDF follows the approved A4 Goods Received layout: company masthead, supplier and delivery panels, receipt metadata, line grid, note area, total quantity, and exclusive/VAT/inclusive totals.
- Company name comes from the active company session. Supplier code/name and receipt values come from the stored GRV and supplier data; unavailable address, VAT-registration, delivery-method, and account fields are left blank rather than invented.
- The document labels a voided record clearly as `VOIDED` while retaining its original snapshots and totals.
- Long receipts paginate with a repeated masthead, line-grid heading, totals on the final page, and page numbering.

## Access

- `admin` and `stock_manager`: manage suppliers; create, edit, view, and void GRVs.
- `standard_user`: no Supplier or GRV workspace access.

## Later Work

Sales Orders and Invoices are separate feature deliveries.
