import "@carbon/styles/css/styles.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import ReactDOM from "react-dom/client";

import { AuthProvider } from "./auth/auth-provider";
import { ApplicationErrorBoundary } from "./components/application-error-boundary";
import "./styles.css";
import { App } from "./App";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      staleTime: 60 * 1000
    }
  }
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <ApplicationErrorBoundary>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ApplicationErrorBoundary>
    </QueryClientProvider>
  </React.StrictMode>
);
