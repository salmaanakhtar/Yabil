import { Button } from "@carbon/react";

import { useAuth } from "../auth/auth-provider";

export type AppModule = "customers" | "grvs" | "invoices" | "reports" | "sales-orders" | "stock" | "suppliers";

export function ModuleNavigation({ active, onNavigate }: { active: AppModule; onNavigate: (module: AppModule) => void }) {
  const { hasPermission, logout } = useAuth();
  const canViewFinancials = hasPermission("view_financials");
  const canViewGrvs = hasPermission("view_grvs");
  const canViewSalesOrders = hasPermission("view_sales_orders");
  const canViewInvoices = hasPermission("view_invoices");

  return (
    <nav className="module-navigation" aria-label="Application modules">
      <div className="module-navigation__links">
        <Button kind={active === "stock" ? "primary" : "ghost"} onClick={() => onNavigate("stock")} size="sm">Stock</Button>
        {canViewFinancials ? <Button kind={active === "suppliers" ? "primary" : "ghost"} onClick={() => onNavigate("suppliers")} size="sm">Suppliers</Button> : null}
        {canViewGrvs ? <Button kind={active === "grvs" ? "primary" : "ghost"} onClick={() => onNavigate("grvs")} size="sm">GRVs</Button> : null}
        {canViewFinancials ? <Button kind={active === "customers" ? "primary" : "ghost"} onClick={() => onNavigate("customers")} size="sm">Customers</Button> : null}
        {canViewSalesOrders ? <Button kind={active === "sales-orders" ? "primary" : "ghost"} onClick={() => onNavigate("sales-orders")} size="sm">Sales Orders</Button> : null}
        {canViewInvoices ? <Button kind={active === "invoices" ? "primary" : "ghost"} onClick={() => onNavigate("invoices")} size="sm">Invoices</Button> : null}
        {canViewFinancials ? <Button kind={active === "reports" ? "primary" : "ghost"} onClick={() => onNavigate("reports")} size="sm">Reports</Button> : null}
      </div>
      <Button kind="ghost" onClick={() => void logout()} size="sm">Sign Out</Button>
    </nav>
  );
}
