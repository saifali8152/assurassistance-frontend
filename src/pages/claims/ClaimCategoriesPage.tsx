// src/pages/claims/ClaimCategoriesPage.tsx
//
// Milestone 5, Day 11 — the category editor: names, hints, the documents
// asked for, the extra questions, default priority, on/off. The WhatsApp
// conversation reads these within 30 seconds — no code change, no deploy.
//
// Limits mirror WhatsApp's list message (24-character titles, 72-character
// descriptions, 10 rows) and are checked again by the server.
//
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import { ArrowDown, ArrowLeft, ArrowUp, ChevronRight, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import {
  createCategoryApi,
  listCategoriesApi,
  updateCategoryApi,
  type CategoryDocument,
  type CategoryField,
  type CategoryInput,
  type ClaimCategory,
  type ClaimPriority,
} from "../../api/claimsApi";
import { Badge, Card, Field, Modal, PageHeader } from "../../components/admin/ui";
import { apiError, apiFieldErrors, btnPrimary, btnSecondary, inputCls, inputBase, textareaCls } from "../../components/admin/uiHelpers";
import { ClaimPriorityBadge } from "../../components/claims/ClaimBadges";

const NAME_MAX = 24;
const HINT_MAX = 72;
const MAX_SUBS = 10;
const OPTION_MAX = 20;

const slug = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").replace(/^(\d)/, "x_$1").slice(0, 60);

type Draft = CategoryInput & { isNew: boolean };

const toDraft = (c: ClaimCategory): Draft => ({
  isNew: false,
  code: c.code,
  parent_code: c.parentCode,
  name_fr: c.nameFr,
  name_en: c.nameEn,
  hint_fr: c.hintFr || "",
  hint_en: c.hintEn || "",
  required_documents: c.requiredDocuments.map((d) => ({ ...d })),
  optional_documents: c.optionalDocuments.map((d) => ({ ...d })),
  extra_fields: c.extraFields.map((f) => ({ ...f, options: f.options?.map((o) => ({ ...o })) })),
  default_priority: c.defaultPriority,
  guarantee_codes: c.guaranteeCodes,
  active: c.active,
  sort_order: c.sortOrder,
});

const blank = (parent: string | null): Draft => ({
  isNew: true,
  code: "",
  parent_code: parent,
  name_fr: "",
  name_en: "",
  hint_fr: "",
  hint_en: "",
  required_documents: [],
  optional_documents: [],
  extra_fields: [],
  default_priority: "normal",
  guarantee_codes: null,
  active: true,
});

const Counter: React.FC<{ value: string; max: number }> = ({ value, max }) => (
  <span className={`text-[10px] ${value.length > max ? "text-red-600" : "text-gray-400"}`}>{value.length}/{max}</span>
);

/* ----------------------------------------------------------- documents */

const DocsEditor: React.FC<{ title: string; docs: CategoryDocument[]; onChange: (d: CategoryDocument[]) => void }> = ({ title, docs, onChange }) => {
  const { t } = useTranslation();
  const set = (i: number, patch: Partial<CategoryDocument>) => onChange(docs.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-semibold text-gray-700">{title}</p>
        <button type="button" disabled={docs.length >= 15} onClick={() => onChange([...docs, { code: "", label_fr: "", label_en: "" }])}
          className="inline-flex items-center gap-1 text-xs text-[#E4590F] hover:underline disabled:opacity-40">
          <Plus className="h-3.5 w-3.5" />{t("claimCategories.addDocument", "Add a document")}
        </button>
      </div>
      {docs.length === 0 && <p className="text-xs text-gray-400">{t("claimCategories.none", "None")}</p>}
      <div className="space-y-2">
        {docs.map((d, i) => (
          <div key={i} className="grid grid-cols-12 items-center gap-2">
            <input className={`${inputCls} col-span-5`} placeholder={t("claimCategories.labelFr", "Label (French)")} value={d.label_fr}
              onChange={(e) => set(i, { label_fr: e.target.value, ...(d.code === "" || d.code === slug(d.label_fr) ? { code: slug(e.target.value) } : {}) })} />
            <input className={`${inputCls} col-span-4`} placeholder={t("claimCategories.labelEn", "Label (English)")} value={d.label_en}
              onChange={(e) => set(i, { label_en: e.target.value })} />
            <input className={`${inputCls} col-span-2 font-mono text-xs`} placeholder="code" value={d.code}
              onChange={(e) => set(i, { code: e.target.value })} title={t("claimCategories.codeHint", "Internal code: lowercase letters, digits, _")} />
            <button type="button" onClick={() => onChange(docs.filter((_, j) => j !== i))} className="col-span-1 grid place-items-center text-gray-400 hover:text-red-600"
              aria-label={t("claimCategories.remove", "Remove")}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

/* --------------------------------------------------------- extra fields */

const FieldsEditor: React.FC<{ fields: CategoryField[]; onChange: (f: CategoryField[]) => void }> = ({ fields, onChange }) => {
  const { t } = useTranslation();
  const set = (i: number, patch: Partial<CategoryField>) => onChange(fields.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= fields.length) return;
    const next = [...fields];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const add = () =>
    onChange([...fields, { key: "", type: "text", required: true, label_fr: "", label_en: "", prompt_fr: "", prompt_en: "", max_length: 120 }]);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-semibold text-gray-700">{t("claimCategories.extraFields", "Extra questions (asked in this order)")}</p>
        <button type="button" disabled={fields.length >= 8} onClick={add} className="inline-flex items-center gap-1 text-xs text-[#E4590F] hover:underline disabled:opacity-40">
          <Plus className="h-3.5 w-3.5" />{t("claimCategories.addField", "Add a question")}
        </button>
      </div>
      {fields.length === 0 && <p className="text-xs text-gray-400">{t("claimCategories.noFields", "No extra questions: the customer goes straight to the description.")}</p>}
      <div className="space-y-3">
        {fields.map((f, i) => (
          <div key={i} className="rounded-xl border border-[#EEEEEE] p-3">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-gray-500">#{i + 1}</span>
              <select value={f.type} onChange={(e) => set(i, { type: e.target.value as CategoryField["type"], ...(e.target.value === "choice" && !f.options?.length ? { options: [{ value: "", label_fr: "", label_en: "" }, { value: "", label_fr: "", label_en: "" }] } : {}) })}
                className={`${inputBase} w-auto`}>
                {(["text", "number", "date", "choice"] as const).map((ty) => <option key={ty} value={ty}>{t(`claimCategories.type_${ty}`, ty)}</option>)}
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs text-gray-700">
                <input type="checkbox" checked={f.required !== false} onChange={(e) => set(i, { required: e.target.checked })} className="accent-[#E4590F]" />
                {t("claimCategories.required", "Required")}
              </label>
              <input className={`${inputBase} w-40 font-mono text-xs`} placeholder="key" value={f.key} onChange={(e) => set(i, { key: e.target.value })}
                title={t("claimCategories.codeHint", "Internal code: lowercase letters, digits, _")} />
              <div className="ml-auto flex gap-1">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30" aria-label="Up"><ArrowUp className="h-4 w-4" /></button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === fields.length - 1} className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30" aria-label="Down"><ArrowDown className="h-4 w-4" /></button>
                <button type="button" onClick={() => onChange(fields.filter((_, j) => j !== i))} className="p-1 text-gray-400 hover:text-red-600" aria-label={t("claimCategories.remove", "Remove")}><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input className={inputCls} placeholder={t("claimCategories.fieldLabelFr", "Label in the summary (French)")} value={f.label_fr}
                onChange={(e) => set(i, { label_fr: e.target.value, ...(f.key === "" || f.key === slug(f.label_fr) ? { key: slug(e.target.value) } : {}) })} />
              <input className={inputCls} placeholder={t("claimCategories.fieldLabelEn", "Label in the summary (English)")} value={f.label_en} onChange={(e) => set(i, { label_en: e.target.value })} />
              <textarea className={textareaCls} rows={2} placeholder={t("claimCategories.promptFr", "Question asked (French)")} value={f.prompt_fr} onChange={(e) => set(i, { prompt_fr: e.target.value })} />
              <textarea className={textareaCls} rows={2} placeholder={t("claimCategories.promptEn", "Question asked (English)")} value={f.prompt_en} onChange={(e) => set(i, { prompt_en: e.target.value })} />
            </div>
            {f.required === false && (
              <p className="mt-1 text-[11px] text-gray-500">{t("claimCategories.optionalHint", "Optional: tell the customer they can reply PASSER / SKIP.")}</p>
            )}
            {f.type === "number" && (
              <div className="mt-2 flex gap-2">
                <input type="number" className={`${inputBase} w-32`} placeholder="min" value={f.min ?? ""} onChange={(e) => set(i, { min: e.target.value === "" ? undefined : Number(e.target.value) })} />
                <input type="number" className={`${inputBase} w-32`} placeholder="max" value={f.max ?? ""} onChange={(e) => set(i, { max: e.target.value === "" ? undefined : Number(e.target.value) })} />
              </div>
            )}
            {f.type === "text" && (
              <div className="mt-2 flex items-center gap-2 text-xs text-gray-600">
                {t("claimCategories.maxLength", "Longest answer")}
                <input type="number" className={`${inputBase} w-24`} value={f.max_length ?? ""} onChange={(e) => set(i, { max_length: e.target.value === "" ? undefined : Number(e.target.value) })} />
              </div>
            )}
            {f.type === "choice" && (
              <div className="mt-2 space-y-1.5">
                <p className="text-[11px] text-gray-500">{t("claimCategories.optionsHint", "2 to 10 answers, 20 characters each (they become WhatsApp buttons or a list).")}</p>
                {(f.options || []).map((o, k) => (
                  <div key={k} className="grid grid-cols-12 gap-2">
                    <input className={`${inputCls} col-span-5`} placeholder={t("claimCategories.labelFr", "Label (French)")} value={o.label_fr} maxLength={OPTION_MAX + 10}
                      onChange={(e) => set(i, { options: (f.options || []).map((x, m) => (m === k ? { ...x, label_fr: e.target.value, ...(x.value === "" || x.value === slug(x.label_fr) ? { value: slug(e.target.value) } : {}) } : x)) })} />
                    <input className={`${inputCls} col-span-4`} placeholder={t("claimCategories.labelEn", "Label (English)")} value={o.label_en} maxLength={OPTION_MAX + 10}
                      onChange={(e) => set(i, { options: (f.options || []).map((x, m) => (m === k ? { ...x, label_en: e.target.value } : x)) })} />
                    <input className={`${inputCls} col-span-2 font-mono text-xs`} placeholder="value" value={o.value}
                      onChange={(e) => set(i, { options: (f.options || []).map((x, m) => (m === k ? { ...x, value: e.target.value } : x)) })} />
                    <button type="button" onClick={() => set(i, { options: (f.options || []).filter((_, m) => m !== k) })} className="col-span-1 grid place-items-center text-gray-400 hover:text-red-600"
                      aria-label={t("claimCategories.remove", "Remove")}><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
                <button type="button" disabled={(f.options || []).length >= 10}
                  onClick={() => set(i, { options: [...(f.options || []), { value: "", label_fr: "", label_en: "" }] })}
                  className="inline-flex items-center gap-1 text-xs text-[#E4590F] hover:underline disabled:opacity-40">
                  <Plus className="h-3.5 w-3.5" />{t("claimCategories.addOption", "Add an answer")}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

/* ----------------------------------------------------------------- page */

const ClaimCategoriesPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("en") ? "en" : "fr";
  const [categories, setCategories] = useState<ClaimCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      const r = await listCategoriesApi();
      setCategories(r.categories || []);
    } catch (e) {
      toast.error(apiError(e, t("claimCategories.loadError", "Could not load the categories.")));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tree = useMemo(
    () => categories.filter((c) => !c.parentCode).map((p) => ({ ...p, children: categories.filter((c) => c.parentCode === p.code) })),
    [categories]
  );

  const open = (d: Draft) => {
    setErrors({});
    setDraft(d);
  };

  const save = async () => {
    if (!draft) return;
    const { isNew, ...body } = draft;
    const clean: CategoryInput = {
      ...body,
      name_fr: body.name_fr.trim(),
      name_en: body.name_en.trim(),
      hint_fr: (body.hint_fr || "").trim() || null,
      hint_en: (body.hint_en || "").trim() || null,
      extra_fields: body.extra_fields.map((f) => {
        const out: CategoryField = { key: f.key, type: f.type, required: f.required !== false, label_fr: f.label_fr, label_en: f.label_en, prompt_fr: f.prompt_fr, prompt_en: f.prompt_en };
        if (f.type === "number") {
          if (f.min !== undefined) out.min = f.min;
          if (f.max !== undefined) out.max = f.max;
        }
        if (f.type === "text" && f.max_length) out.max_length = f.max_length;
        if (f.type === "choice") out.options = f.options || [];
        return out;
      }),
    };
    try {
      setSaving(true);
      if (isNew) await createCategoryApi(clean);
      else await updateCategoryApi(String(draft.code), clean);
      toast.success(t("claimCategories.saved", "Saved. WhatsApp uses it within 30 seconds."));
      setDraft(null);
      await load();
    } catch (e) {
      setErrors(apiFieldErrors(e));
      toast.error(apiError(e, t("claimCategories.saveError", "The category could not be saved.")));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (c: ClaimCategory) => {
    try {
      await updateCategoryApi(c.code, { ...toDraft(c), active: !c.active });
      toast.success(c.active ? t("claimCategories.deactivated", "Hidden from customers.") : t("claimCategories.activated", "Shown to customers."));
      await load();
    } catch (e) {
      toast.error(apiError(e, t("claimCategories.saveError", "The category could not be saved.")));
    }
  };

  const nm = (c: ClaimCategory) => (lang === "en" ? c.nameEn : c.nameFr);
  const isSub = Boolean(draft?.parent_code);

  return (
    <div>
      <Link to="/admin/claims/settings" className="mb-4 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#E4590F]">
        <ArrowLeft className="h-4 w-4" />
        {t("claimSettings.title", "Claims settings")}
      </Link>
      <PageHeader
        title={t("claimCategories.title", "Claim categories")}
        subtitle={t("claimCategories.subtitle", "What the customer chooses on WhatsApp, which documents they are asked for and which extra questions follow. Hidden categories are kept for existing claims.")}
        actions={
          <button type="button" onClick={() => open(blank(null))} className={btnPrimary}>
            <Plus className="h-4 w-4" />{t("claimCategories.newCategory", "New category")}
          </button>
        }
      />

      {loading ? (
        <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#E4590F]" /></div>
      ) : (
        <div className="space-y-5">
          {tree.map((p) => {
            const activeSubs = p.children.filter((c) => c.active).length;
            return (
              <Card
                key={p.code}
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    {nm(p)}
                    {!p.active && <Badge>{t("claimCategories.hidden", "Hidden")}</Badge>}
                    <span className="text-xs font-normal text-gray-400">{activeSubs}/{MAX_SUBS}</span>
                  </span>
                }
                actions={
                  <div className="flex gap-2">
                    <button type="button" onClick={() => open(toDraft(p))} className={`${btnSecondary} px-3 py-1.5 text-xs`}>
                      <Pencil className="h-3.5 w-3.5" />{t("claimCategories.edit", "Edit")}
                    </button>
                    <button type="button" disabled={activeSubs >= MAX_SUBS} onClick={() => open(blank(p.code))} className={`${btnSecondary} px-3 py-1.5 text-xs`}
                      title={activeSubs >= MAX_SUBS ? t("claimCategories.fullHint", "WhatsApp lists hold 10 rows: hide one first") : undefined}>
                      <Plus className="h-3.5 w-3.5" />{t("claimCategories.newSub", "Sub-category")}
                    </button>
                  </div>
                }
              >
                {p.children.length === 0 ? (
                  <p className="text-sm text-gray-500">{t("claimCategories.noSubs", "No sub-categories yet.")}</p>
                ) : (
                  <ul className="divide-y divide-[#EEEEEE]">
                    {p.children.map((c) => (
                      <li key={c.code} className={`flex flex-wrap items-center gap-3 py-2.5 ${c.active ? "" : "opacity-60"}`}>
                        <ChevronRight className="h-4 w-4 text-gray-300" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-gray-900">
                            {nm(c)} <span className="font-mono text-[11px] font-normal text-gray-400">{c.code}</span>
                          </p>
                          <p className="text-[11px] text-gray-500">
                            {t("claimCategories.summaryLine", "{{req}} required, {{opt}} optional document(s) · {{fields}} question(s)", {
                              req: c.requiredDocuments.length, opt: c.optionalDocuments.length, fields: c.extraFields.length,
                            })}
                          </p>
                        </div>
                        <ClaimPriorityBadge priority={c.defaultPriority} />
                        {!c.active && <Badge>{t("claimCategories.hidden", "Hidden")}</Badge>}
                        <button type="button" onClick={() => void toggleActive(c)} disabled={!c.active && activeSubs >= MAX_SUBS}
                          className="text-xs text-gray-500 hover:text-[#E4590F] disabled:opacity-40">
                          {c.active ? t("claimCategories.hide", "Hide") : t("claimCategories.show", "Show")}
                        </button>
                        <button type="button" onClick={() => open(toDraft(c))} className={`${btnSecondary} px-3 py-1.5 text-xs`}>
                          <Pencil className="h-3.5 w-3.5" />{t("claimCategories.edit", "Edit")}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(draft)}
        onClose={() => setDraft(null)}
        wide
        title={
          draft?.isNew
            ? isSub ? t("claimCategories.newSub", "Sub-category") : t("claimCategories.newCategory", "New category")
            : `${t("claimCategories.edit", "Edit")} · ${draft?.code}`
        }
        footer={
          <>
            <button type="button" onClick={() => setDraft(null)} className={btnSecondary}>{t("claimDetail.cancel", "Cancel")}</button>
            <button type="button" onClick={() => void save()} disabled={saving} className={btnPrimary}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("claimCategories.save", "Save")}
            </button>
          </>
        }
      >
        {draft && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("claimCategories.nameFr", "Name (French)")} required error={errors.name_fr}>
                <input className={inputCls} value={draft.name_fr}
                  onChange={(e) => setDraft({ ...draft, name_fr: e.target.value, ...(draft.isNew && (draft.code === "" || draft.code === slug(draft.name_fr)) ? { code: slug(e.target.value) } : {}) })} />
                <Counter value={draft.name_fr} max={NAME_MAX} />
              </Field>
              <Field label={t("claimCategories.nameEn", "Name (English)")} required error={errors.name_en}>
                <input className={inputCls} value={draft.name_en} onChange={(e) => setDraft({ ...draft, name_en: e.target.value })} />
                <Counter value={draft.name_en} max={NAME_MAX} />
              </Field>
              <Field label={t("claimCategories.hintFr", "Line under the name (French)")} error={errors.hint_fr}>
                <input className={inputCls} value={draft.hint_fr || ""} onChange={(e) => setDraft({ ...draft, hint_fr: e.target.value })} />
                <Counter value={draft.hint_fr || ""} max={HINT_MAX} />
              </Field>
              <Field label={t("claimCategories.hintEn", "Line under the name (English)")} error={errors.hint_en}>
                <input className={inputCls} value={draft.hint_en || ""} onChange={(e) => setDraft({ ...draft, hint_en: e.target.value })} />
                <Counter value={draft.hint_en || ""} max={HINT_MAX} />
              </Field>
              {draft.isNew && (
                <Field label={t("claimCategories.code", "Code")} hint={t("claimCategories.codeFixed", "Cannot be changed later. Lowercase letters, digits, _")} error={errors.code}>
                  <input className={`${inputCls} font-mono text-xs`} value={draft.code || ""} onChange={(e) => setDraft({ ...draft, code: e.target.value })} />
                </Field>
              )}
              {draft.isNew && isSub && errors.parent_code && <p className="text-xs text-red-600 sm:col-span-2">{errors.parent_code}</p>}
              <Field label={t("claimCategories.priority", "Default priority")} error={errors.default_priority}>
                <select className={inputCls} value={draft.default_priority} onChange={(e) => setDraft({ ...draft, default_priority: e.target.value as ClaimPriority })}>
                  {(["normal", "high", "urgent"] as const).map((p) => <option key={p} value={p}>{t(`claims.priority_${p}`, p)}</option>)}
                </select>
              </Field>
              <label className="flex items-center gap-2 self-end pb-2 text-sm text-gray-700">
                <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} className="h-4 w-4 accent-[#E4590F]" />
                {t("claimCategories.activeLabel", "Shown to customers")}
              </label>
            </div>

            {(isSub || draft.required_documents.length > 0 || draft.optional_documents.length > 0 || draft.extra_fields.length > 0) && (
              <>
                <DocsEditor title={t("claimCategories.requiredDocs", "Required documents")} docs={draft.required_documents}
                  onChange={(d) => setDraft({ ...draft, required_documents: d })} />
                {errors.required_documents && <p className="text-xs text-red-600">{errors.required_documents}</p>}
                <DocsEditor title={t("claimCategories.optionalDocs", "Optional documents")} docs={draft.optional_documents}
                  onChange={(d) => setDraft({ ...draft, optional_documents: d })} />
                {errors.optional_documents && <p className="text-xs text-red-600">{errors.optional_documents}</p>}
                <FieldsEditor fields={draft.extra_fields} onChange={(f) => setDraft({ ...draft, extra_fields: f })} />
                {errors.extra_fields && <p className="text-xs text-red-600">{errors.extra_fields}</p>}
              </>
            )}
            {!isSub && (
              <p className="text-[11px] text-gray-500">{t("claimCategories.topLevelHint", "Documents and questions belong to sub-categories; a top-level category only groups them.")}</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ClaimCategoriesPage;
