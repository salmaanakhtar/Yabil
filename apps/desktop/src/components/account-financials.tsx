import { Button, InlineLoading, Modal, Select, SelectItem, Tab, TabList, TabPanel, TabPanels, Tabs, TextInput, Tile } from "@carbon/react";
import { Add, Edit, TrashCan } from "@carbon/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { AccountPaymentDto } from "@yabil/contracts";

import { useAuth } from "../auth/auth-provider";
import { type AccountParty, createPayment, getFinancialReport, listPayments, listSettlementDocuments, replacePaymentAllocations, voidPayment } from "../lib/accounts-api";

type PeriodMode = "lifetime" | "month" | "year" | "custom";

export function AccountFinancials({ onClose, party, partyId, partyName }: { onClose?(): void; party: AccountParty; partyId: string; partyName: string }) {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<PeriodMode>("lifetime");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [amount, setAmount] = useState("");
  const [occurredAt, setOccurredAt] = useState(localDateTime());
  const [method, setMethod] = useState<"bank_transfer" | "card" | "cash" | "cheque" | "other">("bank_transfer");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [allocationAmounts, setAllocationAmounts] = useState<Record<string, string>>({});
  const [paymentToAllocate, setPaymentToAllocate] = useState<AccountPaymentDto | null>(null);
  const [reallocationAmounts, setReallocationAmounts] = useState<Record<string, string>>({});
  const [paymentToVoid, setPaymentToVoid] = useState<{ id: string; reference: string } | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const report = useQuery({ queryKey: ["financial-report", party, partyId, mode, customFrom, customTo], queryFn: () => getFinancialReport(party, partyId, periodFor(mode, customFrom, customTo)) });
  const payments = useQuery({ queryKey: ["payments", party, partyId], queryFn: () => listPayments(party, partyId) });
  const settlementDocuments = useQuery({ queryKey: ["settlement-documents", party, partyId], queryFn: () => listSettlementDocuments(party, partyId) });
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["financial-report", party, partyId] }),
      queryClient.invalidateQueries({ queryKey: ["payments", party, partyId] }),
      queryClient.invalidateQueries({ queryKey: ["settlement-documents", party, partyId] }),
      queryClient.invalidateQueries({ queryKey: [`${party}s`] })
    ]);
  };
  const payment = useMutation({
    mutationFn: () => createPayment(party, partyId, { allocations: (settlementDocuments.data ?? []).flatMap((document) => {
      const allocated = Number(allocationAmounts[document.documentId] ?? 0);
      return allocated > 0 ? [{ amount: allocated, documentId: document.documentId, documentNumber: document.documentNumber, documentType: document.documentType }] : [];
    }), amount: Number(amount), method, note: note.trim() || null, occurredAt: new Date(occurredAt).toISOString(), reference: reference.trim() }),
    onSuccess: async () => { await refresh(); setAllocationAmounts({}); setAmount(""); setReference(""); setNote(""); }
  });
  const voiding = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => voidPayment(party, partyId, id, reason),
    onSuccess: async () => { await refresh(); setPaymentToVoid(null); setVoidReason(""); }
  });
  const reallocating = useMutation({
    mutationFn: (paymentToUpdate: AccountPaymentDto) => replacePaymentAllocations(party, partyId, paymentToUpdate.id, (settlementDocuments.data ?? []).flatMap((document) => {
      const allocated = Number(reallocationAmounts[document.documentId] ?? 0);
      return allocated > 0 ? [{ amount: allocated, documentId: document.documentId, documentNumber: document.documentNumber, documentType: document.documentType }] : [];
    })),
    onSuccess: async () => { await refresh(); setPaymentToAllocate(null); setReallocationAmounts({}); }
  });
  const canPay = hasPermission("manage_payments");
  const summary = report.data?.period;

  return <Tile className="document-panel account-financials">
    <div className="stock-panel__header"><div><h2>Financials and activity</h2><p>{partyName}</p></div><div className="stock-detail-actions"><Select hideLabel id={`${party}-period`} labelText="Reporting period" onChange={(event) => setMode(event.currentTarget.value as PeriodMode)} value={mode}><SelectItem text="Lifetime" value="lifetime" /><SelectItem text="This calendar month" value="month" /><SelectItem text="This calendar year" value="year" /><SelectItem text="Custom period" value="custom" /></Select>{onClose ? <Button kind="ghost" onClick={onClose} size="sm">Close</Button> : null}</div></div>
    <Tabs>
      <TabList aria-label="Trading profile detail"><Tab>Financials</Tab><Tab>Activity</Tab></TabList>
      <TabPanels>
        <TabPanel>{mode === "custom" ? <div className="account-period-inputs"><TextInput id={`${party}-from`} labelText="From" onChange={(event) => setCustomFrom(event.currentTarget.value)} type="datetime-local" value={customFrom} /><TextInput id={`${party}-to`} labelText="To" onChange={(event) => setCustomTo(event.currentTarget.value)} type="datetime-local" value={customTo} /></div> : null}{report.isLoading ? <InlineLoading description="Loading financials" /> : null}{report.error ? <p className="form-error">{report.error instanceof Error ? report.error.message : "Financials could not be loaded."}</p> : null}{summary ? <div className="account-summary-grid"><Summary label="Outstanding incl" value={money(summary.outstandingIncl)} /><Summary label="Outstanding excl" value={money(summary.outstandingExcl)} /><Summary label={party === "customer" ? "Invoice total incl" : "Purchases total incl"} value={money(summary.documentTotalIncl)} /><Summary label={party === "customer" ? "Receipts" : "Payouts"} value={money(summary.paymentTotal)} /><Summary label="Documents" value={String(summary.documentCount)} /><Summary label="VAT" value={money(summary.vatTotal)} /></div> : null}{canPay ? <div className="account-payment-form"><h3>Record {party === "customer" ? "customer receipt" : "supplier payout"}</h3><div className="document-form-grid"><TextInput id={`${party}-payment-amount`} labelText="Amount" onChange={(event) => setAmount(event.currentTarget.value)} type="number" value={amount} /><TextInput id={`${party}-payment-date`} labelText="Date and time" onChange={(event) => setOccurredAt(event.currentTarget.value)} type="datetime-local" value={occurredAt} /><Select id={`${party}-payment-method`} labelText="Method" onChange={(event) => setMethod(event.currentTarget.value as typeof method)} value={method}>{["bank_transfer", "card", "cash", "cheque", "other"].map((item) => <SelectItem key={item} text={item.replace("_", " ")} value={item} />)}</Select><TextInput id={`${party}-payment-reference`} labelText="Payment reference" onChange={(event) => setReference(event.currentTarget.value)} value={reference} /><TextInput id={`${party}-payment-note`} labelText="Note" onChange={(event) => setNote(event.currentTarget.value)} value={note} /></div><div className="document-table-wrapper"><h4>Allocate to open documents (optional)</h4><table className="document-table"><thead><tr><th>Document</th><th>Total</th><th>Credits</th><th>Outstanding</th><th>Allocate</th></tr></thead><tbody>{(settlementDocuments.data ?? []).filter((document) => document.outstandingAmount > 0).map((document) => <tr key={document.documentId}><td>{document.documentNumber}</td><td>{money(document.totalAmount)}</td><td>{money(document.creditAmount)}</td><td>{money(document.outstandingAmount)}</td><td><TextInput hideLabel id={`${party}-allocate-${document.documentId}`} labelText={`Allocate to ${document.documentNumber}`} min={0} max={document.outstandingAmount} onChange={(event) => setAllocationAmounts((current) => ({ ...current, [document.documentId]: event.currentTarget.value }))} type="number" value={allocationAmounts[document.documentId] ?? ""} /></td></tr>)}</tbody></table></div><Button disabled={!Number(amount) || !reference.trim() || payment.isPending} onClick={() => payment.mutate()} renderIcon={Add}>Record payment</Button>{payment.error ? <p className="form-error">{payment.error instanceof Error ? payment.error.message : "Payment could not be recorded."}</p> : null}</div> : null}</TabPanel>
        <TabPanel><div className="document-table-wrapper"><table className="document-table"><thead><tr><th>Date</th><th>Activity</th><th>Status</th><th>Excl</th><th>Incl</th></tr></thead><tbody>{(report.data?.activity ?? []).map((entry, index) => <tr key={`${entry.reference}-${entry.occurredAt}-${index}`}><td>{dateTime(entry.occurredAt)}</td><td>{entry.reference}</td><td>{entry.status}</td><td>{money(entry.amountExcl)}</td><td>{money(entry.amountIncl)}</td></tr>)}</tbody></table></div><div className="document-table-wrapper"><h3>Payment history</h3><table className="document-table"><thead><tr><th>Date</th><th>Reference</th><th>Method</th><th>Amount</th><th>Allocated</th><th>Status</th><th /></tr></thead><tbody>{(payments.data ?? []).map((entry) => <tr key={entry.id}><td>{dateTime(entry.occurredAt)}</td><td>{entry.reference}</td><td>{entry.method.replace("_", " ")}</td><td>{money(entry.amount)}</td><td>{money((entry.allocations ?? []).reduce((total, allocation) => total + allocation.amount, 0))}</td><td>{entry.status}</td><td>{canPay && entry.status === "posted" ? <><Button hasIconOnly iconDescription="Allocate payment" kind="ghost" onClick={() => { const normalizedPayment: AccountPaymentDto = { ...entry, allocations: entry.allocations ?? [] }; setPaymentToAllocate(normalizedPayment); setReallocationAmounts(Object.fromEntries(normalizedPayment.allocations.map((allocation) => [allocation.documentId, String(allocation.amount)]))); }} renderIcon={Edit} size="sm" /><Button hasIconOnly iconDescription="Void payment" kind="danger--ghost" onClick={() => setPaymentToVoid({ id: entry.id, reference: entry.reference })} renderIcon={TrashCan} size="sm" /></> : null}</td></tr>)}</tbody></table></div></TabPanel>
      </TabPanels>
    </Tabs>
    <Modal danger modalHeading="Void payment" modalLabel={paymentToVoid?.reference ?? ""} onRequestClose={() => { if (!voiding.isPending) { setPaymentToVoid(null); setVoidReason(""); } }} open={Boolean(paymentToVoid)} primaryButtonDisabled={!voidReason.trim() || voiding.isPending} primaryButtonText="Void payment" secondaryButtonText="Cancel" onRequestSubmit={() => { if (paymentToVoid) voiding.mutate({ id: paymentToVoid.id, reason: voidReason.trim() }); }}>
      <p>This action reverses the payment from the current balance while preserving its audit record.</p>
      <TextInput id={`${party}-void-reason`} labelText="Void reason" onChange={(event) => setVoidReason(event.currentTarget.value)} value={voidReason} />
      {voiding.error ? <p className="form-error">{voiding.error instanceof Error ? voiding.error.message : "Payment could not be voided."}</p> : null}
    </Modal>
    <Modal modalHeading="Allocate payment" modalLabel={paymentToAllocate?.reference ?? ""} onRequestClose={() => { if (!reallocating.isPending) { setPaymentToAllocate(null); setReallocationAmounts({}); } }} open={Boolean(paymentToAllocate)} primaryButtonDisabled={!paymentToAllocate || reallocating.isPending} primaryButtonText="Save allocations" secondaryButtonText="Cancel" onRequestSubmit={() => { if (paymentToAllocate) reallocating.mutate(paymentToAllocate); }}>
      <p>Allocate up to {money(paymentToAllocate?.amount ?? 0)} across the open documents. Any remainder stays on account for later settlement.</p>
      <div className="document-table-wrapper"><table className="document-table"><thead><tr><th>Document</th><th>Outstanding before this payment</th><th>Allocate</th></tr></thead><tbody>{(settlementDocuments.data ?? []).map((document) => { const currentAllocation = paymentToAllocate?.allocations.find((allocation) => allocation.documentId === document.documentId)?.amount ?? 0; const maximum = document.outstandingAmount + currentAllocation; return <tr key={document.documentId}><td>{document.documentNumber}</td><td>{money(maximum)}</td><td><TextInput hideLabel id={`${party}-reallocate-${document.documentId}`} labelText={`Allocate to ${document.documentNumber}`} min={0} max={maximum} onChange={(event) => setReallocationAmounts((current) => ({ ...current, [document.documentId]: event.currentTarget.value }))} type="number" value={reallocationAmounts[document.documentId] ?? ""} /></td></tr>; })}</tbody></table></div>
      {reallocating.error ? <p className="form-error">{reallocating.error instanceof Error ? reallocating.error.message : "Payment allocations could not be updated."}</p> : null}
    </Modal>
  </Tile>;
}

function Summary({ label, value }: { label: string; value: string }) { return <div><span>{label}</span><strong>{value}</strong></div>; }
function money(value: number) { return value.toFixed(2); }
function dateTime(value: string) { return new Date(value).toLocaleString(); }
function localDateTime() { const date = new Date(); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0, 16); }
function periodFor(mode: PeriodMode, customFrom: string, customTo: string) {
  if (mode === "lifetime") return {};
  if (mode === "custom") return { from: customFrom ? new Date(customFrom).toISOString() : undefined, to: customTo ? new Date(customTo).toISOString() : undefined };
  const now = new Date();
  const start = mode === "month" ? new Date(now.getFullYear(), now.getMonth(), 1) : new Date(now.getFullYear(), 0, 1);
  return { from: start.toISOString(), to: now.toISOString() };
}
