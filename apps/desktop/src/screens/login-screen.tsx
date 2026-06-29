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
import type { LoginInputDto } from "@yabil/contracts";

interface LoginScreenProps {
  isBusy: boolean;
  onLogin(input: LoginInputDto): Promise<void>;
}

export function LoginScreen({ isBusy, onLogin }: LoginScreenProps) {
  const [form, setForm] = useState<LoginInputDto>({
    password: "",
    username: ""
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  return (
    <PageShell
      eyebrow="Phase 4 access flow"
      subtitle="Sign in to access your company data through the shared Yabil backend."
      title="Sign In"
    >
      <div className="auth-layout">
        <Layer>
          <Tile className="auth-panel">
            <Section level={3}>
              <div className="auth-panel__header">
                <h2>Desktop access</h2>
                <span>Secure session</span>
              </div>

              {errorMessage ? (
                <div className="auth-notice">
                  <InlineNotification
                    kind="error"
                    lowContrast
                    onCloseButtonClick={() => setErrorMessage(null)}
                    subtitle={errorMessage}
                    title="Sign-in failed"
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
                      await onLogin(form);
                    } catch (error) {
                      setErrorMessage(getErrorMessage(error));
                    }
                  })();
                }}
              >
                <TextInput
                  autoComplete="username"
                  id="login-username"
                  labelText="Username"
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      username: event.currentTarget.value
                    }))
                  }
                  value={form.username}
                />
                <TextInput
                  autoComplete="current-password"
                  id="login-password"
                  labelText="Password"
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      password: event.currentTarget.value
                    }))
                  }
                  type="password"
                  value={form.password}
                />

                <div className="auth-form__actions">
                  <Button disabled={!form.username || !form.password || isBusy} type="submit">
                    {isBusy ? "Signing in..." : "Sign In"}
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
