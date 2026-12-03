import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { setSessionExpiredHandler, tokenStore } from "../api/client";
import { authApi } from "../api/endpoints";
import type { Me } from "../api/types";

interface AuthCtx {
  me: Me | null;
  loading: boolean;
  isAdmin: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.refresh || tokenStore.access));

  const reset = useCallback(() => {
    setMe(null);
    qc.clear();
  }, [qc]);

  useEffect(() => {
    setSessionExpiredHandler(reset);
    if (!tokenStore.refresh && !tokenStore.access) return;
    authApi
      .me()
      .then(setMe)
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, [reset]);

  const login = useCallback(async (username: string, password: string) => {
    const tokens = await authApi.login({ username, password });
    tokenStore.set(tokens);
    setMe(await authApi.me());
  }, []);

  const logout = useCallback(async () => {
    const refresh = tokenStore.refresh;
    tokenStore.clear();
    reset();
    if (refresh) await authApi.logout(refresh).catch(() => undefined); // 401 = already logged out
  }, [reset]);

  const value = useMemo(() => ({ me, loading, isAdmin: Boolean(me?.is_admin), login, logout }), [me, loading, login, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth outside AuthProvider");
  return c;
}
