// src/components/admin/ui.tsx
//
// Small building blocks shared by the Phase 2 admin screens (claims, roles,
// imported policies, simulator), in the panel's existing visual language.
//
import React from "react";
import { CalendarRange, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { inputBase } from "./uiHelpers";

export const PageHeader: React.FC<{ title: string; subtitle?: string; actions?: React.ReactNode }> = ({ title, subtitle, actions }) => (
  <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
    <div className="min-w-0">
      <h1 className="text-xl font-semibold text-gray-900">{title}</h1>
      {subtitle && <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-gray-500">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const Card: React.FC<{ title?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string }> = ({
  title, actions, children, className = "",
}) => (
  <section className={`rounded-2xl border border-[#E6E6E6] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.05)] ${className}`}>
    {(title || actions) && (
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEEEEE] px-5 py-3">
        <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
        {actions}
      </header>
    )}
    <div className="p-5">{children}</div>
  </section>
);

type Tone = "gray" | "blue" | "green" | "amber" | "red" | "orange" | "purple";
const toneCls: Record<Tone, string> = {
  gray: "bg-gray-50 text-gray-600 border-[#D9D9D9]",
  blue: "bg-blue-50 text-blue-700 border-blue-200",
  green: "bg-green-50 text-green-700 border-green-200",
  amber: "bg-amber-50 text-amber-700 border-amber-200",
  red: "bg-red-50 text-red-700 border-red-200",
  orange: "bg-[#E4590F]/10 text-[#E4590F] border-[#E4590F]/30",
  purple: "bg-purple-50 text-purple-700 border-purple-200",
};

export const Badge: React.FC<{ tone?: Tone; children: React.ReactNode; title?: string }> = ({ tone = "gray", children, title }) => (
  <span title={title} className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${toneCls[tone]}`}>
    {children}
  </span>
);

export const Tile: React.FC<{ label: string; value: React.ReactNode; tone?: "plain" | "warn" | "ok" | "red"; onClick?: () => void; active?: boolean }> = ({
  label, value, tone = "plain", onClick, active,
}) => {
  const Cmp = onClick ? "button" : "div";
  return (
    <Cmp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`rounded-2xl border bg-white p-4 text-left shadow-[0_1px_3px_rgba(16,24,40,0.05)] transition ${
        active ? "border-[#E4590F] ring-2 ring-[#E4590F]/20" : "border-[#E6E6E6]"
      } ${onClick ? "hover:-translate-y-px hover:border-[#E4590F]/50 hover:shadow-[0_4px_12px_rgba(16,24,40,0.08)]" : ""}`}
    >
      <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500">{label}</p>
      <p
        className={`mt-1 text-2xl font-semibold ${
          tone === "ok" ? "text-green-600" : tone === "warn" ? "text-amber-600" : tone === "red" ? "text-red-600" : "text-gray-900"
        }`}
      >
        {value}
      </p>
    </Cmp>
  );
};

export const Modal: React.FC<{
  open: boolean;
  title: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}> = ({ open, title, onClose, children, footer, wide }) => {
  // Escape closes the dialog, like everywhere else in the panel.
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4 text-left" role="dialog" aria-modal="true">
      <div className={`flex max-h-[92vh] w-full flex-col rounded-2xl border border-[#D9D9D9] bg-white shadow-xl ${wide ? "max-w-4xl" : "max-w-lg"}`}>
        <header className="flex items-center justify-between gap-3 border-b border-[#EEEEEE] px-5 py-4">
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#D9D9D9] text-gray-500 hover:text-[#E4590F]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-[#EEEEEE] px-5 py-3">{footer}</footer>}
      </div>
    </div>
  );
};

export const Field: React.FC<{ label: string; hint?: string; error?: string; children: React.ReactNode; required?: boolean }> = ({
  label, hint, error, children, required,
}) => (
  <label className="block">
    <span className="mb-1 block text-xs font-medium text-gray-700">
      {label}
      {required && <span className="text-[#E4590F]"> *</span>}
    </span>
    {children}
    {hint && !error && <span className="mt-1 block text-[11px] text-gray-500">{hint}</span>}
    {error && <span className="mt-1 block text-[11px] text-red-600">{error}</span>}
  </label>
);

export const Pager: React.FC<{ page: number; pages: number; total: number; label: string; onPage: (p: number) => void; prev: string; next: string }> = ({
  page, pages, label, onPage, prev, next,
}) =>
  pages > 1 ? (
    <div className="mt-4 flex items-center justify-between text-sm">
      <span className="text-gray-500">{label}</span>
      <div className="flex gap-2">
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className="rounded-xl border border-[#D9D9D9] px-3 py-2 text-xs transition hover:text-[#E4590F] disabled:opacity-40">
          {prev}
        </button>
        <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} className="rounded-xl border border-[#D9D9D9] px-3 py-2 text-xs transition hover:text-[#E4590F] disabled:opacity-40">
          {next}
        </button>
      </div>
    </div>
  ) : null;

/* ------------------------------------------------------------------ */
/* Filter bar — the premium filter panel used by the list screens.     */
/* ------------------------------------------------------------------ */

