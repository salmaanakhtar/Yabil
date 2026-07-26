import {
  Button,
  InlineNotification,
  Layer,
  Section,
  TextInput,
  Tile
} from "@carbon/react";
import { useState } from "react";
import { PageShell } from "@yabil/ui";
import type { BootstrapSetupInputDto } from "@yabil/contracts";

interface BootstrapScreenProps {
  isBusy: boolean;
  onSubmit(input: BootstrapSetupInputDto): Promise<void>;
}

interface BootstrapFormState extends BootstrapSetupInputDto {
  confirmPassword: string;
}

export function BootstrapScreen({ isBusy, onSubmit }: BootstrapScreenProps) {
  const [form, setForm] = useState<BootstrapFormState>({
    adminDisplayName: "",
    adminPassword: "",
    adminUsername: "",
    companyName: "",
    confirmPassword: ""
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  return (
    <PageShell
      eyebrow="Phase 5 first-run setup"
      subtitle="Create the first company and administrator account before anyone can sign in."
      title="Initialize Yabil"
    >
      <div className="auth-layout">
        <Layer>
          <Tile className="auth-panel">
            <Section level={3}>
              <div className="auth-panel__header">
                <h2>Platform bootstrap</h2>
                <span>First tenant</span>
              </div>

              {errorMessage ? (
                <div className="auth-notice">
                  <InlineNotification
                    kind="error"
                    lowContrast
                    onCloseButtonClick={() => setErrorMessage(null)}
                    subtitle={errorMessage}
                    title="Setup failed"
                  />
                </div>
              ) : null}

              <form
                className="auth-form"
                onSubmit={(event) => {
                  event.preventDefault();

                  void (async () => {
                    if (form.adminPassword !== form.confirmPassword) {
                      setErrorMessage("Confirm password must match the admin password.");
                      return;
                    }

                    setErrorMessage(null);

                    try {
                      await onSubmit({
                        adminDisplayName: form.adminDisplayName,
                        adminPassword: form.adminPassword,
                        adminUsername: form.adminUsername,
                        companyName: form.companyName
                      });
                    } catch (error) {
                      setErrorMessage(getErrorMessage(error));
                    }
                  })();
                }}
              >
                <TextInput
                  id="bootstrap-company-name"
                  labelText="Company name"
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      companyName: event.currentTarget.value
                    }))
                  }
                  value={form.companyName}
                />
                <TextInput
                  id="bootstrap-admin-display-name"
                  labelText="Admin full name"
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      adminDisplayName: event.currentTarget.value
                    }))
                  }
                  value={form.adminDisplayName}
                />
                <TextInput
                  autoComplete="username"
                  id="bootstrap-admin-username"
                  labelText="Admin username"
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      adminUsername: event.currentTarget.value
                    }))
                  }
                  value={form.adminUsername}
                />
                <TextInput
                  autoComplete="new-password"
                  id="bootstrap-admin-password"
                  labelText="Admin password"
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      adminPassword: event.currentTarget.value
                    }))
                  }
                  type="password"
                  value={form.adminPassword}
                />
                <TextInput
                  autoComplete="new-password"
                  id="bootstrap-admin-confirm-password"
                  labelText="Confirm password"
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      confirmPassword: event.currentTarget.value
                    }))
                  }
                  type="password"
                  value={form.confirmPassword}
                />

                <div className="auth-form__actions">
                  <Button
                    disabled={
                      !form.companyName ||
                      !form.adminDisplayName ||
                      !form.adminUsername ||
                      !form.adminPassword ||
                      !form.confirmPassword ||
                      isBusy
                    }
                    type="submit"
                  >
                    {isBusy ? "Initializing..." : "Create Company And Admin"}
                  </Button>
                </div>
              </form>
            </Section>
          </Tile>
        </Layer>
      </div>
    </PageShell>
  );
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "An unexpected error occurred.";
}
