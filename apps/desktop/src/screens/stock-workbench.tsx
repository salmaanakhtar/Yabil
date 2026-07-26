import {
  Button,
  InlineNotification,
  Layer,
  Select,
  SelectItem,
  TextArea,
  TextInput,
  Tile
} from "@carbon/react";
import { Add, Edit, Save, TrashCan } from "@carbon/icons-react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  useDeferredValue,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction
} from "react";
import { PageShell } from "@yabil/ui";
import type {
  CreateDepartmentInputDto,
  CreateParentItemInputDto,
  CreateStockSkuInputDto,
  ParentItemDto,
  OpeningBalanceInputDto,
  StockMasterRowDto,
  StockSkuDto,
  UpdateStockSkuInputDto
} from "@yabil/contracts";

import { useAuth } from "../auth/auth-provider";
import { type AppModule, ModuleNavigation } from "../components/module-navigation";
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

interface SkuFormFields {
  barcode: string;
  description: string;
  p1: string;
  p2: string;
  p3: string;
  p4: string;
  p5: string;
  quantityLabel: string;
  stockCode: string;
  supplierReference: string;
  unitPrice: string;
  uom: string;
  variantAttributes: VariantRowState[];
}

interface DepartmentFormState {
  code: string;
  name: string;
}

interface ParentItemWorkflowState extends SkuFormFields {
  departmentId: string;
  itemName: string;
}

