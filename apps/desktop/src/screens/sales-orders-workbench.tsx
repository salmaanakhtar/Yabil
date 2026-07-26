import { Button, InlineNotification, Layer, Modal, Select, SelectItem, TextArea, TextInput, Tile } from "@carbon/react";
import { Add, DocumentPdf, Download, Save, TrashCan } from "@carbon/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageShell } from "@yabil/ui";

import { useAuth } from "../auth/auth-provider";
import { type AppModule, ModuleNavigation } from "../components/module-navigation";
import { createSalesOrderPdfBlob, downloadSalesOrderPdf } from "../lib/sales-document-pdf";
import { confirmSalesOrder, createSalesOrder, getSalesOrder, listCustomers, listSalesOrders, updateSalesOrder } from "../lib/sales-api";
import { listStockMasterRows } from "../lib/stock-api";
import { matchesWorkspaceSearch } from "../lib/workspace-search";

type LineForm = { boxCount: string; id: string; quantity: string; skuId: string; unitPriceIncl: string; weightKg: string };
const emptyLine = (): LineForm => ({ boxCount: "", id: crypto.randomUUID(), quantity: "", skuId: "", unitPriceIncl: "", weightKg: "" });

export function SalesOrdersWorkbenchScreen({ onNavigate }: { onNavigate: (module: AppModule) => void }) {
  const { hasPermission, session } = useAuth();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [customerReference, setCustomerReference] = useState("");
  const [orderDate, setOrderDate] = useState(toDateTimeLocal(new Date().toISOString()));
  const [salesRepresentative, setSalesRepresentative] = useState("");
  const [discountExcl, setDiscountExcl] = useState("0");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<LineForm[]>([emptyLine()]);
  const [notice, setNotice] = useState<string | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const canManage = hasPermission("manage_sales_orders");
  const orders = useQuery({ queryKey: ["sales-orders"], queryFn: () => listSalesOrders() });
  const visibleOrders = (orders.data ?? []).filter((order) => matchesWorkspaceSearch(searchInput, [order.salesOrderNumber, order.customerName, order.customerReference]));
  const customers = useQuery({ queryKey: ["customers"], queryFn: listCustomers });
  const stockRows = useQuery({ queryKey: ["stock-skus", "sales"], queryFn: () => listStockMasterRows({ status: "active" }) });
  const selected = useQuery({ queryKey: ["sales-order", selectedId], queryFn: () => getSalesOrder(selectedId as string), enabled: Boolean(selectedId) });

  function toggleSelected(orderId: string) {
    setSelectedId((current) => {
      if (current === orderId) return null;
      const order = orders.data?.find((item) => item.id === orderId);
      if (order) queryClient.setQueryData(["sales-order", orderId], order);
      return orderId;
    });
  }

  const save = useMutation({
    mutationFn: () => {
      const input = {
        customerId,
        customerReference,
        discountExcl: Number(discountExcl || 0),
        lines: lines.map((line) => ({
          boxCount: Number(line.boxCount || line.quantity),
          quantity: Number(line.quantity),
          skuId: line.skuId,
          ...(line.unitPriceIncl ? { unitPriceIncl: Number(line.unitPriceIncl) } : {}),
          weightKg: Number(line.weightKg || 0)
        })),
        note: note.trim() || null,
        orderDate: new Date(orderDate).toISOString(),
        preparedBy: session?.user.displayName ?? "System",
        salesRepresentative: salesRepresentative.trim() || session?.user.displayName || "Unassigned"
      };
      return editingId ? updateSalesOrder(editingId, input) : createSalesOrder(input);
    },
    onSuccess: async (order) => {
      await queryClient.invalidateQueries({ queryKey: ["sales-orders"] });
      setSelectedId(order.id);
      setNotice(`Sales Order ${order.salesOrderNumber} saved.`);
      closeEditor();
    }
  });
  const confirm = useMutation({
    mutationFn: (id: string) => confirmSalesOrder(id),
    onSuccess: async (invoice) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["sales-orders"] }),
        queryClient.invalidateQueries({ queryKey: ["invoices"] }),
        queryClient.invalidateQueries({ queryKey: ["customers"] }),
        queryClient.invalidateQueries({ queryKey: ["stock-skus"] })
      ]);
      setSelectedId(null);
      setNotice(`Sales Order converted to Invoice ${invoice.invoiceNumber}.`);
    }
  });

  function updateLine(index: number, patch: Partial<LineForm>) {
    setLines((current) => current.map((line, lineIndex) => index === lineIndex ? { ...line, ...patch } : line));
  }
  function resetForm() {
    setCustomerId(""); setCustomerReference(""); setOrderDate(toDateTimeLocal(new Date().toISOString()));
    setSalesRepresentative(""); setDiscountExcl("0"); setNote(""); setLines([emptyLine()]);
  }
  function beginNew() { setEditingId(null); resetForm(); setEditorOpen(true); }
  function closeEditor() { setEditorOpen(false); setEditingId(null); resetForm(); }
  function beginEdit() {
    const order = selected.data;
    if (!order) return;
    setEditingId(order.id); setCustomerId(order.customerId); setCustomerReference(order.customerReference);
    setOrderDate(toDateTimeLocal(order.orderDate)); setSalesRepresentative(order.salesRepresentative ?? "Unassigned");
    setDiscountExcl(String(order.discountExcl ?? 0)); setNote(order.note ?? "");
    setLines(order.lines.map((line) => ({ boxCount: String(line.boxCount ?? line.quantity), id: crypto.randomUUID(), quantity: String(line.quantity), skuId: line.skuId, unitPriceIncl: String(line.unitPriceIncl), weightKg: String(line.weightKg ?? 0) })));
    setEditorOpen(true);
  }
  async function previewPdf() {
    if (selected.data) setPdfPreviewUrl(URL.createObjectURL(await createSalesOrderPdfBlob(selected.data)));
  }
  async function downloadPdf() { if (selected.data) await downloadSalesOrderPdf(selected.data); }
  function closePdfPreview() { if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl); setPdfPreviewUrl(null); }
  const actionError = save.error ?? confirm.error;

  return (
    <PageShell mode="desktop" showHeader={false} title="Sales Orders">
      <div className="module-workspace">
        <ModuleNavigation active="sales-orders" onNavigate={onNavigate} />
        {notice ? <InlineNotification kind="success" lowContrast subtitle={notice} title="Saved" /> : null}
        {actionError ? <InlineNotification kind="error" lowContrast subtitle={getErrorMessage(actionError)} title="Action failed" /> : null}
        <div className={`document-workspace-layout${selected.data ? " document-workspace-layout--detail-open" : ""}`}>
          <Layer><Tile className="document-panel document-panel--table">
            <div className="stock-panel__header stock-panel__header--master">
              <div className="stock-panel__title-group"><h2>Sales Orders</h2><span>{visibleOrders.length} quotes</span></div>
              <div className="stock-panel__header-actions"><TextInput className="workspace-search" hideLabel id="sales-order-search" labelText="Search sales orders" onChange={(event) => setSearchInput(event.currentTarget.value)} placeholder="Search number, customer, or reference" value={searchInput} />{canManage ? <Button onClick={beginNew} renderIcon={Add} size="sm">New sales order</Button> : null}</div>
            </div>
            <div className="document-table-wrapper"><table className="document-table"><thead><tr><th>Number</th><th>Date</th><th>Customer</th><th>Reference</th><th>Total incl</th></tr></thead><tbody>{visibleOrders.map((order) => <tr className={selectedId === order.id ? "stock-row--selected" : ""} key={order.id} onClick={() => toggleSelected(order.id)}><td>{order.salesOrderNumber}</td><td>{date(order.orderDate)}</td><td>{order.customerName}</td><td>{order.customerReference}</td><td>{money(order.totalIncl)}</td></tr>)}</tbody></table></div>
          </Tile></Layer>
          {selected.data ? <Layer><Tile className="document-panel document-panel--detail"><div className="stock-panel__header"><div><h2>{selected.data.salesOrderNumber}</h2><span>{selected.data.customerName} - {selected.data.customerReference}</span></div><div className="stock-detail-actions"><Button kind="ghost" onClick={() => setSelectedId(null)} size="sm">Close</Button><Button kind="ghost" onClick={() => void previewPdf()} renderIcon={DocumentPdf} size="sm">Preview PDF</Button><Button kind="ghost" onClick={() => void downloadPdf()} renderIcon={Download} size="sm">Download PDF</Button>{canManage ? <Button kind="ghost" onClick={beginEdit} size="sm">Edit</Button> : null}{canManage ? <Button disabled={confirm.isPending} onClick={() => confirm.mutate(selected.data!.id)} size="sm">Confirm and create Invoice</Button> : null}</div></div><p className="stock-muted">Sales rep: {selected.data.salesRepresentative ?? "Unassigned"} - Terms: {selected.data.customerTerms ?? "-"}</p><div className="document-table-wrapper"><table className="document-table"><thead><tr><th>SKU</th><th>Boxes</th><th>Quantity</th><th>Weight kg</th><th>Price excl</th><th>VAT</th><th>Price incl</th></tr></thead><tbody>{selected.data.lines.map((line) => <tr key={line.id}><td>{line.stockCode} - {line.skuDescription}</td><td>{line.boxCount ?? line.quantity}</td><td>{line.quantity}</td><td>{line.weightKg ?? 0}</td><td>{money(line.unitPriceExcl)}</td><td>{money(line.vatAmount)}</td><td>{money(line.unitPriceIncl)}</td></tr>)}</tbody></table></div><p className="grv-total">Discount excl {money(selected.data.discountExcl ?? 0)} - Total excl {money(selected.data.subtotalExcl)} - VAT {money(selected.data.vatAmount)} - Total incl {money(selected.data.totalIncl)}</p></Tile></Layer> : null}
        </div>
        <Modal className="document-editor-modal" modalHeading={editingId ? "Edit Sales Order" : "New Sales Order"} onRequestClose={() => !save.isPending && closeEditor()} open={editorOpen} size="lg">
          <div className="document-form-grid"><Select id="sales-customer" labelText="Customer" onChange={(event) => setCustomerId(event.currentTarget.value)} value={customerId}><SelectItem text="Select customer" value="" />{(customers.data ?? []).filter((customer) => customer.status === "active").map((customer) => <SelectItem key={customer.id} text={`${customer.code} - ${customer.name} (${customer.defaultPriceTier.toUpperCase()})`} value={customer.id} />)}</Select><TextInput id="sales-reference" labelText="Customer reference" onChange={(event) => setCustomerReference(event.currentTarget.value)} value={customerReference} /><TextInput id="sales-date" labelText="Quote date" onChange={(event) => setOrderDate(event.currentTarget.value)} type="datetime-local" value={orderDate} /><TextInput id="sales-representative" labelText="Sales representative" onChange={(event) => setSalesRepresentative(event.currentTarget.value)} placeholder={session?.user.displayName ?? "Unassigned"} value={salesRepresentative} /><TextInput id="sales-discount" labelText="Discount excl VAT" onChange={(event) => setDiscountExcl(event.currentTarget.value)} type="number" value={discountExcl} /><TextArea id="sales-note" labelText="Note" onChange={(event) => setNote(event.currentTarget.value)} value={note} /></div>
          <div className="grv-lines"><div className="stock-panel__header"><h3>Quote lines</h3><Button kind="tertiary" onClick={() => setLines((current) => [...current, emptyLine()])} renderIcon={Add} size="sm">Add line</Button></div>{lines.map((line, index) => <div className="grv-line" key={line.id}><Select id={`sales-sku-${index}`} labelText="SKU" onChange={(event) => updateLine(index, { skuId: event.currentTarget.value })} value={line.skuId}><SelectItem text="Select SKU" value="" />{(stockRows.data ?? []).map((sku) => <SelectItem key={sku.skuId} text={`${sku.stockCode} - ${sku.description}`} value={sku.skuId} />)}</Select><TextInput id={`sales-qty-${index}`} labelText="Quantity" onChange={(event) => updateLine(index, { quantity: event.currentTarget.value })} type="number" value={line.quantity} /><TextInput id={`sales-boxes-${index}`} labelText="No. of boxes" onChange={(event) => updateLine(index, { boxCount: event.currentTarget.value })} placeholder="Defaults to quantity" type="number" value={line.boxCount} /><TextInput id={`sales-weight-${index}`} labelText="Line weight kg" onChange={(event) => updateLine(index, { weightKg: event.currentTarget.value })} type="number" value={line.weightKg} /><TextInput id={`sales-price-${index}`} labelText="Unit price incl VAT (override)" onChange={(event) => updateLine(index, { unitPriceIncl: event.currentTarget.value })} type="number" value={line.unitPriceIncl} /><Button hasIconOnly iconDescription="Remove line" kind="ghost" onClick={() => setLines((current) => current.length > 1 ? current.filter((_, lineIndex) => lineIndex !== index) : current)} renderIcon={TrashCan} size="sm" /></div>)}</div>
          <div className="document-actions"><Button disabled={save.isPending || !customerId || !customerReference || lines.some((line) => !line.skuId || !line.quantity)} onClick={() => save.mutate()} renderIcon={Save}>{editingId ? "Save changes" : "Save Sales Order"}</Button></div>
        </Modal>
        <Modal modalHeading={selected.data ? `${selected.data.salesOrderNumber} PDF` : "Sales Order PDF"} onRequestClose={closePdfPreview} open={Boolean(pdfPreviewUrl)} passiveModal>{pdfPreviewUrl ? <><iframe className="grv-pdf-preview" src={pdfPreviewUrl} title="Sales Order PDF preview" /><div className="document-actions"><Button onClick={() => void downloadPdf()} renderIcon={Download}>Download PDF</Button></div></> : null}</Modal>
      </div>
    </PageShell>
  );
}

function money(value: number) { return value.toFixed(2); }
function date(value: string) { return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value)); }
function getErrorMessage(error: unknown) { return error instanceof Error ? error.message : "Sales Order could not be saved."; }
function toDateTimeLocal(value: string) { const current = new Date(value); return new Date(current.getTime() - current.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); }
