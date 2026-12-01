// src/api/claimsApi.ts
//
// Milestone 5, Days 11–12 — the claims section of the admin panel.
// Mirrors /api/admin/claims/* (backend/routes/claimsAdminRoutes.js).
//
import { API_BASE_URL, apiDelete, apiGet, apiPost, apiPut } from "../lib/api";

export type ClaimStatus = "draft" | "submitted" | "under_review" | "closed" | "abandoned";
export type ClaimPriority = "normal" | "high" | "urgent";
export type Bilingual = { code: string | null; fr: string | null; en: string | null };

export type ClaimFlag = string | { code?: string; type?: string; message?: string; [k: string]: unknown };

export type ClaimListItem = {
  id: number;
  reference: string | null;
  status: ClaimStatus;
  priority: ClaimPriority;
  urgentOpen: boolean;
  policyNumber: string | null;
  holderName: string | null;
  waNumber: string; // already masked by the server
  language: "fr" | "en";
  category: Bilingual;
  subcategory: Bilingual;
  incidentDate: string | null;
  place: string;
  flags: ClaimFlag[];
  isTest: boolean;
  documents: number;
  submittedAt: string | null;
  createdAt: string;
};

export type ClaimsSummary = {
  submitted: number;
  under_review: number;
  closed: number;
  urgentOpen: number;
  test: number;
  drafts: number;
  abandoned: number;
  active: boolean;
};

export type ClaimDocument = {
  id: number;
  filename: string | null;
  mime: string | null;
  size: number | null;
  status: "pending" | "stored" | "rejected" | "failed" | "purged" | string;
  failureCode: string | null;
  storedAt: string | null;
  purgedAt: string | null;
  createdAt: string;
  waMessageId: string | null;
  viewable: boolean;
};

export type ClaimHistoryEntry = {
  id: number;
  from_status: ClaimStatus | null;
  to_status: ClaimStatus;
  changed_by: string | null;
  changed_by_user_id: number | null;
  changed_by_name: string | null;
  note: string | null;
  created_at: string;
};

export type ClaimDetail = {
  id: number;
  reference: string | null;
  status: ClaimStatus;
  priority: ClaimPriority;
  isTest: boolean;
  language: "fr" | "en";
  waNumber: string;
  policyNumber: string | null;
  holderName: string | null;
  saleId: number | null;
  externalPolicyId: number | null;
  category: Bilingual;
  subcategory: Bilingual;
  incidentDate: string | null;
  incidentCountry: string | null;
  incidentCountryCode: string | null;
  incidentCity: string | null;
  description: string | null;
  extraFields: { key: string; labelFr: string; labelEn: string; type?: string; value: unknown }[];
  flags: ClaimFlag[];
  policySnapshot: Record<string, unknown> | null;
  consentAcceptedAt: string | null;
  submittedAt: string | null;
  closedAt: string | null;
  abandonedAt: string | null;
  createdAt: string;
  history: ClaimHistoryEntry[];
  documents: ClaimDocument[];
};

export type ClaimsListParams = {
  status?: string;
  priority?: string;
  category?: string;
  q?: string;
  includeTest?: boolean;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
};

export type ClaimSetting = {
  key: string;
  group: string;
  type: "string" | "number" | "boolean";
  value: string | number | boolean | null;
  default: string | number | boolean | null;
  allowed: string[] | null;
  min: number | null;
  max: number | null;
  description: string | null;
  updatedAt: string | null;
};

export type CategoryDocument = { code: string; label_fr: string; label_en: string };
export type FieldOption = { value: string; label_fr: string; label_en: string };
export type CategoryField = {
  key: string;
  type: "text" | "number" | "date" | "choice";
  required?: boolean;
  label_fr: string;
  label_en: string;
  prompt_fr: string;
  prompt_en: string;
  min?: number;
  max?: number;
  max_length?: number;
  options?: FieldOption[];
};

export type ClaimCategory = {
  id: number;
  code: string;
  parentCode: string | null;
  nameFr: string;
  nameEn: string;
  hintFr: string;
  hintEn: string;
  requiredDocuments: CategoryDocument[];
  optionalDocuments: CategoryDocument[];
  extraFields: CategoryField[];
  defaultPriority: ClaimPriority;
  guaranteeCodes: string[] | null;
  active: boolean;
  sortOrder: number;
  updatedAt: string | null;
};

