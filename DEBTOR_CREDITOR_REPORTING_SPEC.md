# Debtor And Creditor Reporting Specification

## Purpose

Extend Customer debtors and Supplier creditors into complete trading profiles with payment activity and per-entity financial reporting. This delivery is operational reporting only; it does not create accounting journals or payment allocations.

## Trading Profiles

- Customers and Suppliers store a code, legal name, optional trading name, contact name, phone, email, VAT number, physical address, billing or remittance address, note, active or inactive status, and dated opening balance.
- Customer delivery address and default price tier remain Customer-only fields.
- Opening balances are entered inclusive of VAT, derive exclusive values at the fixed 15% rate, and have a required effective date.

## Payments And Balances

- Customer payments are receipts. Supplier payments are payouts. Both are company-scoped, unallocated records with payment date, amount, method, reference, note, creator, status, and void audit fields.
- A payment is active when posted. Voiding retains the record, stores the void reason, user, and time, and removes its balance effect.
- Customer balance: opening balance plus issued Invoice totals less active payments.
- Supplier balance: opening balance plus posted, non-voided GRV totals less active payouts.
- Inclusive and exclusive balance views are available. Payments are VAT-neutral and the entered amount is mirrored in both operational views.

## Reporting

- Customer and Supplier detail views contain Financials and Activity tabs.
- Summary cards report outstanding inclusive/exclusive values, lifetime document value, lifetime payments or payouts, VAT, and document counts.
- Reporting supports lifetime, the current calendar month, the current calendar year, and a custom inclusive date range.
- Activity lists opening balances, documents, payments, and payment voids chronologically with references and values.
- Customer completed-order totals use issued Invoices. Supplier purchase totals use active GRVs.

## Access And Scope

- Existing admin and stock-manager permissions continue to control profile and source-document maintenance.
- Every signed-in role can read financial summaries and activity and create or void payments.
- Payment allocation, credit notes, refunds, statements, bank reconciliation, creditor/debtor journals, and external accounting integrations are out of scope.
