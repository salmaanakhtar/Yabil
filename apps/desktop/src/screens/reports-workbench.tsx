import { InlineLoading, Layer, TextInput, Tile } from "@carbon/react";
import { useQuery } from "@tanstack/react-query";
import { PageShell } from "@yabil/ui";
import { useState } from "react";

import { type AppModule, ModuleNavigation } from "../components/module-navigation";
import { getOperationalReport } from "../lib/reports-api";

export function ReportsWorkbenchScreen({ onNavigate }: { onNavigate: (module: AppModule) => void }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const report = useQuery({ queryKey: ["operational-report", from, to], queryFn: () => getOperationalReport({ from: from ? new Date(from).toISOString() : undefined, to: to ? new Date(to).toISOString() : undefined }) });
  const value = report.data;
  return <PageShell mode="desktop" showHeader={false} title="Operational reporting"><div className="module-workspace"><ModuleNavigation active="reports" onNavigate={onNavigate} /><Layer><Tile className="document-panel"><div className="stock-panel__header"><div><h2>Operational reporting</h2><p>Sales, purchasing, stock valuation, and trading balances for the selected period.</p></div><div className="account-period-inputs"><TextInput id="report-from" labelText="From" onChange={(event) => setFrom(event.currentTarget.value)} type="datetime-local" value={from} /><TextInput id="report-to" labelText="To" onChange={(event) => setTo(event.currentTarget.value)} type="datetime-local" value={to} /></div></div>{report.isLoading ? <InlineLoading description="Loading operational report" /> : null}{report.error ? <p className="form-error">{report.error instanceof Error ? report.error.message : "The operational report could not be loaded."}</p> : null}{value ? <div className="account-summary-grid"><Summary label="Net sales incl" value={money(value.sales.netSalesIncl)} /><Summary label="Invoices" value={String(value.sales.invoiceCount)} /><Summary label="Credit notes" value={money(value.sales.creditNoteTotalIncl)} /><Summary label="Purchases incl" value={money(value.purchases.totalIncl)} /><Summary label="Stock at last cost" value={money(value.stock.valueAtLastCost)} /><Summary label="Units on hand" value={String(value.stock.unitsOnHand)} /><Summary label="Debtors outstanding" value={money(value.tradingBalances.debtorOutstandingIncl)} /><Summary label="Creditors outstanding" value={money(value.tradingBalances.creditorOutstandingIncl)} /></div> : null}</Tile></Layer></div></PageShell>;
}

function Summary({ label, value }: { label: string; value: string }) { return <div><span>{label}</span><strong>{value}</strong></div>; }
function money(value: number) { return value.toFixed(2); }
