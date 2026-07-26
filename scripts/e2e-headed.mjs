import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";

import { _electron } from "playwright";

const root = path.resolve(import.meta.dirname, "..");
const apiUrl = "http://127.0.0.1:3000/api/v1/setup/status";
let api;
let electronApp;

try {
  await assertApiPortAvailable();
  api = startApi();
  await waitForApi();
  electronApp = await launchDesktop();
  const page = await electronApp.firstWindow();

  await signInAndSelectCompany(page);
  await verifyStockMaster(page);
  await verifySuppliersAndCreditorActivity(page);
  await verifyGrvs(page);
  await verifyCustomersAndDebtorActivity(page);
  await verifySalesOrdersAndInvoices(page);

  console.log("Headed Electron E2E passed: stock, suppliers/creditors, GRVs, customers/debtors, sales orders, and invoices.");
} finally {
  await electronApp?.close();
  await stopApi(api);
}

async function assertApiPortAvailable() {
  const probe = net.createServer();

  await new Promise((resolve, reject) => {
    probe.once("error", (error) => {
      reject(new Error(`Port 3000 must be free for the isolated headed E2E API: ${error.message}`));
    });
    probe.listen({ host: "127.0.0.1", port: 3000 }, resolve);
  });

  await new Promise((resolve) => probe.close(resolve));
}

