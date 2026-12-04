"use client";

import { useRef, useState } from "react";
import {
  Bold,
  Code2,
  Eye,
  FileUp,
  Heading2,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  Pencil,
  Quote,
} from "lucide-react";
import { formatCampaignNote, parseCampaignNote } from "../../../lib/noteDocument";

const MAX_NOTE_LENGTH = 100000;

const FORMAT_ACTIONS = [
  { id: "bold", label: "Negrito", icon: Bold },
  { id: "italic", label: "Itálico", icon: Italic },
  { id: "code", label: "Código", icon: Code2 },
  { id: "heading", label: "Título de seção", icon: Heading2 },
  { id: "bullet", label: "Lista com marcadores", icon: List },
  { id: "ordered", label: "Lista numerada", icon: ListOrdered },
  { id: "task", label: "Lista de tarefas", icon: ListChecks },
  { id: "quote", label: "Citação", icon: Quote },
];

function renderInlineMarkdown(value, keyPrefix) {
  const pattern = /(\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`|\*[^*\n]+\*|_[^_\n]+_)/g;
  const parts = String(value).split(pattern);

  return parts.map((part, index) => {
    if (!part) return null;
    const key = `${keyPrefix}-${index}`;
    if ((part.startsWith("**") && part.endsWith("**")) || (part.startsWith("__") && part.endsWith("__"))) {
      return <strong key={key} className="font-bold">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`")) {
      return <code key={key} className="rounded bg-black/10 px-1 py-0.5 font-mono text-[0.9em]">{part.slice(1, -1)}</code>;
    }
    if (part.startsWith("*") || part.startsWith("_")) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    return <span key={key}>{part}</span>;
  });
}

export function CampaignNotePreview({ content, className = "" }) {
  const blocks = parseCampaignNote(content);

  return (
    <article className={`min-h-56 rounded-xl border border-amber-900/15 bg-[#f5f0e5] px-5 py-5 text-[#29251f] shadow-inner sm:px-7 ${className}`}>
      {blocks.length === 0 ? (
        <p className="font-serif text-sm italic text-[#716a5d]">A prévia do documento aparecerá aqui.</p>
      ) : (
        <div className="mx-auto max-w-3xl space-y-4 font-serif text-sm leading-7">
          {blocks.map((block, index) => {
            const key = `block-${index}`;
            if (block.type === "heading") {
              const Heading = `h${block.level}`;
              const headingClass = block.level === 1
                ? "text-2xl font-bold leading-tight"
                : block.level === 2
                  ? "border-b border-[#29251f]/15 pb-1 text-xl font-bold"
                  : "text-lg font-bold";
              return <Heading key={key} className={headingClass}>{renderInlineMarkdown(block.content, key)}</Heading>;
            }
            if (block.type === "paragraph") {
              return (
                <p key={key}>
                  {block.lines.map((line, lineIndex) => (
                    <span key={`${key}-${lineIndex}`}>
                      {renderInlineMarkdown(line, `${key}-${lineIndex}`)}
                      {lineIndex < block.lines.length - 1 && <br />}
                    </span>
                  ))}
                </p>
              );
            }
            if (block.type === "list") {
              const ListTag = block.ordered ? "ol" : "ul";
              return (
                <ListTag key={key} className={block.ordered ? "list-decimal space-y-1 pl-6" : "list-disc space-y-1 pl-6"}>
                  {block.items.map((item, itemIndex) => (
                    <li key={`${key}-${itemIndex}`} className={item.checked !== null ? "list-none" : undefined}>
                      {item.checked !== null && <span aria-hidden="true" className="mr-2">{item.checked ? "☑" : "☐"}</span>}
                      {renderInlineMarkdown(item.content, `${key}-${itemIndex}`)}
                    </li>
                  ))}
                </ListTag>
              );
            }
            if (block.type === "quote") {
              return (
                <blockquote key={key} className="border-l-4 border-amber-800/35 pl-4 italic text-[#625a4f]">
                  {block.lines.map((line, lineIndex) => (
                    <span key={`${key}-${lineIndex}`}>
                      {renderInlineMarkdown(line, `${key}-${lineIndex}`)}
                      {lineIndex < block.lines.length - 1 && <br />}
                    </span>
                  ))}
                </blockquote>
              );
            }
            if (block.type === "code") {
              return <pre key={key} className="overflow-x-auto rounded-lg bg-[#29251f]/[0.07] p-3 font-mono text-xs leading-5"><code>{block.content}</code></pre>;
            }
            return <hr key={key} className="border-[#29251f]/20" />;
          })}
        </div>
      )}
    </article>
  );
}

