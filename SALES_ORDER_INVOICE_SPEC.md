# Sales Order and Invoice Module v1

## Scope

Customers, Sales Order quotes, and final Invoices are company-scoped. Sales Orders do not affect stock. Confirming a Sales Order creates one Invoice, issues stock, updates sales summaries and debtor balance, then permanently deletes the quote.

## Customers

- Customers have unique code and name, contact details, billing and delivery addresses, VAT number, default P1-P5 price tier, editable opening balance, printable terms, and active/inactive status.
- The customer code is the printable account number. Printable terms support the document layouts only; credit limits, payment allocation, and debtor-payment processing remain out of scope.
- Outstanding balance and debtor reporting are now derived by the debtor/creditor reporting module from opening balances, issued Invoices, and active customer payments. Credit notes remain out of scope.
- Inactive customers remain visible historically but cannot be selected on new Sales Orders.

## Documents

- Each company uses one document sequence with separate prefixes, for example `SO-000001` and `INV-000002`.
- Sales Orders require a customer and customer reference, contain active-SKU lines, quantities, inclusive/exclusive VAT prices, totals, date, and optional note.
- Customer default price tier pre-fills each line. Per-line price overrides are allowed and saved as snapshots.
- Sales Orders remain editable and active until confirmation. There is no expiry, cancellation, or manual deletion workflow.
- Confirmation is atomic and rejects inactive entities or insufficient on-hand stock. The resulting Invoice retains source Sales Order number, customer reference, customer and address snapshots, and immutable line snapshots.
- Invoices are permanent and read-only in v1: no standalone creation, editing, voiding, or deletion.

## Approved Document Layout Requirements

- Sales Order and Invoice PDFs must follow the supplied legacy A4 layouts.
- The company document profile is company-scoped, constant in this delivery, and copied from the approved layouts: legal display name, address, telephone, email, VAT registration number, bank account name/bank/account number/branch, warehouse code, station label, and Shop-to-Shop QR artwork/content.
- Customer profiles must provide the printable account number, contact name, telephone, email, VAT number, billing address, delivery address, and terms. Supplier profiles currently only store code and name, so comparable contact and address fields must be added where they are required by supplier documents or workflows.
- Sales Order headers must retain document number, document date/time, agent or sales representative, customer reference, prepared-by user, station, and the static `NOT FOR DESPATCHING` footer.
- Invoice headers must retain document number/date, source order number/date, customer reference, sales representative, warehouse code, printable terms, Sold To and Deliver To snapshots, and customer VAT number.
- Line snapshots must support line number, stock code, description, unit or UoM, box count, quantity, inclusive unit price, exclusive amount, and inclusive line total.
- Document totals must support total quantity, item count, total weight, discount, subtotal, VAT, and inclusive total. Discounts are entered VAT-exclusive, reduce the exclusive subtotal, and then recalculate VAT and the inclusive total. The Invoice layout must also retain a printable name/signature area.
- Sales Order and Invoice records must snapshot all editable customer, header, line, and total fields used by the generated document so later profile changes cannot alter historical PDFs.

## Stock and Pricing

- Invoice issue reduces current on-hand and updates first/last sold summaries.
- Each issue records last-sale inclusive/exclusive price and date on the SKU.
- Invoice prices never modify the SKU's live P1-P5 price book.
- VAT remains fixed at 15%; entered inclusive prices calculate exclusive values automatically.

## Access and Output

- Admins and stock managers may manage Customers, Sales Orders, and Invoices. Standard users have no access.
- Sales Order and Invoice PDF generation is implemented: each record supports A4 preview and download using its stored snapshots and the approved layout constants.
