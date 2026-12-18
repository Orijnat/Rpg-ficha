"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, X } from "lucide-react";

export default function EncounterEffectModal({
  condition,
  combatantName,
  onClose,
  onApply,
}) {
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  const submittingRef = useRef(false);
  const [durationType, setDurationType] = useState("turns");
  const [durationValue, setDurationValue] = useState("1");
  const [timeUnit, setTimeUnit] = useState("minutes");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    const focusableSelector =
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusable = Array.from(dialog?.querySelectorAll(focusableSelector) || []);
    const previousFocus = document.activeElement;
    focusable[0]?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !submittingRef.current) {
        event.preventDefault();
        closeRef.current();
        return;
      }

      if (event.key !== "Tab" || focusable.length === 0) return;
      if (event.shiftKey && document.activeElement === focusable[0]) {
        event.preventDefault();
        focusable[focusable.length - 1].focus();
      } else if (!event.shiftKey && document.activeElement === focusable[focusable.length - 1]) {
        event.preventDefault();
        focusable[0].focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingRef.current) return;

    if (durationType !== "permanent") {
      const amount = Number(durationValue);
      if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1000000) {
        setError("A duração deve ser um número inteiro entre 1 e 1.000.000.");
        return;
      }
    }

    setError("");
    setSubmitting(true);
    submittingRef.current = true;
    try {
      const saved = await onApply({
        durationType,
        durationValue: Number(durationValue),
        timeUnit,
      });
      if (saved) {
        closeRef.current();
      } else {
        setError("Não foi possível aplicar o efeito. Confira a conexão e tente novamente.");
      }
    } catch (submitError) {
      setError(submitError?.message || "Não foi possível aplicar o efeito.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <form
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="encounter-effect-title"
        aria-describedby="encounter-effect-description"
        onSubmit={handleSubmit}
        onMouseDown={(event) => event.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-primary/50 bg-card text-foreground shadow-2xl shadow-black/70"
      >
        <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 id="encounter-effect-title" className="font-cinzel text-base font-bold text-foreground">
              Aplicar {condition.name}
            </h2>
            <p id="encounter-effect-description" className="mt-1 text-sm text-muted-foreground">
              Em <strong className="text-foreground">{combatantName}</strong>. {condition.description}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Fechar janela"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-secondary hover:text-foreground disabled:opacity-50"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="space-y-4 px-5 py-5">
          <div>
            <label htmlFor="encounter-effect-duration" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Duração
            </label>
            <select
              id="encounter-effect-duration"
              value={durationType}
              onChange={(event) => setDurationType(event.target.value)}
              aria-describedby={error ? "encounter-effect-error" : undefined}
              disabled={submitting}
              className="min-h-11 w-full rounded-lg border border-border bg-input-background px-3 text-base text-foreground outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/30"
            >
              <option value="turns">Turnos do combatente afetado</option>
              <option value="time">Tempo real</option>
              <option value="permanent">Sem duração (permanente)</option>
            </select>
          </div>

          {durationType === "turns" && (
            <div>
              <label htmlFor="encounter-effect-turns" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Quantidade de turnos
              </label>
              <input
                id="encounter-effect-turns"
                type="number"
                min="1"
                max="1000000"
                step="1"
                value={durationValue}
                onChange={(event) => setDurationValue(event.target.value)}
                aria-describedby={error ? "encounter-effect-error" : undefined}
                disabled={submitting}
                className="min-h-11 w-full rounded-lg border border-border bg-input-background px-3 text-base text-foreground outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/30"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                A contagem começa no próximo turno de {combatantName} e termina ao encerrar o turno que zera o contador.
              </p>
            </div>
          )}

          {durationType === "time" && (
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
              <div>
                <label htmlFor="encounter-effect-time" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Quantidade
                </label>
                <input
                  id="encounter-effect-time"
                  type="number"
                  min="1"
                  max="1000000"
                  step="1"
                  value={durationValue}
                  onChange={(event) => setDurationValue(event.target.value)}
                  aria-describedby={error ? "encounter-effect-error" : undefined}
                  disabled={submitting}
                  className="min-h-11 w-full rounded-lg border border-border bg-input-background px-3 text-base text-foreground outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/30"
                />
              </div>
              <div>
                <label htmlFor="encounter-effect-unit" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Unidade
                </label>
                <select
                  id="encounter-effect-unit"
                  value={timeUnit}
                  onChange={(event) => setTimeUnit(event.target.value)}
                  disabled={submitting}
                  className="min-h-11 w-full rounded-lg border border-border bg-input-background px-3 text-base text-foreground outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/30"
                >
                  <option value="minutes">Minutos</option>
                  <option value="hours">Horas</option>
                </select>
              </div>
              <p className="text-xs text-muted-foreground sm:col-span-2">
                O horário de expiração é salvo no encontro; ao reabrir a área, efeitos já vencidos também serão removidos.
              </p>
            </div>
          )}

          {error && (
            <p id="encounter-effect-error" role="alert" aria-live="assertive" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive-foreground">
              {error}
            </p>
          )}
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-border bg-secondary/20 px-5 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-muted-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-primary/50 bg-primary/15 px-5 text-sm font-bold text-primary hover:bg-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
          >
            {submitting && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
            {submitting ? "Salvando..." : "Aplicar efeito"}
          </button>
        </footer>
      </form>
    </div>
  );
}