interface SkuFormState extends SkuFormFields {
  parentItemId: string;
  status: "active" | "inactive";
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

const UOM_OPTIONS = [
  { label: "Each", value: "ea" },
  { label: "Millilitre", value: "ml" },
  { label: "Litre", value: "l" },
  { label: "Gram", value: "g" },
  { label: "Kilogram", value: "kg" },
  { label: "Pack", value: "pack" },
  { label: "Case", value: "case" },
  { label: "Box", value: "box" }
] as const;

export function StockWorkbenchScreen({ onNavigate }: { onNavigate: (module: AppModule) => void }) {
  const { hasPermission, session } = useAuth();
  const queryClient = useQueryClient();
  const [editorMode, setEditorMode] = useState<EditorMode>("none");
  const [notice, setNotice] = useState<Notice>(null);
  const [searchInput, setSearchInput] = useState("");
  const deferredSearch = useDeferredValue(searchInput);
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"active" | "all" | "inactive">("active");
  const [selectedSkuId, setSelectedSkuId] = useState<string | null>(null);
  const [departmentForm, setDepartmentForm] = useState<DepartmentFormState>(initialDepartmentForm);
  const [parentItemForm, setParentItemForm] = useState<ParentItemWorkflowState>(
    createEmptyParentItemForm()
  );
  const [skuForm, setSkuForm] = useState<SkuFormState>(createEmptySkuForm());
  const [openingBalanceForm, setOpeningBalanceForm] = useState<OpeningBalanceFormState>(
    createOpeningBalanceForm
  );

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

  function prefetchSkuDetail(skuId: string) {
    void queryClient.prefetchQuery({
      queryFn: () => getStockSku(skuId),
      queryKey: ["stock-sku", session?.activeCompanyId, skuId]
    });
    void queryClient.prefetchQuery({
      queryFn: () => getHistorySummary(skuId),
      queryKey: ["stock-history", session?.activeCompanyId, skuId]
    });
  }

  useEffect(() => {
    const rows = stockMasterQuery.data ?? [];

    if (rows.length === 0) {
      if (selectedSkuId) {
        setSelectedSkuId(null);
      }
      return;
    }

    if (selectedSkuId && !rows.some((row) => row.skuId === selectedSkuId)) {
      setSelectedSkuId(null);
    }
  }, [selectedSkuId, stockMasterQuery.data]);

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
    mutationFn: async ({
      parentItem,
      sku
    }: {
      parentItem: CreateParentItemInputDto;
      sku: Omit<CreateStockSkuInputDto, "parentItemId">;
    }) => {
      const createdParentItem = await createParentItem(parentItem);
      const createdSku = await createStockSku({
        ...sku,
        parentItemId: createdParentItem.id
      });

      return {
        parentItem: createdParentItem,
        sku: createdSku
      };
    },
    onError: (error: Error) => setNotice({ kind: "error", message: error.message }),
    onSuccess: async ({ sku }) => {
      await invalidateStockQueries(queryClient);
      setSelectedSkuId(sku.id);
      setParentItemForm(createEmptyParentItemForm());
      setEditorMode("none");
      setNotice({
        kind: "success",
        message: "Parent item and first SKU created."
      });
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
      setOpeningBalanceForm(createOpeningBalanceForm());
      setNotice({ kind: "success", message: "Opening balance recorded." });
    }
  });

  const selectedSkuRow =
    stockMasterQuery.data?.find((row) => row.skuId === selectedSkuId) ?? null;
  const loading =
    departmentsQuery.isLoading || parentItemsQuery.isLoading || stockMasterQuery.isLoading;
  const tableRows = stockMasterQuery.data ?? [];
  const canManageDepartments = hasPermission("manage_departments");
  const canManageParentItems = hasPermission("manage_parent_items");
  const canManageSkus = hasPermission("manage_skus");
  const canRecordOpeningBalances = hasPermission("record_opening_balances");
  const canDeactivateSkus = hasPermission("deactivate_skus");
  const canCreateParentItem = canManageParentItems && (departmentsQuery.data?.length ?? 0) > 0;
  const canCreateSku = canManageSkus && (parentItemsQuery.data?.length ?? 0) > 0;
  const isDetailVisible = Boolean(selectedSkuId);
  const isBusy =
    createDepartmentMutation.isPending ||
    createParentItemMutation.isPending ||
    createSkuMutation.isPending ||
    deactivateSkuMutation.isPending ||
    openingBalanceMutation.isPending ||
    updateSkuMutation.isPending;

  async function applySkuDefaultsFromParent(parentItemId: string): Promise<void> {
    const parentTemplate = await resolveParentTemplate(parentItemId, queryClient, tableRows);

    setSkuForm((current) => ({
      ...current,
      parentItemId,
      ...getTemplateFields(parentTemplate)
    }));
  }

  return (
    <PageShell
      mode="desktop"
      showHeader={false}
      title="Stock Master"
    >
      <div className="stock-workspace">
        <ModuleNavigation active="stock" onNavigate={onNavigate} />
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

        <Layer>
          <Tile className="stock-nav-bar">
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
            </div>
          </Tile>
        </Layer>
        <div
          className={`stock-layout${isDetailVisible ? " stock-layout--detail-open" : ""}`}
        >
          <Layer>
            <Tile className="stock-panel stock-panel--table">
              <div className="stock-panel__header stock-panel__header--master">
                <div className="stock-panel__title-group">
                  <h2>Stock master</h2>
                  <span>{tableRows.length} items</span>
                </div>
                {canManageDepartments || canManageParentItems || canManageSkus ? (
                  <div className="stock-panel__header-actions">
                    {canManageDepartments ? (
                      <Button
                        kind="tertiary"
                        onClick={() => {
                          setDepartmentForm(initialDepartmentForm);
                          setEditorMode("department");
                        }}
                        renderIcon={Add}
                        size="sm"
                      >
                        New Department
                      </Button>
                    ) : null}
                    {canManageParentItems ? (
                      <Button
                        disabled={!canCreateParentItem}
                        kind="tertiary"
                        onClick={() => {
                          setParentItemForm(
                            createEmptyParentItemForm(departmentsQuery.data?.[0]?.id ?? "")
                          );
                          setEditorMode("parent-item");
                        }}
                        renderIcon={Add}
                        size="sm"
                      >
                        New Parent Item
                      </Button>
                    ) : null}
                    {canManageSkus ? (
                      <Button
                        disabled={!canCreateSku}
                        onClick={() => {
                          const defaultParentId = parentItemsQuery.data?.[0]?.id ?? "";
                          setSkuForm(createEmptySkuForm(defaultParentId));
                          setEditorMode("sku-create");

                          if (defaultParentId) {
                            void applySkuDefaultsFromParent(defaultParentId);
                          }
                        }}
                        renderIcon={Add}
                        size="sm"
                      >
                        New SKU
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {loading ? (
                <p className="stock-muted">Loading stock master...</p>
              ) : tableRows.length === 0 ? (
                <div className="stock-empty-state">
                  <p>No stock rows yet.</p>
                  <p>Create a department, then a parent item with its first SKU to begin.</p>
                </div>
              ) : (
                <div className="stock-table-wrapper">
                  <table className="stock-sample-table">
                    <thead>
                      <tr>
                        <th>Department</th>
                        <th>Stock Code</th>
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
                        <th>Barcode</th>
                        <th>Supplier Ref</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tableRows.map((row) => (
                        <tr
                          className={row.skuId === selectedSkuId ? "stock-row--selected" : undefined}
                          key={row.skuId}
                          onMouseEnter={() => prefetchSkuDetail(row.skuId)}
                          onClick={() =>
                            setSelectedSkuId((current) => (current === row.skuId ? null : row.skuId))
                          }
                        >
                          <td>{row.departmentName}</td>
                          <td>{row.stockCode}</td>
                          <td>{formatStockMasterDescription(row)}</td>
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
                          <td>{row.barcode}</td>
                          <td>{row.supplierReference ?? "-"}</td>
                          <td>{row.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Tile>
          </Layer>

          {isDetailVisible ? (
            <Layer>
              <Tile className="stock-panel stock-panel--detail">
                <div className="stock-panel__header">
                  <h2>Item detail</h2>
                  <div className="stock-detail-actions">
                    <Button
                      kind="ghost"
                      onClick={() => setSelectedSkuId(null)}
                      size="sm"
                    >
                      Close
                    </Button>
                    {selectedSkuRow &&
                    (canManageSkus || canRecordOpeningBalances || canDeactivateSkus) ? (
                      <>
                        {canManageSkus ? (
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
                        ) : null}
                        {canRecordOpeningBalances ? (
                          <Button
                            disabled={!selectedSkuId}
                            kind="ghost"
                            onClick={() => {
                              setOpeningBalanceForm({
                                ...createOpeningBalanceForm(),
                                unitCost: selectedSkuQuery.data
                                  ? String(selectedSkuQuery.data.lastCost)
                                  : ""
                              });
                              setEditorMode("opening-balance");
                            }}
                            renderIcon={Add}
                            size="sm"
                          >
                            Opening Balance
                          </Button>
                        ) : null}
                        {canDeactivateSkus ? (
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
                        ) : null}
                      </>
                    ) : null}
                  </div>
                </div>

                {selectedSkuQuery.isLoading || historySummaryQuery.isLoading ? (
                  <div className="stock-detail-content">
                    <div className="stock-detail-grid">
                      <DetailItem label="Department" value={selectedSkuRow?.departmentName ?? "-"} />
                      <DetailItem label="Parent Item" value={selectedSkuRow?.itemName ?? "-"} />
                      <DetailItem label="Description" value={selectedSkuRow?.description ?? "-"} />
                      <DetailItem label="Stock Code" value={selectedSkuRow?.stockCode ?? "-"} />
                      <DetailItem label="On hand" value={selectedSkuRow ? formatMoney(selectedSkuRow.currentOnHand) : "-"} />
                      <DetailItem label="Status" value={selectedSkuRow?.status ?? "-"} />
                    </div>
                    <p className="stock-muted">Loading remaining item detail and history...</p>
                  </div>
                ) : !selectedSkuRow || !selectedSkuQuery.data || !historySummaryQuery.data ? (
                  <div className="stock-empty-state">
                    <p>Select a stock row to view its detail.</p>
                  </div>
                ) : (
                  <div className="stock-detail-content">
                  <div className="stock-detail-grid">
                    <DetailItem label="Department" value={selectedSkuRow.departmentName} />
                    <DetailItem label="Parent Item" value={selectedSkuRow.itemName} />
                    <DetailItem label="Description" value={selectedSkuQuery.data.description} />
                    <DetailItem label="Stock Code" value={selectedSkuQuery.data.stockCode} />
                    <DetailItem label="Barcode" value={selectedSkuQuery.data.barcode} />
                    <DetailItem
                      label="Supplier Ref"
                      value={selectedSkuQuery.data.supplierReference ?? "-"}
                    />
                    <DetailItem
                      label="Quantity"
                      value={selectedSkuQuery.data.packaging.packLabel}
                    />
                    <DetailItem label="UoM" value={selectedSkuQuery.data.packaging.baseUom} />
                    <DetailItem
                      label="Unit Price"
                      value={formatMoney(selectedSkuQuery.data.lastCost)}
                    />
                    <DetailItem
                      label="Current On Hand"
                      value={formatMoney(historySummaryQuery.data.currentOnHand)}
                    />
                    <DetailItem
                      label="First Sold"
                      value={formatDate(historySummaryQuery.data.firstSoldAt)}
                    />
                    <DetailItem
                      label="Last Sold"
                      value={formatDate(historySummaryQuery.data.lastSoldAt)}
                    />
                    <DetailItem
                      label="Last Sale Price"
                      value={formatLastSalePrice(selectedSkuQuery.data.lastSalePriceIncl, selectedSkuQuery.data.lastSalePriceExcl)}
                    />
                    <DetailItem
                      label="First Purchase"
                      value={formatDate(historySummaryQuery.data.firstPurchasedAt)}
                    />
                    <DetailItem
                      label="Last Purchase"
                      value={formatDate(historySummaryQuery.data.lastPurchasedAt)}
                    />
                    <DetailItem
                      label="P1"
                      value={formatPricePair(selectedSkuQuery.data.prices, "p1")}
                    />
                    <DetailItem
                      label="P2"
                      value={formatPricePair(selectedSkuQuery.data.prices, "p2")}
                    />
                    <DetailItem
                      label="P3"
                      value={formatPricePair(selectedSkuQuery.data.prices, "p3")}
                    />
                    <DetailItem
                      label="P4"
                      value={formatPricePair(selectedSkuQuery.data.prices, "p4")}
                    />
                    <DetailItem
                      label="P5"
                      value={formatPricePair(selectedSkuQuery.data.prices, "p5")}
                    />
                    <DetailItem label="Status" value={selectedSkuQuery.data.status} />
                  </div>

                  <div className="stock-detail-variants">
                    <p className="stock-detail-label">Variant attributes</p>
                    {selectedSkuQuery.data.variantAttributes.length > 0 ? (
                      <div>
                        {selectedSkuQuery.data.variantAttributes.map((variant) => (
                          <span
                            className="stock-variant-chip"
                            key={`${variant.name}-${variant.value}`}
                          >
                            {variant.name}: {variant.value}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="stock-muted">No variant attributes recorded.</p>
                    )}
                  </div>
                  </div>
                )}
              </Tile>
            </Layer>
          ) : null}
        </div>
      </div>

      {editorMode !== "none" ? (
        <ModalFrame
          busy={isBusy}
          onClose={() => setEditorMode("none")}
          title={getEditorTitle(editorMode)}
        >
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
                <Button disabled={createDepartmentMutation.isPending} renderIcon={Save} type="submit">
                  {createDepartmentMutation.isPending ? "Saving..." : "Save Department"}
                </Button>
              </div>
            </form>
          ) : null}

          {editorMode === "parent-item" ? (
            <form
              className="stock-form-grid"
              onSubmit={(event) => {
                event.preventDefault();

                let skuPayload: Omit<CreateStockSkuInputDto, "parentItemId">;

                try {
                  skuPayload = buildParentItemSkuPayload(parentItemForm);
                } catch (error) {
                  setNotice({
                    kind: "error",
                    message:
                      error instanceof Error ? error.message : "Enter a valid first SKU."
                  });
                  return;
                }

                void createParentItemMutation.mutate({
                  parentItem: {
                    departmentId: parentItemForm.departmentId,
                    itemName: parentItemForm.itemName.trim()
                  },
                  sku: skuPayload
                });
              }}
            >
              <div className="stock-form-section-title">
                <h3>Parent item</h3>
                <p>Create the item and its first SKU in one step.</p>
              </div>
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

              <div className="stock-form-section-title stock-form-section-title--full">
                <h3>First SKU</h3>
                <p>Future SKUs under this item will start from these values.</p>
              </div>
              <SkuFields form={parentItemForm} setForm={setParentItemForm} />

              <div className="stock-form-actions">
                <Button disabled={createParentItemMutation.isPending} renderIcon={Save} type="submit">
                  {createParentItemMutation.isPending
                    ? "Saving..."
                    : "Save Parent Item and First SKU"}
                </Button>
              </div>
            </form>
          ) : null}

          {editorMode === "sku-create" || editorMode === "sku-edit" ? (
            <form
              className="stock-form-grid"
              onSubmit={(event) => {
                event.preventDefault();

                let payload: CreateStockSkuInputDto & UpdateStockSkuInputDto;

                try {
                  payload = buildSkuPayload(skuForm);
                } catch (error) {
                  setNotice({
                    kind: "error",
                    message:
                      error instanceof Error ? error.message : "Enter a valid SKU."
                  });
                  return;
                }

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
              <SkuFields
                form={skuForm}
                onParentItemSelect={(parentItemId) => void applySkuDefaultsFromParent(parentItemId)}
                parentItems={parentItemsQuery.data ?? []}
                setForm={setSkuForm}
                showParentItemSelect
                showStatus={editorMode === "sku-edit"}
              />

              <div className="stock-form-actions">
                <Button
                  disabled={createSkuMutation.isPending || updateSkuMutation.isPending}
                  renderIcon={Save}
                  type="submit"
                >
                  {editorMode === "sku-create"
                    ? createSkuMutation.isPending
                      ? "Saving..."
                      : "Save SKU"
                    : updateSkuMutation.isPending
                      ? "Saving..."
                      : "Update SKU"}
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
                onChange={(event) => updateField(setOpeningBalanceForm, "occurredAt", event.currentTarget.value)}
                type="datetime-local"
                value={openingBalanceForm.occurredAt}
              />
              <TextInput
                id="opening-balance-quantity"
                labelText="Quantity"
                onChange={(event) => updateField(setOpeningBalanceForm, "quantity", event.currentTarget.value)}
                type="number"
                value={openingBalanceForm.quantity}
              />
              <TextInput
                id="opening-balance-unit-cost"
                labelText="Unit cost"
                onChange={(event) => updateField(setOpeningBalanceForm, "unitCost", event.currentTarget.value)}
                type="number"
                value={openingBalanceForm.unitCost}
              />
              <TextArea
                id="opening-balance-note"
                labelText="Note"
                onChange={(event) => updateField(setOpeningBalanceForm, "note", event.currentTarget.value)}
                rows={4}
                value={openingBalanceForm.note}
              />
              <div className="stock-form-actions">
                <Button disabled={openingBalanceMutation.isPending} renderIcon={Save} type="submit">
                  {openingBalanceMutation.isPending ? "Saving..." : "Record Opening Balance"}
                </Button>
              </div>
            </form>
          ) : null}
        </ModalFrame>
      ) : null}
    </PageShell>
  );
}

function SkuFields<T extends SkuFormFields & Partial<Pick<SkuFormState, "parentItemId" | "status">>>({
  form,
  onParentItemSelect,
  parentItems,
  setForm,
  showParentItemSelect = false,
  showStatus = false
}: {
  form: T;
  onParentItemSelect?: (parentItemId: string) => void;
  parentItems?: ParentItemDto[];
  setForm: Dispatch<SetStateAction<T>>;
  showParentItemSelect?: boolean;
  showStatus?: boolean;
}) {
  return (
    <>
      {showParentItemSelect ? (
        <Select
          id="sku-parent-item"
          labelText="Parent item"
          onChange={(event) => {
            const parentItemId = event.currentTarget.value;

            setForm((current) => ({
              ...current,
              parentItemId
            }));
            onParentItemSelect?.(parentItemId);
          }}
          value={form.parentItemId ?? ""}
        >
          <SelectItem text="Select parent item" value="" />
          {(parentItems ?? []).map((parentItem) => (
            <SelectItem key={parentItem.id} text={parentItem.itemName} value={parentItem.id} />
          ))}
        </Select>
      ) : null}

      <TextInput
        id="sku-description"
        labelText="Description"
        onChange={(event) => updateField(setForm, "description", event.currentTarget.value)}
        value={form.description}
      />
      <TextInput
        id="sku-stock-code"
        labelText="Stock code"
        onChange={(event) => updateField(setForm, "stockCode", event.currentTarget.value)}
        value={form.stockCode}
      />
      <TextInput
        id="sku-barcode"
        labelText="Barcode"
        onChange={(event) => updateField(setForm, "barcode", event.currentTarget.value)}
        value={form.barcode}
      />
      <TextInput
        id="sku-supplier-reference"
        labelText="Supplier reference"
        onChange={(event) => updateField(setForm, "supplierReference", event.currentTarget.value)}
        value={form.supplierReference}
      />
      <TextInput
        id="sku-quantity-label"
        labelText="Quantity"
        onChange={(event) => updateField(setForm, "quantityLabel", event.currentTarget.value)}
        placeholder="12x100 or 15"
        value={form.quantityLabel}
      />
      <Select
        id="sku-uom"
        labelText="UoM"
        onChange={(event) => updateField(setForm, "uom", event.currentTarget.value)}
        value={form.uom}
      >
        {UOM_OPTIONS.map((option) => (
          <SelectItem key={option.value} text={option.label} value={option.value} />
        ))}
      </Select>
      <TextInput
        id="sku-unit-price"
        labelText="Unit price"
        onChange={(event) => updateField(setForm, "unitPrice", event.currentTarget.value)}
        type="number"
        value={form.unitPrice}
      />

      {showStatus ? (
        <Select
          id="sku-status"
          labelText="Status"
          onChange={(event) =>
            setForm((current) => ({
              ...current,
              status: event.currentTarget.value as "active" | "inactive"
            }))
          }
          value={form.status ?? "active"}
        >
          <SelectItem text="Active" value="active" />
          <SelectItem text="Inactive" value="inactive" />
        </Select>
      ) : null}

      {(["p1", "p2", "p3", "p4", "p5"] as const).map((tier) => (
        <div className="stock-form-price-row" key={tier}>
          <TextInput
            id={`sku-${tier}-incl`}
            labelText={`${tier.toUpperCase()} Incl`}
            onChange={(event) => updateField(setForm, tier, event.currentTarget.value)}
            type="number"
            value={form[tier]}
          />
          <TextInput
            id={`sku-${tier}-excl`}
            labelText={`${tier.toUpperCase()} Excl`}
            readOnly
            value={formatMoney(calculateExclusivePreview(form[tier]))}
          />
        </div>
      ))}

      <div className="stock-variant-editor">
        <div className="stock-panel__header">
          <h3>Variant attributes</h3>
          <Button
            kind="ghost"
            onClick={() =>
              setForm((current) => ({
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

        {form.variantAttributes.map((attribute, index) => (
          <div className="stock-variant-row" key={index}>
            <TextInput
              id={`variant-name-${index}`}
              labelText="Name"
              onChange={(event) =>
                updateVariantField(index, "name", event.currentTarget.value, setForm)
              }
              value={attribute.name}
            />
            <TextInput
              id={`variant-value-${index}`}
              labelText="Value"
              onChange={(event) =>
                updateVariantField(index, "value", event.currentTarget.value, setForm)
              }
              value={attribute.value}
            />
            <Button
              kind="ghost"
              onClick={() =>
                setForm((current) => ({
                  ...current,
                  variantAttributes: current.variantAttributes.filter(
                    (_item, currentIndex) => currentIndex !== index
                  )
                }))
              }
              size="sm"
              type="button"
            >
              Remove
            </Button>
          </div>
        ))}
      </div>
    </>
  );
}

function ModalFrame({
  busy,
  children,
  onClose,
  title
}: {
  busy: boolean;
  children: ReactNode;
  onClose: () => void;
  title: string;
}) {
  return (
    <div className="stock-modal-backdrop" role="presentation">
      <Layer>
        <Tile className="stock-modal" role="dialog" aria-modal="true" aria-label={title}>
          <div className="stock-panel__header">
            <h2>{title}</h2>
            <Button disabled={busy} kind="ghost" onClick={onClose} size="sm" type="button">
              Close
            </Button>
          </div>
          {children}
        </Tile>
      </Layer>
    </div>
  );
}

function formatLastSalePrice(incl: number | null | undefined, excl: number | null | undefined): string {
  if (incl === null || incl === undefined || excl === null || excl === undefined) {
    return "-";
  }

  return `${formatMoney(incl)} incl / ${formatMoney(excl)} excl`;
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="stock-detail-item">
      <p className="stock-detail-label">{label}</p>
      <p className="stock-detail-value">{value}</p>
    </div>
  );
}

function formatStockMasterDescription(row: StockMasterRowDto): string {
  const itemName = row.itemName.trim();
  const description = row.description.trim();

  if (!itemName) {
    return description;
  }

  if (!description) {
    return itemName;
  }

  if (description.toLowerCase().startsWith(itemName.toLowerCase())) {
    return description;
  }

  return `${itemName} ${description}`;
}

function createEmptyVariantAttributes(): VariantRowState[] {
  return [{ name: "", value: "" }];
}

function createOpeningBalanceForm(): OpeningBalanceFormState {
  return {
    note: "",
    occurredAt: new Date().toISOString().slice(0, 16),
    quantity: "",
    unitCost: ""
  };
}

function createEmptySkuFields(): SkuFormFields {
  return {
    barcode: "",
    description: "",
    p1: "",
    p2: "",
    p3: "",
    p4: "",
    p5: "",
    quantityLabel: "",
    stockCode: "",
    supplierReference: "",
    unitPrice: "",
    uom: UOM_OPTIONS[0].value,
    variantAttributes: createEmptyVariantAttributes()
  };
}

function createEmptyParentItemForm(departmentId = ""): ParentItemWorkflowState {
  return {
    ...createEmptySkuFields(),
    departmentId,
    itemName: ""
  };
}

function createEmptySkuForm(parentItemId = ""): SkuFormState {
  return {
    ...createEmptySkuFields(),
    parentItemId,
    status: "active"
  };
}

function createSkuFormFromDto(sku: StockSkuDto): SkuFormState {
  return {
    barcode: sku.barcode,
    description: sku.description,
    p1: String(getPriceTierValue(sku.prices, "p1").incl),
    p2: String(getPriceTierValue(sku.prices, "p2").incl),
    p3: String(getPriceTierValue(sku.prices, "p3").incl),
    p4: String(getPriceTierValue(sku.prices, "p4").incl),
    p5: String(getPriceTierValue(sku.prices, "p5").incl),
    parentItemId: sku.parentItemId,
    quantityLabel: sku.packaging.packLabel,
    status: sku.status,
    stockCode: sku.stockCode,
    supplierReference: sku.supplierReference ?? "",
    unitPrice: String(sku.lastCost),
    uom: sku.packaging.baseUom,
    variantAttributes:
      sku.variantAttributes.length > 0 ? sku.variantAttributes : createEmptyVariantAttributes()
  };
}

function buildParentItemSkuPayload(
  form: ParentItemWorkflowState
): Omit<CreateStockSkuInputDto, "parentItemId"> {
  const skuPayload = buildSkuPayload({
    ...form,
    parentItemId: "pending-parent-id",
    status: "active"
  });

  const { parentItemId: _removed, ...rest } = skuPayload;
  return rest;
}

function buildSkuPayload(form: SkuFormState): CreateStockSkuInputDto & UpdateStockSkuInputDto {
  return {
    barcode: form.barcode.trim(),
    description: form.description.trim(),
    lastCost: Number(form.unitPrice),
    packaging: {
      baseUom: form.uom.trim(),
      conversionFactor: parseQuantityMultiplier(form.quantityLabel),
      packLabel: form.quantityLabel.trim()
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

function getTemplateFields(template: StockSkuDto | null): Partial<SkuFormState> {
  if (!template) {
    return {
      p1: "",
      p2: "",
      p3: "",
      p4: "",
      p5: "",
      quantityLabel: "",
      supplierReference: "",
      unitPrice: "",
      uom: UOM_OPTIONS[0].value
    };
  }

  return {
    p1: String(getPriceTierValue(template.prices, "p1").incl),
    p2: String(getPriceTierValue(template.prices, "p2").incl),
    p3: String(getPriceTierValue(template.prices, "p3").incl),
    p4: String(getPriceTierValue(template.prices, "p4").incl),
    p5: String(getPriceTierValue(template.prices, "p5").incl),
    quantityLabel: template.packaging.packLabel,
    supplierReference: template.supplierReference ?? "",
    unitPrice: String(template.lastCost),
    uom: template.packaging.baseUom
  };
}

async function resolveParentTemplate(
  parentItemId: string,
  queryClient: QueryClient,
  rows: StockMasterRowDto[]
): Promise<StockSkuDto | null> {
  const templateRow = rows.find((row) => row.parentItemId === parentItemId);

  if (!templateRow) {
    return null;
  }

  return queryClient.fetchQuery({
    queryFn: () => getStockSku(templateRow.skuId),
    queryKey: ["stock-sku-template", templateRow.skuId]
  });
}

function updateField<T, K extends keyof T>(
  setState: Dispatch<SetStateAction<T>>,
  key: K,
  value: T[K]
) {
  setState((current) => ({
    ...current,
    [key]: value
  }));
}

function updateVariantField<T extends { variantAttributes: VariantRowState[] }>(
  index: number,
  key: keyof VariantRowState,
  value: string,
  setState: Dispatch<SetStateAction<T>>
) {
  setState((current) => ({
    ...current,
    variantAttributes: current.variantAttributes.map((attribute, currentIndex) =>
      currentIndex === index ? { ...attribute, [key]: value } : attribute
    )
  }));
}

function parseQuantityMultiplier(value: string): number {
  const normalized = value.trim().toLowerCase().replace(/\s+/g, "");

  if (!normalized) {
    throw new Error("Quantity is required.");
  }

  const parts = normalized.split("x").filter((part) => part.length > 0);

  if (parts.length === 0) {
    throw new Error("Quantity is required.");
  }

  const multiplier = parts.reduce((total, part) => {
    const numeric = Number(part);

    if (!Number.isFinite(numeric) || numeric <= 0) {
      throw new Error("Quantity must use values like 12x100 or 15.");
    }

    return total * numeric;
  }, 1);

  return multiplier;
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

function formatPricePair(prices: StockSkuDto["prices"], tier: "p1" | "p2" | "p3" | "p4" | "p5") {
  const price = getPriceTierValue(prices, tier);
  return `${formatMoney(price.incl)} incl / ${formatMoney(price.excl)} excl`;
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
