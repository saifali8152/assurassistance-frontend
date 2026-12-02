// src/pages/ImportedPoliciesPage.tsx
//
// Milestone 5, Day 10 — imported policies (D13).
//
// Policies sold outside the platform, loaded so customers can report a claim
// against them. They are claim-validation records only: never sales, never in
// the ledger, commissions or partner invoices. Test policies for production
// testing go in the same way, marked "test".
//
// Import: CSV is sent as-is (the server's parser is the reference); Excel is
// read in the browser and sent as rows. Either way the server previews first
// — every row checked, errors per row — and only valid rows are written.
//
import React, { useCallback, useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import { Download, FileSpreadsheet, FlaskConical, Loader2, Plus, Upload } from "lucide-react";
import {
  addExternalPolicyApi,
  commitImportApi,
  downloadImportTemplate,
  getImportColumnsApi,
  listExternalPoliciesApi,
  previewImportApi,
  setExternalPolicyStatusApi,
  type ExternalPolicy,
  type ImportColumn,
  type ImportPayload,
  type ImportPreview,
} from "../api/externalPoliciesApi";
import { Badge, Field, FilterBar, FilterField, Modal, PageHeader, Pager, SearchField } from "../components/admin/ui";
import { apiError, apiFieldErrors, btnPrimary, btnSecondary, formatDay, inputCls, inputBase } from "../components/admin/uiHelpers";

const LIMIT = 25;
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const pad = (n: number) => String(n).padStart(2, "0");

/** Read the first sheet of an Excel file into rows keyed by our column keys. */
async function readExcel(file: File, columns: ImportColumn[]): Promise<{ rows: Record<string, unknown>[]; unknown: string[] }> {
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) return { rows: [], unknown: [] };
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "", raw: true });
  const lookup = new Map<string, string>();
  for (const c of columns) for (const name of [c.key, c.fr, c.en]) lookup.set(norm(name), c.key);
  const headers = raw.length ? Object.keys(raw[0]) : [];
  const mapping = new Map(headers.map((h) => [h, lookup.get(norm(h)) || null]));
  const unknown = headers.filter((h) => !mapping.get(h) && !/^__empty/i.test(h));
  const rows = raw
    .map((r) => {
      const out: Record<string, unknown> = {};
      for (const [h, v] of Object.entries(r)) {
        const key = mapping.get(h);
        if (!key) continue;
        // Excel dates arrive as Date objects at local midnight: keep the calendar day.
        out[key] = v instanceof Date ? `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}` : String(v ?? "").trim();
      }
      return out;
    })
    .filter((r) => Object.values(r).some((v) => v !== ""));
  return { rows, unknown };
}

/* -------------------------------------------------------------- import */

