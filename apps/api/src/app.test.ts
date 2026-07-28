import { beforeEach, describe, expect, it } from "vitest";

import { createInMemoryStockRepositoryBundle } from "./adapters/in-memory-stock-repositories.js";
import { createInMemoryPlatformRepositoryBundle } from "./adapters/in-memory-platform-repositories.js";
import { buildServer } from "./app.js";
import { PlatformSetupService } from "./platform-setup-service.js";
import { createTestAuthService } from "./test-auth-service.js";

describe("stock API", () => {
  const setupService = new PlatformSetupService(createInMemoryPlatformRepositoryBundle());
  let server = buildServer({
    allowLegacyContextHeaders: true,
    allowedOrigins: [],
    authService: createTestAuthService(),
    repositories: createInMemoryStockRepositoryBundle(),
    setupService
  });

  beforeEach(async () => {
    await server.close();
    server = buildServer({
      allowLegacyContextHeaders: true,
      allowedOrigins: [],
      authService: createTestAuthService(),
      repositories: createInMemoryStockRepositoryBundle(),
      setupService: new PlatformSetupService(createInMemoryPlatformRepositoryBundle())
    });
  });

  it("adds baseline security headers to public responses", async () => {
    const response = await server.inject({ method: "GET", url: "/health" });
    expect(response.statusCode).toBe(200);
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-frame-options"]).toBe("SAMEORIGIN");
  });

  it("rejects mutating routes for standard users", async () => {
    const response = await server.inject({
      headers: {
        "x-company-id": "company-a",
        "x-user-role": "standard_user"
      },
      method: "POST",
      payload: {
        code: "BEV",
        name: "Beverages"
      },
      url: "/api/v1/departments"
    });

    expect(response.statusCode).toBe(403);
  });

  it("rejects stock movement routes for standard users", async () => {
    const response = await server.inject({
      headers: {
        "x-company-id": "company-a",
        "x-user-role": "standard_user"
      },
      method: "POST",
      payload: {
        occurredAt: "2026-07-01T08:00:00.000Z",
        quantity: 1,
        unitCost: 8
      },
      url: "/api/v1/stock-skus/sku-1/grv-receipt"
    });

    expect(response.statusCode).toBe(403);
  });

  it("supports an admin stock setup flow", async () => {
    const headers = {
      "x-company-id": "company-a",
      "x-user-role": "admin"
    };

    const departmentResponse = await server.inject({
      headers,
      method: "POST",
      payload: {
        code: "BEV",
        name: "Beverages"
      },
      url: "/api/v1/departments"
    });

    expect(departmentResponse.statusCode).toBe(200);
    const department = departmentResponse.json();

    const parentItemResponse = await server.inject({
      headers,
      method: "POST",
      payload: {
        departmentId: department.id,
        itemName: "Cola"
      },
      url: "/api/v1/parent-items"
    });

    expect(parentItemResponse.statusCode).toBe(200);
    const parentItem = parentItemResponse.json();

    const skuResponse = await server.inject({
      headers,
      method: "POST",
      payload: {
        barcode: "600100000010",
        description: "Cola Strawberry 12x100ml",
        lastCost: 8.5,
        packaging: {
          baseUom: "ml",
          conversionFactor: 1200,
          packLabel: "12x100ml"
        },
        parentItemId: parentItem.id,
        pricesIncl: {
          p1: 10,
          p2: 11,
          p3: 12,
          p4: 13,
          p5: 14
        },
        stockCode: "COLA-STR-12X100",
        supplierReference: "SUP-1",
        variantAttributes: [
          { name: "flavour", value: "Strawberry" }
        ]
      },
      url: "/api/v1/stock-skus"
    });

    expect(skuResponse.statusCode).toBe(200);
    const sku = skuResponse.json();
    expect(sku.prices.p1.excl).toBe(8.7);

    const openingBalanceResponse = await server.inject({
      headers,
      method: "POST",
      payload: {
        occurredAt: "2026-06-29T09:00:00.000Z",
        quantity: 5,
        unitCost: 8.5
      },
      url: `/api/v1/stock-skus/${sku.id}/opening-balance`
    });

    expect(openingBalanceResponse.statusCode).toBe(200);
    expect(openingBalanceResponse.json().currentOnHand).toBe(5);

    const listResponse = await server.inject({
      headers,
      method: "GET",
      url: "/api/v1/stock-skus?sortBy=stockCode&status=active"
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toHaveLength(1);
    expect(listResponse.json()[0].currentOnHand).toBe(5);

    const historyResponse = await server.inject({
      headers,
      method: "GET",
      url: `/api/v1/stock-skus/${sku.id}/history-summary`
    });

    expect(historyResponse.statusCode).toBe(200);
    expect(historyResponse.json().currentOnHand).toBe(5);

    const grvResponse = await server.inject({
      headers,
      method: "POST",
      payload: {
        occurredAt: "2026-06-30T11:00:00.000Z",
        quantity: 3,
        referenceId: "grv-1",
        referenceNumber: "GRV-1",
        unitCost: 9
      },
      url: `/api/v1/stock-skus/${sku.id}/grv-receipt`
    });

    expect(grvResponse.statusCode).toBe(200);
    expect(grvResponse.json().currentOnHand).toBe(8);
    expect(grvResponse.json().firstPurchasedAt).toBe("2026-06-30T11:00:00.000Z");

    const issueResponse = await server.inject({
      headers,
      method: "POST",
      payload: {
        occurredAt: "2026-07-01T08:30:00.000Z",
        quantity: 2,
        referenceId: "inv-1",
        referenceNumber: "INV-1"
      },
      url: `/api/v1/stock-skus/${sku.id}/invoice-issue`
    });

    expect(issueResponse.statusCode).toBe(200);
    expect(issueResponse.json().currentOnHand).toBe(6);
    expect(issueResponse.json().firstSoldAt).toBe("2026-07-01T08:30:00.000Z");

    const updatedHistoryResponse = await server.inject({
      headers,
      method: "GET",
      url: `/api/v1/stock-skus/${sku.id}/history-summary`
    });

    expect(updatedHistoryResponse.statusCode).toBe(200);
    expect(updatedHistoryResponse.json()).toMatchObject({
      currentOnHand: 6,
      firstPurchasedAt: "2026-06-30T11:00:00.000Z",
      firstSoldAt: "2026-07-01T08:30:00.000Z",
      lastPurchasedAt: "2026-06-30T11:00:00.000Z",
      lastSoldAt: "2026-07-01T08:30:00.000Z"
    });
  });

  it("posts, prices, and voids a GRV through the document API", async () => {
    const headers = { "x-company-id": "company-a", "x-user-role": "admin" };
    const department = (await server.inject({ headers, method: "POST", url: "/api/v1/departments", payload: { code: "GRV", name: "GRV test" } })).json();
    const parent = (await server.inject({ headers, method: "POST", url: "/api/v1/parent-items", payload: { departmentId: department.id, itemName: "Receipt item" } })).json();
    const sku = (await server.inject({
      headers,
      method: "POST",
      url: "/api/v1/stock-skus",
      payload: {
        barcode: "600100000099", description: "Receipt item 12x100ml", lastCost: 8,
        packaging: { baseUom: "ml", conversionFactor: 1200, packLabel: "12x100ml" },
        parentItemId: parent.id, pricesIncl: { p1: 10, p2: 11, p3: 12, p4: 13, p5: 14 },
        stockCode: "RCPT-12X100", supplierReference: null, variantAttributes: []
      }
    })).json();
    const supplier = (await server.inject({ headers, method: "POST", url: "/api/v1/suppliers", payload: { code: "SUP-01", name: "Receipt Supplier" } })).json();

    const grvResponse = await server.inject({
      headers,
      method: "POST",
      url: "/api/v1/grvs",
      payload: {
        receivedAt: "2026-07-22T08:00:00.000Z",
        supplierId: supplier.id,
        supplierReference: "DEL-1001",
        lines: [{ skuId: sku.id, quantity: 3, unitCostIncl: 11.5, priceUpdatesIncl: { p1: 13 } }]
      }
    });
    expect(grvResponse.statusCode).toBe(200);
    expect(grvResponse.json()).toMatchObject({ grvNumber: "GRV-000001", subtotalExcl: 30, totalIncl: 34.5 });
    expect((await server.inject({ headers, method: "GET", url: `/api/v1/suppliers/${supplier.id}/financials` })).json()).toMatchObject({ lifetime: { documentCount: 1, documentTotalIncl: 34.5, outstandingIncl: 34.5 } });

    const postedSku = await server.inject({ headers, method: "GET", url: `/api/v1/stock-skus/${sku.id}` });
    expect(postedSku.json()).toMatchObject({ quantityOnHand: 3, lastCost: 10, prices: { p1: { incl: 13, excl: 11.3 } } });

    const voidResponse = await server.inject({ headers, method: "POST", url: `/api/v1/grvs/${grvResponse.json().id}/void` });
    expect(voidResponse.statusCode).toBe(200);
    const voidedSku = await server.inject({ headers, method: "GET", url: `/api/v1/stock-skus/${sku.id}` });
    expect(voidedSku.json()).toMatchObject({ quantityOnHand: 0, prices: { p1: { incl: 10, excl: 8.7 } } });
    expect((await server.inject({ headers, method: "GET", url: `/api/v1/suppliers/${supplier.id}/financials` })).json()).toMatchObject({ lifetime: { documentCount: 0, outstandingIncl: 0 } });
  });

  it("converts a Sales Order into an immutable Invoice with stock and debtor effects", async () => {
    const headers = { "x-company-id": "company-sales", "x-user-role": "admin" };
    const department = (await server.inject({ headers, method: "POST", url: "/api/v1/departments", payload: { code: "SAL", name: "Sales" } })).json();
    const parent = (await server.inject({ headers, method: "POST", url: "/api/v1/parent-items", payload: { departmentId: department.id, itemName: "Sale item" } })).json();
    const sku = (await server.inject({ headers, method: "POST", url: "/api/v1/stock-skus", payload: {
      barcode: "600100000088", description: "Sale item 12x100ml", lastCost: 8,
      packaging: { baseUom: "ml", conversionFactor: 1200, packLabel: "12x100ml" }, parentItemId: parent.id,
      pricesIncl: { p1: 10, p2: 11, p3: 12, p4: 13, p5: 14 }, stockCode: "SALE-12X100", supplierReference: null, variantAttributes: []
    } })).json();
    await server.inject({ headers, method: "POST", url: `/api/v1/stock-skus/${sku.id}/opening-balance`, payload: { occurredAt: "2026-07-01T08:00:00.000Z", quantity: 5, unitCost: 8 } });
    const customer = (await server.inject({ headers, method: "POST", url: "/api/v1/customers", payload: {
      billingAddress: "1 Main Road", code: "CUST-01", contactName: "Sam", defaultPriceTier: "p2", deliveryAddress: "1 Main Road", email: null, name: "Sales Customer", openingBalance: 100, phone: null, vatNumber: null
    } })).json();
    const orderResponse = await server.inject({ headers, method: "POST", url: "/api/v1/sales-orders", payload: {
      customerId: customer.id, customerReference: "PO-101", discountExcl: 1.74, orderDate: "2026-07-22T08:00:00.000Z", preparedBy: "Admin", salesRepresentative: "Rep A", lines: [{ boxCount: 3, skuId: sku.id, quantity: 2, unitPriceIncl: 12.5, weightKg: 10 }]
    } });
    expect(orderResponse.statusCode).toBe(200);
    expect(orderResponse.json()).toMatchObject({ discountExcl: 1.74, preparedBy: "Admin", salesOrderNumber: "SO-000001", salesRepresentative: "Rep A", subtotalExcl: 20, totalBoxes: 3, totalIncl: 23, totalWeightKg: 10, vatAmount: 3 });
    const invoiceResponse = await server.inject({ headers, method: "POST", url: `/api/v1/sales-orders/${orderResponse.json().id}/confirm` });
    expect(invoiceResponse.statusCode).toBe(200);
    expect(invoiceResponse.json()).toMatchObject({ discountExcl: 1.74, invoiceNumber: "INV-000002", sourceSalesOrderNumber: "SO-000001", totalIncl: 23 });
    expect((await server.inject({ headers, method: "GET", url: "/api/v1/sales-orders" })).json()).toHaveLength(0);
    expect((await server.inject({ headers, method: "GET", url: `/api/v1/stock-skus/${sku.id}` })).json()).toMatchObject({ quantityOnHand: 3, lastSalePriceIncl: 12.5, lastSalePriceExcl: 10.87 });
    expect((await server.inject({ headers, method: "GET", url: "/api/v1/customers" })).json()[0]).toMatchObject({ outstandingBalance: 123 });

    const creditNoteResponse = await server.inject({ headers, method: "POST", url: `/api/v1/invoices/${invoiceResponse.json().id}/credit-notes`, payload: {
      issuedAt: "2026-07-23T08:00:00.000Z", lines: [{ quantity: 1, restock: true, salesLineId: invoiceResponse.json().lines[0].id }], note: "Returned by customer"
    } });
    expect(creditNoteResponse.statusCode).toBe(200);
    expect(creditNoteResponse.json()).toMatchObject({ creditNoteNumber: "CN-000003", invoiceId: invoiceResponse.json().id });
    expect((await server.inject({ headers, method: "GET", url: `/api/v1/stock-skus/${sku.id}` })).json()).toMatchObject({ quantityOnHand: 4 });

    const settlement = await server.inject({ headers, method: "GET", url: `/api/v1/customers/${customer.id}/settlement-documents` });
    expect(settlement.statusCode).toBe(200);
    expect(settlement.json()[0]).toMatchObject({ documentId: invoiceResponse.json().id, creditAmount: expect.any(Number) });
    const paymentResponse = await server.inject({ headers, method: "POST", url: `/api/v1/customers/${customer.id}/payments`, payload: {
      amount: 5, allocations: [{ amount: 5, documentId: invoiceResponse.json().id, documentNumber: invoiceResponse.json().invoiceNumber, documentType: "invoice" }], method: "cash", occurredAt: "2026-07-23T09:00:00.000Z", reference: "REC-ALLOC-001"
    } });
    expect(paymentResponse.statusCode).toBe(200);
    expect(paymentResponse.json()).toMatchObject({ allocations: [{ amount: 5, documentId: invoiceResponse.json().id }] });
    const overAllocation = await server.inject({ headers, method: "PUT", url: `/api/v1/customers/${customer.id}/payments/${paymentResponse.json().id}/allocations`, payload: {
      allocations: [{ amount: 1000, documentId: invoiceResponse.json().id, documentNumber: invoiceResponse.json().invoiceNumber, documentType: "invoice" }]
    } });
    expect(overAllocation.statusCode).toBe(400);
    expect((await server.inject({ headers, method: "GET", url: "/api/v1/reports/operational" })).json()).toMatchObject({ sales: { invoiceCount: 1, creditNoteTotalIncl: expect.any(Number), netSalesIncl: expect.any(Number) }, stock: { skuCount: 1, unitsOnHand: 4 } });
    expect((await server.inject({ headers, method: "GET", url: "/api/v1/audit-log" })).json()).toEqual(expect.arrayContaining([expect.objectContaining({ action: "POST", requestPath: `/api/v1/invoices/${invoiceResponse.json().id}/credit-notes` })]));
  });

  it("keeps a Sales Order when conversion would issue more stock than available", async () => {
    const headers = { "x-company-id": "company-short", "x-user-role": "admin" };
    const department = (await server.inject({ headers, method: "POST", url: "/api/v1/departments", payload: { code: "SHT", name: "Short stock" } })).json();
    const parent = (await server.inject({ headers, method: "POST", url: "/api/v1/parent-items", payload: { departmentId: department.id, itemName: "Short item" } })).json();
    const sku = (await server.inject({ headers, method: "POST", url: "/api/v1/stock-skus", payload: { barcode: "600100000077", description: "Short item", lastCost: 1, packaging: { baseUom: "ea", conversionFactor: 1, packLabel: "1" }, parentItemId: parent.id, pricesIncl: { p1: 2, p2: 2, p3: 2, p4: 2, p5: 2 }, stockCode: "SHORT-1", supplierReference: null, variantAttributes: [] } })).json();
    const customer = (await server.inject({ headers, method: "POST", url: "/api/v1/customers", payload: { billingAddress: null, code: "CUST-02", contactName: null, defaultPriceTier: "p1", deliveryAddress: null, email: null, name: "Short Customer", openingBalance: 0, phone: null, vatNumber: null } })).json();
    const order = (await server.inject({ headers, method: "POST", url: "/api/v1/sales-orders", payload: { customerId: customer.id, customerReference: "PO-102", orderDate: "2026-07-22T08:00:00.000Z", lines: [{ skuId: sku.id, quantity: 1 }] } })).json();
    const response = await server.inject({ headers, method: "POST", url: `/api/v1/sales-orders/${order.id}/confirm` });
    expect(response.statusCode).toBe(400);
    expect((await server.inject({ headers, method: "GET", url: "/api/v1/sales-orders" })).json()).toHaveLength(1);
    expect((await server.inject({ headers, method: "GET", url: "/api/v1/invoices" })).json()).toHaveLength(0);
  });

  it("derives customer financials from dated opening balances and audited payments", async () => {
    const adminHeaders = { "x-company-id": "company-accounts", "x-user-role": "admin" };
    const standardHeaders = { "x-company-id": "company-accounts", "x-user-role": "standard_user" };
    const customerResponse = await server.inject({ headers: adminHeaders, method: "POST", url: "/api/v1/customers", payload: {
      billingAddress: null, code: "CRED-01", contactName: null, defaultPriceTier: "p1", deliveryAddress: null,
      email: null, name: "Credit Customer", openingBalance: 115, openingBalanceAt: "2026-01-01T00:00:00.000Z", phone: null, vatNumber: null
    } });
    expect(customerResponse.statusCode).toBe(200);
    const customer = customerResponse.json();

    const reportBeforePayment = await server.inject({ headers: standardHeaders, method: "GET", url: `/api/v1/customers/${customer.id}/financials?from=2026-01-01T00%3A00%3A00.000Z&to=2026-01-31T23%3A59%3A59.999Z` });
    expect(reportBeforePayment.statusCode).toBe(200);
    expect(reportBeforePayment.json()).toMatchObject({ lifetime: { outstandingIncl: 115, outstandingExcl: 100 }, period: { documentCount: 0 } });
    expect((await server.inject({ headers: standardHeaders, method: "POST", url: "/api/v1/customers", payload: {} })).statusCode).toBe(403);

    const paymentResponse = await server.inject({ headers: standardHeaders, method: "POST", url: `/api/v1/customers/${customer.id}/payments`, payload: {
      amount: 15, method: "bank_transfer", note: "Settlement", occurredAt: "2026-01-15T09:00:00.000Z", reference: "REC-001"
    } });
    expect(paymentResponse.statusCode).toBe(200);
    const payment = paymentResponse.json();
    const reportAfterPayment = await server.inject({ headers: standardHeaders, method: "GET", url: `/api/v1/customers/${customer.id}/financials` });
    expect(reportAfterPayment.json()).toMatchObject({ lifetime: { outstandingIncl: 100, outstandingExcl: 85, paymentCount: 1, paymentTotal: 15 } });

    const voidResponse = await server.inject({ headers: standardHeaders, method: "POST", url: `/api/v1/customers/${customer.id}/payments/${payment.id}/void`, payload: { reason: "Captured against the wrong account" } });
    expect(voidResponse.statusCode).toBe(200);
    const restored = await server.inject({ headers: standardHeaders, method: "GET", url: `/api/v1/customers/${customer.id}/financials` });
    expect(restored.json()).toMatchObject({ lifetime: { outstandingIncl: 115, outstandingExcl: 100, paymentCount: 0, paymentTotal: 0 } });
    expect(restored.json().activity.some((entry: { type: string }) => entry.type === "payment_void")).toBe(true);
  });

  it("keeps supplier reporting and payments isolated by company", async () => {
    const companyA = { "x-company-id": "company-supplier-a", "x-user-role": "admin" };
    const companyB = { "x-company-id": "company-supplier-b", "x-user-role": "admin" };
    const supplier = (await server.inject({ headers: companyA, method: "POST", url: "/api/v1/suppliers", payload: { code: "SUP-LEDGER", name: "Ledger Supplier", openingBalance: 230, openingBalanceAt: "2026-02-01T00:00:00.000Z" } })).json();
    expect((await server.inject({ headers: companyA, method: "POST", url: `/api/v1/suppliers/${supplier.id}/payments`, payload: { amount: 30, method: "cash", occurredAt: "2026-02-02T08:00:00.000Z", reference: "PAY-001" } })).statusCode).toBe(200);
    const report = await server.inject({ headers: companyA, method: "GET", url: `/api/v1/suppliers/${supplier.id}/financials` });
    expect(report.json()).toMatchObject({ lifetime: { outstandingIncl: 200, outstandingExcl: 170, paymentTotal: 30 } });
    expect((await server.inject({ headers: companyA, method: "PATCH", url: `/api/v1/suppliers/${supplier.id}`, payload: { openingBalance: 345 } })).json()).toMatchObject({ outstandingBalance: 315, outstandingBalanceExcl: 270 });
    expect((await server.inject({ headers: companyB, method: "GET", url: `/api/v1/suppliers/${supplier.id}/financials` })).statusCode).toBe(404);
  });
});
