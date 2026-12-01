// src/pages/claims/ClaimsActivationPage.tsx
//
// Milestone 5, Day 12 — switch claims on/off for the public, and manage the
// allowlist of test numbers that see claims while the switch is off.
//
// Switching is instant and audited. The confirmation says exactly what will
// happen; the server also refuses a change without confirm:true.
//
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import { ArrowLeft, FlaskConical, Loader2, Plus, Power, Trash2 } from "lucide-react";
import {
  addAllowlistApi,
  getActivationApi,
  removeAllowlistApi,
  setActivationApi,
  type AllowlistEntry,
  type FeatureFlag,
  type FlagAuditEntry,
} from "../../api/claimsApi";
import { usePermissions } from "../../context/PermissionsContext";
import { Card, Field, Modal, PageHeader } from "../../components/admin/ui";
import { apiError, btnDanger, btnPrimary, btnSecondary, formatDateTime, inputCls } from "../../components/admin/uiHelpers";

const ClaimsActivationPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("en") ? "en" : "fr";
  const { can } = usePermissions();
  const [flag, setFlag] = useState<FeatureFlag | null>(null);
  const [allowlist, setAllowlist] = useState<AllowlistEntry[]>([]);
  const [audit, setAudit] = useState<FlagAuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState<boolean | null>(null);
  const [typed, setTyped] = useState("");
  const [saving, setSaving] = useState(false);
  const [number, setNumber] = useState("");
  const [label, setLabel] = useState("");
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<AllowlistEntry | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      const r = await getActivationApi();
      setFlag(r.flag);
      setAllowlist(r.allowlist || []);
      setAudit(r.audit || []);
    } catch (e) {
      toast.error(apiError(e, t("claimActivation.loadError", "Could not load the activation state.")));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enabled = Boolean(flag?.enabled);
  const word = enabled ? t("claimActivation.typeOff", "OFF") : t("claimActivation.typeOn", "ON");

  const apply = async () => {
    if (confirming === null) return;
    try {
      setSaving(true);
      await setActivationApi(confirming);
      toast.success(confirming ? t("claimActivation.nowOn", "Claims are now open to every customer.") : t("claimActivation.nowOff", "Claims are now closed to the public."));
      setConfirming(null);
      setTyped("");
      await load();
    } catch (e) {
      toast.error(apiError(e, t("claimActivation.saveError", "The change was not applied.")));
    } finally {
      setSaving(false);
    }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = number.replace(/\D/g, "");
    if (digits.length < 8 || digits.length > 15) {
      toast.error(t("claimActivation.badNumber", "Enter the full WhatsApp number with country code, 8 to 15 digits."));
      return;
    }
    try {
      setAdding(true);
      const r = await addAllowlistApi(digits, label.trim());
      toast.success(r.added ? t("claimActivation.added", "Number added.") : t("claimActivation.already", "That number was already on the list."));
      setNumber("");
      setLabel("");
      await load();
    } catch (err) {
      toast.error(apiError(err, t("claimActivation.addError", "The number could not be added.")));
    } finally {
      setAdding(false);
    }
  };

  const remove = async () => {
    if (!removing) return;
    try {
      await removeAllowlistApi(removing.waNumber);
      toast.success(t("claimActivation.removed", "Number removed."));
      setRemoving(null);
      await load();
    } catch (e) {
      toast.error(apiError(e, t("claimActivation.removeError", "The number could not be removed.")));
    }
  };

  if (loading && !flag) {
    return <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#E4590F]" /></div>;
  }

  return (
    <div>
      <Link to="/admin/claims" className="mb-4 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#E4590F]">
        <ArrowLeft className="h-4 w-4" />
        {t("claimDetail.back", "Back to claims")}
      </Link>
      <PageHeader
        title={t("claimActivation.title", "Claims activation")}
        subtitle={t("claimActivation.subtitle", "Claims stay invisible to customers until switched on. Test numbers below can use them before that.")}
      />

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Card title={t("claimActivation.state", "Public access")}>
            <div className="flex flex-wrap items-center gap-4">
              <div className={`grid h-14 w-14 place-items-center rounded-2xl ${enabled ? "bg-green-50" : "bg-gray-100"}`}>
                <Power className={`h-6 w-6 ${enabled ? "text-green-600" : "text-gray-400"}`} />
              </div>
              <div className="min-w-0 flex-1">
                <p className={`text-lg font-semibold ${enabled ? "text-green-700" : "text-gray-700"}`}>
                  {enabled ? t("claimActivation.on", "On — every customer can report a claim") : t("claimActivation.off", "Off — only test numbers see claims")}
                </p>
                <p className="text-xs text-gray-500">
                  {flag?.updatedAt
                    ? t("claimActivation.lastChanged", "Last changed {{when}} by {{who}}", { when: formatDateTime(flag.updatedAt, lang), who: flag.updatedBy?.name || "—" })
                    : t("claimActivation.neverChanged", "Never changed since installation.")}
                </p>
              </div>
              {can("claims.activate") ? (
                <button type="button" onClick={() => { setTyped(""); setConfirming(!enabled); }} className={enabled ? btnDanger : btnPrimary}>
                  <Power className="h-4 w-4" />
                  {enabled ? t("claimActivation.switchOff", "Switch off") : t("claimActivation.switchOn", "Switch on")}
                </button>
              ) : (
                <p className="text-xs text-gray-500">{t("claimActivation.noPermission", "Only users with “Switch claims on / off” can change this.")}</p>
              )}
            </div>
          </Card>

          <Card title={t("claimActivation.allowlist", "Test numbers ({{n}})", { n: allowlist.length })}>
            <p className="mb-4 flex items-start gap-2 text-xs text-gray-600">
              <FlaskConical className="mt-0.5 h-3.5 w-3.5 shrink-0 text-purple-600" />
              {t("claimActivation.allowlistHint", "These numbers can report claims even while claims are off. Their claims are marked as test claims and hidden from the normal list. Remove testers after go-live.")}
            </p>
            {can("claims.allowlist") && (
              <form onSubmit={add} className="mb-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <input className={inputCls} value={number} onChange={(e) => setNumber(e.target.value)} inputMode="tel"
                  placeholder={t("claimActivation.numberPlaceholder", "WhatsApp number, e.g. 225 07 00 00 00 00")} />
                <input className={inputCls} value={label} onChange={(e) => setLabel(e.target.value)} maxLength={100}
                  placeholder={t("claimActivation.labelPlaceholder", "Who is it? (optional)")} />
                <button type="submit" disabled={adding} className={btnPrimary}>
                  {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  {t("claimActivation.add", "Add")}
                </button>
              </form>
            )}
            {allowlist.length === 0 ? (
              <p className="text-sm text-gray-500">{t("claimActivation.allowlistEmpty", "No test numbers.")}</p>
            ) : (
              <ul className="divide-y divide-[#EEEEEE]">
                {allowlist.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-3 py-2.5">
                    <span className="font-mono text-sm text-gray-900">+{a.waNumber}</span>
                    <span className="text-sm text-gray-600">{a.label || ""}</span>
                    <span className="ml-auto text-[11px] text-gray-400">
                      {formatDateTime(a.createdAt, lang)}{a.addedBy?.name ? ` · ${a.addedBy.name}` : ""}
                    </span>
                    {can("claims.allowlist") && (
                      <button type="button" onClick={() => setRemoving(a)} className="p-1 text-gray-400 hover:text-red-600" aria-label={t("claimCategories.remove", "Remove")}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card title={t("claimActivation.history", "History")}>
          {audit.length === 0 ? (
            <p className="text-sm text-gray-500">—</p>
          ) : (
            <ol className="space-y-3">
              {audit.map((a) => (
                <li key={a.id} className="text-sm">
                  <p className="text-gray-900">{t(`claimActivation.action_${a.action}`, a.action.replace(/_/g, " "))}</p>
                  <p className="text-[11px] text-gray-500">{formatDateTime(a.created_at, lang)} · {a.changed_by_name || "—"}</p>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      <Modal
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={confirming ? t("claimActivation.confirmOnTitle", "Open claims to every customer?") : t("claimActivation.confirmOffTitle", "Close claims to the public?")}
        footer={
          <>
            <button type="button" onClick={() => setConfirming(null)} className={btnSecondary}>{t("claimDetail.cancel", "Cancel")}</button>
            <button type="button" disabled={saving || typed.trim().toUpperCase() !== word.toUpperCase()} onClick={() => void apply()}
              className={confirming ? btnPrimary : btnDanger}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {confirming ? t("claimActivation.switchOn", "Switch on") : t("claimActivation.switchOff", "Switch off")}
            </button>
          </>
        }
      >
        <ul className="mb-4 list-disc space-y-1.5 pl-5 text-sm text-gray-700">
          {confirming ? (
            <>
              <li>{t("claimActivation.effectOn1", "The WhatsApp menu shows “Report a claim” to every customer, immediately.")}</li>
              <li>{t("claimActivation.effectOn2", "SINISTRE / CLAIM and SUIVI start working for everyone.")}</li>
              <li>{t("claimActivation.effectOn3", "Claims from customers' own numbers are real claims, shown in the normal list (not marked as test).")}</li>
            </>
          ) : (
            <>
              <li>{t("claimActivation.effectOff1", "Customers no longer see claims; the keywords get a neutral “coming soon”.")}</li>
              <li>{t("claimActivation.effectOff2", "Claims already submitted stay here and can still be handled.")}</li>
              <li>{t("claimActivation.effectOff3", "Test numbers keep access.")}</li>
            </>
          )}
        </ul>
        <Field label={t("claimActivation.typeToConfirm", "Type {{word}} to confirm", { word })}>
          <input className={inputCls} value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
        </Field>
      </Modal>

      <Modal
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        title={t("claimActivation.removeTitle", "Remove this test number?")}
        footer={
          <>
            <button type="button" onClick={() => setRemoving(null)} className={btnSecondary}>{t("claimDetail.cancel", "Cancel")}</button>
            <button type="button" onClick={() => void remove()} className={btnDanger}>{t("claimCategories.remove", "Remove")}</button>
          </>
        }
      >
        <p className="text-sm text-gray-700">
          {t("claimActivation.removeBody", "+{{number}} will no longer see claims while they are switched off. Its earlier test claims are kept.", { number: removing?.waNumber })}
        </p>
      </Modal>
    </div>
  );
};

export default ClaimsActivationPage;
