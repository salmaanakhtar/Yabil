import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, InlineNotification, Layer, Tile } from "@carbon/react";
import { PageShell } from "@yabil/ui";
import type { SetupStatusDto } from "@yabil/contracts";

import { useAuth } from "./auth/auth-provider";
import { bootstrapPlatform, getSetupStatus } from "./lib/auth-api";
import { BootstrapScreen } from "./screens/bootstrap-screen";
import { CompanySelectionScreen } from "./screens/company-selection-screen";
import { LoginScreen } from "./screens/login-screen";
import { StockWorkbenchScreen } from "./screens/stock-workbench";
import { GrvsWorkbenchScreen } from "./screens/grvs-workbench";
import { SuppliersWorkbenchScreen } from "./screens/suppliers-workbench";
import { CustomersWorkbenchScreen } from "./screens/customers-workbench";
import { SalesOrdersWorkbenchScreen } from "./screens/sales-orders-workbench";
import { InvoicesWorkbenchScreen } from "./screens/invoices-workbench";
import { ReportsWorkbenchScreen } from "./screens/reports-workbench";
import { type AppModule } from "./components/module-navigation";

const modulePermissions: Partial<Record<AppModule, "view_financials" | "view_grvs" | "view_sales_orders" | "view_invoices">> = {
  customers: "view_financials",
  grvs: "view_grvs",
  invoices: "view_invoices",
  "sales-orders": "view_sales_orders",
  suppliers: "view_financials"
  ,reports: "view_financials"
};

export function App() {
  const queryClient = useQueryClient();
  const auth = useAuth();
  const [isBusy, setIsBusy] = useState(false);
  const [setupStatus, setSetupStatus] = useState<SetupStatusDto | null>(null);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [isCheckingSetup, setIsCheckingSetup] = useState(true);
  const [activeModule, setActiveModule] = useState<AppModule>("stock");
  const activeModulePermission = modulePermissions[activeModule];
  const canViewActiveModule = !activeModulePermission || auth.activePermissions.includes(activeModulePermission);

  useEffect(() => {
    if (!canViewActiveModule) {
      setActiveModule("stock");
    }
  }, [canViewActiveModule]);

  useEffect(() => {
    let isCancelled = false;

    if (auth.isLoading || auth.session) {
      setIsCheckingSetup(false);
      return () => {
        isCancelled = true;
      };
    }

    setIsCheckingSetup(true);
    setSetupError(null);

    void (async () => {
      try {
        const status = await getSetupStatus();

        if (!isCancelled) {
          setSetupStatus(status);
        }
      } catch (error) {
        if (!isCancelled) {
          setSetupError(
            error instanceof Error ? error.message : "Failed to load platform setup status."
          );
        }
      } finally {
        if (!isCancelled) {
          setIsCheckingSetup(false);
        }
      }
    })();

    return () => {
      isCancelled = true;
    };
  }, [auth.isLoading, auth.session]);

  if (auth.isLoading || isCheckingSetup) {
    return (
      <PageShell
        eyebrow="Platform status"
        subtitle="Restoring your desktop session and checking whether platform setup is required."
        title="Loading"
      >
        <Button disabled kind="primary">
          Loading session...
        </Button>
      </PageShell>
    );
  }

  if (!auth.session) {
    if (setupError) {
      return (
        <PageShell
          eyebrow="Phase 5 first-run setup"
          subtitle="The desktop app could not determine whether the platform is ready for sign-in."
          title="Setup Status Unavailable"
        >
          <Layer>
            <Tile className="auth-panel">
              <InlineNotification
                kind="error"
                lowContrast
                subtitle={setupError}
                title="Startup check failed"
              />
            </Tile>
          </Layer>
        </PageShell>
      );
    }

    if (setupStatus?.setupState === "bootstrap_required") {
      return (
        <BootstrapScreen
          isBusy={isBusy}
          onSubmit={async (input) => {
            setIsBusy(true);

            try {
              await bootstrapPlatform(input);
              setSetupStatus({
                companyCount: 1,
                reason: null,
                setupState: "ready",
                userCount: 1
              });
              queryClient.clear();
            } finally {
              setIsBusy(false);
            }
          }}
        />
      );
    }

    if (setupStatus?.setupState === "inconsistent") {
      return (
        <PageShell
          eyebrow="Phase 5 first-run setup"
          subtitle="The shared backend contains partial platform records and cannot continue automatically."
          title="Manual Recovery Required"
        >
          <Layer>
            <Tile className="auth-panel">
              <InlineNotification
                kind="error"
                lowContrast
                subtitle={setupStatus.reason ?? "Platform setup is inconsistent."}
                title="Bootstrap blocked"
              />
            </Tile>
          </Layer>
        </PageShell>
      );
    }

    return (
      <LoginScreen
        isBusy={isBusy}
        onLogin={async (input) => {
          setIsBusy(true);

          try {
            await auth.login(input);
            const status = await getSetupStatus();
            setSetupStatus(status);
            queryClient.clear();
          } finally {
            setIsBusy(false);
          }
        }}
      />
    );
  }

  if (!auth.session.activeCompanyId) {
    return (
      <CompanySelectionScreen
        isBusy={isBusy}
        onLogout={async () => {
          setIsBusy(true);

          try {
            await auth.logout();
            queryClient.clear();
          } finally {
            setIsBusy(false);
          }
        }}
        onSelectCompany={async (companyId) => {
          setIsBusy(true);

          try {
            await auth.selectCompany(companyId);
            queryClient.clear();
          } finally {
            setIsBusy(false);
          }
        }}
        session={auth.session}
      />
    );
  }

  // A session change must never leave a restricted workspace mounted.
  if (!canViewActiveModule) {
    return <StockWorkbenchScreen onNavigate={setActiveModule} />;
  }

  if (activeModule === "suppliers") {
    return <SuppliersWorkbenchScreen onNavigate={setActiveModule} />;
  }

  if (activeModule === "grvs") {
    return <GrvsWorkbenchScreen onNavigate={setActiveModule} />;
  }

  if (activeModule === "customers") {
    return <CustomersWorkbenchScreen onNavigate={setActiveModule} />;
  }

  if (activeModule === "sales-orders") {
    return <SalesOrdersWorkbenchScreen onNavigate={setActiveModule} />;
  }

  if (activeModule === "invoices") {
    return <InvoicesWorkbenchScreen onNavigate={setActiveModule} />;
  }

  if (activeModule === "reports") {
    return <ReportsWorkbenchScreen onNavigate={setActiveModule} />;
  }

  return <StockWorkbenchScreen onNavigate={setActiveModule} />;
}
