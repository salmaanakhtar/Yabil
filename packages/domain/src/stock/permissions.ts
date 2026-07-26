import type { UserRole } from "./types.js";

export const STOCK_PERMISSION_KEYS = [
  "deactivate_skus",
  "manage_departments",
  "manage_parent_items",
  "manage_skus",
  "manage_suppliers",
  "manage_grvs",
  "manage_customers",
  "manage_sales_orders",
  "record_opening_balances",
  "record_stock_movements",
  "void_grvs",
  "view_grvs",
  "view_invoices",
  "view_financials",
  "manage_payments",
  "view_sales_orders",
  "view_stock"
] as const;

export type StockPermission = (typeof STOCK_PERMISSION_KEYS)[number];

const rolePermissions: Record<UserRole, readonly StockPermission[]> = {
  admin: STOCK_PERMISSION_KEYS,
  standard_user: ["view_stock", "view_financials", "manage_payments"],
  stock_manager: [
    "deactivate_skus",
    "manage_parent_items",
    "manage_skus",
    "manage_suppliers",
    "manage_grvs",
    "manage_customers",
    "manage_sales_orders",
    "record_opening_balances",
    "record_stock_movements",
    "void_grvs",
    "view_grvs",
    "view_invoices",
    "view_financials",
    "manage_payments",
    "view_sales_orders",
    "view_stock"
  ]
};

export function getStockPermissionsForRole(role: UserRole): StockPermission[] {
  return [...rolePermissions[role]];
}

export function hasStockPermission(role: UserRole, permission: StockPermission): boolean {
  return rolePermissions[role].includes(permission);
}