function startApi() {
  return spawn(process.execPath, ["apps/api/dist/index.js"], {
    cwd: root,
    env: {
      ...process.env,
      MONGODB_URI: "",
      PORT: "3000",
      YABIL_SEED_DEMO_DATA: "true"
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
}

async function waitForApi() {
  const deadline = Date.now() + 30_000;

  while (Date.now() < deadline) {
    if (api.exitCode !== null) {
      throw new Error("The local E2E API exited before it became ready.");
    }

    try {
      const response = await fetch(apiUrl);
      if (response.ok) return;
    } catch {
      // The API is still starting.
    }

    await delay(250);
  }

  throw new Error("The local E2E API did not become ready within 30 seconds.");
}

async function launchDesktop() {
  const userData = await mkdtemp(path.join(os.tmpdir(), "yabil-e2e-"));

  return _electron.launch({
    args: [
      `--user-data-dir=${userData}`,
      path.join(root, "apps/desktop/dist-electron/main.js")
    ],
    cwd: path.join(root, "apps/desktop"),
    executablePath: path.join(root, "apps/desktop/node_modules/electron/dist/electron.exe")
  });
}

async function signInAndSelectCompany(page) {
  await page.getByRole("heading", { exact: true, name: "Sign In" }).waitFor();
  await page.locator("#login-username").fill("admin");
  await page.locator("#login-password").fill("Admin123!");
  await page.getByRole("button", { exact: true, name: "Sign In" }).click();
  await page.getByRole("heading", { exact: true, name: "Select Company" }).waitFor();
  await page.getByRole("button", { exact: true, name: "Open Company" }).click();
}

async function verifyStockMaster(page) {
  await page.getByRole("heading", { exact: true, name: "Stock master" }).waitFor();
  await page.locator("#stock-search").fill("COLA-STR-12X100");
  await page.getByText("COLA-STR-12X100", { exact: true }).waitFor();
  await page.getByText("COLA-STR-12X100", { exact: true }).click();
  await page.getByRole("heading", { exact: true, name: "Item detail" }).waitFor();
  await verifyDetailPanelScroll(page, ".stock-panel--detail");
}

async function verifySuppliersAndCreditorActivity(page) {
  await page.getByRole("button", { exact: true, name: "Suppliers" }).click();
  await page.getByRole("heading", { exact: true, name: "Suppliers" }).waitFor();
  await page.getByRole("button", { exact: true, name: "New supplier" }).click();
  await page.getByRole("heading", { exact: true, name: "New supplier" }).waitFor();
  await page.locator("#supplier-code").fill("E2E-SUP");
  await page.locator("#supplier-name").fill("E2E Supplier");
  await page.locator("#supplier-opening").fill("50");
  await page.getByRole("button", { exact: true, name: "Create supplier" }).click();
  await page.getByText("Supplier saved.", { exact: true }).waitFor();
  await page.locator("#supplier-search").fill("E2E-SUP");
  await page.getByRole("cell", { exact: true, name: "E2E Supplier" }).waitFor();
  await page.locator("#supplier-search").fill("");
  await page.getByRole("cell", { exact: true, name: "E2E Supplier" }).click();
  await page.locator(".document-workspace-layout--detail-open").waitFor();
  await page.getByRole("heading", { exact: true, name: "Financials and activity" }).waitFor();
  await verifyDetailPanelScroll(page, ".account-financials");
  await page.locator("#supplier-payment-amount").fill("10");
  await page.locator("#supplier-payment-reference").fill("E2E-SUP-PAY-001");
  await page.getByRole("button", { exact: true, name: "Record payment" }).click();
  await page.locator("#supplier-payment-reference").waitFor({ state: "visible" });
  await page.getByRole("tab", { exact: true, name: "Activity" }).click();
  await page.getByText("E2E-SUP-PAY-001", { exact: true }).waitFor();
}

async function verifyGrvs(page) {
  await page.getByRole("button", { exact: true, name: "GRVs" }).click();
  await page.getByRole("heading", { exact: true, name: "GRVs" }).waitFor();
  await page.getByRole("button", { exact: true, name: "New GRV" }).click();
  await page.getByRole("heading", { exact: true, name: "New GRV" }).waitFor();
  await page.locator("#grv-supplier").selectOption({ label: "E2E-SUP - E2E Supplier" });
  await page.locator("#grv-reference").fill("E2E-GRV-001");
  await page.locator("#grv-sku-0").selectOption({ label: "COLA-STR-12X100 - Cola Strawberry 12x100ml" });
  await page.locator("#grv-qty-0").fill("2");
  await page.locator("#grv-cost-0").fill("9");
  await page.getByRole("button", { exact: true, name: "Save and post GRV" }).click();
  await page.getByText("E2E-GRV-001", { exact: true }).waitFor();
  await page.locator("#grv-search").fill("E2E-GRV-001");
  await page.getByRole("cell", { exact: true, name: "E2E-GRV-001" }).waitFor();
  await page.locator("#grv-search").fill("");
  await page.getByRole("cell", { exact: true, name: "E2E-GRV-001" }).click();
  await page.locator(".document-workspace-layout--detail-open").waitFor();
  await verifyDetailPanelScroll(page, ".document-panel--detail");
  await page.getByRole("button", { exact: true, name: "Preview PDF" }).waitFor();
}

async function verifyCustomersAndDebtorActivity(page) {
  await page.getByRole("button", { exact: true, name: "Customers" }).click();
  await page.getByRole("heading", { exact: true, name: "Customers" }).waitFor();
  await page.getByRole("button", { exact: true, name: "New customer" }).click();
  await page.getByRole("heading", { exact: true, name: "New customer" }).waitFor();
  await page.locator("#customer-code").fill("E2E-CUST");
  await page.locator("#customer-name").fill("E2E Customer");
  await page.locator("#customer-opening").fill("100");
  await page.getByRole("button", { exact: true, name: "Create customer" }).click();
  await page.getByText("Customer saved.", { exact: true }).waitFor();
  await page.locator("#customer-search").fill("E2E-CUST");
  await page.getByRole("cell", { exact: true, name: "E2E Customer" }).waitFor();
  await page.locator("#customer-search").fill("");
  await page.getByRole("cell", { exact: true, name: "E2E Customer" }).click();
  await page.locator(".document-workspace-layout--detail-open").waitFor();
  await page.getByRole("heading", { exact: true, name: "Financials and activity" }).waitFor();
  await verifyDetailPanelScroll(page, ".account-financials");
  await page.locator("#customer-payment-amount").fill("15");
  await page.locator("#customer-payment-reference").fill("E2E-CUST-PAY-001");
  await page.getByRole("button", { exact: true, name: "Record payment" }).click();
  await page.getByRole("tab", { exact: true, name: "Activity" }).click();
  await page.getByText("E2E-CUST-PAY-001", { exact: true }).waitFor();
}

async function verifySalesOrdersAndInvoices(page) {
  await page.getByRole("button", { exact: true, name: "Sales Orders" }).click();
  await page.getByRole("heading", { exact: true, name: "Sales Orders" }).waitFor();
  await page.getByRole("button", { exact: true, name: "New sales order" }).click();
  await page.getByRole("heading", { exact: true, name: "New Sales Order" }).waitFor();
  await page.locator("#sales-customer").selectOption({ label: "E2E-CUST - E2E Customer (P1)" });
  await page.locator("#sales-reference").fill("E2E-SO-001");
  await page.locator("#sales-sku-0").selectOption({ label: "COLA-STR-12X100 - Cola Strawberry 12x100ml" });
  await page.locator("#sales-qty-0").fill("1");
  await page.getByRole("button", { exact: true, name: "Save Sales Order" }).click();
  await page.getByText("E2E-SO-001", { exact: true }).waitFor();
  await page.locator("#sales-order-search").fill("E2E-SO");
  await page.getByRole("cell", { exact: true, name: "E2E-SO-001" }).waitFor();
  await page.locator("#sales-order-search").fill("");
  await page.getByRole("cell", { exact: true, name: "E2E-SO-001" }).click();
  await page.locator(".document-workspace-layout--detail-open").waitFor();
  await verifyDetailPanelScroll(page, ".document-panel--detail");
  await page.getByRole("button", { exact: true, name: "Confirm and create Invoice" }).click();
  await page.getByRole("button", { exact: true, name: "Invoices" }).click();
  await page.getByRole("heading", { exact: true, name: "Invoices" }).waitFor();
  await page.locator("#invoice-search").fill("E2E-SO");
  await page.getByText("E2E-SO-001", { exact: true }).waitFor();
  await page.locator("#invoice-search").fill("");
  await page.getByText("E2E-SO-001", { exact: true }).waitFor();
  await page.getByRole("cell", { exact: true, name: "E2E-SO-001" }).click();
  await page.locator(".document-workspace-layout--detail-open").waitFor();
  await verifyDetailPanelScroll(page, ".document-panel--detail");
  await page.getByRole("button", { exact: true, name: "Preview PDF" }).waitFor();
}

async function verifyDetailPanelScroll(page, selector) {
  const panel = page.locator(selector);
  await panel.waitFor();
  const result = await panel.evaluate((element) => {
    const before = element.scrollTop;
    element.scrollTop = element.scrollHeight;
    return { after: element.scrollTop, before, clientHeight: element.clientHeight, scrollHeight: element.scrollHeight };
  });

  if (result.scrollHeight > result.clientHeight && result.after <= result.before) {
    throw new Error(`${selector} has overflowing content but cannot be scrolled.`);
  }
}

async function stopApi(apiProcess) {
  if (!apiProcess || apiProcess.exitCode !== null) return;

  apiProcess.kill("SIGKILL");
  await Promise.race([once(apiProcess, "exit"), delay(5_000)]);
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
