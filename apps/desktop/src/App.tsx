import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@carbon/react";
import { PageShell } from "@yabil/ui";

import { useAuth } from "./auth/auth-provider";
import { CompanySelectionScreen } from "./screens/company-selection-screen";
import { LoginScreen } from "./screens/login-screen";
import { StockWorkbenchScreen } from "./screens/stock-workbench";

export function App() {
  const queryClient = useQueryClient();
  const auth = useAuth();
  const [isBusy, setIsBusy] = useState(false);

  if (auth.isLoading) {
    return (
      <PageShell
        eyebrow="Phase 4 access flow"
        subtitle="Restoring your desktop session."
        title="Loading"
      >
        <Button disabled kind="primary">
          Loading session...
        </Button>
      </PageShell>
    );
  }

  if (!auth.session) {
    return (
      <LoginScreen
        isBusy={isBusy}
        onLogin={async (input) => {
          setIsBusy(true);

          try {
            await auth.login(input);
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

  return <StockWorkbenchScreen />;
}
