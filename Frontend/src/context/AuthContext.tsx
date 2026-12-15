import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import { ApiError } from "@/api/client";
// Via the barrel so mock mode supplies these (AuthContext must never call fetch directly).
import { getMe, login as apiLogin, logout as apiLogout } from "@/api";
import type { LoginBody, Me } from "@/api/types";

export type { Me, User } from "@/api/types";

interface AuthContextValue {
  user: Me | null;
  loading: boolean;
  login: (body: LoginBody) => Promise<Me>;
  logout: () => Promise<void>;
  /** Replace the user with a fresh copy from an /api/me* save, so the header updates at once. */
  setMe: (me: Me) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    getMe()
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (!(err instanceof ApiError && err.status === 401)) {
          console.warn("[Auth] /api/me failed:", err);
        }
        setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (body: LoginBody): Promise<Me> => {
    const me = await apiLogin(body);
    setUser(me);
    return me;
  }, []);

  const logout = useCallback(async () => {
    await apiLogout();
    setUser(null);
  }, []);

  const setMe = useCallback((me: Me) => setUser(me), []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, setMe }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components -- useAuth travels with its provider by convention
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
