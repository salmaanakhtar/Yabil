import { Content, Grid, Theme } from "@carbon/react";
import type { CSSProperties, PropsWithChildren, ReactNode } from "react";

export interface PageShellProps extends PropsWithChildren {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  aside?: ReactNode;
  mode?: "default" | "desktop";
  showHeader?: boolean;
}

export function PageShell({
  aside,
  children,
  eyebrow,
  mode = "default",
  showHeader = true,
  subtitle,
  title
}: PageShellProps) {
  const isDesktop = mode === "desktop";
  const contentStyle: CSSProperties = {
    boxSizing: "border-box",
    display: isDesktop ? "flex" : undefined,
    flexDirection: isDesktop ? "column" : undefined,
    height: isDesktop ? "100dvh" : undefined,
    minHeight: isDesktop ? 0 : "100vh",
    maxWidth: "none",
    overflow: isDesktop ? "hidden" : undefined,
    paddingBlock: isDesktop ? "1.25rem" : "2rem",
    width: "100%"
  };
  const bodyStyle: CSSProperties = {
    display: isDesktop ? "flex" : undefined,
    flexDirection: isDesktop ? "column" : undefined,
    gridColumn: "1 / -1",
    minHeight: isDesktop ? 0 : undefined,
    maxWidth: "none",
    width: "100%"
  };

  return (
    <Theme theme="white">
      <Content style={contentStyle}>
        <Grid condensed fullWidth style={{ height: isDesktop ? "100%" : undefined, maxWidth: "none", width: "100%" }}>
          {showHeader ? (
            <>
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
              {aside ? (
                <div style={{ gridColumn: "span 12", marginBottom: "1.5rem" }}>{aside}</div>
              ) : null}
            </>
          ) : null}
          <div style={bodyStyle}>{children}</div>
        </Grid>
      </Content>
    </Theme>
  );
}
