// src/api/accessApi.ts
//
// Milestone 5 (D12) — roles & permissions. Mirrors /api/admin/access/*.
//
import { apiGet, apiPost, apiPut } from "../lib/api";

export type PermissionCode =
  | "claims.view"
  | "claims.update_status"
  | "claims.documents"
  | "claims.settings"
  | "claims.categories"
  | "claims.activate"
  | "claims.allowlist"
  | "policies.import"
  | "simulator.use";

export type PermissionInfo = { code: PermissionCode; group: string; fr: string; en: string };

export type AccessRole = {
  id: number;
  code: string;
  name: string;
  description: string | null;
  builtin: boolean;
  legacyRole: string | null;
  active: boolean;
  permissions: PermissionCode[];
  users: number;
  updatedAt: string | null;
};

export type StaffUser = {
  id: number;
  name: string;
  email: string;
  role: "admin" | "sub_admin" | "insurer_supervisor";
  accessRoleId: number | null;
  lockedUntil: string | null;
};

export type AuditEntry = {
  id: number;
  user_id: number | null;
  user_name?: string | null;
  action: string;
  entity: string | null;
  entity_id: string | null;
  detail: unknown;
  ip: string | null;
  created_at: string;
};

export type RoleInput = { name: string; description?: string | null; permissions: PermissionCode[]; active?: boolean };

export const getMyPermissionsApi = () =>
  apiGet<{ role: string; permissions: PermissionCode[] }>("/admin/access/me");

export const getPermissionCatalogueApi = () =>
  apiGet<{ permissions: PermissionInfo[] }>("/admin/access/permissions");

export const listRolesApi = () => apiGet<{ roles: AccessRole[] }>("/admin/access/roles");

export const createRoleApi = (body: RoleInput) => apiPost<{ role: AccessRole }>("/admin/access/roles", body);

export const updateRoleApi = (id: number, body: Partial<RoleInput>) =>
  apiPut<{ role: AccessRole }>(`/admin/access/roles/${id}`, body);

export const listStaffUsersApi = () => apiGet<{ users: StaffUser[] }>("/admin/access/users");

export const assignUserRoleApi = (userId: number, roleId: number | null) =>
  apiPut<{ ok: boolean }>(`/admin/access/users/${userId}/role`, { roleId });

export const listAuditApi = (params: { entity?: string; action?: string; page?: number; limit?: number } = {}) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== "") q.set(k, String(v));
  });
  return apiGet<{ entries: AuditEntry[] }>(`/admin/access/audit${q.toString() ? `?${q}` : ""}`);
};
