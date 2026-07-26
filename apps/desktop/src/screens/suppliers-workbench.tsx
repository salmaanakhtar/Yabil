import { Button, InlineNotification, Layer, Modal, Select, SelectItem, TextInput, Tile } from "@carbon/react";
import { Add, Edit, Save } from "@carbon/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageShell } from "@yabil/ui";

import { useAuth } from "../auth/auth-provider";
import { AccountFinancials } from "../components/account-financials";
import { type AppModule, ModuleNavigation } from "../components/module-navigation";
import { createSupplier, listSuppliers, updateSupplier } from "../lib/grv-api";
import { matchesWorkspaceSearch } from "../lib/workspace-search";

type SupplierForm = {
  billingAddress: string;
  code: string;
  contactName: string;
  email: string;
  name: string;
  note: string;
  openingBalance: string;
  openingBalanceAt: string;
  phone: string;
  physicalAddress: string;
  remittanceAddress: string;
  status: "active" | "inactive";
  tradingName: string;
  vatNumber: string;
};

const empty: SupplierForm = {
  billingAddress: "", code: "", contactName: "", email: "", name: "", note: "", openingBalance: "0",
  openingBalanceAt: localDateTime(), phone: "", physicalAddress: "", remittanceAddress: "", status: "active",
  tradingName: "", vatNumber: ""
};

