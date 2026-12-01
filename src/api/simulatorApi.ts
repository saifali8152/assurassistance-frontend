// src/api/simulatorApi.ts
//
// Milestone 5, Day 12 — the WhatsApp simulator (D11). Mirrors /api/admin/simulator/*.
// Drives the real conversation engine with a test number; never sends to
// WhatsApp, never starts a payment, never writes a case.
//
import { apiGet, apiPost } from "../lib/api";

export type SimButton = { id: string; title: string };
export type SimRow = { id: string; title: string; description?: string };
export type SimSection = { title?: string; rows: SimRow[] };

export type SimReply = {
  kind: "text" | "buttons" | "list" | "document" | "image" | string;
  body?: string;
  header?: string;
  footer?: string;
  buttons?: SimButton[];
  buttonText?: string;
  sections?: SimSection[];
  stepKey?: string;
  [k: string]: unknown;
};

export type SimSession = { id: number; step: string | null; language: string; flow: string; claimId: number | null } | null;

export type SimMessageBody =
  | { text: string }
  | { selectionId: string; selectionTitle: string }
  | { file: { name: string; mime: string; base64: string } };

export const getSimulatorInfoApi = () =>
  apiGet<{ waNumber: string; session: SimSession; claimsActiveForPublic: boolean }>("/admin/simulator");

export const resetSimulatorApi = () => apiPost<{ ok: boolean; waNumber: string }>("/admin/simulator/reset", {});

export const sendSimulatorMessageApi = (body: SimMessageBody & { language?: "fr" | "en" }) =>
  apiPost<{ ok: boolean; waNumber: string; replies: SimReply[]; events: { type: string }[]; session: SimSession }>(
    "/admin/simulator/message",
    body
  );
