// src/pages/WhatsAppSimulatorPage.tsx
//
// Milestone 5, Day 12 — the WhatsApp simulator (D11).
//
// Plays the customer against the REAL conversation engine with a test number
// (999…). Replies come back here only: nothing is sent to WhatsApp, no
// payment starts, no case or certificate is created. Claims made here are
// test claims (hidden from the normal list) and work even while claims are
// switched off — that is what this screen is for.
//
import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import { Activity, Ban, Bot, FileText, FlaskConical, Footprints, Hash, Languages, Lightbulb, List, Loader2, Paperclip, RotateCcw, Route, Send, User } from "lucide-react";
import {
  getSimulatorInfoApi,
  resetSimulatorApi,
  sendSimulatorMessageApi,
  type SimMessageBody,
  type SimReply,
  type SimSession,
} from "../api/simulatorApi";
import { PageHeader } from "../components/admin/ui";
import { apiError, btnSecondary } from "../components/admin/uiHelpers";

type Entry =
  | { id: number; from: "me"; text: string }
  | { id: number; from: "bot"; reply: SimReply }
  | { id: number; from: "system"; text: string };

const MAX_FILE_MB = 7; // the JSON body limit is 10 MB and base64 adds a third

const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

/** WhatsApp's *bold* and _italic_, nothing else. */
function renderWa(text: string): React.ReactNode[] {
  return text.split(/(\*[^*\n]+\*|_[^_\n]+_)/g).map((part, i) => {
    if (/^\*[^*]+\*$/.test(part)) return <strong key={i}>{part.slice(1, -1)}</strong>;
    if (/^_[^_]+_$/.test(part)) return <em key={i}>{part.slice(1, -1)}</em>;
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

const BotBubble: React.FC<{ reply: SimReply; onPick: (id: string, title: string) => void; disabled: boolean; latest: boolean }> = ({ reply, onPick, disabled, latest }) => {
  const [listOpen, setListOpen] = useState(false);
  const canTap = latest && !disabled;
  return (
    <div className="flex justify-start">
      <div className="max-w-[85%]">
        <div className="whitespace-pre-wrap rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 text-sm text-gray-900 shadow-sm">
          {reply.header && <p className="mb-1 font-semibold">{reply.header}</p>}
          {reply.body ? renderWa(reply.body) : <span className="italic text-gray-400">({reply.kind})</span>}
          {reply.footer && <p className="mt-1 text-xs text-gray-500">{reply.footer}</p>}
          {reply.stepKey && <p className="mt-1 text-right font-mono text-[10px] text-gray-300">{reply.stepKey}</p>}
        </div>
        {reply.kind === "buttons" && reply.buttons && (
          <div className="mt-1 grid gap-1">
            {reply.buttons.map((b) => (
              <button key={b.id} type="button" disabled={!canTap} onClick={() => onPick(b.id, b.title)}
                className="rounded-xl bg-white px-3 py-2 text-sm font-medium text-[#0a7cff] shadow-sm transition hover:bg-blue-50 disabled:cursor-default disabled:text-gray-400 disabled:hover:bg-white">
                {b.title}
              </button>
            ))}
          </div>
        )}
        {reply.kind === "list" && reply.sections && (
          <div className="mt-1">
            <button type="button" onClick={() => setListOpen((o) => !o)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-medium text-[#0a7cff] shadow-sm hover:bg-blue-50">
              <List className="h-4 w-4" />{reply.buttonText || "Menu"}
            </button>
            {listOpen && (
              <div className="mt-1 overflow-hidden rounded-xl bg-white shadow-sm">
                {reply.sections.map((s, si) => (
                  <div key={si}>
                    {s.title && <p className="bg-gray-50 px-3 py-1 text-[11px] font-semibold uppercase text-gray-500">{s.title}</p>}
                    {s.rows.map((r) => (
                      <button key={r.id} type="button" disabled={!canTap} onClick={() => { setListOpen(false); onPick(r.id, r.title); }}
                        className="block w-full border-b border-gray-100 px-3 py-2 text-left last:border-0 hover:bg-blue-50 disabled:cursor-default disabled:hover:bg-white">
                        <span className={`block text-sm ${canTap ? "text-gray-900" : "text-gray-400"}`}>{r.title}</span>
                        {r.description && <span className="block text-xs text-gray-500">{r.description}</span>}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const WhatsAppSimulatorPage: React.FC = () => {
  const { t } = useTranslation();
  const [waNumber, setWaNumber] = useState("");
  const [session, setSession] = useState<SimSession>(null);
  const [claimsPublic, setClaimsPublic] = useState<boolean | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [text, setText] = useState("");
  const [language, setLanguage] = useState<"fr" | "en">("fr");
  const [sending, setSending] = useState(false);
  const seq = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const push = (e: { from: "me" | "system"; text: string }) => setEntries((xs) => [...xs, { ...e, id: ++seq.current }]);

  useEffect(() => {
    getSimulatorInfoApi()
      .then((r) => {
        setWaNumber(r.waNumber);
        setSession(r.session);
        setClaimsPublic(r.claimsActiveForPublic);
        if (r.session) {
          setEntries([{ id: ++seq.current, from: "system", text: t("simulator.resumed", "A conversation is already open at step {{step}}. Send a message to continue it, or start over.", { step: r.session.step || "—" }) }]);
        }
      })
      .catch((e) => toast.error(apiError(e, t("simulator.loadError", "The simulator is not available."))));
  }, [t]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [entries, sending]);

  const send = async (body: SimMessageBody, shown: string) => {
    if (sending) return;
    push({ from: "me", text: shown });
    try {
      setSending(true);
      const r = await sendSimulatorMessageApi({ ...body, language });
      setSession(r.session);
      if (!r.replies?.length) push({ from: "system", text: t("simulator.noReply", "(no reply — the engine stayed silent for this message)") });
      setEntries((xs) => [...xs, ...r.replies.map((reply) => ({ id: ++seq.current, from: "bot" as const, reply }))]);
      for (const ev of r.events || []) {
        if (ev.type === "claim_submitted") push({ from: "system", text: t("simulator.claimSubmitted", "Test claim submitted — see it in Claims with “Include test claims” on.") });
      }
    } catch (e) {
      push({ from: "system", text: apiError(e, t("simulator.sendError", "The message could not be processed.")) });
    } finally {
      setSending(false);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = text.trim();
    if (!v) return;
    setText("");
    void send({ text: v }, v);
  };

  const onFile = async (file: File | undefined) => {
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      toast.error(t("simulator.fileTooBig", "Up to {{mb}} MB in the simulator.", { mb: MAX_FILE_MB }));
      return;
    }
    try {
      const base64 = await toBase64(file);
      void send({ file: { name: file.name, mime: file.type || "application/octet-stream", base64 } }, `📎 ${file.name}`);
    } catch {
      toast.error(t("simulator.fileError", "The file could not be read."));
    }
  };

  const reset = async () => {
    try {
      await resetSimulatorApi();
      setSession(null);
      setEntries([{ id: ++seq.current, from: "system", text: t("simulator.resetDone", "Conversation closed. The next message starts a new one.") }]);
    } catch (e) {
      toast.error(apiError(e, t("simulator.resetError", "Could not start over.")));
    }
  };

  const lastBotId = [...entries].reverse().find((e) => e.from === "bot")?.id;

  return (
    <div>
      <PageHeader
        title={t("simulator.title", "WhatsApp simulator")}
        subtitle={t("simulator.subtitle", "Talk to the real WhatsApp assistant as a customer would. Nothing is sent to WhatsApp, no payment starts and no policy is created; claims made here are test claims.")}
        actions={
          <button type="button" onClick={() => void reset()} className={btnSecondary}>
            <RotateCcw className="h-4 w-4" />{t("simulator.reset", "Start over")}
          </button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,28rem)_1fr]">
        <div className="flex h-[70vh] min-h-[28rem] flex-col overflow-hidden rounded-2xl border border-[#D9D9D9] bg-[#efeae2]">
          <div className="flex items-center gap-2 bg-[#075e54] px-4 py-3 text-white">
            <Bot className="h-5 w-5" />
            <div className="min-w-0">
              <p className="text-sm font-medium">Assur'Assistance</p>
              <p className="truncate text-[11px] opacity-80">{t("simulator.as", "You are +{{number}} (test)", { number: waNumber || "…" })}</p>
            </div>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto px-3 py-4">
            {entries.length === 0 && (
              <p className="mx-auto max-w-xs rounded-xl bg-[#fff5c4] px-3 py-2 text-center text-xs text-gray-700">
                {t("simulator.hint", "Say “Bonjour” to start, or “sinistre” to go straight to a claim.")}
              </p>
            )}
            {entries.map((e) =>
              e.from === "me" ? (
                <div key={e.id} className="flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-[#d9fdd3] px-3.5 py-2 text-sm text-gray-900 shadow-sm">{e.text}</div>
                </div>
              ) : e.from === "bot" ? (
                <BotBubble key={e.id} reply={e.reply} latest={e.id === lastBotId} disabled={sending}
                  onPick={(id, title) => void send({ selectionId: id, selectionTitle: title }, title)} />
              ) : (
                <p key={e.id} className="mx-auto max-w-sm rounded-xl bg-white/70 px-3 py-1.5 text-center text-[11px] text-gray-600">{e.text}</p>
              )
            )}
            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-white px-3 py-2 shadow-sm"><Loader2 className="h-4 w-4 animate-spin text-gray-400" /></div>
              </div>
            )}
            <div ref={endRef} />
          </div>
          <form onSubmit={onSubmit} className="flex items-center gap-2 bg-[#f0f0f0] px-3 py-2">
            <button type="button" onClick={() => fileRef.current?.click()} disabled={sending} className="p-2 text-gray-500 hover:text-gray-800 disabled:opacity-40"
              title={t("simulator.attach", "Send a photo or PDF")} aria-label={t("simulator.attach", "Send a photo or PDF")}>
              <Paperclip className="h-5 w-5" />
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,application/pdf,image/*" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
            <input value={text} onChange={(e) => setText(e.target.value)} disabled={sending} placeholder={t("simulator.placeholder", "Type a message")}
              className="min-w-0 flex-1 rounded-full border-0 bg-white px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#075e54]/30" />
            <button type="submit" disabled={sending || !text.trim()} className="grid h-9 w-9 place-items-center rounded-full bg-[#075e54] text-white disabled:opacity-40"
              aria-label={t("simulator.send", "Send")}>
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>

        <div className="space-y-4">
          <section className="overflow-hidden rounded-2xl border border-[#E6E6E6] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.05)]">
            <header className="flex items-center justify-between gap-3 border-b border-[#F0F0F0] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#075e54]/10 text-[#075e54]">
                  <Activity className="h-4 w-4" />
                </span>
                <h2 className="text-sm font-semibold text-gray-900">{t("simulator.state", "Conversation state")}</h2>
              </div>
              {(() => {
                const finished = Boolean(session?.step && /_closed$|^closed$|^completed$/.test(session.step));
                const live = Boolean(session?.step) && !finished;
                return (
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                    live ? "bg-green-50 text-green-700" : finished ? "bg-blue-50 text-blue-700" : "bg-gray-100 text-gray-500"}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-green-500" : finished ? "bg-blue-500" : "bg-gray-400"}`} />
                    {live ? t("simulator.active", "In progress") : finished ? t("simulator.finished", "Finished") : t("simulator.idle", "Not started")}
                  </span>
                );
              })()}
            </header>

            <div className="grid grid-cols-2 gap-3 p-5">
              {[
                { icon: Hash, label: t("simulator.number", "Test number"), value: <span className="font-mono text-[13px]">+{waNumber}</span> },
                { icon: Route, label: t("simulator.flow", "Journey"), value: session?.flow
                    ? (session.flow === "claim" ? t("whatsappConversations.journeyClaim", "Claim")
                      : session.flow === "purchase" ? t("whatsappConversations.journeyPurchase", "Purchase") : session.flow)
                    : <span className="text-gray-400">—</span> },
                { icon: Footprints, label: t("simulator.step", "Step"), value: session?.step
                    ? <span className="inline-block max-w-full truncate rounded-md bg-[#075e54]/10 px-2 py-0.5 font-mono text-xs text-[#075e54]">{session.step}</span>
                    : <span className="text-gray-400">—</span> },
                { icon: Languages, label: t("simulator.language", "Language"), value: session?.language
                    ? (session.language === "en" ? "English" : "Français") : <span className="text-gray-400">—</span> },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className="min-w-0 rounded-xl border border-[#F0F0F0] bg-[#FAFAFA] px-3.5 py-3">
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </div>
                  <div className="truncate text-sm font-medium text-gray-900">{value}</div>
                </div>
              ))}
              {session?.claimId && (
                <Link to={`/admin/claims/${session.claimId}`}
                  className="col-span-2 flex items-center justify-between rounded-xl border border-[#E4590F]/25 bg-[#E4590F]/5 px-3.5 py-3 text-sm transition hover:bg-[#E4590F]/10">
                  <span className="flex items-center gap-2 font-medium text-gray-900">
                    <FileText className="h-4 w-4 text-[#E4590F]" />
                    {t("simulator.claim", "Claim")} #{session.claimId}
                  </span>
                  <span className="text-xs font-medium text-[#E4590F]">{t("simulator.openClaim", "Open claim")} →</span>
                </Link>
              )}
            </div>

            <div className="border-t border-[#F0F0F0] px-5 py-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                {t("simulator.newLanguage", "Language for a new conversation")}
              </div>
              <div role="radiogroup" className="inline-flex rounded-xl border border-[#E2E2E2] bg-[#F6F6F6] p-1">
                {([["fr", "Français"], ["en", "English"]] as const).map(([code, label]) => (
                  <button key={code} type="button" role="radio" aria-checked={language === code} onClick={() => setLanguage(code)}
                    className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
                      language === code ? "bg-white text-[#E4590F] shadow-[0_1px_3px_rgba(16,24,40,0.12)]" : "text-gray-500 hover:text-gray-800"}`}>
                    {label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-gray-400">{t("simulator.newLanguageHint", "Applies after “Start over”.")}</p>
            </div>
          </section>

          <section className="rounded-2xl border border-purple-200 bg-gradient-to-b from-purple-50 to-white p-5 text-sm">
            <p className="flex items-center gap-2 font-semibold text-purple-900">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-purple-100 text-purple-700"><FlaskConical className="h-4 w-4" /></span>
              {t("simulator.safeTitle", "What the simulator never does")}
            </p>
            <ul className="mt-3 space-y-2 text-[13px] text-gray-700">
              {[t("simulator.safe1", "Send anything to WhatsApp or to a customer."),
                t("simulator.safe2", "Start a payment, create a case or issue a certificate."),
                t("simulator.safe3", "Create a real claim: claims made here are marked as test claims.")].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <Ban className="mt-0.5 h-3.5 w-3.5 shrink-0 text-purple-500" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 space-y-2 border-t border-purple-100 pt-3 text-xs text-gray-600">
              <p className="flex items-start gap-2">
                <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${claimsPublic ? "bg-green-500" : "bg-amber-500"}`} />
                {claimsPublic
                  ? t("simulator.claimsOn", "Claims are currently ON for customers.")
                  : t("simulator.claimsOff", "Claims are OFF for customers; the simulator sees them anyway, like a test number.")}
              </p>
              <p className="flex items-start gap-2">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                {t("simulator.policyHint", "To test a claim, use a policy number with its passport number — for production testing, import a test policy first.")}
              </p>
            </div>
          </section>

          <div className="flex items-start gap-2 rounded-2xl border border-[#D9D9D9] bg-white p-4 text-xs text-gray-500">
            <User className="mt-0.5 h-4 w-4 shrink-0" />
            {t("simulator.ownNumber", "Each staff member has their own test number, so two people can test at the same time.")}
          </div>
        </div>
      </div>
    </div>
  );
};

export default WhatsAppSimulatorPage;
