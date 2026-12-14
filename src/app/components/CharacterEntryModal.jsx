"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";

const focusableSelector =
  'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

export default function CharacterEntryModal({
  title,
  description,
  fields,
  onSave,
  onClose,
}) {
  const generatedId = useId().replace(/:/g, "");
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  const [values, setValues] = useState(() =>
    Object.fromEntries(fields.map((field) => [field.name, ""]))
  );
  const [errors, setErrors] = useState({});

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const dialog = dialogRef.current;
    dialog?.querySelector("input, textarea")?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeRef.current();
        return;
      }

      if (event.key !== "Tab" || !dialog) return;
      const focusable = Array.from(dialog.querySelectorAll(focusableSelector));
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);

  const updateValue = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = {};
    for (const field of fields) {
      if (field.required && !values[field.name].trim()) {
        nextErrors[field.name] = `${field.label} é obrigatório.`;
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstInvalid = fields.find((field) => nextErrors[field.name]);
      dialogRef.current?.querySelector(`#${generatedId}-${firstInvalid.name}`)?.focus();
      return;
    }

    onSave(Object.fromEntries(fields.map((field) => [field.name, values[field.name].trim()])));
    onClose();
  };

  const inputClass =
    "min-h-11 w-full rounded-lg border border-border bg-input-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/30";
  const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground";

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="presentation"
      data-lenis-prevent
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${generatedId}-title`}
        aria-describedby={`${generatedId}-description`}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-primary/50 bg-card text-foreground shadow-2xl shadow-black/70 ring-1 ring-inset ring-primary/15"
        onSubmit={handleSubmit}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-border/70 px-5 py-4">
          <div>
            <h2 id={`${generatedId}-title`} className="font-cinzel text-base font-bold text-foreground">
              {title}
            </h2>
            <p id={`${generatedId}-description`} className="mt-1 font-journal text-sm text-muted-foreground">
              {description}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="space-y-4 px-5 py-5">
          {fields.map((field) => {
            const fieldId = `${generatedId}-${field.name}`;
            const errorId = `${fieldId}-error`;
            const sharedProps = {
              id: fieldId,
              value: values[field.name],
              onChange: (event) => updateValue(field.name, event.target.value),
              placeholder: field.placeholder,
              maxLength: field.maxLength ?? 160,
              "aria-invalid": Boolean(errors[field.name]),
              "aria-describedby": errors[field.name] ? errorId : undefined,
              className: inputClass,
            };

            return (
              <div key={field.name}>
                <label htmlFor={fieldId} className={labelClass}>
                  {field.label}{field.required ? " *" : " (opcional)"}
                </label>
                {field.multiline ? (
                  <textarea {...sharedProps} rows={4} className={`${inputClass} resize-y`} />
                ) : (
                  <input {...sharedProps} type="text" />
                )}
                {errors[field.name] && (
                  <p id={errorId} role="alert" className="mt-1.5 text-xs text-destructive">
                    {errors[field.name]}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-border/70 bg-secondary/20 px-5 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="min-h-11 rounded-lg border border-primary/50 bg-primary/15 px-5 text-sm font-bold text-primary transition hover:bg-primary/25 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Salvar cadastro
          </button>
        </footer>
      </form>
    </div>
  );
}
