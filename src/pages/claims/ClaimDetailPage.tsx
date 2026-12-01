// src/pages/claims/ClaimDetailPage.tsx
//
// Milestone 5, Day 11 — one claim: every answer, the policy snapshot taken at
// submission, flags, the description, the status history and the documents.
//
// Documents are opened through a signed link that works for five minutes, for
// this user and this file only; every view and download is audited by the
// server. The file is fetched once and shown from memory (images inline, PDFs
// in a frame) so nothing is cached by the browser afterwards.
//
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import {
  ArrowLeft, Download, Eye, FileText, Image as ImageIcon, Loader2, MapPin, MessageCircle, Phone, ShieldCheck,
} from "lucide-react";
import {
  getClaimApi,
  getDocumentLinkApi,
  updateClaimStatusApi,
  type ClaimDetail,
  type ClaimDocument,
  type ClaimStatus,
} from "../../api/claimsApi";
import { usePermissions } from "../../context/PermissionsContext";
import { useAuth } from "../../context/AuthContext";
import { Card, Modal } from "../../components/admin/ui";
import { apiError, btnPrimary, btnSecondary, formatDateTime, formatDay, textareaCls } from "../../components/admin/uiHelpers";
import { ClaimPriorityBadge, ClaimStatusBadge, FlagBadge, TestBadge } from "../../components/claims/ClaimBadges";

const NEXT: Record<ClaimStatus, ClaimStatus[]> = {
  draft: [],
  submitted: ["under_review", "closed"],
  under_review: ["closed"],
  closed: [],
  abandoned: [],
};

function fmtValue(v: unknown, lang: string): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? (lang === "en" ? "Yes" : "Oui") : lang === "en" ? "No" : "Non";
  if (typeof v === "object") return JSON.stringify(v);
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(s)) return formatDay(s.slice(0, 10), lang);
  return s;
}

function fmtSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="grid grid-cols-3 gap-3 py-1.5 text-sm">
    <dt className="text-gray-500">{label}</dt>
    <dd className="col-span-2 break-words text-gray-900">{children}</dd>
  </div>
);

/* ------------------------------------------------------------- documents */

type Preview = { doc: ClaimDocument; objectUrl: string | null; mime: string; downloadUrl: string; loading: boolean; error?: string };

