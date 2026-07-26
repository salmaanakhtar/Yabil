import { Button, Layer, Modal, TextInput, Tile } from "@carbon/react";
import { DocumentPdf, Download } from "@carbon/icons-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageShell } from "@yabil/ui";

import { type AppModule, ModuleNavigation } from "../components/module-navigation";
import { createInvoicePdfBlob, downloadInvoicePdf } from "../lib/sales-document-pdf";
import { getInvoice, listInvoices } from "../lib/sales-api";
import { matchesWorkspaceSearch } from "../lib/workspace-search";

export function InvoicesWorkbenchScreen({ onNavigate }: { onNavigate: (module: AppModule) => void }) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const invoices = useQuery({ queryKey: ["invoices"], queryFn: () => listInvoices() });
  const visibleInvoices = (invoices.data ?? []).filter((invoice) => matchesWorkspaceSearch(searchInput, [invoice.invoiceNumber, invoice.customerName, invoice.customerReference]));
  const selected = useQuery({ queryKey: ["invoice", selectedId], queryFn: () => getInvoice(selectedId as string), enabled: Boolean(selectedId) });

  function toggleSelected(invoiceId: string) {
    setSelectedId((current) => {
      if (current === invoiceId) return null;
      const invoice = invoices.data?.find((item) => item.id === invoiceId);
      if (invoice) queryClient.setQueryData(["invoice", invoiceId], invoice);
      return invoiceId;
    });
  }

  async function previewPdf() {
    if (selected.data) setPdfPreviewUrl(URL.createObjectURL(await createInvoicePdfBlob(selected.data)));
  }
  async function downloadPdf() { if (selected.data) await downloadInvoicePdf(selected.data); }
  function closePdfPreview() { if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl); setPdfPreviewUrl(null); }

  return <PageShell mode="desktop" showHeader={false} title="Invoices"><div className="module-workspace">
    <ModuleNavigation active="invoices" onNavigate={onNavigate} />
    <div className={`document-workspace-layout${selected.data ? " document-workspace-layout--detail-open" : ""}`}>
      <Layer><Tile className="document-panel document-panel--table"><div className="stock-panel__header stock-panel__header--master"><div className="stock-panel__title-group"><h2>Invoices</h2><span>{visibleInvoices.length} issued</span></div><div className="stock-panel__header-actions"><TextInput className="workspace-search" hideLabel id="invoice-search" labelText="Search invoices" onChange={(event) => setSearchInput(event.currentTarget.value)} placeholder="Search number, customer, or reference" value={searchInput} /></div></div><div className="document-table-wrapper"><table className="document-table"><thead><tr><th>Number</th><th>Date</th><th>Customer</th><th>Reference</th><th>Total incl</th></tr></thead><tbody>{visibleInvoices.map((invoice) => <tr className={selectedId === invoice.id ? "stock-row--selected" : ""} key={invoice.id} onClick={() => toggleSelected(invoice.id)}><td>{invoice.invoiceNumber}</td><td>{date(invoice.issuedAt)}</td><td>{invoice.customerName}</td><td>{invoice.customerReference}</td><td>{money(invoice.totalIncl)}</td></tr>)}</tbody></table></div></Tile></Layer>
      {selected.data ? <Layer><Tile className="document-panel document-panel--detail"><div className="stock-panel__header"><div><h2>{selected.data.invoiceNumber}</h2><span>From {selected.data.sourceSalesOrderNumber} - {selected.data.customerName}</span></div><div className="stock-detail-actions"><Button kind="ghost" onClick={() => setSelectedId(null)} size="sm">Close</Button><Button kind="ghost" onClick={() => void previewPdf()} renderIcon={DocumentPdf} size="sm">Preview PDF</Button><Button kind="ghost" onClick={() => void downloadPdf()} renderIcon={Download} size="sm">Download PDF</Button></div></div><p className="stock-muted">Sales rep: {selected.data.salesRepresentative ?? "Unassigned"} - Terms: {selected.data.customerTerms ?? "-"}</p><div className="document-table-wrapper"><table className="document-table"><thead><tr><th>SKU</th><th>Boxes</th><th>Quantity</th><th>Weight kg</th><th>Price excl</th><th>VAT</th><th>Price incl</th></tr></thead><tbody>{selected.data.lines.map((line) => <tr key={line.id}><td>{line.stockCode} - {line.skuDescription}</td><td>{line.boxCount ?? line.quantity}</td><td>{line.quantity}</td><td>{line.weightKg ?? 0}</td><td>{money(line.unitPriceExcl)}</td><td>{money(line.vatAmount)}</td><td>{money(line.unitPriceIncl)}</td></tr>)}</tbody></table></div><p className="grv-total">Discount excl {money(selected.data.discountExcl ?? 0)} - Total excl {money(selected.data.subtotalExcl)} - VAT {money(selected.data.vatAmount)} - Total incl {money(selected.data.totalIncl)}</p></Tile></Layer> : null}
    </div>
    <Modal modalHeading={selected.data ? `${selected.data.invoiceNumber} PDF` : "Invoice PDF"} onRequestClose={closePdfPreview} open={Boolean(pdfPreviewUrl)} passiveModal>{pdfPreviewUrl ? <><iframe className="grv-pdf-preview" src={pdfPreviewUrl} title="Invoice PDF preview" /><div className="document-actions"><Button onClick={() => void downloadPdf()} renderIcon={Download}>Download PDF</Button></div></> : null}</Modal>
  </div></PageShell>;
}

function money(value: number) { return value.toFixed(2); }
function date(value: string) { return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value)); }