const ImportModal: React.FC<{ open: boolean; onClose: () => void; onDone: () => void; columns: ImportColumn[] }> = ({ open, onClose, onDone, columns }) => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("en") ? "en" : "fr";
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [payload, setPayload] = useState<ImportPayload | null>(null);
  const [unknownCols, setUnknownCols] = useState<string[]>([]);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [isTest, setIsTest] = useState(false);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setFileName("");
    setPayload(null);
    setPreview(null);
    setUnknownCols([]);
    setIsTest(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const close = () => {
    reset();
    onClose();
  };

  const colLabel = (key: string) => {
    const c = columns.find((x) => x.key === key);
    return c ? (lang === "en" ? c.en : c.fr) : key;
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setPreview(null);
    setFileName(file.name);
    setBusy(true);
    try {
      let p: ImportPayload;
      if (/\.csv$/i.test(file.name) || file.type === "text/csv") {
        p = { csv: await file.text() };
        setUnknownCols([]);
      } else if (/\.(xlsx|xls)$/i.test(file.name)) {
        const { rows, unknown } = await readExcel(file, columns);
        p = { rows };
        setUnknownCols(unknown);
      } else {
        toast.error(t("importedPolicies.badFile", "Choose a .csv, .xlsx or .xls file."));
        setBusy(false);
        return;
      }
      setPayload(p);
      setPreview(await previewImportApi(p));
    } catch (e) {
      toast.error(apiError(e, t("importedPolicies.previewError", "The file could not be checked.")));
      setPayload(null);
    } finally {
      setBusy(false);
    }
  };

  const commit = async () => {
    if (!payload) return;
    try {
      setBusy(true);
      const r = await commitImportApi(payload, isTest);
      toast.success(t("importedPolicies.imported", "{{n}} policies imported.", { n: r.inserted }));
      reset();
      onDone();
    } catch (e) {
      toast.error(apiError(e, t("importedPolicies.importError", "The import failed; nothing was written.")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      wide
      title={t("importedPolicies.importTitle", "Import policies from a file")}
      footer={
        <>
          <button type="button" onClick={close} className={btnSecondary}>{t("claimDetail.cancel", "Cancel")}</button>
          <button type="button" onClick={() => void commit()} disabled={busy || !preview || preview.valid === 0} className={btnPrimary}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {preview
              ? t("importedPolicies.importN", "Import {{n}} valid row(s)", { n: preview.valid })
              : t("importedPolicies.import", "Import")}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void downloadImportTemplate().catch((e) => toast.error(apiError(e, "Template")))} className={btnSecondary}>
            <Download className="h-4 w-4" />
            {t("importedPolicies.template", "Download the template (CSV)")}
          </button>
          <label className={`${btnPrimary} cursor-pointer`}>
            <Upload className="h-4 w-4" />
            {t("importedPolicies.chooseFile", "Choose a file")}
            <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls,text/csv,text/comma-separated-values,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
          </label>
          {fileName && <span className="inline-flex items-center gap-1.5 text-sm text-gray-700"><FileSpreadsheet className="h-4 w-4 text-gray-400" />{fileName}</span>}
          {busy && <Loader2 className="h-4 w-4 animate-spin text-[#E4590F]" />}
        </div>
        <p className="text-xs text-gray-500">
          {t("importedPolicies.formatHint", "One policy per row, with the template's column names (French or English column titles also work in Excel). Dates as DD/MM/YYYY. Up to 5,000 rows.")}
        </p>
        <details className="text-xs text-gray-600">
          <summary className="cursor-pointer">{t("importedPolicies.columns", "Columns")}</summary>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {columns.map((c) => (
              <li key={c.key}>
                <span className="font-mono text-gray-800">{c.key}</span> — {lang === "en" ? c.en : c.fr}
                {c.required && <span className="text-[#E4590F]"> *</span>}
              </li>
            ))}
          </ul>
        </details>

        {unknownCols.length > 0 && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {t("importedPolicies.ignoredColumns", "Ignored columns (not recognised): {{cols}}", { cols: unknownCols.join(", ") })}
          </p>
        )}

        {preview && (
          <>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#D9D9D9] p-3"><p className="text-[11px] uppercase text-gray-500">{t("importedPolicies.rows", "Rows")}</p><p className="text-xl font-semibold">{preview.total}</p></div>
              <div className="rounded-xl border border-green-200 bg-green-50 p-3"><p className="text-[11px] uppercase text-green-700">{t("importedPolicies.valid", "Valid")}</p><p className="text-xl font-semibold text-green-700">{preview.valid}</p></div>
              <div className={`rounded-xl border p-3 ${preview.invalid ? "border-red-200 bg-red-50" : "border-[#D9D9D9]"}`}><p className="text-[11px] uppercase text-red-700">{t("importedPolicies.invalid", "With errors")}</p><p className="text-xl font-semibold text-red-700">{preview.invalid}</p></div>
            </div>

            {preview.errors.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-semibold text-gray-700">{t("importedPolicies.errorsTitle", "Rows that will NOT be imported")}</p>
                <div className="max-h-56 overflow-y-auto rounded-xl border border-red-200">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-red-50 text-left text-red-800">
                      <tr><th className="px-3 py-1.5">{t("importedPolicies.row", "Row")}</th><th className="px-3 py-1.5">{t("importedPolicies.policy", "Policy")}</th><th className="px-3 py-1.5">{t("importedPolicies.problem", "Problem")}</th></tr>
                    </thead>
                    <tbody className="divide-y divide-red-100">
                      {preview.errors.map((e) => (
                        <tr key={e.row}>
                          <td className="px-3 py-1.5 font-mono">{e.row}</td>
                          <td className="px-3 py-1.5 font-mono">{e.policyNumber || "—"}</td>
                          <td className="px-3 py-1.5">{Object.entries(e.errors).map(([k, v]) => `${colLabel(k)}: ${v}`).join(" · ")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {preview.sample.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-semibold text-gray-700">{t("importedPolicies.sampleTitle", "First valid rows")}</p>
                <div className="max-h-56 overflow-auto rounded-xl border border-[#D9D9D9]">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-gray-50 text-left text-gray-600">
                      <tr>
                        {["policy_number", "holder_last_name", "holder_first_name", "passport_or_id", "start_date", "end_date", "status"].map((k) => (
                          <th key={k} className="whitespace-nowrap px-3 py-1.5">{colLabel(k)}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEEEEE]">
                      {preview.sample.map((r, i) => (
                        <tr key={i}>
                          {["policy_number", "holder_last_name", "holder_first_name", "passport_or_id", "start_date", "end_date", "status"].map((k) => (
                            <td key={k} className="whitespace-nowrap px-3 py-1.5">{String(r[k] ?? "—")}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <label className="flex items-start gap-2 rounded-xl border border-purple-200 bg-purple-50 px-3 py-2 text-sm text-purple-900">
              <input type="checkbox" checked={isTest} onChange={(e) => setIsTest(e.target.checked)} className="mt-0.5 h-4 w-4 accent-purple-600" />
              <span>
                <span className="font-medium">{t("importedPolicies.markTest", "These are test policies")}</span>
                <span className="block text-xs text-purple-800">{t("importedPolicies.markTestHint", "Claims against them are test claims, hidden from the normal claims list.")}</span>
              </span>
            </label>
          </>
        )}
      </div>
    </Modal>
  );
};

/* ------------------------------------------------------------- add one */

const emptyOne = { policy_number: "", card_number: "", holder_last_name: "", holder_first_name: "", date_of_birth: "", passport_or_id: "", phone: "", product_name: "", insurer: "", destination: "", start_date: "", end_date: "", payment_status: "unknown" };

const AddOneModal: React.FC<{ open: boolean; onClose: () => void; onDone: () => void; columns: ImportColumn[] }> = ({ open, onClose, onDone, columns }) => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("en") ? "en" : "fr";
  const [form, setForm] = useState<Record<string, string>>(emptyOne);
  const [isTest, setIsTest] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const label = (key: string) => {
    const c = columns.find((x) => x.key === key);
    return c ? (lang === "en" ? c.en : c.fr) : key;
  };
  const required = (key: string) => Boolean(columns.find((x) => x.key === key)?.required);

  const submit = async () => {
    try {
      setBusy(true);
      setErrors({});
      const body: Record<string, unknown> = Object.fromEntries(Object.entries(form).filter(([, v]) => v.trim() !== ""));
      body.is_test = isTest;
      await addExternalPolicyApi(body);
      toast.success(t("importedPolicies.addedOne", "Policy added."));
      setForm(emptyOne);
      setIsTest(false);
      onDone();
    } catch (e) {
      setErrors(apiFieldErrors(e));
      toast.error(apiError(e, t("importedPolicies.addError", "The policy was not added.")));
    } finally {
      setBusy(false);
    }
  };

  const input = (key: string, type = "text") => (
    <Field key={key} label={label(key)} required={required(key)} error={errors[key]}>
      <input type={type} className={inputCls} value={form[key] ?? ""} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </Field>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={t("importedPolicies.addTitle", "Add one policy")}
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondary}>{t("claimDetail.cancel", "Cancel")}</button>
          <button type="button" onClick={() => void submit()} disabled={busy} className={btnPrimary}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("importedPolicies.add", "Add")}
          </button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {input("policy_number")}
        {input("card_number")}
        {input("holder_last_name")}
        {input("holder_first_name")}
        {input("passport_or_id")}
        {input("date_of_birth", "date")}
        {input("start_date", "date")}
        {input("end_date", "date")}
        {input("phone", "tel")}
        {input("product_name")}
        {input("insurer")}
        {input("destination")}
        <Field label={label("payment_status")} error={errors.payment_status}>
          <select className={inputCls} value={form.payment_status} onChange={(e) => setForm({ ...form, payment_status: e.target.value })}>
            {["unknown", "paid", "unpaid"].map((s) => <option key={s} value={s}>{t(`importedPolicies.pay_${s}`, s)}</option>)}
          </select>
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-gray-700">
          <input type="checkbox" checked={isTest} onChange={(e) => setIsTest(e.target.checked)} className="h-4 w-4 accent-purple-600" />
          {t("importedPolicies.markTestOne", "Test policy")}
        </label>
      </div>
      <p className="mt-3 text-[11px] text-gray-500">{t("importedPolicies.passportNote", "The passport number is stored encrypted and is never shown again in full.")}</p>
    </Modal>
  );
};

/* ---------------------------------------------------------------- page */

const ImportedPoliciesPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("en") ? "en" : "fr";
  const [columns, setColumns] = useState<ImportColumn[]>([]);
  const [policies, setPolicies] = useState<ExternalPolicy[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [draftQ, setDraftQ] = useState("");
  const [status, setStatus] = useState("");
  const [isTest, setIsTest] = useState("");
  const [loading, setLoading] = useState(true);
  const [showImport, setShowImport] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const r = await listExternalPoliciesApi({ q, status, isTest, page, limit: LIMIT });
      setPolicies(r.policies || []);
      setTotal(r.total || 0);
    } catch (e) {
      toast.error(apiError(e, t("importedPolicies.loadError", "Could not load the imported policies.")));
    } finally {
      setLoading(false);
    }
  }, [q, status, isTest, page, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    getImportColumnsApi().then((r) => setColumns(r.columns || [])).catch(() => setColumns([]));
  }, []);

  const toggle = async (p: ExternalPolicy) => {
    try {
      setBusyId(p.id);
      await setExternalPolicyStatusApi(p.id, p.status === "active" ? "cancelled" : "active");
      await load();
    } catch (e) {
      toast.error(apiError(e, t("importedPolicies.statusError", "The status could not be changed.")));
    } finally {
      setBusyId(null);
    }
  };

  const pages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <div>
      <PageHeader
        title={t("importedPolicies.title", "Imported policies")}
        subtitle={t("importedPolicies.subtitle", "Policies sold outside the platform, loaded only so their holders can report a claim. They never count as sales, commissions or invoices.")}
        actions={
          <>
            <button type="button" onClick={() => setShowAdd(true)} className={btnSecondary}>
              <Plus className="h-4 w-4" />{t("importedPolicies.addOne", "Add one")}
            </button>
            <button type="button" onClick={() => setShowImport(true)} className={btnPrimary}>
              <Upload className="h-4 w-4" />{t("importedPolicies.importFile", "Import a file")}
            </button>
          </>
        }
      />

      <FilterBar
        title={t("claims.filters", "Filters")}
        activeCount={[q, status, isTest].filter(Boolean).length}
        resetLabel={t("claims.clearFilters", "Clear filters")}
        onReset={() => { setDraftQ(""); setQ(""); setStatus(""); setIsTest(""); setPage(1); }}
      >
        <FilterField label={t("claims.searchLabel", "Search")} span={6} htmlFor="ip-q">
          <SearchField
            id="ip-q"
            value={draftQ}
            onChange={setDraftQ}
            onSubmit={() => { setPage(1); setQ(draftQ.trim()); }}
            placeholder={t("importedPolicies.searchPlaceholder", "Policy or card number, name, or exact passport")}
            buttonLabel={t("claims.search", "Search")}
          />
        </FilterField>
        <FilterField label={t("claims.filterStatus", "Status")} span={3} htmlFor="ip-status">
          <select id="ip-status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={`${inputBase} w-full`}>
            <option value="">{t("importedPolicies.anyStatus", "Any status")}</option>
            <option value="active">{t("importedPolicies.status_active", "Active")}</option>
            <option value="cancelled">{t("importedPolicies.status_cancelled", "Cancelled")}</option>
          </select>
        </FilterField>
        <FilterField label={t("importedPolicies.kind", "Real / test")} span={3} htmlFor="ip-test">
          <select id="ip-test" value={isTest} onChange={(e) => { setIsTest(e.target.value); setPage(1); }} className={`${inputBase} w-full`}>
            <option value="">{t("importedPolicies.realAndTest", "Real and test")}</option>
            <option value="0">{t("importedPolicies.realOnly", "Real only")}</option>
            <option value="1">{t("importedPolicies.testOnly", "Test only")}</option>
          </select>
        </FilterField>
      </FilterBar>

      <div className="overflow-hidden rounded-2xl border border-[#D9D9D9] bg-white">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-5 w-5 animate-spin text-[#E4590F]" /></div>
        ) : policies.length === 0 ? (
          <div className="py-16 text-center text-sm text-gray-500">
            <FileSpreadsheet className="mx-auto mb-2 h-6 w-6 text-gray-300" />
            {t("importedPolicies.empty", "No imported policies.")}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left">
                <tr className="text-[11px] uppercase tracking-wide text-gray-500">
                  <th className="px-4 py-3 font-medium">{t("importedPolicies.colPolicy", "Policy")}</th>
                  <th className="px-4 py-3 font-medium">{t("importedPolicies.colHolder", "Holder")}</th>
                  <th className="px-4 py-3 font-medium">{t("importedPolicies.colProduct", "Product")}</th>
                  <th className="px-4 py-3 font-medium">{t("importedPolicies.colCover", "Cover")}</th>
                  <th className="px-4 py-3 font-medium">{t("importedPolicies.colStatus", "Status")}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEEEEE]">
                {policies.map((p) => (
                  <tr key={p.id} className={p.status === "cancelled" ? "opacity-60" : ""}>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-medium text-gray-900">{p.policy_number}</span>
                        <Badge tone="blue">{t("importedPolicies.imported", "Imported")}</Badge>
                        {p.isTest && <Badge tone="purple"><FlaskConical className="h-3 w-3" />{t("claims.test", "Test")}</Badge>}
                      </div>
                      {p.card_number && <div className="font-mono text-[11px] text-gray-500">{t("importedPolicies.card", "Card")} {p.card_number}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-gray-900">{p.holder_last_name} {p.holder_first_name}</div>
                      {p.phone && <div className="font-mono text-[11px] text-gray-500">{p.phone}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-700">
                      {p.product_name || "—"}
                      {p.insurer && <div className="text-gray-500">{p.insurer}</div>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-700">{formatDay(p.start_date, lang)} → {formatDay(p.end_date, lang)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={p.status === "active" ? "green" : "gray"}>{t(`importedPolicies.status_${p.status}`, p.status)}</Badge>
                      {p.payment_status === "unpaid" && <div className="mt-1"><Badge tone="amber">{t("importedPolicies.pay_unpaid", "Unpaid")}</Badge></div>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" disabled={busyId === p.id} onClick={() => void toggle(p)} className="text-xs text-gray-500 hover:text-[#E4590F] disabled:opacity-40">
                        {p.status === "active" ? t("importedPolicies.cancel", "Cancel") : t("importedPolicies.reactivate", "Reactivate")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pager
        page={page}
        pages={pages}
        total={total}
        onPage={setPage}
        label={t("importedPolicies.pageOf", "Page {{page}} of {{pages}} · {{total}} policies", { page, pages, total })}
        prev={t("claims.prev", "Previous")}
        next={t("claims.next", "Next")}
      />

      <ImportModal open={showImport} onClose={() => setShowImport(false)} onDone={() => { setShowImport(false); setPage(1); void load(); }} columns={columns} />
      <AddOneModal open={showAdd} onClose={() => setShowAdd(false)} onDone={() => { setShowAdd(false); void load(); }} columns={columns} />
    </div>
  );
};

export default ImportedPoliciesPage;
