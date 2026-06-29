import {
  Button,
  InlineNotification,
  Layer,
  Section,
  Select,
  SelectItem,
  TextArea,
  TextInput,
  Tile
} from "@carbon/react";
import { Add, Edit, Save, Subtract, TrashCan } from "@carbon/icons-react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useDeferredValue, useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { PageShell } from "@yabil/ui";
import type {
  CreateDepartmentInputDto,
  CreateParentItemInputDto,
  CreateStockSkuInputDto,
  OpeningBalanceInputDto,
  StockMasterRowDto,
  StockSkuDto,
  UpdateStockSkuInputDto
} from "@yabil/contracts";

import { useAuth } from "../auth/auth-provider";
import {
  createDepartment,
  createParentItem,
  createStockSku,
  deactivateStockSku,
  getHistorySummary,
  getStockSku,
  listDepartments,
  listParentItems,
  listStockMasterRows,
  recordOpeningBalance,
  updateStockSku,
  type StockMasterFiltersClient
} from "../lib/stock-api";

type EditorMode = "department" | "none" | "opening-balance" | "parent-item" | "sku-create" | "sku-edit";
type Notice = { kind: "error" | "success"; message: string } | null;

interface VariantRowState {
  name: string;
  value: string;
}

interface DepartmentFormState {
  code: string;
  name: string;
}

interface ParentItemFormState {
  departmentId: string;
  itemName: string;
}

interface SkuFormState {
  barcode: string;
  baseUom: string;
  conversionFactor: string;
  description: string;
  lastCost: string;
  p1: string;
  p2: string;
  p3: string;
  p4: string;
  p5: string;
  packLabel: string;
  parentItemId: string;
  status: "active" | "inactive";
  stockCode: string;
  supplierReference: string;
  variantAttributes: VariantRowState[];
}

interface OpeningBalanceFormState {
  note: string;
  occurredAt: string;
  quantity: string;
  unitCost: string;
}

const initialDepartmentForm: DepartmentFormState = {
  code: "",
  name: ""
};

const initialOpeningBalanceForm: OpeningBalanceFormState = {
  note: "",
  occurredAt: new Date().toISOString().slice(0, 16),
  quantity: "",
  unitCost: ""
};

