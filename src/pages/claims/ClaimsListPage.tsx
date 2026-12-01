// src/pages/claims/ClaimsListPage.tsx
//
// Milestone 5, Day 11 — the claims list.
//
// Open urgent claims are pinned to the top (the server orders them). Test
// claims (allowlisted numbers, simulator, test policies — D14) are hidden
// unless asked for. While the switch is off the section says so; test claims
// remain visible to staff. WhatsApp numbers arrive already masked.
//
import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import { AlertTriangle, FileText, Loader2, Power, RefreshCw, Settings2 } from "lucide-react";
import {
  getClaimsSummaryApi,
  listCategoriesApi,
  listClaimsApi,
  type ClaimCategory,
  type ClaimListItem,
  type ClaimsSummary,
} from "../../api/claimsApi";
import { usePermissions } from "../../context/PermissionsContext";
import { DateRangeField, FilterBar, FilterChip, FilterField, PageHeader, Pager, SearchField, Tile, Toggle } from "../../components/admin/ui";
import { apiError, btnSecondary, formatDateTime, formatDay, inputBase } from "../../components/admin/uiHelpers";
import { ClaimPriorityBadge, ClaimStatusBadge, FlagBadge, TestBadge } from "../../components/claims/ClaimBadges";

const LIMIT = 25;

const ClaimsListPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("en") ? "en" : "fr";
  const navigate = useNavigate();
  const { can } = usePermissions();
  const [sp, setSp] = useSearchParams();

  // Filters live in the URL so a handler can come back to the same list.
  const status = sp.get("status") || "";
  const priority = sp.get("priority") || "";
  const category = sp.get("category") || "";
  const q = sp.get("q") || "";
  const from = sp.get("from") || "";
  const to = sp.get("to") || "";
  const includeTest = sp.get("test") === "1";
  const page = Math.max(1, Number(sp.get("page")) || 1);

  const [claims, setClaims] = useState<ClaimListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [active, setActive] = useState<boolean | null>(null);
  const [summary, setSummary] = useState<ClaimsSummary | null>(null);
  const [categories, setCategories] = useState<ClaimCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchDraft, setSearchDraft] = useState(q);

  const setParam = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!("page" in patch)) next.delete("page");
    setSp(next, { replace: true });
  };

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const r = await listClaimsApi({ status, priority, category, q, from, to, includeTest, page, limit: LIMIT });
      setClaims(r.claims || []);
      setTotal(r.total || 0);
      setActive(r.active);
    } catch (e) {
      toast.error(apiError(e, t("claims.loadError", "Could not load the claims.")));
    } finally {
      setLoading(false);
    }
  }, [status, priority, category, q, from, to, includeTest, page, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    getClaimsSummaryApi().then(setSummary).catch(() => setSummary(null));
    listCategoriesApi().then((r) => setCategories(r.categories || [])).catch(() => setCategories([]));
  }, []);

  useEffect(() => setSearchDraft(q), [q]);

  const name = (c: { fr: string | null; en: string | null; code: string | null }) => (lang === "en" ? c.en : c.fr) || c.fr || c.en || c.code || "—";
  const pages = Math.max(1, Math.ceil(total / LIMIT));
  const topLevel = categories.filter((c) => !c.parentCode);

  const categoryName = (code: string) => {
    const c = categories.find((x) => x.code === code);
    return c ? (lang === "en" ? c.nameEn : c.nameFr) : code;
  };
  const activeFilters: { key: string; label: string; value: string; clear: () => void }[] = [
    ...(q ? [{ key: "q", label: t("claims.chipSearch", "Search"), value: q, clear: () => { setSearchDraft(""); setParam({ q: null }); } }] : []),
    ...(status ? [{ key: "status", label: t("claims.chipStatus", "Status"), value: t(`claims.status_${status}`, status), clear: () => setParam({ status: null }) }] : []),
    ...(priority ? [{ key: "priority", label: t("claims.chipPriority", "Priority"), value: t(`claims.priority_${priority}`, priority), clear: () => setParam({ priority: null }) }] : []),
    ...(category ? [{ key: "category", label: t("claims.chipCategory", "Category"), value: categoryName(category), clear: () => setParam({ category: null }) }] : []),
    ...(from ? [{ key: "from", label: t("claims.chipFrom", "From"), value: formatDay(from, lang), clear: () => setParam({ from: null }) }] : []),
    ...(to ? [{ key: "to", label: t("claims.chipTo", "Until"), value: formatDay(to, lang), clear: () => setParam({ to: null }) }] : []),
    ...(includeTest ? [{ key: "test", label: t("claims.chipTest", "Test claims"), value: t("claims.chipYes", "Shown"), clear: () => setParam({ test: null }) }] : []),
  ];

  return (
    <div>
      <PageHeader
        title={t("claims.title", "Claims")}
        subtitle={t("claims.subtitle", "Claims reported on WhatsApp. Urgent open claims are pinned to the top.")}
        actions={
          <>
            {can("claims.settings") && (
              <Link to="/admin/claims/settings" className={btnSecondary}>
                <Settings2 className="h-4 w-4" />
                {t("claims.settingsLink", "Settings")}
              </Link>
            )}
            {(can("claims.activate") || can("claims.allowlist")) && (
              <Link to="/admin/claims/activation" className={btnSecondary}>
                <Power className="h-4 w-4" />
                {t("claims.activationLink", "Activation")}
              </Link>
            )}
            <button type="button" onClick={() => void load()} className={btnSecondary}>
              <RefreshCw className="h-4 w-4" />
              {t("claims.refresh", "Refresh")}
            </button>
          </>
        }
      />

      {active === false && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="text-sm text-amber-800">
            <p className="font-medium">{t("claims.inactiveTitle", "Claims are inactive")}</p>
            <p className="mt-0.5">
              {t(
                "claims.inactiveBody",
                "Customers cannot report claims on WhatsApp yet. Allowlisted numbers and the simulator can — their claims are test claims, shown when you turn on “Include test claims”."
              )}
            </p>
          </div>
        </div>
      )}

      {summary && (
        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
          <Tile label={t("claims.tileUrgent", "Urgent, open")} value={summary.urgentOpen} tone={summary.urgentOpen ? "red" : "plain"}
            onClick={() => setParam({ priority: priority === "urgent" ? null : "urgent", status: null })} active={priority === "urgent"} />
          <Tile label={t("claims.status_submitted", "Submitted")} value={summary.submitted}
            onClick={() => setParam({ status: status === "submitted" ? null : "submitted" })} active={status === "submitted"} />
          <Tile label={t("claims.status_under_review", "Under review")} value={summary.under_review}
            onClick={() => setParam({ status: status === "under_review" ? null : "under_review" })} active={status === "under_review"} />
          <Tile label={t("claims.status_closed", "Closed")} value={summary.closed}
            onClick={() => setParam({ status: status === "closed" ? null : "closed" })} active={status === "closed"} />
          <Tile label={t("claims.tileTest", "Test claims")} value={summary.test}
            onClick={() => setParam({ test: includeTest ? null : "1" })} active={includeTest} />
        </div>
      )}

      {/* filters */}
      <FilterBar
        title={t("claims.filters", "Filters")}
        activeCount={activeFilters.length}
        resetLabel={t("claims.clearFilters", "Clear filters")}
        onReset={() => { setSearchDraft(""); setSp(new URLSearchParams(), { replace: true }); }}
        chips={activeFilters.length ? activeFilters.map((f) => <FilterChip key={f.key} label={f.label} value={f.value} onRemove={f.clear} />) : undefined}
      >
        <FilterField label={t("claims.searchLabel", "Search")} span={6} htmlFor="claims-q">
          <SearchField
            id="claims-q"
            value={searchDraft}
            onChange={setSearchDraft}
            onSubmit={() => setParam({ q: searchDraft.trim() || null })}
            placeholder={t("claims.searchPlaceholder", "Reference, policy, name or last 4 digits")}
            buttonLabel={t("claims.search", "Search")}
          />
        </FilterField>

        <FilterField label={t("claims.filterStatus", "Status")} span={3} htmlFor="claims-status">
          <select id="claims-status" value={status} onChange={(e) => setParam({ status: e.target.value || null })} className={`${inputBase} w-full`}>
            <option value="">{t("claims.allOpenAndClosed", "Submitted, in review, closed")}</option>
            {["submitted", "under_review", "closed", "draft", "abandoned"].map((s) => (
              <option key={s} value={s}>{t(`claims.status_${s}`, s)}</option>
            ))}
          </select>
        </FilterField>

        <FilterField label={t("claims.filterPriority", "Priority")} span={3} htmlFor="claims-priority">
          <select id="claims-priority" value={priority} onChange={(e) => setParam({ priority: e.target.value || null })} className={`${inputBase} w-full`}>
            <option value="">{t("claims.anyPriority", "Any priority")}</option>
            {["urgent", "high", "normal"].map((p) => (
              <option key={p} value={p}>{t(`claims.priority_${p}`, p)}</option>
            ))}
          </select>
        </FilterField>

        <FilterField label={t("claims.filterCategory", "Category")} span={4} htmlFor="claims-category">
          <select id="claims-category" value={category} onChange={(e) => setParam({ category: e.target.value || null })} className={`${inputBase} w-full`}>
            <option value="">{t("claims.anyCategory", "Any category")}</option>
            {topLevel.map((p) => (
              <optgroup key={p.code} label={lang === "en" ? p.nameEn : p.nameFr}>
                <option value={p.code}>{t("claims.allOf", "All of {{name}}", { name: lang === "en" ? p.nameEn : p.nameFr })}</option>
                {categories.filter((c) => c.parentCode === p.code).map((c) => (
                  <option key={c.code} value={c.code}>{lang === "en" ? c.nameEn : c.nameFr}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </FilterField>

        <FilterField label={t("claims.period", "Submitted between")} span={5}>
          <DateRangeField
            from={from}
            to={to}
            onFrom={(v) => setParam({ from: v || null })}
            onTo={(v) => setParam({ to: v || null })}
            fromLabel={t("claims.from", "Submitted from")}
            toLabel={t("claims.to", "Submitted until")}
          />
        </FilterField>

        <FilterField label={t("claims.chipTest", "Test claims")} span={3}>
          <Toggle checked={includeTest} onChange={(v) => setParam({ test: v ? "1" : null })} label={t("claims.testToggle", "Include test claims")} tone="purple" />
        </FilterField>
      </FilterBar>

      <div className="overflow-hidden rounded-2xl border border-[#D9D9D9] bg-white">
        {loading ? (
          <div className="grid place-items-center py-16"><Loader2 className="h-5 w-5 animate-spin text-[#E4590F]" /></div>
        ) : claims.length === 0 ? (
          <div className="py-16 text-center text-sm text-gray-500">
            <FileText className="mx-auto mb-2 h-6 w-6 text-gray-300" />
            {t("claims.empty", "No claims match these filters.")}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left">
                <tr className="text-[11px] uppercase tracking-wide text-gray-500">
                  <th className="px-4 py-3 font-medium">{t("claims.colReference", "Reference")}</th>
                  <th className="px-4 py-3 font-medium">{t("claims.colCustomer", "Customer")}</th>
                  <th className="px-4 py-3 font-medium">{t("claims.colPolicy", "Policy")}</th>
                  <th className="px-4 py-3 font-medium">{t("claims.colCategory", "Category")}</th>
                  <th className="px-4 py-3 font-medium">{t("claims.colPriority", "Priority")}</th>
                  <th className="px-4 py-3 font-medium">{t("claims.colStatus", "Status")}</th>
                  <th className="px-4 py-3 font-medium">{t("claims.colSubmitted", "Submitted")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEEEEE]">
                {claims.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => navigate(`/admin/claims/${c.id}`)}
                    className={`cursor-pointer transition hover:bg-gray-50 ${c.urgentOpen ? "bg-red-50/40" : ""}`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {c.urgentOpen && <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" aria-label={t("claims.priority_urgent", "Urgent")} />}
                        <span className="font-mono text-xs font-medium text-gray-900">{c.reference || `#${c.id}`}</span>
                        {c.isTest && <TestBadge />}
                      </div>
                      {c.flags.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {c.flags.slice(0, 3).map((f, i) => <FlagBadge key={i} flag={f} />)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">{c.holderName || "—"}</div>
                      <div className="font-mono text-xs text-gray-500">{c.waNumber}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-700">{c.policyNumber || "—"}</td>
                    <td className="px-4 py-3">
                      <div className="text-gray-900">{name(c.subcategory)}</div>
                      <div className="text-xs text-gray-500">{name(c.category)} · {formatDay(c.incidentDate, lang)}</div>
                    </td>
                    <td className="px-4 py-3"><ClaimPriorityBadge priority={c.priority} /></td>
                    <td className="px-4 py-3"><ClaimStatusBadge status={c.status} /></td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-500">
                      {formatDateTime(c.submittedAt || c.createdAt, lang)}
                      {c.documents > 0 && (
                        <div className="mt-0.5 inline-flex items-center gap-1 text-gray-400">
                          <FileText className="h-3 w-3" />
                          {c.documents}
                        </div>
                      )}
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
        onPage={(p) => setParam({ page: String(p) })}
        label={t("claims.pageOf", "Page {{page}} of {{pages}} · {{total}} claims", { page, pages, total })}
        prev={t("claims.prev", "Previous")}
        next={t("claims.next", "Next")}
      />
    </div>
  );
};

export default ClaimsListPage;
