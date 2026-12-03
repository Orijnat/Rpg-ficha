"use client";

import { useState, useEffect, useId } from "react";
import { Check, Dices, LockKeyhole, Pencil, X } from "lucide-react";
import { createPortal } from "react-dom";
import { calculateModifier, formatModifier } from "../../lib/modifiers";
import { useDice } from "../context/DiceContext";

export function modifier(score) {
  return formatModifier(calculateModifier(score));
}


export function uid() {
  return Math.random().toString(36).slice(2);
}

export function HPBar({ hp, max }) {
  const current = Number(hp) || 0;
  const maximum = Math.max(1, Number(max) || 1);
  const pct = Math.max(0, Math.min(100, (current / maximum) * 100));
  const isCritical = pct <= 25;

  const bgStyle =
    pct > 50
      ? "linear-gradient(90deg, #15803d 0%, #22c55e 50%, #4ade80 100%)"
      : pct > 25
        ? "linear-gradient(90deg, #b45309 0%, var(--primary) 50%, #fde047 100%)"
        : "linear-gradient(90deg, #881337 0%, #e11d48 50%, #fb7185 100%)";

  const glowShadow =
    pct > 50
      ? "0 0 14px rgba(34, 197, 94, 0.55), inset 0 1px 2px rgba(255,255,255,0.4)"
      : pct > 25
        ? "0 0 14px rgba(216, 155, 56, 0.5), inset 0 1px 2px rgba(255,255,255,0.4)"
        : "0 0 16px rgba(225, 29, 72, 0.75), inset 0 1px 2px rgba(255,255,255,0.5)";

  return (
    <div className="alchemy-vial relative h-3.5 w-full">
      <div
        className={`h-full rounded-full transition-all duration-300 ease-out${isCritical ? " pulsing-danger" : ""}`}
        style={{
          width: `${pct}%`,
          background: bgStyle,
          boxShadow: glowShadow,
        }}
      />
      <div className="alchemy-vial-glass" />
    </div>
  );
}

function toSafeString(v) {
  if (typeof v === "string") return v;
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return String(v);
  if (typeof v === "object") {
    try {
      return JSON.stringify(v, null, 2);
    } catch {
      return String(v);
    }
  }
  return String(v);
}

