// src/components/admin/uiHelpers.ts
//
// Non-component helpers shared by the Phase 2 admin screens (kept out of
// ui.tsx so React fast refresh keeps working there).
//
/** Field look without a width — for fields sized by their context (filters, inline editors). */
export const inputBase =
  "p2-input h-10 rounded-xl border border-[#E2E2E2] bg-[#FCFCFC] px-3.5 text-sm text-left text-gray-800 shadow-[0_1px_2px_rgba(16,24,40,0.04)] placeholder:text-gray-400 transition hover:border-[#CFCFCF] hover:bg-white focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#E4590F]/10 focus:border-[#E4590F] disabled:bg-gray-50 disabled:text-gray-500";
/** Multi-line variant (no fixed height). */
export const textareaCls =
  "p2-input w-full rounded-xl border border-[#E2E2E2] bg-[#FCFCFC] px-3.5 py-2.5 text-sm text-left text-gray-800 shadow-[0_1px_2px_rgba(16,24,40,0.04)] placeholder:text-gray-400 transition hover:border-[#CFCFCF] hover:bg-white focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#E4590F]/10 focus:border-[#E4590F]";
/** Full-width form field. Add a width class to `inputBase` instead of to this
 *  — `w-full` would win over it and stretch the field. */
export const inputCls = `${inputBase} w-full`;
export const btnPrimary =
  "inline-flex items-center justify-center gap-2 h-10 rounded-xl bg-[#E4590F] px-4 shadow-[0_1px_2px_rgba(228,89,15,0.25)] text-sm font-medium text-white hover:bg-[#C94A0D] transition disabled:opacity-50";
export const btnSecondary =
  "inline-flex items-center justify-center gap-2 h-10 rounded-xl border border-[#E2E2E2] bg-white px-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] text-sm font-medium text-gray-700 hover:text-[#E4590F] hover:border-[#E4590F]/40 transition disabled:opacity-50";
export const btnDanger =
  "inline-flex items-center justify-center gap-2 h-10 rounded-xl bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-700 transition disabled:opacity-50";

/** The server's own message when it gave one (our APIs always do), else the fallback. */
export function apiError(e: unknown, fallback: string): string {
  const err = e as { response?: { data?: { message?: string; error?: { message?: string }; fields?: unknown; errors?: unknown } } };
  return err?.response?.data?.message || err?.response?.data?.error?.message || fallback;
}

/** Field-level errors from a 400, whichever shape the endpoint uses. */
export function apiFieldErrors(e: unknown): Record<string, string> {
  const data = (e as { response?: { data?: { fields?: unknown; errors?: unknown } } })?.response?.data;
  const raw = data?.fields ?? data?.errors;
  if (!raw) return {};
  if (Array.isArray(raw)) {
    const out: Record<string, string> = {};
    for (const r of raw as { key?: string; message?: string }[]) if (r?.key) out[r.key] = String(r.message || "");
    return out;
  }
  if (typeof raw === "object") {
    return Object.fromEntries(Object.entries(raw as Record<string, unknown>).map(([k, v]) => [k, String(v)]));
  }
  return {};
}

export function formatDateTime(value: string | null | undefined, lang: string): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  }).format(d);
}

export function formatDay(value: string | null | undefined, lang: string): string {
  if (!value) return "—";
  const s = String(value);
  // A bare DATE column ("2026-11-05") must not shift with the time zone.
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T12:00:00`) : new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", { day: "2-digit", month: "short", year: "numeric" }).format(d);
}

/** Show only the last digits of a phone number or ID — lists only; details show it in full. */
export function maskTail(value: string | null | undefined, keep = 4): string {
  const s = String(value ?? "").trim();
  if (!s) return "";
  const digits = s.replace(/\s/g, "");
  if (digits.length <= keep) return "••••";
  return `••••${digits.slice(-keep)}`;
}
