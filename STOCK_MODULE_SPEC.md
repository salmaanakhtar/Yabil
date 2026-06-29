# Stock Module Specification

## Summary

This document defines the first functional module for `Yabil`: stock and product management. It is intended to be implementation-ready product guidance for a desktop Sage-style accounting and distribution system. The module must support sellable stock SKUs, packaging variations, inclusive pricing with automatic tax-exclusive calculation, opening balances, and stock master browsing.

This spec is planning output, not a coding task list. It should remove product ambiguity before application scaffolding and development begin.

## Product Goal

Provide a stock master and stock maintenance workflow that allows users to define products and their sellable SKU combinations in a way that fits wholesale and distribution operations, where variants, flavours, pack sizes, weights, and pricing tiers are common.

## V1 Scope

Included in v1:

- stock master list
- parent item and SKU structure
- SKU create, edit, view, and deactivate workflows
- department assignment
- primary supplier linkage
- barcode, stock code, and supplier reference capture
- packaging and conversion capture
- price tiers `P1-P5`
- inclusive-to-exclusive price calculation
- opening balance capture
- current on-hand display
- historical summary fields for first/last sold and first/last purchase

Explicitly out of scope for v1:

- full stock movement operations
- invoice capture workflow
- GRV capture workflow
- batch tracking
- expiry tracking
- serial-number tracking
- multiple warehouses
- bin locations
- advanced permissions

## Domain Language

### Parent Item

A parent item is the shared product identity above one or more sellable SKUs.

Use it for:

- common product grouping
- shared business identity
- logical grouping in maintenance workflows

It is not the stock row shown on the stock master page unless it only exists through child SKUs.

### SKU

A SKU is the sellable and stock-tracked record. Each SKU must appear as a separate row on the stock master page.

A SKU represents a unique combination of:

- parent item
- variant attribute values
- packaging / case-size definition

Examples:

- Cola, Strawberry, `12x100ml`
- Cola, Strawberry, `24x100ml`
- Cola, Original, `5kg`

### Variant Attributes

Variants must use a flexible attribute model rather than a single hard-coded flavour field.

Examples:

- flavour
- size
- pack type
- unit style

Each SKU stores the selected attribute/value pairs that define it.

### Packaging

Packaging must be stored in two forms:

- human-readable label, for example `12x100ml`, `12x12x100ml`, `5kg`
- structured conversion data for quantity logic and reporting

Minimum structured packaging fields:

- `packLabel`
- `baseUom`
- `conversionFactor`

Optional structured values may be stored when available, but the label must still be preserved exactly as entered for operator familiarity.

### Department

Department is selected from a managed company department list. It is not free text in v1.

### Supplier

Each SKU has one primary supplier in v1, plus a supplier reference value used for supplier-facing identification.

## Core Business Rules

### SKU Visibility

- Every sellable SKU is shown as its own row on stock master
- Parent items are not collapsed into a single stock row

### Pricing

- Prices are maintained in tiers `P1` through `P5`
- Users enter prices inclusive of VAT
- System automatically calculates exclusive prices
- VAT is fixed at `15%` in v1
- Exclusive prices are derived values and should not be manually edited

### Quantity

Quantity must support both:

- stock quantity at the SKU level
- normalized base-unit quantity derived from conversion data

The stock master quantity field should show the current on-hand quantity for that SKU.

### Opening Stock

- Starting stock is captured through an opening balance entry
- Users do not directly overwrite live quantity on the SKU record
- Opening balance should establish initial on-hand and initial cost basis

### Lifecycle

- SKUs are deactivated rather than deleted
- Historical records must remain intact for deactivated SKUs

### Warehouse Model

- v1 uses a single warehouse/company-wide stock balance
- No warehouse or bin split is required yet

### Tax

- v1 uses one fixed VAT rate: `15%`
- Per-item or per-tier tax variation is out of scope

## Stock Master Page

### Primary Purpose

Provide a browseable master list of all sellable SKUs with fast access to key stock and pricing information.

### Main Grid Columns

- department
- stock code
- barcode
- supplier reference
- description / item name
- quantity
- `P1 incl`
- `P1 excl`
- `P2 incl`
- `P2 excl`
- `P3 incl`
- `P3 excl`
- `P4 incl`
- `P4 excl`
- `P5 incl`
- `P5 excl`

### Expanded Detail Area

When a row is selected or expanded, show:

- first sold
- last sold
- first purchase
- last purchase
- current on hand

### Maintenance Flow

- Stock master is a list and browsing surface
- Create and edit actions open a dedicated detail form or detail panel
- Inline editing in the main grid is not part of v1

### Active Status Behavior

- Active SKUs appear in normal operational lists
- Deactivated SKUs should remain queryable for history and admin review
- The implementation may support filtering active vs inactive records

## Required Fields

### Parent Item Fields

- company ID
- parent item ID
- item name / base description
- department ID
- status

### SKU Fields

- company ID
- SKU ID
- parent item ID
- stock code
- barcode
- supplier ID
- supplier reference
- description / item name
- variant attributes
- pack label
- base UOM
- conversion factor
- quantity on hand
- base-unit quantity
- `P1 incl` through `P5 incl`
- `P1 excl` through `P5 excl`
- last cost
- status
- created at
- updated at

## Derived And Historical Fields

These values must be available for stock master detail display:

- `firstSoldAt`: earliest posted invoice date for the SKU
- `lastSoldAt`: latest posted invoice date for the SKU
- `firstPurchasedAt`: earliest posted GRV date for the SKU
- `lastPurchasedAt`: latest posted GRV date for the SKU
- `currentOnHand`: live current quantity for the SKU

If a SKU has no invoice or GRV history yet, the related dates should be empty.

## Integration Boundaries

The stock module owns stock definitions and current stock state, but later transaction modules must feed history into it.

Future module responsibilities:

- invoices will drive first/last sold dates and stock reduction
- GRVs will drive first/last purchase dates and stock increases

Until those modules exist:

- current on-hand starts from opening balance data
- sold/purchase history fields may remain empty

## Validation Rules

- stock code must be unique within a company
- barcode must be unique within a company
- department must come from the managed department list
- conversion factor must be greater than zero
- inclusive prices must not be negative
- exclusive prices are calculated by the system
- deactivated SKUs cannot be removed from historical reporting

## User And Access Assumptions

- v1 is multi-user
- v1 is multi-company
- company data is isolated by database
- v1 role direction is basic roles:
  - admin
  - standard user

Expected role behavior in v1:

- admin can create, edit, deactivate, and capture opening balances
- standard user can view stock master and item detail

## Suggested Search And Filtering Expectations

The stock master should be planned to support:

- search by stock code
- search by barcode
- search by description/item name
- filter by department
- filter by active/inactive status

Sorting should at least be possible by:

- stock code
- description
- department

## Acceptance Checklist

- A parent item can produce multiple sellable SKUs
- Each SKU appears as its own stock master row
- Each SKU can store its own barcode
- Packaging label and conversion data are both captured
- `P1-P5 incl` can be entered
- `P1-P5 excl` are auto-calculated from 15% VAT
- Opening balance creates initial on-hand quantity
- Stock master shows the required columns
- Expanded detail area shows the required history and on-hand fields
- Deactivating a SKU preserves history
- Single-warehouse assumptions are preserved

## Implementation Notes For Later

- Keep `DESIGN.md` as the UI design source of truth
- Keep `AGENTS.md` short and use it as project memory only
- Treat this file as the stock-module implementation reference until replaced by a newer approved spec