export type CategoryInput = {
  code?: string;
  parent_code?: string | null;
  name_fr: string;
  name_en: string;
  hint_fr?: string | null;
  hint_en?: string | null;
  required_documents: CategoryDocument[];
  optional_documents: CategoryDocument[];
  extra_fields: CategoryField[];
  default_priority: ClaimPriority;
  guarantee_codes?: string[] | null;
  active: boolean;
  sort_order?: number;
};

export type FeatureFlag = {
  key: string;
  enabled: boolean;
  description: string | null;
  updatedAt: string | null;
  updatedBy: { id: number; name: string | null } | null;
};

export type AllowlistEntry = {
  id: number;
  waNumber: string;
  label: string | null;
  createdAt: string;
  addedBy: { id: number; name: string | null } | null;
};

export type FlagAuditEntry = {
  id: number;
  action: string;
  old_value: string | null;
  new_value: string | null;
  detail: unknown;
  ip: string | null;
  created_at: string;
  changed_by_user_id: number | null;
  changed_by_name: string | null;
};

const qs = (params: Record<string, unknown>) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === "" || v === false) return;
    q.set(k, v === true ? "1" : String(v));
  });
  const s = q.toString();
  return s ? `?${s}` : "";
};

export const listClaimsApi = (params: ClaimsListParams = {}) =>
  apiGet<{ total: number; page: number; limit: number; claims: ClaimListItem[]; active: boolean }>(
    `/admin/claims${qs(params)}`
  );

export const getClaimsSummaryApi = () => apiGet<ClaimsSummary>("/admin/claims/summary");

export const getClaimApi = (id: number) =>
  apiGet<{ claim: ClaimDetail; staffTargets: ClaimStatus[] }>(`/admin/claims/${id}`);

export const updateClaimStatusApi = (id: number, to: ClaimStatus, note: string) =>
  apiPost<{ ok: boolean; from: ClaimStatus; to: ClaimStatus }>(`/admin/claims/${id}/status`, { to, note });

export const getDocumentLinkApi = async (claimId: number, docId: number) => {
  const r = await apiGet<{ url: string; downloadUrl: string; expiresInSeconds: number; mime: string | null; filename: string | null }>(
    `/admin/claims/${claimId}/documents/${docId}/link`
  );
  // The server returns a path starting /api/...; resolve it against the API host.
  return { ...r, url: absoluteApiUrl(r.url), downloadUrl: absoluteApiUrl(r.downloadUrl) };
};

/** "/api/admin/…" → "https://backend…/api/admin/…" (API_BASE_URL already ends in /api). */
export function absoluteApiUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  const base = API_BASE_URL.replace(/\/+$/, "");
  return base.endsWith("/api") && path.startsWith("/api/") ? `${base}${path.slice(4)}` : `${base}${path}`;
}

export const getClaimSettingsApi = () => apiGet<{ settings: ClaimSetting[] }>("/admin/claims/settings");

export const saveClaimSettingsApi = (settings: Record<string, unknown>) =>
  apiPut<{ ok: boolean; changed: string[] }>("/admin/claims/settings", { settings });

export const listCategoriesApi = () => apiGet<{ categories: ClaimCategory[] }>("/admin/claims/categories");

export const createCategoryApi = (body: CategoryInput) =>
  apiPost<{ id: number; category: ClaimCategory }>("/admin/claims/categories", body);

export const updateCategoryApi = (code: string, body: CategoryInput) =>
  apiPut<{ category: ClaimCategory }>(`/admin/claims/categories/${encodeURIComponent(code)}`, body);

export const getActivationApi = () =>
  apiGet<{ flag: FeatureFlag | null; allowlist: AllowlistEntry[]; audit: FlagAuditEntry[] }>("/admin/claims/activation");

export const setActivationApi = (enabled: boolean) =>
  apiPut<{ ok: boolean; flag: FeatureFlag; changed: boolean }>("/admin/claims/activation", { enabled, confirm: true });

export const listAllowlistApi = () => apiGet<{ allowlist: AllowlistEntry[] }>("/admin/claims/allowlist");

export const addAllowlistApi = (waNumber: string, label: string) =>
  apiPost<{ ok: boolean; added: boolean }>("/admin/claims/allowlist", { waNumber, label: label || null });

export const removeAllowlistApi = (waNumber: string) =>
  apiDelete<{ ok: boolean }>(`/admin/claims/allowlist/${encodeURIComponent(waNumber)}`);
