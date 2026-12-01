// src/api/externalPoliciesApi.ts
//
// Milestone 5, Day 10 — imported policies (D13). Mirrors /api/admin/external-policies/*.
// These are claim-validation records only: never sales, never counted financially.
//
import api, { apiGet, apiPost, apiPut } from "../lib/api";

export type ImportColumn = { key: string; required: boolean; fr: string; en: string };

export type ExternalPolicy = {
  id: number;
  policy_number: string;
  card_number: string | null;
  holder_first_name: string;
  holder_last_name: string;
  phone: string | null; // masked by the server
  product_name: string | null;
  insurer: string | null;
  destination: string | null;
  start_date: string;
  end_date: string;
  status: "active" | "cancelled";
  payment_status: "paid" | "unpaid" | "unknown" | null;
  guarantee_codes: unknown;
  is_test: number;
  isTest: boolean;
  source: "import" | "manual";
  import_batch_id: string | null;
  created_at: string;
  imported: true;
};

export type ImportRowError = { row: number; policyNumber: string | null; errors: Record<string, string> };

export type ImportPreview = {
  ok: true;
  total: number;
  valid: number;
  invalid: number;
  errors: ImportRowError[];
  sample: Record<string, unknown>[];
};

export type ImportResult = ImportPreview & { inserted: number; batchId: string | null };

export type ImportPayload = { rows: Record<string, unknown>[] } | { csv: string };

export const getImportColumnsApi = () => apiGet<{ columns: ImportColumn[] }>("/admin/external-policies/columns");

export const listExternalPoliciesApi = (params: { q?: string; status?: string; isTest?: string; page?: number; limit?: number }) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== "") q.set(k, String(v));
  });
  return apiGet<{ total: number; policies: ExternalPolicy[] }>(`/admin/external-policies${q.toString() ? `?${q}` : ""}`);
};

export const previewImportApi = (payload: ImportPayload) =>
  apiPost<ImportPreview>("/admin/external-policies/import/preview", payload);

export const commitImportApi = (payload: ImportPayload, isTest: boolean) =>
  apiPost<ImportResult>("/admin/external-policies/import", { ...payload, isTest });

export const addExternalPolicyApi = (body: Record<string, unknown>) =>
  apiPost<{ ok: boolean }>("/admin/external-policies", body);

export const setExternalPolicyStatusApi = (id: number, status: "active" | "cancelled") =>
  apiPut<{ ok: boolean }>(`/admin/external-policies/${id}/status`, { status });

/** The CSV template comes from the server (authenticated), so fetch it as a blob. */
export async function downloadImportTemplate(): Promise<void> {
  const res = await api.get("/admin/external-policies/template", { responseType: "blob" });
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "imported-policies-template.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
