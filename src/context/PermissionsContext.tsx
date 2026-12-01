// src/context/PermissionsContext.tsx
//
// Milestone 5 (D12) — what the signed-in user may do in the NEW screens.
//
// Existing screens keep their role checks; these permissions only gate what
// Phase 2 adds (claims, imported policies, simulator). The main admin always
// has every permission — mirrored here so the menu never flickers for them.
// Anyone else asks the server (/api/admin/access/me). Any failure means "no
// new permissions", never an error screen: the old panel keeps working.
//
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "./AuthContext";
import { getMyPermissionsApi, type PermissionCode } from "../api/accessApi";

export const ALL_PERMISSIONS: PermissionCode[] = [
  "claims.view",
  "claims.update_status",
  "claims.documents",
  "claims.settings",
  "claims.categories",
  "claims.activate",
  "claims.allowlist",
  "policies.import",
  "simulator.use",
];

type PermissionsContextType = {
  permissions: Set<PermissionCode>;
  loaded: boolean;
  can: (code: PermissionCode) => boolean;
  canAny: (...codes: PermissionCode[]) => boolean;
  refresh: () => Promise<void>;
};

const PermissionsContext = createContext<PermissionsContextType | undefined>(undefined);

const PANEL_ROLES = ["admin", "sub_admin", "insurer_supervisor"];

export const PermissionsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user, isAuthenticated, isInitialized } = useAuth();
  const [permissions, setPermissions] = useState<Set<PermissionCode>>(new Set());
  // Which signed-in user the permissions above belong to. "Loaded" only counts
  // for the CURRENT user, so a page opened directly (refresh, bookmark, the
  // claim link in an email) waits for the session to be restored instead of
  // being sent to /unauthorized, and nothing stale survives a change of user.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const currentKey = !isInitialized ? null : isAuthenticated && user ? `${user.id}:${user.role}` : "anonymous";

  const refresh = useCallback(async () => {
    if (!isInitialized) return;
    const key = isAuthenticated && user ? `${user.id}:${user.role}` : "anonymous";
    if (!isAuthenticated || !user) {
      setPermissions(new Set());
      setLoadedFor(key);
      return;
    }
    if (user.role === "admin") {
      setPermissions(new Set(ALL_PERMISSIONS));
      setLoadedFor(key);
      return;
    }
    if (!PANEL_ROLES.includes(user.role)) {
      setPermissions(new Set());
      setLoadedFor(key);
      return;
    }
    try {
      const r = await getMyPermissionsApi();
      setPermissions(new Set(r.permissions || []));
    } catch {
      setPermissions(new Set());
    } finally {
      setLoadedFor(key);
    }
  }, [isInitialized, isAuthenticated, user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const loaded = currentKey !== null && loadedFor === currentKey;

  const value = useMemo<PermissionsContextType>(
    () => ({
      permissions: loaded ? permissions : new Set<PermissionCode>(),
      loaded,
      can: (code) => permissions.has(code),
      canAny: (...codes) => codes.some((c) => permissions.has(c)),
      refresh,
    }),
    [permissions, loaded, refresh]
  );

  return <PermissionsContext.Provider value={value}>{children}</PermissionsContext.Provider>;
};

export const usePermissions = () => {
  const ctx = useContext(PermissionsContext);
  if (!ctx) throw new Error("usePermissions must be used inside PermissionsProvider");
  return ctx;
};