export function StockWorkbenchScreen() {
  const { isAdmin, logout, selectCompany, session } = useAuth();
  const queryClient = useQueryClient();
  const [editorMode, setEditorMode] = useState<EditorMode>("none");
  const [notice, setNotice] = useState<Notice>(null);
  const [searchInput, setSearchInput] = useState("");
  const deferredSearch = useDeferredValue(searchInput);
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"active" | "all" | "inactive">("active");
  const [selectedSkuId, setSelectedSkuId] = useState<string | null>(null);
  const [departmentForm, setDepartmentForm] = useState<DepartmentFormState>(initialDepartmentForm);
  const [parentItemForm, setParentItemForm] = useState<ParentItemFormState>({
    departmentId: "",
    itemName: ""
  });
  const [skuForm, setSkuForm] = useState<SkuFormState>(createEmptySkuForm());
  const [openingBalanceForm, setOpeningBalanceForm] = useState<OpeningBalanceFormState>(
    initialOpeningBalanceForm
  );
  const [companySelection, setCompanySelection] = useState(session?.activeCompanyId ?? "");

  const filters: StockMasterFiltersClient = {
    departmentId: departmentFilter,
    search: deferredSearch.trim() || undefined,
    sortBy: "stockCode",
    status: statusFilter
  };

  const departmentsQuery = useQuery({
    queryFn: listDepartments,
    queryKey: ["departments", session?.activeCompanyId]
  });

  const parentItemsQuery = useQuery({
    queryFn: listParentItems,
    queryKey: ["parent-items", session?.activeCompanyId]
  });

  const stockMasterQuery = useQuery({
    queryFn: () => listStockMasterRows(filters),
    queryKey: ["stock-master", session?.activeCompanyId, filters]
  });

  const selectedSkuQuery = useQuery({
    enabled: Boolean(selectedSkuId),
    queryFn: () => getStockSku(selectedSkuId!),
    queryKey: ["stock-sku", session?.activeCompanyId, selectedSkuId]
  });

  const historySummaryQuery = useQuery({
    enabled: Boolean(selectedSkuId),
    queryFn: () => getHistorySummary(selectedSkuId!),
    queryKey: ["stock-history", session?.activeCompanyId, selectedSkuId]
  });

  const switchCompanyMutation = useMutation({
    mutationFn: async (companyId: string) => {
      await selectCompany(companyId);
    },
    onError: (error: Error) => setNotice({ kind: "error", message: error.message }),
    onSuccess: async () => {
      setEditorMode("none");
      setNotice({ kind: "success", message: "Company switched." });
      setSelectedSkuId(null);
      queryClient.clear();
    }
  });

  const logoutMutation = useMutation({
    mutationFn: logout,
    onError: (error: Error) => setNotice({ kind: "error", message: error.message }),
    onSuccess: async () => {
      queryClient.clear();
    }
  });

  useEffect(() => {
    const firstRow = stockMasterQuery.data?.[0];

    if (!firstRow) {
      if (selectedSkuId) {
        setSelectedSkuId(null);
      }
      return;
    }

    if (!selectedSkuId || !stockMasterQuery.data?.some((row) => row.skuId === selectedSkuId)) {
      setSelectedSkuId(firstRow.skuId);
    }
  }, [selectedSkuId, stockMasterQuery.data]);

  useEffect(() => {
    setCompanySelection(session?.activeCompanyId ?? "");
  }, [session?.activeCompanyId]);

  useEffect(() => {
    if (editorMode !== "sku-edit" || !selectedSkuQuery.data) {
      return;
    }

    setSkuForm(createSkuFormFromDto(selectedSkuQuery.data));
  }, [editorMode, selectedSkuQuery.data]);

  const createDepartmentMutation = useMutation({
    mutationFn: (input: CreateDepartmentInputDto) => createDepartment(input),
    onError: (error: Error) => setNotice({ kind: "error", message: error.message }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["departments"] });
      setDepartmentForm(initialDepartmentForm);
      setEditorMode("none");
      setNotice({ kind: "success", message: "Department created." });
    }
  });

  const createParentItemMutation = useMutation({
    mutationFn: (input: CreateParentItemInputDto) => createParentItem(input),
    onError: (error: Error) => setNotice({ kind: "error", message: error.message }),
    onSuccess: async (parentItem) => {
      await queryClient.invalidateQueries({ queryKey: ["parent-items"] });
      setParentItemForm({
        departmentId: parentItem.departmentId,
        itemName: ""
      });
      setEditorMode("none");
      setNotice({ kind: "success", message: "Parent item created." });
    }
  });

  const createSkuMutation = useMutation({
    mutationFn: (input: CreateStockSkuInputDto) => createStockSku(input),
    onError: (error: Error) => setNotice({ kind: "error", message: error.message }),
    onSuccess: async (sku) => {
      await invalidateStockQueries(queryClient);
      setSelectedSkuId(sku.id);
      setEditorMode("none");
      setSkuForm(createEmptySkuForm());
      setNotice({ kind: "success", message: "SKU created." });
    }
  });

  const updateSkuMutation = useMutation({
    mutationFn: ({ input, skuId }: { input: UpdateStockSkuInputDto; skuId: string }) =>
      updateStockSku(skuId, input),
    onError: (error: Error) => setNotice({ kind: "error", message: error.message }),
    onSuccess: async (sku) => {
      await invalidateStockQueries(queryClient);
      setSelectedSkuId(sku.id);
      setEditorMode("none");
      setNotice({ kind: "success", message: "SKU updated." });
    }
  });

  const deactivateSkuMutation = useMutation({
    mutationFn: (skuId: string) => deactivateStockSku(skuId),
    onError: (error: Error) => setNotice({ kind: "error", message: error.message }),
    onSuccess: async (sku) => {
      await invalidateStockQueries(queryClient);
      setSelectedSkuId(sku.id);
      setNotice({ kind: "success", message: "SKU deactivated." });
    }
  });

  const openingBalanceMutation = useMutation({
    mutationFn: ({ input, skuId }: { input: OpeningBalanceInputDto; skuId: string }) =>
      recordOpeningBalance(skuId, input),
    onError: (error: Error) => setNotice({ kind: "error", message: error.message }),
    onSuccess: async () => {
      await invalidateStockQueries(queryClient);
      setEditorMode("none");
      setOpeningBalanceForm(initialOpeningBalanceForm);
      setNotice({ kind: "success", message: "Opening balance recorded." });
    }
  });

  const selectedSkuRow =
    stockMasterQuery.data?.find((row) => row.skuId === selectedSkuId) ?? null;
  const loading = departmentsQuery.isLoading || parentItemsQuery.isLoading || stockMasterQuery.isLoading;

  const tableRows = stockMasterQuery.data ?? [];

  const canCreateParentItem = (departmentsQuery.data?.length ?? 0) > 0;
  const canCreateSku = (parentItemsQuery.data?.length ?? 0) > 0;

  return (
    <PageShell
      aside={
        <Tile className="stock-session-card">
          <div className="stock-session-card__header">
            <h2>{session?.user.displayName}</h2>
            <span>{session?.activeRole === "admin" ? "Admin" : "Standard user"}</span>
          </div>
          <p className="stock-session-card__meta">{session?.user.username}</p>
          <Select
            id="company-switcher"
            labelText="Active company"
            onChange={(event) => setCompanySelection(event.currentTarget.value)}
            value={companySelection}
          >
            {(session?.companies ?? []).map((company) => (
              <SelectItem
                key={company.companyId}
                text={`${company.companyName} (${company.role})`}
                value={company.companyId}
              />
            ))}
          </Select>
          <div className="stock-session-card__actions">
            <Button
              disabled={
                !companySelection ||
                companySelection === session?.activeCompanyId ||
                switchCompanyMutation.isPending
              }
              kind="secondary"
              onClick={() => void switchCompanyMutation.mutate(companySelection)}
              size="sm"
            >
              {switchCompanyMutation.isPending ? "Switching..." : "Switch Company"}
            </Button>
            <Button
              kind="ghost"
              onClick={() => void logoutMutation.mutate()}
              size="sm"
            >
              Sign Out
            </Button>
          </div>
        </Tile>
      }
      eyebrow={session?.activeCompanyName ?? "Active company"}
      subtitle={
        isAdmin
          ? "Manage stock rows, pricing, opening balances, and SKU lifecycle for the selected company."
          : "Review stock rows and item history for the selected company."
      }
      title="Stock Master"
    >
      {notice ? (
        <div className="stock-notice">
          <InlineNotification
            kind={notice.kind === "error" ? "error" : "success"}
            lowContrast
            onCloseButtonClick={() => setNotice(null)}
            subtitle={notice.message}
            title={notice.kind === "error" ? "Action failed" : "Saved"}
          />
        </div>
      ) : null}

      <div className="stock-toolbar">
        <div className="stock-toolbar__filters">
          <TextInput
            id="stock-search"
            labelText="Search"
            onChange={(event) => setSearchInput(event.currentTarget.value)}
            placeholder="Search stock code, barcode, or description"
            value={searchInput}
          />
          <Select
            id="stock-department-filter"
            labelText="Department"
            onChange={(event) => setDepartmentFilter(event.currentTarget.value)}
            value={departmentFilter}
          >
            <SelectItem text="All departments" value="all" />
            {(departmentsQuery.data ?? []).map((department) => (
              <SelectItem key={department.id} text={department.name} value={department.id} />
            ))}
          </Select>
          <Select
            id="stock-status-filter"
            labelText="Status"
            onChange={(event) =>
              setStatusFilter(event.currentTarget.value as "active" | "all" | "inactive")
            }
            value={statusFilter}
          >
            <SelectItem text="Active" value="active" />
            <SelectItem text="Inactive" value="inactive" />
            <SelectItem text="All" value="all" />
          </Select>
        </div>
        <div className="stock-toolbar__actions">
          {isAdmin ? (
            <>
              <Button
                kind="tertiary"
                onClick={() => {
                  setEditorMode("department");
                  setDepartmentForm(initialDepartmentForm);
                }}
                renderIcon={Add}
              >
                New Department
              </Button>
              <Button
                disabled={!canCreateParentItem}
                kind="tertiary"
                onClick={() => {
                  setEditorMode("parent-item");
                  setParentItemForm({
                    departmentId: departmentsQuery.data?.[0]?.id ?? "",
                    itemName: ""
                  });
                }}
                renderIcon={Add}
              >
                New Parent Item
              </Button>
              <Button
                disabled={!canCreateSku}
                onClick={() => {
                  setEditorMode("sku-create");
                  setSkuForm(createEmptySkuForm(parentItemsQuery.data?.[0]?.id ?? ""));
                }}
                renderIcon={Add}
              >
                New SKU
              </Button>
            </>
          ) : null}
        </div>
      </div>

      <div className="stock-layout">
        <Layer>
          <Tile className="stock-panel stock-panel--table">
            <Section level={3}>
              <div className="stock-panel__header">
                <h2>Stock rows</h2>
                <span>{tableRows.length} items</span>
              </div>

              {loading ? (
                <p className="stock-muted">Loading stock master...</p>
              ) : tableRows.length === 0 ? (
                <div className="stock-empty-state">
                  <p>No stock rows yet.</p>
                  <p>Create a department, then a parent item, then your first SKU.</p>
                </div>
              ) : (
                <div className="stock-table-wrapper">
                  <table className="stock-sample-table">
                    <thead>
                      <tr>
                        <th>Department</th>
                        <th>Stock Code</th>
                        <th>Barcode</th>
                        <th>Description</th>
                        <th>Qty</th>
                        <th>P1 Incl</th>
                        <th>P1 Excl</th>
                        <th>P2 Incl</th>
                        <th>P2 Excl</th>
                        <th>P3 Incl</th>
                        <th>P3 Excl</th>
                        <th>P4 Incl</th>
                        <th>P4 Excl</th>
                        <th>P5 Incl</th>
                        <th>P5 Excl</th>
                        <th>Supplier Ref</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tableRows.map((row) => (
                        <tr
                          className={row.skuId === selectedSkuId ? "stock-row--selected" : undefined}
                          key={row.skuId}
                          onClick={() => setSelectedSkuId(row.skuId)}
                        >
                          <td>{row.departmentName}</td>
                          <td>{row.stockCode}</td>
                          <td>{row.barcode}</td>
                          <td>{row.description}</td>
                          <td>{formatMoney(row.currentOnHand)}</td>
                          <td>{formatMoney(getPriceTierValue(row.prices, "p1").incl)}</td>
                          <td>{formatMoney(getPriceTierValue(row.prices, "p1").excl)}</td>
                          <td>{formatMoney(getPriceTierValue(row.prices, "p2").incl)}</td>
                          <td>{formatMoney(getPriceTierValue(row.prices, "p2").excl)}</td>
                          <td>{formatMoney(getPriceTierValue(row.prices, "p3").incl)}</td>
                          <td>{formatMoney(getPriceTierValue(row.prices, "p3").excl)}</td>
                          <td>{formatMoney(getPriceTierValue(row.prices, "p4").incl)}</td>
                          <td>{formatMoney(getPriceTierValue(row.prices, "p4").excl)}</td>
                          <td>{formatMoney(getPriceTierValue(row.prices, "p5").incl)}</td>
                          <td>{formatMoney(getPriceTierValue(row.prices, "p5").excl)}</td>
                          <td>{row.supplierReference ?? "-"}</td>
                          <td>{row.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>
          </Tile>
        </Layer>

        <Layer>
          <Tile className="stock-panel stock-panel--side">
            <Section level={3}>
              <div className="stock-panel__header">
                <h2>Item detail</h2>
                {selectedSkuRow && isAdmin ? (
                  <div className="stock-detail-actions">
                    <Button
                      kind="ghost"
                      onClick={() => {
                        if (!selectedSkuQuery.data) {
                          return;
                        }

                        setSkuForm(createSkuFormFromDto(selectedSkuQuery.data));
                        setEditorMode("sku-edit");
                      }}
                      renderIcon={Edit}
                      size="sm"
                    >
                      Edit
                    </Button>
                    <Button
                      disabled={!selectedSkuId}
                      kind="ghost"
                      onClick={() => {
                        setOpeningBalanceForm({
                          ...initialOpeningBalanceForm,
                          unitCost: selectedSkuQuery.data ? String(selectedSkuQuery.data.lastCost) : ""
                        });
                        setEditorMode("opening-balance");
                      }}
                      renderIcon={Add}
                      size="sm"
                    >
                      Opening Balance
                    </Button>
                    <Button
                      disabled={!selectedSkuId || selectedSkuQuery.data?.status === "inactive"}
                      kind="ghost"
                      onClick={() => {
                        if (selectedSkuId) {
                          void deactivateSkuMutation.mutate(selectedSkuId);
                        }
                      }}
                      renderIcon={TrashCan}
                      size="sm"
                    >
                      Deactivate
                    </Button>
                  </div>
                ) : null}
              </div>

              {selectedSkuQuery.isLoading || historySummaryQuery.isLoading ? (
                <p className="stock-muted">Loading item detail...</p>
              ) : selectedSkuQuery.data && historySummaryQuery.data ? (
                <div className="stock-detail-grid">
                  <DetailItem label="Parent item" value={selectedSkuRow?.itemName ?? "-"} />
                  <DetailItem label="Department" value={selectedSkuRow?.departmentName ?? "-"} />
                  <DetailItem label="Stock code" value={selectedSkuQuery.data.stockCode} />
                  <DetailItem label="Barcode" value={selectedSkuQuery.data.barcode} />
                  <DetailItem
                    label="Supplier reference"
                    value={selectedSkuQuery.data.supplierReference ?? "-"}
                  />
                  <DetailItem label="Pack label" value={selectedSkuQuery.data.packaging.packLabel} />
                  <DetailItem label="Base UOM" value={selectedSkuQuery.data.packaging.baseUom} />
                  <DetailItem
                    label="Conversion factor"
                    value={formatMoney(selectedSkuQuery.data.packaging.conversionFactor)}
                  />
                  <DetailItem
                    label="Last cost"
                    value={formatMoney(selectedSkuQuery.data.lastCost)}
                  />
                  <DetailItem
                    label="Current on hand"
                    value={formatMoney(historySummaryQuery.data.currentOnHand)}
                  />
                  <DetailItem
                    label="First sold"
                    value={formatDate(historySummaryQuery.data.firstSoldAt)}
                  />
                  <DetailItem
                    label="Last sold"
                    value={formatDate(historySummaryQuery.data.lastSoldAt)}
                  />
                  <DetailItem
                    label="First purchase"
                    value={formatDate(historySummaryQuery.data.firstPurchasedAt)}
                  />
                  <DetailItem
                    label="Last purchase"
                    value={formatDate(historySummaryQuery.data.lastPurchasedAt)}
                  />
                  <div className="stock-detail-variants">
                    <p className="stock-detail-label">Variant attributes</p>
                    {(selectedSkuQuery.data.variantAttributes.length > 0
                      ? selectedSkuQuery.data.variantAttributes
                      : [{ name: "None", value: "No variant values" }]).map((item) => (
                      <div className="stock-variant-chip" key={`${item.name}-${item.value}`}>
                        <span>{item.name}</span>
                        <strong>{item.value}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="stock-muted">Select a stock row to view its detail.</p>
              )}
            </Section>
          </Tile>
        </Layer>
      </div>

      {editorMode !== "none" ? (
        <Layer>
          <Tile className="stock-panel stock-panel--editor">
            <Section level={3}>
              <div className="stock-panel__header">
                <h2>{getEditorTitle(editorMode)}</h2>
                <Button kind="ghost" onClick={() => setEditorMode("none")} size="sm">
                  Close
                </Button>
              </div>

              {editorMode === "department" ? (
                <form
                  className="stock-form-grid"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void createDepartmentMutation.mutate({
                      code: departmentForm.code.trim(),
                      name: departmentForm.name.trim()
                    });
                  }}
                >
                  <TextInput
                    id="department-code"
                    labelText="Department code"
                    onChange={(event) =>
                      setDepartmentForm((current) => ({
                        ...current,
                        code: event.currentTarget.value
                      }))
                    }
                    value={departmentForm.code}
                  />
                  <TextInput
                    id="department-name"
                    labelText="Department name"
                    onChange={(event) =>
                      setDepartmentForm((current) => ({
                        ...current,
                        name: event.currentTarget.value
                      }))
                    }
                    value={departmentForm.name}
                  />
                  <div className="stock-form-actions">
                    <Button renderIcon={Save} type="submit">
                      Save Department
                    </Button>
                  </div>
                </form>
              ) : null}

              {editorMode === "parent-item" ? (
                <form
                  className="stock-form-grid"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void createParentItemMutation.mutate({
                      departmentId: parentItemForm.departmentId,
                      itemName: parentItemForm.itemName.trim()
                    });
                  }}
                >
                  <Select
                    id="parent-item-department"
                    labelText="Department"
                    onChange={(event) =>
                      setParentItemForm((current) => ({
                        ...current,
                        departmentId: event.currentTarget.value
                      }))
                    }
                    value={parentItemForm.departmentId}
                  >
                    <SelectItem text="Select department" value="" />
                    {(departmentsQuery.data ?? []).map((department) => (
                      <SelectItem key={department.id} text={department.name} value={department.id} />
                    ))}
                  </Select>
                  <TextInput
                    id="parent-item-name"
                    labelText="Item name"
                    onChange={(event) =>
                      setParentItemForm((current) => ({
                        ...current,
                        itemName: event.currentTarget.value
                      }))
                    }
                    value={parentItemForm.itemName}
                  />
                  <div className="stock-form-actions">
                    <Button renderIcon={Save} type="submit">
                      Save Parent Item
                    </Button>
                  </div>
                </form>
              ) : null}

              {editorMode === "sku-create" || editorMode === "sku-edit" ? (
                <form
                  className="stock-form-grid"
                  onSubmit={(event) => {
                    event.preventDefault();

                    const payload = buildSkuPayload(skuForm);

                    if (editorMode === "sku-create") {
                      void createSkuMutation.mutate(payload);
                      return;
                    }

                    if (!selectedSkuId) {
                      setNotice({ kind: "error", message: "Select a SKU before editing." });
                      return;
                    }

                    void updateSkuMutation.mutate({
                      input: payload,
                      skuId: selectedSkuId
                    });
                  }}
                >
                  <Select
                    id="sku-parent-item"
                    labelText="Parent item"
                    onChange={(event) =>
                      setSkuForm((current) => ({
                        ...current,
                        parentItemId: event.currentTarget.value
                      }))
                    }
                    value={skuForm.parentItemId}
                  >
                    <SelectItem text="Select parent item" value="" />
                    {(parentItemsQuery.data ?? []).map((parentItem) => (
                      <SelectItem key={parentItem.id} text={parentItem.itemName} value={parentItem.id} />
                    ))}
                  </Select>
                  <TextInput
                    id="sku-description"
                    labelText="Description"
                    onChange={(event) => updateSkuField("description", event.currentTarget.value, setSkuForm)}
                    value={skuForm.description}
                  />
                  <TextInput
                    id="sku-stock-code"
                    labelText="Stock code"
                    onChange={(event) => updateSkuField("stockCode", event.currentTarget.value, setSkuForm)}
                    value={skuForm.stockCode}
                  />
                  <TextInput
                    id="sku-barcode"
                    labelText="Barcode"
                    onChange={(event) => updateSkuField("barcode", event.currentTarget.value, setSkuForm)}
                    value={skuForm.barcode}
                  />
                  <TextInput
                    id="sku-supplier-reference"
                    labelText="Supplier reference"
                    onChange={(event) =>
                      updateSkuField("supplierReference", event.currentTarget.value, setSkuForm)
                    }
                    value={skuForm.supplierReference}
                  />
                  <TextInput
                    id="sku-pack-label"
                    labelText="Pack label"
                    onChange={(event) => updateSkuField("packLabel", event.currentTarget.value, setSkuForm)}
                    value={skuForm.packLabel}
                  />
                  <TextInput
                    id="sku-base-uom"
                    labelText="Base UOM"
                    onChange={(event) => updateSkuField("baseUom", event.currentTarget.value, setSkuForm)}
                    value={skuForm.baseUom}
                  />
                  <TextInput
                    id="sku-conversion-factor"
                    labelText="Conversion factor"
                    onChange={(event) =>
                      updateSkuField("conversionFactor", event.currentTarget.value, setSkuForm)
                    }
                    type="number"
                    value={skuForm.conversionFactor}
                  />
                  <TextInput
                    id="sku-last-cost"
                    labelText="Last cost"
                    onChange={(event) => updateSkuField("lastCost", event.currentTarget.value, setSkuForm)}
                    type="number"
                    value={skuForm.lastCost}
                  />
                  <Select
                    id="sku-status"
                    labelText="Status"
                    onChange={(event) =>
                      setSkuForm((current) => ({
                        ...current,
                        status: event.currentTarget.value as "active" | "inactive"
                      }))
                    }
                    value={skuForm.status}
                  >
                    <SelectItem text="Active" value="active" />
                    <SelectItem text="Inactive" value="inactive" />
                  </Select>

                  {(["p1", "p2", "p3", "p4", "p5"] as const).map((tier) => (
                    <div className="stock-form-price-row" key={tier}>
                      <TextInput
                        id={`sku-${tier}-incl`}
                        labelText={`${tier.toUpperCase()} Incl`}
                        onChange={(event) => updateSkuField(tier, event.currentTarget.value, setSkuForm)}
                        type="number"
                        value={skuForm[tier]}
                      />
                      <TextInput
                        id={`sku-${tier}-excl`}
                        labelText={`${tier.toUpperCase()} Excl`}
                        readOnly
                        value={formatMoney(calculateExclusivePreview(skuForm[tier]))}
                      />
                    </div>
                  ))}

                  <div className="stock-variant-editor">
                    <div className="stock-panel__header">
                      <h3>Variant attributes</h3>
                      <Button
                        kind="ghost"
                        onClick={() =>
                          setSkuForm((current) => ({
                            ...current,
                            variantAttributes: [...current.variantAttributes, { name: "", value: "" }]
                          }))
                        }
                        renderIcon={Add}
                        size="sm"
                        type="button"
                      >
                        Add attribute
                      </Button>
                    </div>

                    {skuForm.variantAttributes.map((attribute, index) => (
                      <div className="stock-variant-row" key={`${index}-${attribute.name}`}>
                        <TextInput
                          id={`variant-name-${index}`}
                          labelText="Name"
                          onChange={(event) =>
                            updateVariantField(index, "name", event.currentTarget.value, setSkuForm)
                          }
                          value={attribute.name}
                        />
                        <TextInput
                          id={`variant-value-${index}`}
                          labelText="Value"
                          onChange={(event) =>
                            updateVariantField(index, "value", event.currentTarget.value, setSkuForm)
                          }
                          value={attribute.value}
                        />
                        <Button
                          kind="ghost"
                          onClick={() =>
                            setSkuForm((current) => ({
                              ...current,
                              variantAttributes: current.variantAttributes.filter(
                                (_item, currentIndex) => currentIndex !== index
                              )
                            }))
                          }
                          renderIcon={Subtract}
                          size="sm"
                          type="button"
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>

                  <div className="stock-form-actions">
                    <Button renderIcon={Save} type="submit">
                      {editorMode === "sku-create" ? "Save SKU" : "Update SKU"}
                    </Button>
                  </div>
                </form>
              ) : null}

              {editorMode === "opening-balance" ? (
                <form
                  className="stock-form-grid"
                  onSubmit={(event) => {
                    event.preventDefault();

                    if (!selectedSkuId) {
                      setNotice({ kind: "error", message: "Select a SKU before recording stock." });
                      return;
                    }

                    void openingBalanceMutation.mutate({
                      input: {
                        note: openingBalanceForm.note.trim() || null,
                        occurredAt: new Date(openingBalanceForm.occurredAt).toISOString(),
                        quantity: Number(openingBalanceForm.quantity),
                        unitCost: Number(openingBalanceForm.unitCost)
                      },
                      skuId: selectedSkuId
                    });
                  }}
                >
                  <TextInput
                    id="opening-balance-occurred-at"
                    labelText="Occurred at"
                    onChange={(event) =>
                      setOpeningBalanceForm((current) => ({
                        ...current,
                        occurredAt: event.currentTarget.value
                      }))
                    }
                    type="datetime-local"
                    value={openingBalanceForm.occurredAt}
                  />
                  <TextInput
                    id="opening-balance-quantity"
                    labelText="Quantity"
                    onChange={(event) =>
                      setOpeningBalanceForm((current) => ({
                        ...current,
                        quantity: event.currentTarget.value
                      }))
                    }
                    type="number"
                    value={openingBalanceForm.quantity}
                  />
                  <TextInput
                    id="opening-balance-unit-cost"
                    labelText="Unit cost"
                    onChange={(event) =>
                      setOpeningBalanceForm((current) => ({
                        ...current,
                        unitCost: event.currentTarget.value
                      }))
                    }
                    type="number"
                    value={openingBalanceForm.unitCost}
                  />
                  <TextArea
                    id="opening-balance-note"
                    labelText="Note"
                    onChange={(event) =>
                      setOpeningBalanceForm((current) => ({
                        ...current,
                        note: event.currentTarget.value
                      }))
                    }
                    rows={4}
                    value={openingBalanceForm.note}
                  />
                  <div className="stock-form-actions">
                    <Button renderIcon={Save} type="submit">
                      Record Opening Balance
                    </Button>
                  </div>
                </form>
              ) : null}
            </Section>
          </Tile>
        </Layer>
      ) : null}
    </PageShell>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="stock-detail-item">
      <p className="stock-detail-label">{label}</p>
      <p className="stock-detail-value">{value}</p>
    </div>
  );
}

function createEmptySkuForm(parentItemId = ""): SkuFormState {
  return {
    barcode: "",
    baseUom: "",
    conversionFactor: "",
    description: "",
    lastCost: "",
    p1: "",
    p2: "",
    p3: "",
    p4: "",
    p5: "",
    packLabel: "",
    parentItemId,
    status: "active",
    stockCode: "",
    supplierReference: "",
    variantAttributes: [{ name: "", value: "" }]
  };
}

function createSkuFormFromDto(sku: StockSkuDto): SkuFormState {
  return {
    barcode: sku.barcode,
    baseUom: sku.packaging.baseUom,
    conversionFactor: String(sku.packaging.conversionFactor),
    description: sku.description,
    lastCost: String(sku.lastCost),
    p1: String(getPriceTierValue(sku.prices, "p1").incl),
    p2: String(getPriceTierValue(sku.prices, "p2").incl),
    p3: String(getPriceTierValue(sku.prices, "p3").incl),
    p4: String(getPriceTierValue(sku.prices, "p4").incl),
    p5: String(getPriceTierValue(sku.prices, "p5").incl),
    packLabel: sku.packaging.packLabel,
    parentItemId: sku.parentItemId,
    status: sku.status,
    stockCode: sku.stockCode,
    supplierReference: sku.supplierReference ?? "",
    variantAttributes:
      sku.variantAttributes.length > 0 ? sku.variantAttributes : [{ name: "", value: "" }]
  };
}

function buildSkuPayload(form: SkuFormState): CreateStockSkuInputDto & UpdateStockSkuInputDto {
  return {
    barcode: form.barcode.trim(),
    description: form.description.trim(),
    lastCost: Number(form.lastCost),
    packaging: {
      baseUom: form.baseUom.trim(),
      conversionFactor: Number(form.conversionFactor),
      packLabel: form.packLabel.trim()
    },
    parentItemId: form.parentItemId,
    pricesIncl: {
      p1: Number(form.p1),
      p2: Number(form.p2),
      p3: Number(form.p3),
      p4: Number(form.p4),
      p5: Number(form.p5)
    },
    status: form.status,
    stockCode: form.stockCode.trim(),
    supplierReference: form.supplierReference.trim() || null,
    variantAttributes: form.variantAttributes
      .filter((item) => item.name.trim() || item.value.trim())
      .map((item) => ({
        name: item.name.trim(),
        value: item.value.trim()
      }))
  };
}

function updateSkuField<K extends keyof SkuFormState>(
  key: K,
  value: SkuFormState[K],
  setState: Dispatch<SetStateAction<SkuFormState>>
) {
  setState((current) => ({
    ...current,
    [key]: value
  }));
}

function updateVariantField(
  index: number,
  key: keyof VariantRowState,
  value: string,
  setState: Dispatch<SetStateAction<SkuFormState>>
) {
  setState((current) => ({
    ...current,
    variantAttributes: current.variantAttributes.map((attribute, currentIndex) =>
      currentIndex === index ? { ...attribute, [key]: value } : attribute
    )
  }));
}

function calculateExclusivePreview(value: string): number {
  const numeric = Number(value);

  if (!Number.isFinite(numeric) || numeric <= 0) {
    return 0;
  }

  return Math.round((numeric / 1.15 + Number.EPSILON) * 100) / 100;
}

function formatMoney(value: number): string {
  return value.toFixed(2);
}

function formatDate(value: string | null): string {
  if (!value) {
    return "-";
  }

  return new Date(value).toLocaleString();
}

function getPriceTierValue(
  prices: StockMasterRowDto["prices"] | StockSkuDto["prices"],
  tier: "p1" | "p2" | "p3" | "p4" | "p5"
) {
  return prices[tier] ?? { excl: 0, incl: 0 };
}

function getEditorTitle(mode: EditorMode): string {
  switch (mode) {
    case "department":
      return "New Department";
    case "opening-balance":
      return "Record Opening Balance";
    case "parent-item":
      return "New Parent Item";
    case "sku-create":
      return "New SKU";
    case "sku-edit":
      return "Edit SKU";
    default:
      return "Editor";
  }
}

async function invalidateStockQueries(queryClient: QueryClient) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["stock-master"] }),
    queryClient.invalidateQueries({ queryKey: ["stock-sku"] }),
    queryClient.invalidateQueries({ queryKey: ["stock-history"] }),
    queryClient.invalidateQueries({ queryKey: ["parent-items"] }),
    queryClient.invalidateQueries({ queryKey: ["departments"] })
  ]);
}
