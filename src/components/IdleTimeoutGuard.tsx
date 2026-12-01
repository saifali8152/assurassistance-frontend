// src/components/IdleTimeoutGuard.tsx
//
// Milestone 5, Day 9 — sign out after a period without activity, on top of
// the server's 1-hour token. A minute before, a warning offers to stay signed
// in. Activity is shared between tabs through localStorage, so working in one
// tab keeps the others alive.
//
// The timeout defaults to 30 minutes; VITE_IDLE_TIMEOUT_MINUTES overrides it.
//
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import { Clock } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const KEY = "last_activity_at";
const configured = Number(import.meta.env.VITE_IDLE_TIMEOUT_MINUTES);
export const IDLE_TIMEOUT_MS = (Number.isFinite(configured) && configured >= 2 ? configured : 30) * 60_000;
const WARNING_MS = 60_000;
const EVENTS: (keyof WindowEventMap)[] = ["mousedown", "mousemove", "keydown", "scroll", "touchstart", "wheel"];

const readLast = (): number => {
  try {
    const v = Number(localStorage.getItem(KEY));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
};

const writeLast = (at: number) => {
  try {
    localStorage.setItem(KEY, String(at));
  } catch {
    /* storage blocked: this tab still tracks its own activity */
  }
};

const IdleTimeoutGuard: React.FC = () => {
  const { isAuthenticated, logout } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const lastLocal = useRef<number>(Date.now());
  const lastWrite = useRef<number>(0);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const signingOut = useRef(false);

  const markActive = useCallback(() => {
    const now = Date.now();
    lastLocal.current = now;
    // Throttle writes: once every 5 seconds is plenty.
    if (now - lastWrite.current > 5000) {
      lastWrite.current = now;
      writeLast(now);
    }
  }, []);

  const signOut = useCallback(async () => {
    if (signingOut.current) return;
    signingOut.current = true;
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    await logout();
    toast(t("idle.signedOut", "You were signed out after a period of inactivity."), { icon: "🔒" });
    navigate("/login", { replace: true });
  }, [logout, navigate, t]);

  useEffect(() => {
    if (!isAuthenticated) return;
    signingOut.current = false;
    // A tab reopened long after the last activity signs out straight away.
    const stored = readLast();
    if (stored && Date.now() - stored > IDLE_TIMEOUT_MS) {
      void signOut();
      return;
    }
    markActive();
    lastWrite.current = 0;
    writeLast(Date.now());

    const onActivity = () => {
      // While the warning is up, only the explicit button keeps the session.
      if (secondsLeftRef.current === null) markActive();
    };
    EVENTS.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));

    const timer = window.setInterval(() => {
      const last = Math.max(lastLocal.current, readLast());
      const idle = Date.now() - last;
      if (idle >= IDLE_TIMEOUT_MS) {
        setSecondsLeft(null);
        void signOut();
      } else if (idle >= IDLE_TIMEOUT_MS - WARNING_MS) {
        setSecondsLeft(Math.ceil((IDLE_TIMEOUT_MS - idle) / 1000));
      } else {
        setSecondsLeft(null);
      }
    }, 1000);

    return () => {
      EVENTS.forEach((e) => window.removeEventListener(e, onActivity));
      window.clearInterval(timer);
    };
  }, [isAuthenticated, markActive, signOut]);

  const secondsLeftRef = useRef<number | null>(null);
  secondsLeftRef.current = secondsLeft;

  if (secondsLeft === null || !isAuthenticated) return null;

  const stay = () => {
    lastWrite.current = 0;
    markActive();
    setSecondsLeft(null);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4" role="alertdialog" aria-modal="true">
      <div className="w-full max-w-sm rounded-2xl border border-[#D9D9D9] bg-white p-6 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-amber-50">
            <Clock className="h-5 w-5 text-amber-600" />
          </div>
          <h2 className="text-base font-semibold text-gray-900">{t("idle.title", "Still there?")}</h2>
        </div>
        <p className="mt-3 text-sm text-gray-600">
          {t("idle.body", "For security you will be signed out in {{seconds}} seconds.", { seconds: secondsLeft })}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => void signOut()}
            className="rounded-xl border border-[#D9D9D9] px-4 py-2 text-sm text-gray-700 hover:text-[#E4590F]"
          >
            {t("idle.signOut", "Sign out")}
          </button>
          <button
            type="button"
            onClick={stay}
            autoFocus
            className="rounded-xl bg-[#E4590F] px-4 py-2 text-sm font-medium text-white hover:bg-[#C94A0D]"
          >
            {t("idle.stay", "Stay signed in")}
          </button>
        </div>
      </div>
    </div>
  );
};

export default IdleTimeoutGuard;
