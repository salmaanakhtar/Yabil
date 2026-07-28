import { Button, InlineNotification, Layer, Tile } from "@carbon/react";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { PageShell } from "@yabil/ui";

type Props = { children: ReactNode };
type State = { error: Error | null };

export class ApplicationErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Desktop renderer error", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <PageShell
          eyebrow="Desktop recovery"
          subtitle="Yabil kept the app open instead of showing a blank screen. Reload the workspace, then report this message if it returns."
          title="This screen could not load"
        >
          <Layer>
            <Tile className="auth-panel">
              <InlineNotification
                kind="error"
                lowContrast
                subtitle={this.state.error.message || "An unexpected screen error occurred."}
                title="Workspace error"
              />
              <Button className="error-boundary__reload" onClick={() => window.location.reload()}>
                Reload workspace
              </Button>
            </Tile>
          </Layer>
        </PageShell>
      );
    }

    return this.props.children;
  }
}
