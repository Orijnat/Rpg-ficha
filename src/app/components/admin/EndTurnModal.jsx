"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, X } from "lucide-react";

const ACTION_TYPES = [
  { value: "ataque", label: "Ataque" },
  { value: "magia_habilidade", label: "Magia / habilidade" },
  { value: "movimento", label: "Movimento" },
  { value: "defesa", label: "Defesa" },
  { value: "interacao", label: "Interação" },
  { value: "outro", label: "Outro" },
];

export default function EndTurnModal({
  isOpen,
  combatant,
  round,
  targets,
  onClose,
  onConfirm,
}) {
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  const submittingRef = useRef(false);
  const [actionType, setActionType] = useState("ataque");
  const [description, setDescription] = useState("");
  const [damage, setDamage] = useState("");
  const [targetId, setTargetId] = useState("");
  const [applyDamageToHp, setApplyDamageToHp] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    const focusableSelector =
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusable = Array.from(dialog?.querySelectorAll(focusableSelector) || []);
    focusable[0]?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !submittingRef.current) {
        event.preventDefault();
        closeRef.current();
        return;
      }

      if (event.key === "Tab" && focusable.length > 0) {
        if (event.shiftKey && document.activeElement === focusable[0]) {
          event.preventDefault();
          focusable[focusable.length - 1].focus();
        } else if (!event.shiftKey && document.activeElement === focusable[focusable.length - 1]) {
          event.preventDefault();
          focusable[0].focus();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [isOpen]);

  if (!isOpen || !combatant) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingRef.current) return;

    const damageValue = damage === "" ? 0 : Number(damage);
    if (!Number.isSafeInteger(damageValue) || damageValue < 0 || damageValue > 1000000) {
      setError("Informe um valor de dano inteiro entre zero e 1.000.000.");
      return;
    }
    if (applyDamageToHp && damageValue <= 0) {
      setError("Informe um dano maior que zero para aplicar aos PV.");
      return;
    }
    if (applyDamageToHp && !targetId) {
      setError("Selecione o alvo que receberá o dano nos PV.");
      return;
    }

    setError("");
    setSubmitting(true);
    submittingRef.current = true;
    try {
      const saved = await onConfirm({
        actionType,
        description: description.trim(),
        damage: damageValue,
        targetId,
        applyDamageToHp,
      });
      if (saved) {
        setActionType("ataque");
        setDescription("");
        setDamage("");
        setTargetId("");
        setApplyDamageToHp(false);
        onClose();
      } else {
        setError("Não foi possível registrar o turno. Confira a conexão e tente novamente.");
      }
    } catch (submitError) {
      setError(submitError?.message || "Não foi possível registrar o turno.");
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
        aria-labelledby="end-turn-title"
        aria-describedby="end-turn-description"
        onSubmit={handleSubmit}
        onMouseDown={(event) => event.stopPropagation()}
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-primary/50 bg-card text-foreground shadow-2xl shadow-black/70"
      >
        <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 id="end-turn-title" className="font-cinzel text-base font-bold text-foreground">
              Encerrar turno
            </h2>
            <p id="end-turn-description" className="mt-1 text-sm text-muted-foreground">
              Turno de <strong className="text-foreground">{combatant.name}</strong> · Rodada {round}.
              Registre a ação antes de avançar a iniciativa.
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
            <label htmlFor="turn-action-type" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Tipo de ação
            </label>
            <select
              id="turn-action-type"
              value={actionType}
              onChange={(event) => setActionType(event.target.value)}
              disabled={submitting}
              aria-describedby={error ? "end-turn-error" : undefined}
              className="min-h-11 w-full rounded-lg border border-border bg-input-background px-3 text-base text-foreground outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/30"
            >
              {ACTION_TYPES.map((action) => (
                <option key={action.value} value={action.value}>{action.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="turn-action-description" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Descrição (opcional)
            </label>
            <textarea
              id="turn-action-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              disabled={submitting}
              maxLength={300}
              rows={3}
              aria-describedby={error ? "end-turn-error" : undefined}
              placeholder="Ex.: ataca o guardião com a espada e recua para cobertura."
              className="w-full resize-y rounded-lg border border-border bg-input-background px-3 py-2 text-base text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/30"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="turn-damage" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Dano informado
              </label>
              <input
                id="turn-damage"
                type="number"
                min="0"
                max="1000000"
                step="1"
                value={damage}
                onChange={(event) => setDamage(event.target.value)}
                disabled={submitting}
                placeholder="0"
                aria-describedby={error ? "end-turn-error" : undefined}
                className="min-h-11 w-full rounded-lg border border-border bg-input-background px-3 text-base text-foreground outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/30"
              />
            </div>
            <div>
              <label htmlFor="turn-damage-target" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Alvo (opcional)
              </label>
              <select
                id="turn-damage-target"
                value={targetId}
                onChange={(event) => setTargetId(event.target.value)}
                disabled={submitting}
                aria-describedby={error ? "end-turn-error" : undefined}
                className="min-h-11 w-full rounded-lg border border-border bg-input-background px-3 text-base text-foreground outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/30"
              >
                <option value="">Não especificado</option>
                {targets.map((target) => (
                  <option key={target.id} value={target.id}>{target.name}</option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-sm">
            <input
              type="checkbox"
              checked={applyDamageToHp}
              onChange={(event) => setApplyDamageToHp(event.target.checked)}
              disabled={submitting}
              className="h-4 w-4 accent-primary"
            />
            <span>Aplicar também o dano aos PV do alvo</span>
          </label>
          <p className="text-xs text-muted-foreground">
            Desmarcado, o dano fica somente no log. Marcado, o alvo é obrigatório e os PV são atualizados ao passar o turno.
          </p>

          {error && (
            <p id="end-turn-error" role="alert" aria-live="assertive" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive-foreground">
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
            {submitting ? "Salvando..." : "Registrar e passar turno"}
          </button>
        </footer>
      </form>
    </div>
  );
}
