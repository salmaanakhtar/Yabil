import { Content, Grid, Theme } from "@carbon/react";
import type { PropsWithChildren, ReactNode } from "react";

export interface PageShellProps extends PropsWithChildren {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  aside?: ReactNode;
}

export function PageShell({ aside, children, eyebrow, subtitle, title }: PageShellProps) {
  return (
    <Theme theme="white">
      <Content style={{ minHeight: "100vh", paddingBlock: "2rem" }}>
        <Grid condensed fullWidth>
          <div style={{ gridColumn: "span 12" }}>
            {eyebrow ? (
              <p style={{ color: "#525252", fontSize: "0.875rem", marginBottom: "0.75rem" }}>
                {eyebrow}
              </p>
            ) : null}
            <h1 style={{ fontWeight: 300, marginBottom: "0.75rem" }}>{title}</h1>
            {subtitle ? (
              <p
                style={{
                  color: "#525252",
                  fontSize: "1rem",
                  lineHeight: 1.5,
                  marginBottom: aside ? "1.5rem" : "2rem",
                  maxWidth: "70ch"
                }}
              >
                {subtitle}
              </p>
            ) : null}
          </div>
          {aside ? <div style={{ gridColumn: "span 12", marginBottom: "1.5rem" }}>{aside}</div> : null}
          <div style={{ gridColumn: "span 12" }}>{children}</div>
        </Grid>
      </Content>
    </Theme>
  );
}