export function SuppliersWorkbenchScreen({ onNavigate }: { onNavigate: (module: AppModule) => void }) {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [notice, setNotice] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const suppliers = useQuery({ queryKey: ["suppliers"], queryFn: listSuppliers });
  const visibleSuppliers = (suppliers.data ?? []).filter((supplier) => matchesWorkspaceSearch(searchInput, [supplier.code, supplier.name, supplier.tradingName]));
  const selectedSupplier = (suppliers.data ?? []).find((supplier) => supplier.id === selectedId) ?? null;
  const canManage = hasPermission("manage_suppliers");

  const save = useMutation({
    mutationFn: () => {
      const input = {
        ...form,
        billingAddress: nullable(form.billingAddress),
        contactName: nullable(form.contactName),
        email: nullable(form.email),
        note: nullable(form.note),
        openingBalance: Number(form.openingBalance),
        openingBalanceAt: new Date(form.openingBalanceAt).toISOString(),
        phone: nullable(form.phone),
        physicalAddress: nullable(form.physicalAddress),
        remittanceAddress: nullable(form.remittanceAddress),
        tradingName: nullable(form.tradingName),
        vatNumber: nullable(form.vatNumber)
      };

      return editingId ? updateSupplier(editingId, input) : createSupplier(input);
    },
    onSuccess: async (supplier) => {
      await queryClient.invalidateQueries({ queryKey: ["suppliers"] });
      setNotice("Supplier saved.");
      setSelectedId(supplier.id);
      closeEditor();
    }
  });

  function beginNew() {
    setEditingId(null);
    setForm(empty);
    setEditorOpen(true);
  }

  function beginEdit(supplier: NonNullable<typeof suppliers.data>[number]) {
    setEditingId(supplier.id);
    setSelectedId(supplier.id);
    setForm({
      billingAddress: supplier.billingAddress ?? "", code: supplier.code, contactName: supplier.contactName ?? "",
      email: supplier.email ?? "", name: supplier.name, note: supplier.note ?? "",
      openingBalance: String(supplier.openingBalance ?? 0),
      openingBalanceAt: toLocalDateTime(supplier.openingBalanceAt ?? "1970-01-01T00:00:00.000Z"),
      phone: supplier.phone ?? "", physicalAddress: supplier.physicalAddress ?? "",
      remittanceAddress: supplier.remittanceAddress ?? "", status: supplier.status ?? "active",
      tradingName: supplier.tradingName ?? "", vatNumber: supplier.vatNumber ?? ""
    });
    setEditorOpen(true);
  }

  function closeEditor() {
    setEditorOpen(false);
    setEditingId(null);
    setForm(empty);
  }

  function set(key: keyof SupplierForm, value: string) {
    setForm((current) => ({ ...current, [key]: value } as SupplierForm));
  }

  return (
    <PageShell mode="desktop" showHeader={false} title="Suppliers">
      <div className="module-workspace">
        <ModuleNavigation active="suppliers" onNavigate={onNavigate} />
        {notice ? <InlineNotification kind="success" lowContrast subtitle={notice} title="Saved" /> : null}
        {save.error ? <InlineNotification kind="error" lowContrast subtitle={getErrorMessage(save.error)} title="Action failed" /> : null}

        <div className={`document-workspace-layout${selectedSupplier ? " document-workspace-layout--detail-open" : ""}`}>
          <Layer>
            <Tile className="document-panel document-panel--table">
              <div className="stock-panel__header stock-panel__header--master">
                <div className="stock-panel__title-group"><h2>Suppliers</h2><span>{visibleSuppliers.length} suppliers</span></div>
                <div className="stock-panel__header-actions"><TextInput className="workspace-search" hideLabel id="supplier-search" labelText="Search suppliers" onChange={(event) => setSearchInput(event.currentTarget.value)} placeholder="Search code or name" value={searchInput} />{canManage ? <Button onClick={beginNew} renderIcon={Add} size="sm">New supplier</Button> : null}</div>
              </div>
              <div className="document-table-wrapper">
                <table className="document-table"><thead><tr><th>Code</th><th>Name</th><th>Outstanding</th><th>Status</th><th /></tr></thead>
                  <tbody>{visibleSuppliers.map((supplier) => <tr className={selectedId === supplier.id ? "stock-row--selected" : ""} key={supplier.id} onClick={() => setSelectedId((current) => current === supplier.id ? null : supplier.id)}><td>{supplier.code}</td><td>{supplier.tradingName || supplier.name}</td><td>{money(supplier.outstandingBalance ?? 0)}</td><td>{supplier.status}</td><td>{canManage ? <Button hasIconOnly iconDescription="Edit supplier" kind="ghost" onClick={(event) => { event.stopPropagation(); beginEdit(supplier); }} renderIcon={Edit} size="sm" /> : null}</td></tr>)}</tbody>
                </table>
              </div>
            </Tile>
          </Layer>
          {selectedSupplier ? <Layer><AccountFinancials onClose={() => setSelectedId(null)} party="supplier" partyId={selectedSupplier.id} partyName={selectedSupplier.tradingName || selectedSupplier.name} /></Layer> : null}
        </div>

        <Modal className="document-editor-modal" modalHeading={editingId ? "Edit supplier" : "New supplier"} onRequestClose={() => !save.isPending && closeEditor()} open={editorOpen} size="lg">
          <div className="document-form-grid">
            <TextInput id="supplier-code" labelText="Supplier code" onChange={(event) => set("code", event.currentTarget.value)} value={form.code} />
            <TextInput id="supplier-name" labelText="Legal name" onChange={(event) => set("name", event.currentTarget.value)} value={form.name} />
            <TextInput id="supplier-trading" labelText="Trading name" onChange={(event) => set("tradingName", event.currentTarget.value)} value={form.tradingName} />
            <TextInput id="supplier-opening" labelText="Opening balance incl VAT" onChange={(event) => set("openingBalance", event.currentTarget.value)} type="number" value={form.openingBalance} />
            <TextInput id="supplier-opening-date" labelText="Opening balance date" onChange={(event) => set("openingBalanceAt", event.currentTarget.value)} type="datetime-local" value={form.openingBalanceAt} />
            <TextInput id="supplier-contact" labelText="Contact name" onChange={(event) => set("contactName", event.currentTarget.value)} value={form.contactName} />
            <TextInput id="supplier-phone" labelText="Phone" onChange={(event) => set("phone", event.currentTarget.value)} value={form.phone} />
            <TextInput id="supplier-email" labelText="Email" onChange={(event) => set("email", event.currentTarget.value)} value={form.email} />
            <TextInput id="supplier-vat" labelText="VAT number" onChange={(event) => set("vatNumber", event.currentTarget.value)} value={form.vatNumber} />
            <TextInput id="supplier-billing" labelText="Billing address" onChange={(event) => set("billingAddress", event.currentTarget.value)} value={form.billingAddress} />
            <TextInput id="supplier-physical" labelText="Physical address" onChange={(event) => set("physicalAddress", event.currentTarget.value)} value={form.physicalAddress} />
            <TextInput id="supplier-remittance" labelText="Remittance address" onChange={(event) => set("remittanceAddress", event.currentTarget.value)} value={form.remittanceAddress} />
            <TextInput id="supplier-note" labelText="Notes" onChange={(event) => set("note", event.currentTarget.value)} value={form.note} />
            {editingId ? <Select id="supplier-status" labelText="Status" onChange={(event) => set("status", event.currentTarget.value)} value={form.status}><SelectItem text="Active" value="active" /><SelectItem text="Inactive" value="inactive" /></Select> : null}
          </div>
          <div className="document-actions"><Button disabled={!form.code.trim() || !form.name.trim() || save.isPending} onClick={() => save.mutate()} renderIcon={Save}>{editingId ? "Save supplier" : "Create supplier"}</Button></div>
        </Modal>
      </div>
    </PageShell>
  );
}

function nullable(value: string) { return value.trim() || null; }
function money(value: number) { return value.toFixed(2); }
function getErrorMessage(error: unknown) { return error instanceof Error ? error.message : "Supplier could not be saved."; }
function localDateTime() { const date = new Date(); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0, 16); }
function toLocalDateTime(value: string) { const date = new Date(value); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0, 16); }
