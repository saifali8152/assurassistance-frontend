// src/pages/claims/ClaimsSettingsPage.tsx
//
// Milestone 5, Day 11 — claims settings (decisions D3–D6 and the texts the
// customer reads). Built from what the server describes — type, allowed
// values, limits — so a new setting appears here without a frontend change.
// Only changed values are sent; the server validates each one again.
//
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import { ArrowLeft, ListTree, Loader2, RotateCcw, Save } from "lucide-react";
import { getClaimSettingsApi, saveClaimSettingsApi, type ClaimSetting } from "../../api/claimsApi";
import { usePermissions } from "../../context/PermissionsContext";
import { Card, PageHeader } from "../../components/admin/ui";
import { apiError, apiFieldErrors, btnPrimary, btnSecondary, inputCls, inputBase, textareaCls } from "../../components/admin/uiHelpers";

const GROUP_ORDER = ["claims_general", "claims_validation", "claims_policy_rules", "claims_documents", "claims_notifications", "claims_messages"];
const LONG_TEXT = /consent_text|confirmation_text|urgent_keywords/;

const toDraft = (v: ClaimSetting["value"]) => (v === null || v === undefined ? "" : String(v));

const ClaimsSettingsPage: React.FC = () => {
  const { t } = useTranslation();
  const { can } = usePermissions();
  const [settings, setSettings] = useState<ClaimSetting[]>([]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      const r = await getClaimSettingsApi();
      setSettings(r.settings || []);
      setDraft(Object.fromEntries((r.settings || []).map((s) => [s.key, toDraft(s.value)])));
      setErrors({});
    } catch (e) {
      toast.error(apiError(e, t("claimSettings.loadError", "Could not load the claims settings.")));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changed = useMemo(
    () => settings.filter((s) => (draft[s.key] ?? "") !== toDraft(s.value)),
    [settings, draft]
  );

  const groups = useMemo(() => {
    const by = new Map<string, ClaimSetting[]>();
    for (const s of settings) by.set(s.group, [...(by.get(s.group) || []), s]);
    return [...by.entries()].sort((a, b) => GROUP_ORDER.indexOf(a[0]) - GROUP_ORDER.indexOf(b[0]));
  }, [settings]);

  const save = async () => {
    const payload: Record<string, unknown> = {};
    const local: Record<string, string> = {};
    for (const s of changed) {
      const raw = (draft[s.key] ?? "").trim();
      if (s.type === "number") {
        if (raw === "") {
          payload[s.key] = null;
          continue;
        }
        const n = Number(raw.replace(",", "."));
        if (!Number.isFinite(n)) local[s.key] = t("claimSettings.mustBeNumber", "Enter a number");
        else if (s.min !== null && n < s.min) local[s.key] = t("claimSettings.atLeast", "At least {{min}}", { min: s.min });
        else if (s.max !== null && n > s.max) local[s.key] = t("claimSettings.atMost", "At most {{max}}", { max: s.max });
        else payload[s.key] = n;
      } else {
        payload[s.key] = raw === "" ? null : raw;
      }
    }
    setErrors(local);
    if (Object.keys(local).length) return;
    try {
      setSaving(true);
      await saveClaimSettingsApi(payload);
      toast.success(t("claimSettings.saved", "Settings saved. The WhatsApp conversation uses them within 30 seconds."));
      await load();
    } catch (e) {
      setErrors(apiFieldErrors(e));
      toast.error(apiError(e, t("claimSettings.saveError", "The settings could not be saved.")));
    } finally {
      setSaving(false);
    }
  };

  const shortKey = (key: string) => key.replace(/^claims\./, "");

  const renderInput = (s: ClaimSetting) => {
    const value = draft[s.key] ?? "";
    const set = (v: string) => setDraft((d) => ({ ...d, [s.key]: v }));
    if (s.allowed && s.allowed.length) {
      return (
        <select value={value} onChange={(e) => set(e.target.value)} className={inputCls}>
          {!s.allowed.includes(value) && <option value={value}>{value || "—"}</option>}
          {s.allowed.map((a) => (
            <option key={a} value={a}>{t(`claimSettings.opt_${shortKey(s.key)}_${a}`, a.replace(/_/g, " "))}</option>
          ))}
        </select>
      );
    }
    if (s.type === "number") {
      return (
        <input type="number" inputMode="numeric" value={value} min={s.min ?? undefined} max={s.max ?? undefined}
          onChange={(e) => set(e.target.value)} className={`${inputBase} max-w-[12rem]`}
          placeholder={s.default !== null ? String(s.default) : t("claimSettings.empty", "Empty")} />
      );
    }
    if (LONG_TEXT.test(s.key)) {
      return <textarea value={value} onChange={(e) => set(e.target.value)} rows={4} className={textareaCls} />;
    }
    return <input type="text" value={value} onChange={(e) => set(e.target.value)} className={inputCls}
      placeholder={s.default !== null ? String(s.default) : ""} />;
  };

  return (
    <div>
      <Link to="/admin/claims" className="mb-4 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#E4590F]">
        <ArrowLeft className="h-4 w-4" />
        {t("claimDetail.back", "Back to claims")}
      </Link>
      <PageHeader
        title={t("claimSettings.title", "Claims settings")}
        subtitle={t("claimSettings.subtitle", "How claims are checked, what the customer reads, and who is told. Every change is recorded in the audit log.")}
        actions={
          <>
            {can("claims.categories") && (
              <Link to="/admin/claims/categories" className={btnSecondary}>
                <ListTree className="h-4 w-4" />
                {t("claimSettings.categoriesLink", "Categories & documents")}
              </Link>
            )}
            <button type="button" disabled={!changed.length || saving} onClick={() => void load()} className={btnSecondary}>
              <RotateCcw className="h-4 w-4" />
              {t("claimSettings.discard", "Discard changes")}
            </button>
            <button type="button" disabled={!changed.length || saving} onClick={() => void save()} className={btnPrimary}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {changed.length
                ? t("claimSettings.saveN", "Save {{n}} change(s)", { n: changed.length })
                : t("claimSettings.save", "Save")}
            </button>
          </>
        }
      />

      {loading ? (
        <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#E4590F]" /></div>
      ) : (
        <div className="space-y-5">
          {groups.map(([group, items]) => (
            <Card key={group} title={t(`claimSettings.group_${group}`, group.replace(/^claims_/, "").replace(/_/g, " "))}>
              <div className="grid gap-5 lg:grid-cols-2">
                {items.map((s) => {
                  const k = shortKey(s.key);
                  const isChanged = (draft[s.key] ?? "") !== toDraft(s.value);
                  return (
                    <div key={s.key} className={LONG_TEXT.test(s.key) ? "lg:col-span-2" : ""}>
                      <label className="block">
                        <span className="mb-1 flex items-center gap-2 text-xs font-medium text-gray-700">
                          {t(`claimSettings.label_${k}`, k.replace(/_/g, " "))}
                          {isChanged && <span className="rounded bg-[#E4590F]/10 px-1.5 text-[10px] text-[#E4590F]">{t("claimSettings.modified", "modified")}</span>}
                        </span>
                        {renderInput(s)}
                      </label>
                      {errors[s.key] ? (
                        <p className="mt-1 text-[11px] text-red-600">{errors[s.key]}</p>
                      ) : (
                        <p className="mt-1 text-[11px] text-gray-500">
                          {t(`claimSettings.hint_${k}`, s.description || "")}
                          {s.type === "number" && (s.min !== null || s.max !== null) && (
                            <span className="text-gray-400"> ({[s.min !== null ? `≥ ${s.min}` : null, s.max !== null ? `≤ ${s.max}` : null].filter(Boolean).join(", ")})</span>
                          )}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default ClaimsSettingsPage;