export const FilterBar: React.FC<{
  title: string;
  activeCount: number;
  resetLabel: string;
  onReset: () => void;
  children: React.ReactNode;
  chips?: React.ReactNode;
}> = ({ title, activeCount, resetLabel, onReset, children, chips }) => (
  <section className="mb-5 rounded-2xl border border-[#E6E6E6] bg-white p-4 shadow-[0_1px_3px_rgba(16,24,40,0.05)] sm:p-5">
    <header className="mb-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#E4590F]/10 text-[#E4590F]">
          <SlidersHorizontal className="h-4 w-4" />
        </span>
        <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
        {activeCount > 0 && (
          <span className="rounded-full bg-[#E4590F] px-2 py-0.5 text-[11px] font-semibold leading-none text-white">{activeCount}</span>
        )}
      </div>
      {activeCount > 0 && (
        <button type="button" onClick={onReset}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-gray-500 transition hover:bg-[#E4590F]/5 hover:text-[#E4590F]">
          <RotateCcw className="h-3.5 w-3.5" />
          {resetLabel}
        </button>
      )}
    </header>
    <div className="grid grid-cols-1 gap-x-3 gap-y-3.5 sm:grid-cols-2 lg:grid-cols-12">{children}</div>
    {chips && <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#F0F0F0] pt-3.5">{chips}</div>}
  </section>
);

/** One labelled cell of the filter bar. `span` = columns out of 12 on large screens. */
export const FilterField: React.FC<{ label: string; span?: 2 | 3 | 4 | 5 | 6 | 12; children: React.ReactNode; htmlFor?: string }> = ({
  label, span = 3, children, htmlFor,
}) => {
  const spanCls = { 2: "lg:col-span-2", 3: "lg:col-span-3", 4: "lg:col-span-4", 5: "lg:col-span-5", 6: "lg:col-span-6", 12: "lg:col-span-12" }[span];
  return (
    <div className={`min-w-0 ${spanCls} ${span >= 6 ? "sm:col-span-2" : ""}`}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-gray-500">{label}</label>
      {children}
    </div>
  );
};

/** Search field with an attached submit button. */
export const SearchField: React.FC<{
  id?: string; value: string; onChange: (v: string) => void; onSubmit: () => void; placeholder: string; buttonLabel: string;
}> = ({ id, value, onChange, onSubmit, placeholder, buttonLabel }) => (
  <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="flex items-stretch gap-2">
    <div className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      <input id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${inputBase} w-full pl-10 ${value ? "pr-9" : ""}`} />
      {value && (
        <button type="button" onClick={() => onChange("")} aria-label="Clear"
          className="absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-600">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
    <button type="submit" className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-[#E4590F] px-4 text-sm font-medium text-white shadow-[0_1px_2px_rgba(228,89,15,0.25)] transition hover:bg-[#C94A0D]">
      <Search className="h-4 w-4" />
      {buttonLabel}
    </button>
  </form>
);

/** Two dates in one field: from → to. */
export const DateRangeField: React.FC<{
  from: string; to: string; onFrom: (v: string) => void; onTo: (v: string) => void; fromLabel: string; toLabel: string;
}> = ({ from, to, onFrom, onTo, fromLabel, toLabel }) => (
  <div className="flex h-10 items-center rounded-xl border border-[#E2E2E2] bg-[#FCFCFC] shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition focus-within:border-[#E4590F] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#E4590F]/10 hover:border-[#CFCFCF]">
    <CalendarRange className="ml-3.5 h-4 w-4 shrink-0 text-gray-400" />
    <input type="date" value={from} max={to || undefined} onChange={(e) => onFrom(e.target.value)} aria-label={fromLabel} title={fromLabel}
      className="p2-input min-w-0 flex-1 bg-transparent px-2.5 text-sm text-gray-700 focus:outline-none" />
    <span className="text-gray-300">→</span>
    <input type="date" value={to} min={from || undefined} onChange={(e) => onTo(e.target.value)} aria-label={toLabel} title={toLabel}
      className="p2-input min-w-0 flex-1 bg-transparent px-2.5 text-sm text-gray-700 focus:outline-none" />
  </div>
);

/** On/off switch (replaces bare checkboxes in filter bars). */
export const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; tone?: "orange" | "purple" }> = ({
  checked, onChange, label, tone = "orange",
}) => {
  const on = tone === "purple" ? "bg-purple-600" : "bg-[#E4590F]";
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className={`flex h-10 w-full items-center justify-between gap-3 rounded-xl border px-3.5 text-sm transition ${
        checked ? (tone === "purple" ? "border-purple-200 bg-purple-50/60 text-gray-900" : "border-[#E4590F]/30 bg-[#E4590F]/5 text-gray-900") : "border-[#E2E2E2] bg-[#FCFCFC] text-gray-600 hover:border-[#CFCFCF] hover:bg-white"
      }`}>
      <span className="truncate">{label}</span>
      <span className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition ${checked ? on : "bg-gray-300"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? "left-[18px]" : "left-0.5"}`} />
      </span>
    </button>
  );
};

/** A removable "active filter" pill. */
export const FilterChip: React.FC<{ label: string; value: string; onRemove: () => void }> = ({ label, value, onRemove }) => (
  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4590F]/25 bg-[#E4590F]/5 py-1 pl-3 pr-1 text-xs text-gray-700">
    <span className="text-gray-500">{label}:</span>
    <span className="font-medium text-gray-900">{value}</span>
    <button type="button" onClick={onRemove} aria-label={`${label} ×`}
      className="grid h-5 w-5 place-items-center rounded-full text-gray-400 transition hover:bg-[#E4590F]/15 hover:text-[#E4590F]">
      <X className="h-3 w-3" />
    </button>
  </span>
);
