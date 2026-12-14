"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ImagePlus, Link2, Upload, X } from "lucide-react";
import {
  getPlayerImageFileError,
  MAX_PLAYER_IMAGE_URL_LENGTH,
  normalizePlayerImageUrl,
} from "../../lib/playerImages.mjs";

const focusableSelector =
  'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

export default function CharacterEntryModal({
  title,
  description,
  fields,
  enableImageInput = false,
  onSave,
  onClose,
}) {
  const generatedId = useId().replace(/:/g, "");
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  const isSubmittingRef = useRef(false);
  const [values, setValues] = useState(() =>
    Object.fromEntries(fields.map((field) => [field.name, ""]))
  );
  const [errors, setErrors] = useState({});
  const [imageSource, setImageSource] = useState("url");
  const [imageUrl, setImageUrl] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imageError, setImageError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const dialog = dialogRef.current;
    dialog?.querySelector("input, textarea")?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        if (isSubmittingRef.current) {
          event.preventDefault();
          event.stopImmediatePropagation();
          return;
        }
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

  const handleImageFileChange = (event) => {
    const file = event.target.files?.[0] || null;
    event.target.value = "";
    setImageError("");
    setSubmitError("");
    if (!file) return;

    const error = getPlayerImageFileError(file);
    if (error) {
      setImageFile(null);
      setImageError(error);
      return;
    }

    setImageFile(file);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmittingRef.current) return;
    const nextErrors = {};
    for (const field of fields) {
      if (field.required && !values[field.name].trim()) {
        nextErrors[field.name] = `${field.label} é obrigatório.`;
      }
    }

    setErrors(nextErrors);
    setImageError("");
    setSubmitError("");
    if (Object.keys(nextErrors).length > 0) {
      const firstInvalid = fields.find((field) => nextErrors[field.name]);
      dialogRef.current?.querySelector(`#${generatedId}-${firstInvalid.name}`)?.focus();
      return;
    }

    const trimmedImageUrl = imageUrl.trim();
    const normalizedImageUrl = normalizePlayerImageUrl(trimmedImageUrl);
    if (enableImageInput && imageSource === "url" && trimmedImageUrl) {
      if (!normalizedImageUrl) {
        setImageError("Informe uma URL de imagem válida iniciada por http:// ou https://.");
        return;
      }
    }

    const payload = Object.fromEntries(
      fields.map((field) => [field.name, values[field.name].trim()])
    );
    if (enableImageInput) {
      payload.imageUrl = imageSource === "url" ? normalizedImageUrl : "";
      payload.imageFile = imageSource === "upload" ? imageFile : null;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    let saved = false;
    try {
      await onSave(payload);
      saved = true;
    } catch (error) {
      setSubmitError(error?.message || "Não foi possível salvar o cadastro.");
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
    if (saved) onClose();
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
        if (!isSubmittingRef.current && event.target === event.currentTarget) onClose();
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
            disabled={isSubmitting}
            aria-label="Fechar janela"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait disabled:opacity-60"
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

          {enableImageInput && (
            <section className="space-y-3 border-t border-border/70 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={labelClass}>Imagem (opcional)</span>
                <div role="group" aria-label="Forma de adicionar imagem" className="flex gap-1 rounded-lg border border-border bg-secondary/60 p-1">
                  <button
                    type="button"
                    aria-pressed={imageSource === "url"}
                    onClick={() => {
                      setImageSource("url");
                      setImageError("");
                    }}
                    disabled={isSubmitting}
                    className={`flex min-h-11 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition ${
                      imageSource === "url" ? "bg-primary/20 text-primary" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Link2 size={14} aria-hidden="true" />
                    Link
                  </button>
                  <button
                    type="button"
                    aria-pressed={imageSource === "upload"}
                    onClick={() => {
                      setImageSource("upload");
                      setImageError("");
                    }}
                    disabled={isSubmitting}
                    className={`flex min-h-11 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition ${
                      imageSource === "upload" ? "bg-primary/20 text-primary" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Upload size={14} aria-hidden="true" />
                    Arquivo
                  </button>
                </div>
              </div>

              {imageSource === "url" ? (
                <label className="block text-xs text-muted-foreground">
                  URL da imagem
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(event) => {
                      setImageUrl(event.target.value);
                      setImageError("");
                      setSubmitError("");
                    }}
                    maxLength={MAX_PLAYER_IMAGE_URL_LENGTH}
                    placeholder="https://exemplo.com/imagem.jpg"
                    disabled={isSubmitting}
                    aria-invalid={Boolean(imageError && imageSource === "url")}
                    aria-describedby={imageError && imageSource === "url" ? `${generatedId}-image-error` : undefined}
                    className={`${inputClass} mt-1`}
                  />
                </label>
              ) : (
                <div className="space-y-2">
                  <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary/20 focus-within:ring-2 focus-within:ring-primary">
                    <ImagePlus size={15} aria-hidden="true" />
                    {imageFile ? "Trocar imagem" : "Selecionar imagem"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/gif,image/webp"
                      aria-label="Selecionar arquivo de imagem"
                      aria-invalid={Boolean(imageError && imageSource === "upload")}
                      aria-describedby={imageError && imageSource === "upload" ? `${generatedId}-image-error` : undefined}
                      className="sr-only"
                      onChange={handleImageFileChange}
                      disabled={isSubmitting}
                    />
                  </label>
                  {imageFile && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs">
                      <span className="min-w-0 truncate text-foreground">{imageFile.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setImageFile(null);
                          setImageError("");
                        }}
                        disabled={isSubmitting}
                        aria-label="Remover imagem selecionada"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
                      >
                        <X size={15} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    PNG, JPEG, GIF ou WebP; até 5 MB. Arquivos enviados podem desaparecer após reinícios ou deploys do servidor.
                  </p>
                </div>
              )}
              {imageError && (
                <p id={`${generatedId}-image-error`} role="alert" className="text-xs text-destructive">
                  {imageError}
                </p>
              )}
            </section>
          )}
          {submitError && <p role="alert" className="text-xs text-destructive">{submitError}</p>}
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-border/70 bg-secondary/20 px-5 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="min-h-11 rounded-lg border border-primary/50 bg-primary/15 px-5 text-sm font-bold text-primary transition hover:bg-primary/25 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait disabled:opacity-60"
          >
            {isSubmitting ? "Salvando..." : "Salvar cadastro"}
          </button>
        </footer>
      </form>
    </div>
  );
}
