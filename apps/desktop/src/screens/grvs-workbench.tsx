import { Button, Checkbox, InlineNotification, Layer, Modal, Select, SelectItem, TextArea, TextInput, Tile } from "@carbon/react";
import { Add, DocumentPdf, Download, Save, TrashCan } from "@carbon/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { PageShell } from "@yabil/ui";

import { useAuth } from "../auth/auth-provider";
import { type AppModule, ModuleNavigation } from "../components/module-navigation";
import { createGrv, getGrv, listGrvs, listSuppliers, updateGrv, voidGrv } from "../lib/grv-api";
import { createGrvPdfBlob, downloadGrvPdf } from "../lib/grv-pdf";
import { listStockMasterRows } from "../lib/stock-api";
import { matchesWorkspaceSearch } from "../lib/workspace-search";

type LineForm = { cost: string; id: string; p1: string; p2: string; p3: string; p4: string; p5: string; quantity: string; skuId: string; updatePrices: boolean };
const emptyLine = (): LineForm => ({ cost: "", id: crypto.randomUUID(), p1: "", p2: "", p3: "", p4: "", p5: "", quantity: "", skuId: "", updatePrices: false });

export function GrvsWorkbenchScreen({ onNavigate }: { onNavigate: (module: AppModule) => void }) {
  const { hasPermission, session } = useAuth();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [supplierId, setSupplierId] = useState("");
  const [supplierReference, setSupplierReference] = useState("");
  const [receivedAt, setReceivedAt] = useState(currentDateTimeLocal());
  const [note, setNote] = useState("");
  const [showInclusive, setShowInclusive] = useState(false);
  const [lines, setLines] = useState<LineForm[]>([emptyLine()]);
  const [notice, setNotice] = useState<string | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const canManage = hasPermission("manage_grvs");
  const canVoid = hasPermission("void_grvs");
  const suppliers = useQuery({ queryKey: ["suppliers"], queryFn: listSuppliers });
  const stockRows = useQuery({ queryKey: ["stock-skus", "grv"], queryFn: () => listStockMasterRows({ status: "active" }) });
  const grvs = useQuery({ queryKey: ["grvs"], queryFn: () => listGrvs({ status: "all" }) });
  const visibleGrvs = (grvs.data ?? []).filter((grv) => matchesWorkspaceSearch(searchInput, [grv.grvNumber, grv.supplierName, grv.supplierReference]));
  const selected = useQuery({ queryKey: ["grv", selectedId], queryFn: () => getGrv(selectedId as string), enabled: Boolean(selectedId) });

  function toggleSelected(grvId: string) {
    setSelectedId((current) => {
      if (current === grvId) return null;
      const grv = grvs.data?.find((item) => item.id === grvId);
      if (grv) queryClient.setQueryData(["grv", grvId], grv);
      return grvId;
    });
  }

  useEffect(() => () => { if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl); }, [pdfPreviewUrl]);

  const save = useMutation({
    mutationFn: async () => {
      const input = {
        lines: lines.map((line) => ({
          priceUpdatesIncl: line.updatePrices ? readPriceUpdates(line) : undefined,
          quantity: Number(line.quantity),
          skuId: line.skuId,
          ...(showInclusive ? { unitCostIncl: Number(line.cost) } : { unitCostExcl: Number(line.cost) })
        })),
        note: note.trim() || null,
        receivedAt: new Date(receivedAt).toISOString(),
        supplierId,
        supplierReference
      };

      return editingId ? updateGrv(editingId, input) : createGrv(input);
    },
    onSuccess: async (grv) => {
      await queryClient.invalidateQueries({ queryKey: ["grvs"] });
      await queryClient.invalidateQueries({ queryKey: ["stock-skus"] });
      setSelectedId(grv.id);
      setNotice(`GRV ${grv.grvNumber} saved and posted.`);
      closeEditor();
    }
  });
  const voidMutation = useMutation({
    mutationFn: (grvId: string) => voidGrv(grvId),
    onSuccess: async (grv) => {
      queryClient.setQueryData(["grv", grv.id], grv);
      await queryClient.invalidateQueries({ queryKey: ["grvs"] });
      await queryClient.invalidateQueries({ queryKey: ["grv", grv.id] });
      await queryClient.invalidateQueries({ queryKey: ["stock-skus"] });
      setNotice(`GRV ${grv.grvNumber} was voided and its stock effects reversed.`);
    }
  });

  function updateLine(index: number, patch: Partial<LineForm>) { setLines((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, ...patch } : line)); }
  function resetForm() { setSupplierId(""); setSupplierReference(""); setReceivedAt(currentDateTimeLocal()); setNote(""); setShowInclusive(false); setLines([emptyLine()]); }
  function beginNew() { setEditingId(null); resetForm(); setEditorOpen(true); }
  function closeEditor() { setEditorOpen(false); setEditingId(null); resetForm(); }
  function setCostMode(inclusive: boolean) {
    setLines((current) => current.map((line) => ({ ...line, cost: line.cost === "" ? "" : (Number(line.cost) * (inclusive ? 1.15 : 1 / 1.15)).toFixed(2) })));
    setShowInclusive(inclusive);
  }
  function beginEdit() {
    const grv = selected.data;
    if (!grv || grv.status === "voided") return;
    setEditingId(grv.id); setSupplierId(grv.supplierId); setSupplierReference(grv.supplierReference); setReceivedAt(toDateTimeLocal(grv.receivedAt)); setNote(grv.note ?? "");
    setLines(grv.lines.map((line) => {
      const priceUpdates = line.priceUpdatesIncl ?? {};
      return { cost: String(showInclusive ? line.unitCostIncl : line.unitCostExcl), id: crypto.randomUUID(), p1: String(priceUpdates.p1 ?? ""), p2: String(priceUpdates.p2 ?? ""), p3: String(priceUpdates.p3 ?? ""), p4: String(priceUpdates.p4 ?? ""), p5: String(priceUpdates.p5 ?? ""), quantity: String(line.quantity), skuId: line.skuId, updatePrices: Object.keys(priceUpdates).length > 0 };
    }));
    setEditorOpen(true);
  }
  function pdfInput() {
    const grv = selected.data;
    return grv ? { companyName: session?.activeCompanyName ?? "Yabil", grv, supplierCode: suppliers.data?.find((supplier) => supplier.id === grv.supplierId)?.code ?? null } : null;
  }
  function previewPdf() { const input = pdfInput(); if (input) setPdfPreviewUrl(URL.createObjectURL(createGrvPdfBlob(input))); }
  function downloadPdf() { const input = pdfInput(); if (input) downloadGrvPdf(input); }
  function closePdfPreview() { setPdfPreviewUrl(null); }
  const actionError = save.error ?? voidMutation.error;

  return (
    <PageShell mode="desktop" showHeader={false} title="Goods Received Vouchers">
      <div className="module-workspace">
        <ModuleNavigation active="grvs" onNavigate={onNavigate} />
        {notice ? <InlineNotification kind="success" lowContrast subtitle={notice} title="Saved" /> : null}
        {actionError ? <InlineNotification kind="error" lowContrast subtitle={getErrorMessage(actionError)} title="Action failed" /> : null}

        <div className={`document-workspace-layout${selected.data ? " document-workspace-layout--detail-open" : ""}`}>
          <Layer><Tile className="document-panel document-panel--table">
            <div className="stock-panel__header stock-panel__header--master">
              <div className="stock-panel__title-group"><h2>GRVs</h2><span>{visibleGrvs.length} records</span></div>
              <div className="stock-panel__header-actions"><TextInput className="workspace-search" hideLabel id="grv-search" labelText="Search GRVs" onChange={(event) => setSearchInput(event.currentTarget.value)} placeholder="Search number, supplier, or reference" value={searchInput} />{canManage ? <Button onClick={beginNew} renderIcon={Add} size="sm">New GRV</Button> : null}</div>
            </div>
            <div className="document-table-wrapper"><table className="document-table"><thead><tr><th>Number</th><th>Date</th><th>Supplier</th><th>Reference</th><th>Total incl</th><th>Status</th></tr></thead><tbody>{visibleGrvs.map((grv) => <tr className={selectedId === grv.id ? "stock-row--selected" : ""} key={grv.id} onClick={() => toggleSelected(grv.id)}><td>{grv.grvNumber}</td><td>{formatDate(grv.receivedAt)}</td><td>{grv.supplierName}</td><td>{grv.supplierReference}</td><td>{formatMoney(grv.totalIncl)}</td><td>{grv.status}</td></tr>)}</tbody></table></div>
          </Tile></Layer>
          {selected.data ? <Layer><Tile className="document-panel document-panel--detail"><div className="stock-panel__header"><div><h2>{selected.data.grvNumber}</h2><span>{selected.data.status}</span></div><div className="stock-detail-actions"><Button kind="ghost" onClick={() => setSelectedId(null)} size="sm">Close</Button><Button kind="ghost" onClick={previewPdf} renderIcon={DocumentPdf} size="sm">Preview PDF</Button><Button kind="ghost" onClick={downloadPdf} renderIcon={Download} size="sm">Download PDF</Button>{canManage && selected.data.status === "posted" ? <Button kind="ghost" onClick={beginEdit} size="sm">Edit</Button> : null}{canVoid && selected.data.status === "posted" ? <Button kind="danger--ghost" disabled={voidMutation.isPending} onClick={() => voidMutation.mutate(selected.data!.id)} size="sm">Void</Button> : null}</div></div><p className="stock-muted">{selected.data.supplierName} · {selected.data.supplierReference} · {formatDate(selected.data.receivedAt)}</p><div className="document-table-wrapper"><table className="document-table"><thead><tr><th>SKU</th><th>Quantity</th><th>Cost excl</th><th>VAT</th><th>Cost incl</th></tr></thead><tbody>{selected.data.lines.map((line) => <tr key={line.id}><td>{line.stockCode} - {line.skuDescription}</td><td>{line.quantity}</td><td>{formatMoney(line.unitCostExcl)}</td><td>{formatMoney(line.vatAmount)}</td><td>{formatMoney(line.unitCostIncl)}</td></tr>)}</tbody></table></div><p className="grv-total">Total excl {formatMoney(selected.data.subtotalExcl)} · VAT {formatMoney(selected.data.vatAmount)} · Total incl {formatMoney(selected.data.totalIncl)}</p></Tile></Layer> : null}
        </div>

        <Modal className="document-editor-modal" modalHeading={editingId ? "Edit GRV" : "New GRV"} onRequestClose={() => !save.isPending && closeEditor()} open={editorOpen} size="lg">
          <div className="document-form-grid"><Select id="grv-supplier" labelText="Supplier" onChange={(event) => setSupplierId(event.currentTarget.value)} value={supplierId}><SelectItem text="Select supplier" value="" />{(suppliers.data ?? []).map((supplier) => <SelectItem key={supplier.id} text={`${supplier.code} - ${supplier.name}`} value={supplier.id} />)}</Select><TextInput id="grv-reference" labelText="Supplier invoice / delivery reference" onChange={(event) => setSupplierReference(event.currentTarget.value)} value={supplierReference} /><TextInput id="grv-date" labelText="Received date" onChange={(event) => setReceivedAt(event.currentTarget.value)} type="datetime-local" value={receivedAt} /><Checkbox checked={showInclusive} id="grv-inclusive" labelText="Enter costs including VAT" onChange={(_, data) => setCostMode(data.checked)} /><TextArea id="grv-note" labelText="Note" onChange={(event) => setNote(event.currentTarget.value)} value={note} /></div>
          <div className="grv-lines"><div className="stock-panel__header"><h3>Receipt lines</h3><Button kind="tertiary" onClick={() => setLines((current) => [...current, emptyLine()])} renderIcon={Add} size="sm">Add line</Button></div>{lines.map((line, index) => <div className="grv-line" key={line.id}><Select id={`grv-sku-${index}`} labelText="SKU" onChange={(event) => updateLine(index, { skuId: event.currentTarget.value })} value={line.skuId}><SelectItem text="Select SKU" value="" />{(stockRows.data ?? []).map((sku) => <SelectItem key={sku.skuId} text={`${sku.stockCode} - ${sku.description}`} value={sku.skuId} />)}</Select><TextInput id={`grv-qty-${index}`} labelText="Quantity" onChange={(event) => updateLine(index, { quantity: event.currentTarget.value })} type="number" value={line.quantity} /><TextInput id={`grv-cost-${index}`} labelText={showInclusive ? "Unit cost incl VAT" : "Unit cost excl VAT"} onChange={(event) => updateLine(index, { cost: event.currentTarget.value })} type="number" value={line.cost} /><Checkbox checked={line.updatePrices} id={`grv-prices-${index}`} labelText="Update P1-P5" onChange={(_, data) => updateLine(index, { updatePrices: data.checked })} />{line.updatePrices ? <div className="grv-price-inputs">{(["p1", "p2", "p3", "p4", "p5"] as const).map((tier) => <TextInput key={tier} id={`grv-${tier}-${index}`} labelText={`${tier.toUpperCase()} incl`} onChange={(event) => updateLine(index, { [tier]: event.currentTarget.value })} type="number" value={line[tier]} />)}</div> : null}<Button hasIconOnly iconDescription="Remove line" kind="ghost" onClick={() => setLines((current) => current.length > 1 ? current.filter((_, lineIndex) => lineIndex !== index) : current)} renderIcon={TrashCan} size="sm" /></div>)}</div>
          <div className="document-actions"><Button disabled={save.isPending || !supplierId || !supplierReference || lines.some((line) => !line.skuId || !line.quantity || !line.cost)} onClick={() => save.mutate()} renderIcon={Save}>{editingId ? "Save changes" : "Save and post GRV"}</Button></div>
        </Modal>
        <Modal modalHeading={selected.data ? `${selected.data.grvNumber} PDF` : "GRV PDF"} onRequestClose={closePdfPreview} open={Boolean(pdfPreviewUrl)} passiveModal>{pdfPreviewUrl ? <><iframe className="grv-pdf-preview" src={pdfPreviewUrl} title="GRV PDF preview" /><div className="document-actions"><Button onClick={downloadPdf} renderIcon={Download}>Download PDF</Button></div></> : null}</Modal>
      </div>
    </PageShell>
  );
}

function readPriceUpdates(line: LineForm) { return Object.fromEntries((["p1", "p2", "p3", "p4", "p5"] as const).filter((tier) => line[tier] !== "").map((tier) => [tier, Number(line[tier])])); }
function formatMoney(value: number) { return value.toFixed(2); }
function formatDate(value: string) { return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value)); }
function getErrorMessage(error: unknown) { return error instanceof Error ? error.message : "GRV could not be saved."; }
function toDateTimeLocal(value: string) { const date = new Date(value); return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); }
function currentDateTimeLocal() { return toDateTimeLocal(new Date().toISOString()); }
