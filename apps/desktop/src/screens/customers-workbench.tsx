import { Button, InlineNotification, Layer, Modal, Select, SelectItem, TextInput, Tile } from "@carbon/react";
import { Add, Edit, Save } from "@carbon/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageShell } from "@yabil/ui";

import { useAuth } from "../auth/auth-provider";
import { AccountFinancials } from "../components/account-financials";
import { type AppModule, ModuleNavigation } from "../components/module-navigation";
import { createCustomer, listCustomers, updateCustomer } from "../lib/sales-api";
import { matchesWorkspaceSearch } from "../lib/workspace-search";

type CustomerForm = {
  billingAddress: string;
  code: string;
  contactName: string;
  defaultPriceTier: "p1" | "p2" | "p3" | "p4" | "p5";
  deliveryAddress: string;
  email: string;
  name: string;
  note: string;
  openingBalance: string;
  openingBalanceAt: string;
  phone: string;
  physicalAddress: string;
  remittanceAddress: string;
  status: "active" | "inactive";
  terms: string;
  tradingName: string;
  vatNumber: string;
};

const empty: CustomerForm = {
  billingAddress: "", code: "", contactName: "", defaultPriceTier: "p1", deliveryAddress: "", email: "",
  name: "", note: "", openingBalance: "0", openingBalanceAt: localDateTime(), phone: "", physicalAddress: "",
  remittanceAddress: "", status: "active", terms: "", tradingName: "", vatNumber: ""
};