export default function CampaignNoteEditor({ id, value, onChange, placeholder = "Escreva sua nota em Markdown..." }) {
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const [activeTab, setActiveTab] = useState("write");
  const [importMessage, setImportMessage] = useState("");
  const content = String(value ?? "");
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  const applyFormat = (formatId) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const result = formatCampaignNote(content, textarea.selectionStart, textarea.selectionEnd, formatId);
    if (result.value.length > MAX_NOTE_LENGTH) {
      setImportMessage("A formatação ultrapassaria o limite de 100 mil caracteres.");
      return;
    }
    setImportMessage("");
    onChange(result.value);
    window.requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(result.selectionStart, result.selectionEnd);
    });
  };

  const importMarkdown = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/\.(md|markdown|txt)$/i.test(file.name)) {
      setImportMessage("Escolha um arquivo .md, .markdown ou .txt.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_NOTE_LENGTH) {
      setImportMessage("O arquivo excede o limite de 100 mil caracteres.");
      event.target.value = "";
      return;
    }

    try {
      if (content.trim() && !window.confirm("Importar este arquivo substituirá o texto atual. Deseja continuar?")) return;
      const importedContent = await file.text();
      if (importedContent.length > MAX_NOTE_LENGTH) {
        setImportMessage("O arquivo excede o limite de 100 mil caracteres.");
        return;
      }
      onChange(importedContent);
      setActiveTab("write");
      setImportMessage(`Arquivo ${file.name} importado. Salve a nota para aplicar as alterações.`);
    } catch {
      setImportMessage("Não foi possível ler o arquivo selecionado.");
    } finally {
      event.target.value = "";
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border/80 bg-background/30">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-secondary/30 p-2">
        <div role="tablist" aria-label="Modo do editor de nota" className="flex gap-1">
          <button
            id={`${id}-write-tab`}
            type="button"
            role="tab"
            aria-selected={activeTab === "write"}
            aria-controls={`${id}-editor-panel`}
            onClick={() => setActiveTab("write")}
            className={`flex min-h-11 items-center gap-2 rounded-lg px-3 text-xs font-semibold transition ${activeTab === "write" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-primary/10 hover:text-foreground"}`}
          >
            <Pencil size={14} aria-hidden="true" /> Escrever
          </button>
          <button
            id={`${id}-preview-tab`}
            type="button"
            role="tab"
            aria-selected={activeTab === "preview"}
            aria-controls={`${id}-preview-panel`}
            onClick={() => setActiveTab("preview")}
            className={`flex min-h-11 items-center gap-2 rounded-lg px-3 text-xs font-semibold transition ${activeTab === "preview" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-primary/10 hover:text-foreground"}`}
          >
            <Eye size={14} aria-hidden="true" /> Prévia
          </button>
        </div>
        <span className="px-2 text-[11px] text-muted-foreground" aria-live="polite">
          {wordCount} {wordCount === 1 ? "palavra" : "palavras"} · {content.length.toLocaleString("pt-BR")}/{MAX_NOTE_LENGTH.toLocaleString("pt-BR")} caracteres
        </span>
      </div>

      {activeTab === "write" ? (
        <div id={`${id}-editor-panel`} role="tabpanel" aria-labelledby={`${id}-write-tab`}>
          <div role="toolbar" aria-label="Formatação Markdown" className="flex flex-wrap gap-1 border-b border-border/60 px-2 py-1.5">
            {FORMAT_ACTIONS.map(({ id: formatId, label, icon: Icon }) => (
              <button
                key={formatId}
                type="button"
                aria-label={label}
                title={label}
                onClick={() => applyFormat(formatId)}
                className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-primary/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Icon size={16} aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="ml-auto flex min-h-11 items-center gap-2 rounded-lg border border-border/70 px-3 text-xs font-medium text-muted-foreground transition hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <FileUp size={14} aria-hidden="true" /> Importar .md
            </button>
            <input ref={fileInputRef} type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" className="sr-only" onChange={importMarkdown} aria-label="Importar documento Markdown" />
          </div>
          <label htmlFor={`${id}-textarea`} className="sr-only">Conteúdo da nota em Markdown</label>
          <textarea
            ref={textareaRef}
            id={`${id}-textarea`}
            value={content}
            onChange={(event) => {
              setImportMessage("");
              onChange(event.target.value);
            }}
            placeholder={placeholder}
            maxLength={MAX_NOTE_LENGTH}
            rows={14}
            className="min-h-72 w-full resize-y bg-transparent px-4 py-4 font-mono text-sm leading-6 text-foreground outline-none placeholder:font-sans placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
          />
          <p className="border-t border-border/60 px-4 py-2 text-[11px] text-muted-foreground">
            Markdown: use # para títulos, **negrito**, listas e citações. O arquivo fica no Grimorium; a importação é local.
          </p>
        </div>
      ) : (
        <div id={`${id}-preview-panel`} role="tabpanel" aria-labelledby={`${id}-preview-tab`} className="p-3 sm:p-4">
          <CampaignNotePreview content={content} />
        </div>
      )}
      {importMessage && <p role="status" className="border-t border-border/60 px-4 py-2 text-xs text-muted-foreground">{importMessage}</p>}
    </div>
  );
}