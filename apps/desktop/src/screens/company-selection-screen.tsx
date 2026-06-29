import {
  Button,
  InlineNotification,
  Layer,
  Section,
  Select,
  SelectItem,
  Tile
} from "@carbon/react";
import { Logout, UserAvatar } from "@carbon/icons-react";
import { useState } from "react";
import { PageShell } from "@yabil/ui";
import type { AuthSessionDto } from "@yabil/contracts";

interface CompanySelectionScreenProps {
  isBusy: boolean;
  onLogout(): Promise<void>;
  onSelectCompany(companyId: string): Promise<void>;
  session: AuthSessionDto;
}

export function CompanySelectionScreen({
  isBusy,
  onLogout,
  onSelectCompany,
  session
}: CompanySelectionScreenProps) {
  const [companyId, setCompanyId] = useState(session.companies[0]?.companyId ?? "");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  return (
    <PageShell
      aside={
        <Layer>
          <Tile className="auth-panel auth-panel--aside">
            <div className="auth-user-badge">
              <UserAvatar size={24} />
              <div>
                <strong>{session.user.displayName}</strong>
                <p>{session.user.username}</p>
              </div>
            </div>
            <p className="auth-muted">
              Choose which company to open for this desktop session.
            </p>
            <Button kind="ghost" onClick={() => void onLogout()} renderIcon={Logout}>
              Sign out
            </Button>
          </Tile>
        </Layer>
      }
      eyebrow="Phase 4 access flow"
      subtitle="Your account can access more than one company. Choose the company context before opening stock and product workflows."
      title="Select Company"
    >
      <div className="auth-layout">
        <Layer>
          <Tile className="auth-panel">
            <Section level={3}>
              <div className="auth-panel__header">
                <h2>Available companies</h2>
                <span>{session.companies.length} linked</span>
              </div>

              {errorMessage ? (
                <div className="auth-notice">
                  <InlineNotification
                    kind="error"
                    lowContrast
                    onCloseButtonClick={() => setErrorMessage(null)}
                    subtitle={errorMessage}
                    title="Selection failed"
                  />
                </div>
              ) : null}

              <form
                className="auth-form"
                onSubmit={(event) => {
                  event.preventDefault();

                  void (async () => {
                    setErrorMessage(null);

                    try {
                      await onSelectCompany(companyId);
                    } catch (error) {
                      setErrorMessage(getErrorMessage(error));
                    }
                  })();
                }}
              >
                <Select
                  id="company-selection"
                  labelText="Company"
                  onChange={(event) => setCompanyId(event.currentTarget.value)}
                  value={companyId}
                >
                  {session.companies.map((company) => (
                    <SelectItem
                      key={company.companyId}
                      text={`${company.companyName} (${company.role})`}
                      value={company.companyId}
                    />
                  ))}
                </Select>

                <div className="auth-form__actions">
                  <Button disabled={!companyId || isBusy} type="submit">
                    {isBusy ? "Opening company..." : "Open Company"}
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
