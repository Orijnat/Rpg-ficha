"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  Download,
  Eye,
  EyeOff,
  FileText,
  Plus,
  Search,
  Save,
  Scroll,
  Trash2,
} from "lucide-react";
import { Card, EditableSelect, EditableText, SectionHeader } from "../../components/ui";
import ConfirmDialog from "../../components/admin/ConfirmDialog";
import CampaignNoteEditor, { CampaignNotePreview } from "../../components/admin/CampaignNoteDocument";
import {
  createCampaignNote,
  deleteCampaignNote,
  listCampaignNotes,
  listCampaigns,
  updateCampaignNote,
} from "../../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { filterCampaignNotes, getNoteTemplate, NOTE_TEMPLATES } from "../../../lib/campaignTools";

export default function AdminNotasPage() {
  const { token, isMaster } = useAuth();

  const [campaigns, setCampaigns] = useState([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState("");
  const [notes, setNotes] = useState([]);
  const [selectedNoteId, setSelectedNoteId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Criação
  const [isCreating, setIsCreating] = useState(false);
  const [novoTitulo, setNovoTitulo] = useState("");
  const [novoConteudo, setNovoConteudo] = useState("");
  const [novoTipo, setNovoTipo] = useState("anotacao");
  const [novaPrivada, setNovaPrivada] = useState(true);
  const [noteTemplateId, setNoteTemplateId] = useState("");

  // Edição
  const [editingNote, setEditingNote] = useState(null);

  // Exclusão
  const [noteToDelete, setNoteToDelete] = useState(null);

  useEffect(() => {
    if (!isMaster) return;
    listCampaigns(token)
      .then((data) => {
        const camps = Array.isArray(data) ? data : [];
        setCampaigns(camps);
        if (camps.length > 0) {
          setSelectedCampaignId(camps[0].id);
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [isMaster, token]);

  const loadNotes = async (campId) => {
    if (!campId) {
      setNotes([]);
      setSelectedNoteId(null);
      setLoading(false);
      return [];
    }
    setLoading(true);
    setError("");
    try {
      const data = await listCampaignNotes(campId, token);
      const loadedNotes = Array.isArray(data) ? data : [];
      setNotes(loadedNotes);
      setSelectedNoteId((currentId) => (
        currentId && loadedNotes.some((note) => String(note.id) === String(currentId))
          ? currentId
          : loadedNotes[0]?.id ?? null
      ));
      return loadedNotes;
    } catch (err) {
      setError(err.message);
      setNotes([]);
      setSelectedNoteId(null);
      return [];
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedCampaignId) {
      loadNotes(selectedCampaignId);
    }
  }, [selectedCampaignId]);

  const handleCreateNote = async (e) => {
    e.preventDefault();
    if (!novoConteudo.trim()) {
      setError("Informe o conteúdo da nota antes de salvar.");
      return;
    }
    setError("");
    try {
      await createCampaignNote(
        selectedCampaignId,
        {
          titulo: novoTitulo.trim() || "Nova Anotação",
          conteudo: novoConteudo.trim(),
          tipo: novoTipo,
          privada: novaPrivada,
        },
        token
      );
      setNovoTitulo("");
      setNovoConteudo("");
      setNoteTemplateId("");
      setIsCreating(false);
      setSuccessMsg("Nota registrada com sucesso.");
      await loadNotes(selectedCampaignId);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdateNote = async (e) => {
    e.preventDefault();
    if (!editingNote) return;
    if (!editingNote.conteudo.trim()) {
      setError("O conteúdo da nota não pode ficar vazio.");
      return;
    }
    if (editingNote.originalPrivada && !editingNote.privada && !window.confirm("Esta nota ficará visível para os jogadores da campanha. Deseja publicar?")) {
      return;
    }
    setError("");
    try {
      await updateCampaignNote(
        editingNote.id,
        {
          titulo: editingNote.titulo,
          conteudo: editingNote.conteudo,
          tipo: editingNote.tipo,
          privada: editingNote.privada,
        },
        token
      );
      setEditingNote(null);
      setSuccessMsg("Nota atualizada.");
      loadNotes(selectedCampaignId);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteNote = async () => {
    if (!noteToDelete) return;
    try {
      await deleteCampaignNote(noteToDelete.id, token);
      setNoteToDelete(null);
      setSuccessMsg("Nota removida.");
      loadNotes(selectedCampaignId);
    } catch (err) {
      setError(err.message);
      setNoteToDelete(null);
    }
  };

  const handleNoteTemplateChange = (templateId) => {
    setNoteTemplateId(templateId);
    const template = getNoteTemplate(templateId);
    if (!template) {
      setNovoTitulo("");
      setNovoConteudo("");
      setNovoTipo("anotacao");
      setNovaPrivada(true);
      return;
    }
    setNovoTitulo(template.titulo);
    setNovoConteudo(template.conteudo);
    setNovoTipo(template.tipo);
    setNovaPrivada(template.privada);
  };

  const downloadNoteMarkdown = (note) => {
    if (note.privada && !window.confirm("Este documento contém conteúdo privado. O arquivo será baixado neste dispositivo; continue apenas se for seguro.")) {
      return;
    }
    const title = note.titulo?.trim() || "Sem título";
    const fileName = title
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("pt-BR")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "nota";
    const markdown = `# ${title}\n\n${note.conteudo || ""}\n`;
    const file = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileName}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const filteredNotes = filterCampaignNotes(notes, searchQuery);
  const selectedNote = filteredNotes.find((note) => String(note.id) === String(selectedNoteId))
    || filteredNotes[0]
    || null;
  const privateNotesCount = notes.filter((note) => note.privada).length;
  const publicNotesCount = notes.length - privateNotesCount;

  if (!isMaster) return null;

  return (
    <div className="space-y-5">
      <header className="relative overflow-hidden rounded-3xl border border-primary/25 bg-gradient-to-br from-card via-card/95 to-primary/10 p-5 shadow-[0_20px_55px_rgba(0,0,0,0.28)] sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-20 h-56 w-56 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-primary">
              <Scroll size={14} aria-hidden="true" /> Arquivo do Mestre
            </div>
            <h1 className="font-serif text-3xl font-black tracking-tight text-foreground sm:text-4xl">
              Documentos da campanha
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              Reúna pistas, registros e segredos em um espaço de escrita feito para a sua mesa.
              A visibilidade privada continua protegida pelo servidor.
            </p>
          </div>

          <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
            {campaigns.length > 0 && (
              <label className="min-w-0 flex-1 sm:min-w-56">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Campanha ativa</span>
                <select
                  value={selectedCampaignId}
                  onChange={(event) => {
                    setSelectedCampaignId(event.target.value);
                    setSearchQuery("");
                    setEditingNote(null);
                    setIsCreating(false);
                    setSelectedNoteId(null);
                  }}
                  className="min-h-11 w-full rounded-xl border border-border bg-input-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {campaigns.map((campaign) => (
                    <option key={campaign.id} value={campaign.id}>{campaign.nome}</option>
                  ))}
                </select>
              </label>
            )}
            <button
              type="button"
              disabled={!selectedCampaignId}
              onClick={() => {
                setIsCreating((current) => !current);
                setEditingNote(null);
              }}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:self-end"
            >
              <Plus size={16} aria-hidden="true" /> {isCreating ? "Fechar editor" : "Novo documento"}
            </button>
          </div>
        </div>

        <div className="relative mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div className="rounded-2xl border border-border/70 bg-background/45 px-4 py-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Documentos</span>
            <span className="mt-1 block font-serif text-2xl font-bold text-foreground">{notes.length}</span>
          </div>
          <div className="rounded-2xl border border-rose-500/20 bg-rose-950/10 px-4 py-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-rose-200/75">Privados</span>
            <span className="mt-1 block font-serif text-2xl font-bold text-rose-200">{privateNotesCount}</span>
          </div>
          <div className="col-span-2 rounded-2xl border border-emerald-500/20 bg-emerald-950/10 px-4 py-3 sm:col-span-1">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-200/75">Compartilhados</span>
            <span className="mt-1 block font-serif text-2xl font-bold text-emerald-200">{publicNotesCount}</span>
          </div>
        </div>
      </header>

      {successMsg && (
        <div role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-3 text-sm text-emerald-300">
          {successMsg}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive-foreground">
          {error}
        </div>
      )}

      {/* Formulário de Criação */}
      {isCreating && (
        <Card className="border-2 border-primary/40">
          <SectionHeader title="Criar Registro Narrativo" icon={<FileText size={16} />} />
          <form onSubmit={handleCreateNote} className="mt-4 space-y-4">
            <div>
              <span className="block text-xs font-bold uppercase text-muted-foreground">
                Começar com um modelo
              </span>
              <EditableSelect
                label="Começar com um modelo"
                value={noteTemplateId}
                onChange={handleNoteTemplateChange}
                options={[
                  { value: "", label: "Nota em branco" },
                  ...NOTE_TEMPLATES.map((template) => ({ value: template.id, label: template.label })),
                ]}
                className="mt-1 min-h-10 w-full rounded border border-border bg-input-background px-3 text-xs text-foreground outline-none focus:border-primary sm:max-w-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-[1.5fr_1fr_1fr]">
              <div>
                <span className="block text-xs font-bold uppercase text-muted-foreground">
                  Título da Nota
                </span>
                <EditableText
                  label="Título da Nota"
                  value={novoTitulo}
                  onChange={setNovoTitulo}
                  placeholder="Ex.: A profecia do eclipse..."
                  className="mt-1 min-h-10 w-full rounded border border-border bg-input-background px-3 text-xs text-foreground outline-none focus:border-primary"
                />
              </div>

              <div>
                <span className="block text-xs font-bold uppercase text-muted-foreground">
                  Tipo de Registro
                </span>
                <EditableSelect
                  label="Tipo de Registro"
                  value={novoTipo}
                  onChange={setNovoTipo}
                  options={[
                    { value: "anotacao", label: "Anotação Simples" },
                    { value: "diario", label: "Diário de Campanha" },
                    { value: "handout", label: "Handout (Pista / Carta)" },
                  ]}
                  className="mt-1 min-h-10 w-full rounded border border-border bg-input-background px-3 text-xs text-foreground outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-muted-foreground">
                  Quem pode ler
                </label>
                <EditableSelect
                  label="Privacidade da nota"
                  value={novaPrivada ? "privada" : "publica"}
                  onChange={(value) => setNovaPrivada(value === "privada")}
                  options={[
                    { value: "privada", label: "Privada (Só Mestre)" },
                    { value: "publica", label: "Pública (Jogadores)" },
                  ]}
                  className={`mt-1 min-h-10 w-full justify-center rounded border px-3 text-xs font-bold uppercase transition ${
                    novaPrivada
                      ? "border-rose-500/40 bg-rose-950/30 text-rose-300"
                      : "border-emerald-500/40 bg-emerald-950/30 text-emerald-300"
                  }`}
                />
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-bold uppercase text-muted-foreground">Documento</span>
              <CampaignNoteEditor
                id="new-campaign-note"
                value={novoConteudo}
                onChange={setNovoConteudo}
                placeholder="# Título da seção\n\nRegistre pistas, locais, personagens e acontecimentos..."
              />
              <p className={`rounded-lg border px-3 py-2 text-xs ${novaPrivada ? "border-rose-500/25 bg-rose-950/15 text-rose-200" : "border-emerald-500/25 bg-emerald-950/15 text-emerald-200"}`}>
                {novaPrivada
                  ? "Privada: somente o autor e o mestre podem ler este documento."
                  : "Pública: todos os participantes da campanha poderão ler este documento."}
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="rounded border border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-secondary"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded bg-primary px-4 py-1.5 text-xs font-bold uppercase text-primary-foreground hover:brightness-110"
              >
                Salvar Nota
              </button>
            </div>
          </form>
        </Card>
      )}

      {!isCreating && (
        <div className="grid gap-4 lg:grid-cols-[minmax(15rem,0.8fr)_minmax(0,1.8fr)]">
          <aside aria-label="Biblioteca de documentos" className="overflow-hidden rounded-2xl border border-border/80 bg-card/80 shadow-lg">
            <div className="border-b border-border/70 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Biblioteca</p>
                  <h2 className="mt-1 font-serif text-lg font-bold text-foreground">Seus documentos</h2>
                </div>
                <span className="rounded-full border border-border bg-background/60 px-2.5 py-1 text-xs text-muted-foreground">
                  {filteredNotes.length} / {notes.length}
                </span>
              </div>
              <div className="relative mt-4">
                <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <label htmlFor="campaign-note-search" className="sr-only">Buscar documentos</label>
                <input
                  id="campaign-note-search"
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Buscar título, conteúdo ou tipo"
                  className="min-h-11 w-full rounded-xl border border-border bg-input-background pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>
            </div>

            <div id="campaign-notes-list" className="max-h-[34rem] space-y-1 overflow-y-auto p-2" aria-live="polite">
              {loading ? (
                <p role="status" className="px-3 py-8 text-center text-sm text-muted-foreground">Carregando documentos...</p>
              ) : filteredNotes.length === 0 ? (
                <div className="px-3 py-8 text-center">
                  {notes.length === 0 ? <BookOpen size={24} aria-hidden="true" className="mx-auto mb-2 text-primary/70" /> : <Search size={22} aria-hidden="true" className="mx-auto mb-2 text-primary/70" />}
                  <p className="font-serif text-sm font-bold text-foreground">
                    {notes.length === 0 ? "Ainda não há documentos" : "Nenhum resultado"}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {notes.length === 0 ? "Crie uma nota para registrar pistas e acontecimentos." : "Tente buscar por outro termo."}
                  </p>
                </div>
              ) : filteredNotes.map((note) => {
                const isSelected = String(selectedNote?.id) === String(note.id);
                const isPrivate = Boolean(note.privada);
                const updatedAt = new Date(note.updated_at || note.updatedAt || note.created_at || note.createdAt);
                const dateLabel = Number.isNaN(updatedAt.getTime()) ? "Data indisponível" : updatedAt.toLocaleDateString("pt-BR");
                return (
                  <button
                    key={note.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedNoteId(note.id);
                      setEditingNote(null);
                    }}
                    className={`w-full rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      isSelected
                        ? "border-primary/50 bg-primary/10 shadow-[inset_3px_0_0_var(--primary)]"
                        : "border-transparent bg-background/30 hover:border-border hover:bg-background/70"
                    }`}
                  >
                    <span className="flex items-start gap-3">
                      <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${isPrivate ? "bg-rose-500/10 text-rose-300" : "bg-emerald-500/10 text-emerald-300"}`}>
                        {isPrivate ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-serif text-sm font-bold text-foreground">{note.titulo || "Sem título"}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                          <span>{note.tipo || "anotação"}</span><span aria-hidden="true">·</span><span>{dateLabel}</span>
                        </span>
                        <span className={`mt-2 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${isPrivate ? "border-rose-500/25 text-rose-200" : "border-emerald-500/25 text-emerald-200"}`}>
                          {isPrivate ? "Somente mestre" : "Compartilhado"}
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          <section aria-label="Documento selecionado" className="min-h-[28rem] overflow-hidden rounded-2xl border border-border/80 bg-card/80 shadow-lg">
            {loading ? (
              <div role="status" className="flex min-h-[28rem] items-center justify-center p-6 text-sm text-muted-foreground">Carregando documento...</div>
            ) : editingNote ? (
              <form onSubmit={handleUpdateNote} className="space-y-5 p-4 sm:p-6">
                <div className="flex flex-col gap-2 border-b border-border/70 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Modo de edição</p>
                    <h2 className="mt-1 font-serif text-xl font-bold text-foreground">Editar documento</h2>
                  </div>
                  <button type="button" onClick={() => setEditingNote(null)} className="min-h-11 rounded-xl border border-border px-4 text-sm text-muted-foreground transition hover:bg-secondary hover:text-foreground">Cancelar edição</button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <EditableText
                    label="Título do documento"
                    value={editingNote.titulo}
                    onChange={(value) => setEditingNote({ ...editingNote, titulo: value })}
                    className="min-h-11 w-full rounded-xl border border-border bg-input-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                  <EditableSelect
                    label="Tipo de documento"
                    value={editingNote.tipo || "anotacao"}
                    onChange={(value) => setEditingNote({ ...editingNote, tipo: value })}
                    options={[
                      { value: "anotacao", label: "Anotação" },
                      { value: "diario", label: "Diário de campanha" },
                      { value: "handout", label: "Handout / pista" },
                    ]}
                    className="min-h-11 w-full rounded-xl border border-border bg-input-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </div>
                <CampaignNoteEditor
                  id={`campaign-note-${editingNote.id}`}
                  value={editingNote.conteudo}
                  onChange={(value) => setEditingNote({ ...editingNote, conteudo: value })}
                />
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                  <EditableSelect
                    label="Visibilidade"
                    value={editingNote.privada ? "privada" : "publica"}
                    onChange={(value) => setEditingNote({ ...editingNote, privada: value === "privada" })}
                    options={[
                      { value: "privada", label: "Privada — somente mestre" },
                      { value: "publica", label: "Compartilhada com jogadores" },
                    ]}
                    className="min-h-11 w-full rounded-xl border border-border bg-input-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                  <button type="submit" className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground transition hover:brightness-110">
                    <Save size={15} aria-hidden="true" /> Salvar alterações
                  </button>
                </div>
                <p className={`rounded-xl border px-3 py-2.5 text-xs leading-5 ${editingNote.privada ? "border-rose-500/25 bg-rose-950/15 text-rose-200" : "border-emerald-500/25 bg-emerald-950/15 text-emerald-200"}`}>
                  {editingNote.privada
                    ? "Privado: somente o mestre pode ler este documento."
                    : "Compartilhado: os participantes da campanha poderão ler este documento."}
                </p>
              </form>
            ) : selectedNote ? (
              <article className="p-4 sm:p-6">
                <div className="flex flex-col gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${selectedNote.privada ? "border-rose-500/30 bg-rose-950/20 text-rose-200" : "border-emerald-500/30 bg-emerald-950/20 text-emerald-200"}`}>
                        {selectedNote.privada ? <EyeOff size={13} aria-hidden="true" /> : <Eye size={13} aria-hidden="true" />}
                        {selectedNote.privada ? "Privado" : "Compartilhado"}
                      </span>
                      <span className="rounded-full border border-border bg-background/50 px-2.5 py-1 text-[11px] text-muted-foreground">{selectedNote.tipo || "anotação"}</span>
                    </div>
                    <h2 className="break-words font-serif text-2xl font-black text-foreground sm:text-3xl">{selectedNote.titulo || "Sem título"}</h2>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Por {selectedNote.autor?.username || "Mestre"} · Atualizado {(() => {
                        const date = new Date(selectedNote.updated_at || selectedNote.updatedAt || selectedNote.created_at || selectedNote.createdAt);
                        return Number.isNaN(date.getTime()) ? "sem data" : date.toLocaleDateString("pt-BR");
                      })()}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button type="button" onClick={() => downloadNoteMarkdown(selectedNote)} className="flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 text-xs font-semibold text-muted-foreground transition hover:bg-primary/10 hover:text-foreground" aria-label={`Baixar ${selectedNote.titulo || "nota"} como Markdown`}>
                      <Download size={15} aria-hidden="true" /> Exportar
                    </button>
                    <button type="button" onClick={() => setEditingNote({ ...selectedNote, originalPrivada: selectedNote.privada })} className="min-h-11 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground transition hover:brightness-110">Editar</button>
                    <button type="button" onClick={() => setNoteToDelete(selectedNote)} className="flex h-11 w-11 items-center justify-center rounded-xl border border-destructive/25 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive" aria-label={`Excluir documento ${selectedNote.titulo || "Sem título"}`}>
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="py-5">
                  <CampaignNotePreview content={selectedNote.conteudo} className="min-h-[22rem]" />
                </div>
                <p className={`rounded-xl border px-3 py-2.5 text-xs leading-5 ${selectedNote.privada ? "border-rose-500/25 bg-rose-950/15 text-rose-200" : "border-emerald-500/25 bg-emerald-950/15 text-emerald-200"}`}>
                  {selectedNote.privada
                    ? "Este documento é privado e não aparece para os jogadores."
                    : "Este documento está compartilhado com os participantes da campanha."}
                </p>
              </article>
            ) : (
              <div className="flex min-h-[28rem] flex-col items-center justify-center p-8 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
                  <BookOpen size={25} aria-hidden="true" />
                </div>
                <h2 className="mt-4 font-serif text-xl font-bold text-foreground">Escolha um documento</h2>
                <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
                  Selecione uma nota na biblioteca para ler ou editar. Você também pode criar um documento novo a qualquer momento.
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Confirmação de Exclusão */}
      <ConfirmDialog
        isOpen={Boolean(noteToDelete)}
        title={`Excluir nota "${noteToDelete?.titulo}"?`}
        message="Esta nota será removida da campanha e registrada em auditoria."
        onConfirm={handleDeleteNote}
        onCancel={() => setNoteToDelete(null)}
      />
    </div>
  );
}
