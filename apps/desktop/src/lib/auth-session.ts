import {
  authSessionSchema,
  authTokensSchema,
  type AuthSessionDto
} from "@yabil/contracts";
import { z } from "zod";

const storageKey = "yabil.auth.session";

const storedAuthSessionSchema = authTokensSchema.extend({
  session: authSessionSchema
});

export interface StoredAuthSession {
  accessToken: string;
  refreshToken: string;
  session: AuthSessionDto;
}

type Listener = () => void;

const listeners = new Set<Listener>();
let currentSession = readStoredAuthSession();

export function getStoredAuthSession() {
  return currentSession;
}

export function setStoredAuthSession(value: StoredAuthSession | null) {
  currentSession = value;

  if (typeof window !== "undefined") {
    if (value) {
      window.localStorage.setItem(storageKey, JSON.stringify(value));
    } else {
      window.localStorage.removeItem(storageKey);
    }
  }

  for (const listener of listeners) {
    listener();
  }
}

export function subscribeToStoredAuthSession(listener: Listener) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function readStoredAuthSession(): StoredAuthSession | null {
  if (typeof window === "undefined") {
    return null;
  }

  const rawValue = window.localStorage.getItem(storageKey);

  if (!rawValue) {
    return null;
  }

  try {
    return storedAuthSessionSchema.parse(JSON.parse(rawValue));
  } catch {
    window.localStorage.removeItem(storageKey);
    return null;
  }
}