export function EditableFieldModal({
  value,
  onChange,
  className = "",
  multiline = false,
  placeholder = "—",
  disabled = false,
  label = "Campo editável",
  type = "text",
  min,
  max,
  options = [],
  decimal = false,
  allowEmpty = false,
  maxLength,
  suggestions = [],
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(toSafeString(value));
  const [error, setError] = useState("");
  const fieldId = useId().replace(/:/g, "");
  const safeValue = toSafeString(value);
  const normalizedOptions = options.map((option) =>
    typeof option === "string" ? { value: option, label: option } : option
  );
  const displayValue = type === "select"
    ? normalizedOptions.find((option) => String(option.value) === safeValue)?.label ?? safeValue
    : safeValue;

  useEffect(() => {
    if (!editing) setDraft(toSafeString(value));
  }, [value, editing]);

  useEffect(() => {
    if (!editing) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        setEditing(false);
        setError("");
        return;
      }
      if (event.key === "Tab") {
        const dialogElement = document.getElementById(`${fieldId}-dialog`);
        const focusable = Array.from(dialogElement?.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
        ) || []);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;
        event.stopPropagation();
        event.stopImmediatePropagation();
        if (event.shiftKey && (active === first || !dialogElement.contains(active))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (active === last || !dialogElement.contains(active))) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [editing, fieldId]);

  const openEditor = () => {
    setDraft(safeValue);
    setError("");
    setEditing(true);
  };

  const save = () => {
    if (type === "number") {
      const parsed = Number(draft);
      if (draft.trim() === "" && allowEmpty) {
        onChange("");
        setEditing(false);
        return;
      }
      if (draft.trim() === "" || !Number.isFinite(parsed) || (!decimal && !Number.isInteger(parsed))) {
        setError(decimal ? "Informe um número válido." : "Informe um número inteiro válido.");
        return;
      }
      const clamped = min !== undefined
        ? Math.max(min, max !== undefined ? Math.min(max, parsed) : parsed)
        : max !== undefined
          ? Math.min(max, parsed)
          : parsed;
      onChange(clamped);
    } else {
      onChange(draft);
    }
    setEditing(false);
  };

  if (disabled) {
    return (
      <span
        className={`cursor-not-allowed opacity-80 ${className}`}
        title="Campo bloqueado pelo narrador"
        aria-disabled="true"
      >
        {type === "number" && <LockKeyhole size={11} aria-hidden="true" />}
        {displayValue || <span className="italic text-muted-foreground">{placeholder}</span>}
      </span>
    );
  }

  const dialog = editing && typeof document !== "undefined" ? createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="presentation"
      data-lenis-prevent
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setEditing(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${fieldId}-title`}
        id={`${fieldId}-dialog`}
        data-field-dialog
        className="w-full max-w-lg rounded-2xl border border-primary/50 bg-card p-5 text-foreground shadow-2xl shadow-black/70 ring-1 ring-inset ring-primary/15"
        data-lenis-prevent
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 id={`${fieldId}-title`} className="font-serif text-base font-bold text-foreground">Editar {label}</h2>
            <p className="mt-1 text-xs text-muted-foreground">A alteração só será aplicada ao confirmar.</p>
          </div>
          <button
            type="button"
            onClick={() => setEditing(false)}
            aria-label="Fechar edição"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X size={16} />
          </button>
        </div>
        <label htmlFor={`${fieldId}-input`} className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </label>
        {type === "select" ? (
          <select
            id={`${fieldId}-input`}
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            className="min-h-11 w-full rounded-lg border border-border bg-input-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            {normalizedOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        ) : multiline || type === "textarea" ? (
          <textarea
            id={`${fieldId}-input`}
            autoFocus
            rows={5}
            value={draft}
            placeholder={placeholder === "—" ? "" : placeholder}
            maxLength={maxLength}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) save();
            }}
            className="min-h-32 w-full resize-y rounded-lg border border-border bg-input-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        ) : (
          <>
            <input
              id={`${fieldId}-input`}
              autoFocus
              type={type === "number" ? "number" : type}
              min={min}
              max={max}
              step={type === "number" ? (decimal ? "any" : 1) : undefined}
              list={suggestions.length > 0 ? `${fieldId}-suggestions` : undefined}
              value={draft}
              placeholder={placeholder === "—" ? "" : placeholder}
              maxLength={maxLength}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  save();
                }
              }}
              className="min-h-11 w-full rounded-lg border border-border bg-input-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
            {suggestions.length > 0 && (
              <datalist id={`${fieldId}-suggestions`}>
                {suggestions.map((suggestion) => <option key={suggestion} value={suggestion} />)}
              </datalist>
            )}
          </>
        )}
        {error && <p className="mt-2 text-xs text-destructive" role="alert">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="min-h-10 rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={save}
            className="flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-bold text-primary-foreground transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Check size={14} /> Salvar
          </button>
        </div>
      </div>
    </div>,
    document.body
  ) : null;

  return (
    <>
      <button
        type="button"
        aria-label={`Editar ${label}: ${displayValue || placeholder}`}
        title={`Editar ${label}`}
        className={`group inline-flex min-w-0 max-w-full items-center gap-1.5 rounded text-left transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${className}`}
        onClick={openEditor}
      >
        <span className={multiline ? "min-w-0 w-full whitespace-pre-wrap" : "min-w-0 truncate"}>
          {displayValue || <span className="italic text-muted-foreground">{placeholder}</span>}
        </span>
        <Pencil size={12} aria-hidden="true" className="shrink-0 opacity-50 transition group-hover:opacity-100" />
      </button>
      {dialog}
    </>
  );
}

export function EditableText(props) {
  return <EditableFieldModal {...props} type={props.multiline ? "textarea" : "text"} />;
}

export function EditableNumber(props) {
  return <EditableFieldModal {...props} type="number" />;
}

export function EditableSelect(props) {
  return <EditableFieldModal {...props} type="select" />;
}

export function SectionHeader({ title, icon, subtitle }) {
  return (
    <div className="mb-4 border-b border-primary/20 pb-3">
      <div className="flex items-center gap-3">
        {icon ? (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
            {icon}
          </span>
        ) : null}
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-2 font-cinzel text-sm font-bold uppercase tracking-[0.12em] text-foreground sm:text-base">
            <span>{title}</span>
          </h3>
          {subtitle && (
            <p className="mt-1 font-journal text-sm leading-5 text-muted-foreground">{subtitle}</p>
          )}
        </div>
        <div className="hidden h-px max-w-24 flex-1 bg-gradient-to-r from-primary/35 to-transparent sm:block" />
        <span className="h-1.5 w-1.5 rotate-45 bg-primary/60" aria-hidden="true" />
      </div>
    </div>
  );
}

export function Card({ children, className = "", variant = "grimoire" }) {
  const cardClass = variant === "war-room" ? "war-room-card" : "grimoire-card";
  return (
    <div
      className={`${cardClass} relative overflow-hidden rounded-2xl p-4 shadow-[0_12px_36px_rgba(0,0,0,0.32)] transition-[border-color,box-shadow] sm:p-5 ${className}`}
    >
      {children}
    </div>
  );
}

export function StatBox({ label, value, onChange }) {
  const { requestRoll } = useDice();
  const numValue = Math.max(1, Math.min(30, Number(value) || 10));
  const mod = calculateModifier(numValue);
  const formattedMod = formatModifier(mod);
  const isPositive = mod > 0;
  const isNegative = mod < 0;

  const handleDecrement = (e) => {
    e.stopPropagation();
    onChange(Math.max(1, numValue - 1));
  };

  const handleIncrement = (e) => {
    e.stopPropagation();
    onChange(Math.min(30, numValue + 1));
  };

  return (
    <div className="medallion-plate group relative flex min-w-[76px] sm:min-w-[84px] flex-col items-center rounded-xl p-2 sm:p-2.5 shadow-md transition-all">
      {/* 1. Rótulo do Atributo */}
      <span className="font-cinzel text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.24em] text-primary/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
        {label}
      </span>

      {/* 2. VALOR DO ATRIBUTO EM DESTAQUE PRINCIPAL (Ordem Invertida) */}
      <div className="my-1 flex items-center justify-between w-full px-0.5">
        <button
          type="button"
          onClick={handleDecrement}
          aria-label={`Diminuir ${label}`}
          title={`Diminuir ${label} (-1)`}
          className="flex h-6 w-5 shrink-0 items-center justify-center rounded border border-primary/25 bg-gradient-to-b from-primary/15 to-primary/5 text-xs font-black text-muted-foreground hover:bg-primary/25 hover:text-primary hover:border-primary/50 active:scale-90 transition-all cursor-pointer"
        >
          −
        </button>

        <div className="flex-1 text-center px-0.5">
          <EditableNumber
            value={numValue}
            onChange={onChange}
            className="font-cinzel text-2xl sm:text-3xl font-black gold-gradient-text tracking-tight font-tabular cursor-pointer hover:scale-110 transition-transform block"
            min={1}
            max={30}
            label={`Pontos de ${label}`}
          />
        </div>

        <button
          type="button"
          onClick={handleIncrement}
          aria-label={`Aumentar ${label}`}
          title={`Aumentar ${label} (+1)`}
          className="flex h-6 w-5 shrink-0 items-center justify-center rounded border border-primary/25 bg-gradient-to-b from-primary/15 to-primary/5 text-xs font-black text-muted-foreground hover:bg-primary/25 hover:text-primary hover:border-primary/50 active:scale-90 transition-all cursor-pointer"
        >
          +
        </button>
      </div>

      {/* 3. BÔNUS / MODIFICADOR VISÍVEL (Selo de Rolagem do d20) */}
      <button
        type="button"
        onClick={() =>
          requestRoll({
            sides: 20,
            modifier: mod,
            label: `Teste de ${label}`,
          })
        }
        className={`w-full mt-0.5 flex items-center justify-center gap-1 rounded-lg border py-1 px-1.5 transition-all group/btn active:scale-95 shadow-sm cursor-pointer ${
          isPositive
            ? "border-emerald-500/40 bg-gradient-to-b from-emerald-950/60 to-emerald-900/30 text-emerald-300 hover:border-emerald-400 hover:shadow-[0_0_12px_rgba(16,185,129,0.4)]"
            : isNegative
              ? "border-rose-500/40 bg-gradient-to-b from-rose-950/60 to-rose-900/30 text-rose-300 hover:border-rose-400 hover:shadow-[0_0_12px_rgba(244,63,94,0.4)]"
              : "border-primary/30 bg-gradient-to-b from-primary/15 to-primary/5 text-foreground hover:border-primary/60 hover:shadow-[0_0_10px_color-mix(in_srgb,var(--primary)_30%,transparent)]"
        }`}
        title={`Rolar d20 com Bônus de ${label} (${formattedMod})`}
        aria-label={`Rolar teste de ${label} com bônus ${formattedMod}`}
      >
        <Dices size={12} className="shrink-0 text-primary opacity-80 group-hover/btn:rotate-45 transition-transform" />
        <span className="font-mono text-xs sm:text-sm font-black tracking-tight font-tabular">
          {formattedMod}
        </span>
      </button>
    </div>
  );
}