const DocumentsPanel: React.FC<{ claim: ClaimDetail; focusWaMessageId: string | null }> = ({ claim, focusWaMessageId }) => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("en") ? "en" : "fr";
  const { can } = usePermissions();
  const allowed = can("claims.documents");
  const [preview, setPreview] = useState<Preview | null>(null);
  const opened = useRef(false);

  const close = useCallback(() => {
    setPreview((p) => {
      if (p?.objectUrl) URL.revokeObjectURL(p.objectUrl);
      return null;
    });
  }, []);

  useEffect(() => () => close(), [close]);

  const open = useCallback(async (doc: ClaimDocument) => {
    setPreview({ doc, objectUrl: null, mime: doc.mime || "", downloadUrl: "", loading: true });
    try {
      const link = await getDocumentLinkApi(claim.id, doc.id);
      const res = await fetch(link.url, { credentials: "omit" });
      if (!res.ok) {
        let message = t("claimDetail.docOpenError", "This document could not be opened.");
        try {
          message = (await res.json())?.message || message;
        } catch {
          /* not JSON */
        }
        throw new Error(message);
      }
      const blob = await res.blob();
      const mime = link.mime || blob.type || doc.mime || "application/octet-stream";
      const objectUrl = URL.createObjectURL(new Blob([blob], { type: mime }));
      setPreview({ doc, objectUrl, mime, downloadUrl: link.downloadUrl, loading: false });
    } catch (e) {
      const msg = e instanceof Error && !("response" in (e as object)) ? e.message : apiError(e, t("claimDetail.docOpenError", "This document could not be opened."));
      setPreview({ doc, objectUrl: null, mime: doc.mime || "", downloadUrl: "", loading: false, error: msg });
    }
  }, [claim.id, t]);

  const download = async (doc: ClaimDocument) => {
    try {
      const link = await getDocumentLinkApi(claim.id, doc.id);
      window.location.assign(link.downloadUrl);
    } catch (e) {
      toast.error(apiError(e, t("claimDetail.docOpenError", "This document could not be opened.")));
    }
  };

  // Arriving from a conversation transcript (?wa=<message id>) opens that file.
  useEffect(() => {
    if (opened.current || !focusWaMessageId || !allowed) return;
    const doc = claim.documents.find((d) => d.waMessageId === focusWaMessageId && d.viewable);
    if (doc) {
      opened.current = true;
      void open(doc);
    }
  }, [focusWaMessageId, claim.documents, allowed, open]);

  const statusLabel = (d: ClaimDocument) => t(`claimDetail.docStatus_${d.status}`, d.status);

  return (
    <Card title={t("claimDetail.documents", "Documents ({{n}})", { n: claim.documents.length })}>
      {!allowed && (
        <p className="mb-3 rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-600">
          {t("claimDetail.noDocPermission", "You can see which documents were sent, but opening them needs the “Open claim documents” permission.")}
        </p>
      )}
      {claim.documents.length === 0 ? (
        <p className="text-sm text-gray-500">{t("claimDetail.noDocuments", "No documents were sent with this claim.")}</p>
      ) : (
        <ul className="divide-y divide-[#EEEEEE]">
          {claim.documents.map((d) => {
            const isImage = (d.mime || "").startsWith("image/");
            return (
              <li key={d.id} className="flex flex-wrap items-center gap-3 py-2.5">
                {isImage ? <ImageIcon className="h-4 w-4 text-gray-400" /> : <FileText className="h-4 w-4 text-gray-400" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-gray-900">{d.filename || t("claimDetail.unnamed", "Unnamed file")}</p>
                  <p className="text-[11px] text-gray-500">
                    {[d.mime, fmtSize(d.size), formatDateTime(d.storedAt || d.createdAt, lang)].filter(Boolean).join(" · ")}
                    {d.status !== "stored" && <span className="ml-1 text-amber-700">· {statusLabel(d)}{d.failureCode ? ` (${d.failureCode})` : ""}</span>}
                  </p>
                </div>
                {allowed && d.viewable && (
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => void open(d)} className={`${btnSecondary} px-3 py-1.5 text-xs`}>
                      <Eye className="h-3.5 w-3.5" />
                      {t("claimDetail.view", "View")}
                    </button>
                    <button type="button" onClick={() => void download(d)} className={`${btnSecondary} px-3 py-1.5 text-xs`}>
                      <Download className="h-3.5 w-3.5" />
                      {t("claimDetail.download", "Download")}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-gray-500">
        <ShieldCheck className="h-3.5 w-3.5" />
        {t("claimDetail.auditNote", "Every view and download is recorded with your name.")}
      </p>

      <Modal
        open={Boolean(preview)}
        onClose={close}
        wide
        title={preview?.doc.filename || t("claimDetail.unnamed", "Unnamed file")}
        footer={
          preview?.downloadUrl ? (
            <a href={preview.downloadUrl} className={btnSecondary}>
              <Download className="h-4 w-4" />
              {t("claimDetail.download", "Download")}
            </a>
          ) : undefined
        }
      >
        {preview?.loading ? (
          <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#E4590F]" /></div>
        ) : preview?.error ? (
          <p className="py-10 text-center text-sm text-red-600">{preview.error}</p>
        ) : preview?.objectUrl && preview.mime.startsWith("image/") ? (
          <img src={preview.objectUrl} alt={preview.doc.filename || ""} className="mx-auto max-h-[70vh] max-w-full rounded-lg object-contain" />
        ) : preview?.objectUrl && preview.mime === "application/pdf" ? (
          <iframe src={preview.objectUrl} title={preview.doc.filename || "PDF"} className="h-[70vh] w-full rounded-lg border border-[#EEEEEE]" />
        ) : preview?.objectUrl ? (
          <p className="py-10 text-center text-sm text-gray-600">{t("claimDetail.noPreview", "No preview for this file type — download it instead.")}</p>
        ) : null}
      </Modal>
    </Card>
  );
};

/* ------------------------------------------------------------------- page */

const ClaimDetailPage: React.FC = () => {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("en") ? "en" : "fr";
  const { can } = usePermissions();
  // Transcripts are admin-only (the Conversations screen and its API).
  const { user } = useAuth();
  const canOpenConversation = user?.role === "admin";
  const [claim, setClaim] = useState<ClaimDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [target, setTarget] = useState<ClaimStatus | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const r = await getClaimApi(Number(id));
      setClaim(r.claim);
    } catch (e) {
      const status = (e as { response?: { status?: number } })?.response?.status;
      if (status === 404) setNotFound(true);
      else toast.error(apiError(e, t("claimDetail.loadError", "Could not load this claim.")));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const name = (c: { fr: string | null; en: string | null; code: string | null }) => (lang === "en" ? c.en : c.fr) || c.fr || c.en || c.code || "—";
  const nextStatuses = useMemo(() => (claim ? NEXT[claim.status] || [] : []), [claim]);

  const applyStatus = async () => {
    if (!claim || !target) return;
    try {
      setSaving(true);
      await updateClaimStatusApi(claim.id, target, note.trim());
      toast.success(t("claimDetail.statusSaved", "Status updated."));
      setTarget(null);
      setNote("");
      await load();
    } catch (e) {
      toast.error(apiError(e, t("claimDetail.statusError", "The status could not be changed.")));
    } finally {
      setSaving(false);
    }
  };

  if (loading && !claim) {
    return <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-[#E4590F]" /></div>;
  }
  if (notFound || !claim) {
    return (
      <div className="py-24 text-center">
        <p className="text-sm text-gray-600">{t("claimDetail.notFound", "This claim does not exist.")}</p>
        <Link to="/admin/claims" className="mt-3 inline-block text-sm text-[#E4590F] underline">{t("claimDetail.back", "Back to claims")}</Link>
      </div>
    );
  }

  const snapshot = claim.policySnapshot && typeof claim.policySnapshot === "object" ? Object.entries(claim.policySnapshot) : [];

  return (
    <div>
      <Link to="/admin/claims" className="mb-4 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#E4590F]">
        <ArrowLeft className="h-4 w-4" />
        {t("claimDetail.back", "Back to claims")}
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-mono text-xl font-semibold text-gray-900">{claim.reference || `#${claim.id}`}</h1>
            <ClaimStatusBadge status={claim.status} />
            <ClaimPriorityBadge priority={claim.priority} />
            {claim.isTest && <TestBadge />}
          </div>
          <p className="mt-1 text-sm text-gray-500">
            {name(claim.category)} › {name(claim.subcategory)} · {t("claimDetail.submittedOn", "submitted {{when}}", { when: formatDateTime(claim.submittedAt, lang) })}
          </p>
          {claim.flags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">{claim.flags.map((f, i) => <FlagBadge key={i} flag={f} />)}</div>
          )}
        </div>
        {can("claims.update_status") && nextStatuses.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {nextStatuses.map((s) => (
              <button key={s} type="button" onClick={() => setTarget(s)} className={s === "closed" ? btnSecondary : btnPrimary}>
                {t(`claimDetail.moveTo_${s}`, s === "closed" ? "Close the claim" : "Start review")}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Card title={t("claimDetail.incident", "Incident")}>
            <dl>
              <Row label={t("claimDetail.incidentDate", "Date")}>{formatDay(claim.incidentDate, lang)}</Row>
              <Row label={t("claimDetail.place", "Place")}>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-gray-400" />
                  {[claim.incidentCity, claim.incidentCountry].filter(Boolean).join(", ") || "—"}
                </span>
              </Row>
              {claim.extraFields.map((f) => (
                <Row key={f.key} label={(lang === "en" ? f.labelEn : f.labelFr) || f.key}>{fmtValue(f.value, lang)}</Row>
              ))}
            </dl>
            <div className="mt-4">
              <p className="mb-1 text-xs font-medium text-gray-500">{t("claimDetail.description", "Description, in the customer's words")}</p>
              <p className="whitespace-pre-wrap rounded-xl bg-gray-50 p-3 text-sm text-gray-900">{claim.description || "—"}</p>
            </div>
          </Card>

          <DocumentsPanel claim={claim} focusWaMessageId={sp.get("wa")} />

          <Card title={t("claimDetail.history", "Status history")}>
            {claim.history.length === 0 ? (
              <p className="text-sm text-gray-500">—</p>
            ) : (
              <ol className="space-y-3">
                {claim.history.map((h) => (
                  <li key={h.id} className="flex gap-3">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#E4590F]" />
                    <div className="min-w-0 text-sm">
                      <p className="text-gray-900">
                        {h.from_status ? `${t(`claims.status_${h.from_status}`, h.from_status)} → ` : ""}
                        <span className="font-medium">{t(`claims.status_${h.to_status}`, h.to_status)}</span>
                      </p>
                      <p className="text-[11px] text-gray-500">
                        {formatDateTime(h.created_at, lang)} ·{" "}
                        {h.changed_by_name || (h.changed_by === "customer" ? t("claimDetail.byCustomer", "the customer") : h.changed_by === "system" ? t("claimDetail.bySystem", "automatic") : h.changed_by || "—")}
                      </p>
                      {h.note && <p className="mt-1 whitespace-pre-wrap rounded-lg bg-gray-50 px-2.5 py-1.5 text-xs text-gray-700">{h.note}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card title={t("claimDetail.customer", "Customer")}>
            <dl>
              <Row label={t("claimDetail.holder", "Name")}>{claim.holderName || "—"}</Row>
              <Row label={t("claimDetail.whatsapp", "WhatsApp")}>
                <span className="inline-flex items-center gap-1 font-mono text-xs">
                  <Phone className="h-3.5 w-3.5 text-gray-400" />+{claim.waNumber}
                </span>
              </Row>
              <Row label={t("claimDetail.language", "Language")}>{claim.language.toUpperCase()}</Row>
              <Row label={t("claimDetail.consent", "Declaration accepted")}>{claim.consentAcceptedAt ? formatDateTime(claim.consentAcceptedAt, lang) : "—"}</Row>
            </dl>
            {canOpenConversation && (
              <Link
                to={`/admin/whatsapp-conversations?search=${encodeURIComponent(claim.waNumber)}`}
                className="mt-3 inline-flex items-center gap-1.5 text-xs text-[#E4590F] hover:underline"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {t("claimDetail.openConversation", "Open the WhatsApp conversation")}
              </Link>
            )}
          </Card>

          <Card title={t("claimDetail.policy", "Policy")}>
            <dl>
              <Row label={t("claimDetail.policyNumber", "Number")}><span className="font-mono text-xs">{claim.policyNumber || "—"}</span></Row>
              <Row label={t("claimDetail.policySource", "Source")}>
                {claim.saleId ? t("claimDetail.sourceSale", "Sold on the platform") : claim.externalPolicyId ? t("claimDetail.sourceImported", "Imported policy") : "—"}
              </Row>
            </dl>
            {snapshot.length > 0 && (
              <details className="mt-3">
                <summary className="cursor-pointer text-xs font-medium text-gray-600">{t("claimDetail.snapshot", "Policy as it was at submission")}</summary>
                <dl className="mt-2 rounded-xl bg-gray-50 px-3 py-1">
                  {snapshot.map(([k, v]) => (
                    <Row key={k} label={k}>{fmtValue(v, lang)}</Row>
                  ))}
                </dl>
              </details>
            )}
          </Card>

          <Card title={t("claimDetail.dates", "Dates")}>
            <dl>
              <Row label={t("claimDetail.started", "Started")}>{formatDateTime(claim.createdAt, lang)}</Row>
              <Row label={t("claimDetail.submitted", "Submitted")}>{formatDateTime(claim.submittedAt, lang)}</Row>
              {claim.closedAt && <Row label={t("claimDetail.closed", "Closed")}>{formatDateTime(claim.closedAt, lang)}</Row>}
              {claim.abandonedAt && <Row label={t("claimDetail.abandoned", "Abandoned")}>{formatDateTime(claim.abandonedAt, lang)}</Row>}
            </dl>
          </Card>
        </div>
      </div>

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={target ? t(`claimDetail.moveTo_${target}`, target === "closed" ? "Close the claim" : "Start review") : ""}
        footer={
          <>
            <button type="button" onClick={() => setTarget(null)} className={btnSecondary}>{t("claimDetail.cancel", "Cancel")}</button>
            <button type="button" onClick={() => void applyStatus()} disabled={saving} className={btnPrimary}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("claimDetail.confirm", "Confirm")}
            </button>
          </>
        }
      >
        <p className="mb-3 text-sm text-gray-600">
          {target === "closed"
            ? t("claimDetail.closeHint", "A closed claim cannot be reopened. The customer sees the new status when they send SUIVI with the reference.")
            : t("claimDetail.reviewHint", "The customer sees the new status when they send SUIVI with the reference.")}
        </p>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-gray-700">{t("claimDetail.note", "Note (internal, optional)")}</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 500))} rows={3} className={textareaCls} />
          <span className="mt-1 block text-right text-[11px] text-gray-400">{note.length}/500</span>
        </label>
      </Modal>
    </div>
  );
};

export default ClaimDetailPage;
