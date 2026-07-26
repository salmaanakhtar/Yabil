import type {
  AuthSessionDto,
  LoginInputDto,
  StockPermissionDto
} from "@yabil/contracts";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type PropsWithChildren
} from "react";

import {
  getStoredAuthSession,
  subscribeToStoredAuthSession
} from "../lib/auth-session";
import {
  login,
  logout,
  refreshCurrentSession,
  selectCompany
} from "../lib/auth-api";

interface AuthContextValue {
  activePermissions: StockPermissionDto[];
  hasPermission(permission: StockPermissionDto): boolean;
  isAdmin: boolean;
  isLoading: boolean;
  login(input: LoginInputDto): Promise<AuthSessionDto>;
  logout(): Promise<void>;
  selectCompany(companyId: string): Promise<AuthSessionDto>;
  session: AuthSessionDto | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const storedSession = useSyncExternalStore(
    subscribeToStoredAuthSession,
    getStoredAuthSession,
    getStoredAuthSession
  );
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isCancelled = false;

    void (async () => {
      if (storedSession) {
        try {
          await refreshCurrentSession();
        } catch {
          // Refresh failures clear local auth state in the API layer.
        }
      }

      if (!isCancelled) {
        setIsLoading(false);
      }
    })();

    return () => {
      isCancelled = true;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => {
      const activePermissions = storedSession?.session.activePermissions ?? [];

      return {
        activePermissions,
        hasPermission(permission) {
          return activePermissions.includes(permission);
        },
        isAdmin: storedSession?.session.activeRole === "admin",
        isLoading,
        login,
        logout,
        selectCompany,
        session: storedSession?.session ?? null
      };
    },
    [isLoading, storedSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }

  return context;
}