export function CustomersWorkbenchScreen({ onNavigate }: { onNavigate: (module: AppModule) => void }) {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [notice, setNotice] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const customers = useQuery({ queryKey: ["customers"], queryFn: listCustomers });
  const visibleCustomers = (customers.data ?? []).filter((customer) => matchesWorkspaceSearch(searchInput, [customer.code, customer.name, customer.tradingName]));
  const selectedCustomer = (customers.data ?? []).find((customer) => customer.id === selectedId) ?? null;
  const canManage = hasPermission("manage_customers");

  const save = useMutation({
    mutationFn: () => {
      const input = {
        ...form,
        billingAddress: nullable(form.billingAddress),
        contactName: nullable(form.contactName),
        deliveryAddress: nullable(form.deliveryAddress),
        email: nullable(form.email),
        note: nullable(form.note),
        openingBalance: Number(form.openingBalance),
        openingBalanceAt: new Date(form.openingBalanceAt).toISOString(),
        phone: nullable(form.phone),
        physicalAddress: nullable(form.physicalAddress),
        remittanceAddress: nullable(form.remittanceAddress),
        terms: nullable(form.terms),
        tradingName: nullable(form.tradingName),
        vatNumber: nullable(form.vatNumber)
      };

      return editingId ? updateCustomer(editingId, input) : createCustomer(input);
    },
    onSuccess: async (customer) => {
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
      setNotice("Customer saved.");
      setSelectedId(customer.id);
      closeEditor();
    }
  });

  function beginNew() {
    setEditingId(null);
    setForm(empty);
    setEditorOpen(true);
  }

  function beginEdit(customer: NonNullable<typeof customers.data>[number]) {
    setEditingId(customer.id);
    setSelectedId(customer.id);
    setForm({
      billingAddress: customer.billingAddress ?? "", code: customer.code, contactName: customer.contactName ?? "",
      defaultPriceTier: customer.defaultPriceTier, deliveryAddress: customer.deliveryAddress ?? "", email: customer.email ?? "",
      name: customer.name, note: customer.note ?? "", openingBalance: String(customer.openingBalance),
      openingBalanceAt: toLocalDateTime(customer.openingBalanceAt ?? "1970-01-01T00:00:00.000Z"), phone: customer.phone ?? "",
      physicalAddress: customer.physicalAddress ?? "", remittanceAddress: customer.remittanceAddress ?? "", status: customer.status,
      terms: customer.terms ?? "", tradingName: customer.tradingName ?? "", vatNumber: customer.vatNumber ?? ""
    });
    setEditorOpen(true);
  }

  function closeEditor() {
    setEditorOpen(false);
    setEditingId(null);
    setForm(empty);
  }

  function set(key: keyof CustomerForm, value: string) {
    setForm((current) => ({ ...current, [key]: value } as CustomerForm));
  }

  return (
    <PageShell mode="desktop" showHeader={false} title="Customers">
      <div className="module-workspace">
        <ModuleNavigation active="customers" onNavigate={onNavigate} />
        {notice ? <InlineNotification kind="success" lowContrast subtitle={notice} title="Saved" /> : null}
        {save.error ? <InlineNotification kind="error" lowContrast subtitle={getErrorMessage(save.error)} title="Action failed" /> : null}

        <div className={`document-workspace-layout${selectedCustomer ? " document-workspace-layout--detail-open" : ""}`}>
          <Layer>
            <Tile className="document-panel document-panel--table">
              <div className="stock-panel__header stock-panel__header--master">
                <div className="stock-panel__title-group"><h2>Customers</h2><span>{visibleCustomers.length} customers</span></div>
                <div className="stock-panel__header-actions"><TextInput className="workspace-search" hideLabel id="customer-search" labelText="Search customers" onChange={(event) => setSearchInput(event.currentTarget.value)} placeholder="Search code or name" value={searchInput} />{canManage ? <Button onClick={beginNew} renderIcon={Add} size="sm">New customer</Button> : null}</div>
              </div>
              <div className="document-table-wrapper">
                <table className="document-table"><thead><tr><th>Code</th><th>Name</th><th>Tier</th><th>Outstanding</th><th>Status</th><th /></tr></thead>
                  <tbody>{visibleCustomers.map((customer) => <tr className={selectedId === customer.id ? "stock-row--selected" : ""} key={customer.id} onClick={() => setSelectedId((current) => current === customer.id ? null : customer.id)}><td>{customer.code}</td><td>{customer.tradingName || customer.name}</td><td>{customer.defaultPriceTier.toUpperCase()}</td><td>{money(customer.outstandingBalance)}</td><td>{customer.status}</td><td>{canManage ? <Button hasIconOnly iconDescription="Edit customer" kind="ghost" onClick={(event) => { event.stopPropagation(); beginEdit(customer); }} renderIcon={Edit} size="sm" /> : null}</td></tr>)}</tbody>
                </table>
              </div>
            </Tile>
          </Layer>
          {selectedCustomer ? <Layer><AccountFinancials onClose={() => setSelectedId(null)} party="customer" partyId={selectedCustomer.id} partyName={selectedCustomer.tradingName || selectedCustomer.name} /></Layer> : null}
        </div>

        <Modal className="document-editor-modal" modalHeading={editingId ? "Edit customer" : "New customer"} onRequestClose={() => !save.isPending && closeEditor()} open={editorOpen} size="lg">
          <div className="document-form-grid">
            <TextInput id="customer-code" labelText="Customer code / account number" onChange={(event) => set("code", event.currentTarget.value)} value={form.code} />
            <TextInput id="customer-name" labelText="Customer name" onChange={(event) => set("name", event.currentTarget.value)} value={form.name} />
            <Select id="customer-tier" labelText="Default price tier" onChange={(event) => set("defaultPriceTier", event.currentTarget.value)} value={form.defaultPriceTier}>{["p1", "p2", "p3", "p4", "p5"].map((tier) => <SelectItem key={tier} text={tier.toUpperCase()} value={tier} />)}</Select>
            <TextInput id="customer-opening" labelText="Opening balance incl VAT" onChange={(event) => set("openingBalance", event.currentTarget.value)} type="number" value={form.openingBalance} />
            <TextInput id="customer-opening-date" labelText="Opening balance date" onChange={(event) => set("openingBalanceAt", event.currentTarget.value)} type="datetime-local" value={form.openingBalanceAt} />
            <TextInput id="customer-contact" labelText="Contact name" onChange={(event) => set("contactName", event.currentTarget.value)} value={form.contactName} />
            <TextInput id="customer-phone" labelText="Phone" onChange={(event) => set("phone", event.currentTarget.value)} value={form.phone} />
            <TextInput id="customer-email" labelText="Email" onChange={(event) => set("email", event.currentTarget.value)} value={form.email} />
            <TextInput id="customer-vat" labelText="VAT number" onChange={(event) => set("vatNumber", event.currentTarget.value)} value={form.vatNumber} />
            <TextInput id="customer-trading" labelText="Trading name" onChange={(event) => set("tradingName", event.currentTarget.value)} value={form.tradingName} />
            <TextInput id="customer-terms" labelText="Printable terms" onChange={(event) => set("terms", event.currentTarget.value)} value={form.terms} />
            <TextInput id="customer-billing" labelText="Billing address" onChange={(event) => set("billingAddress", event.currentTarget.value)} value={form.billingAddress} />
            <TextInput id="customer-delivery" labelText="Delivery address" onChange={(event) => set("deliveryAddress", event.currentTarget.value)} value={form.deliveryAddress} />
            <TextInput id="customer-physical" labelText="Physical address" onChange={(event) => set("physicalAddress", event.currentTarget.value)} value={form.physicalAddress} />
            <TextInput id="customer-remittance" labelText="Remittance address" onChange={(event) => set("remittanceAddress", event.currentTarget.value)} value={form.remittanceAddress} />
            <TextInput id="customer-note" labelText="Notes" onChange={(event) => set("note", event.currentTarget.value)} value={form.note} />
            {editingId ? <Select id="customer-status" labelText="Status" onChange={(event) => set("status", event.currentTarget.value)} value={form.status}><SelectItem text="Active" value="active" /><SelectItem text="Inactive" value="inactive" /></Select> : null}
          </div>
          <div className="document-actions"><Button disabled={!form.code.trim() || !form.name.trim() || save.isPending} onClick={() => save.mutate()} renderIcon={Save}>{editingId ? "Save customer" : "Create customer"}</Button></div>
        </Modal>
      </div>
    </PageShell>
  );
}

function nullable(value: string) { return value.trim() || null; }
function money(value: number) { return value.toFixed(2); }
function getErrorMessage(error: unknown) { return error instanceof Error ? error.message : "Customer could not be saved."; }
function localDateTime() { const date = new Date(); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0, 16); }
function toLocalDateTime(value: string) { const date = new Date(value); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0, 16); }
