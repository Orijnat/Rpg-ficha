"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  Eye,
  EyeOff,
  FileText,
  Plus,
  Search,
  Save,
  Scroll,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Card, EditableSelect, EditableText, SectionHeader } from "../../components/ui";
import ConfirmDialog from "../../components/admin/ConfirmDialog";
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
    if (!campId) return;
    setLoading(true);
    try {
      const data = await listCampaignNotes(campId, token);
      setNotes(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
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
      loadNotes(selectedCampaignId);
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

  const filteredNotes = filterCampaignNotes(notes, searchQuery);

  if (!isMaster) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b-2 border-primary/40 pb-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-primary">
            Câmara do Mestre · Segredos & Handouts
          </span>
          <h1 className="mt-1 font-serif text-3xl font-black uppercase tracking-wider text-foreground">
            Notas Públicas & Privadas
          </h1>
          <p className="text-xs text-muted-foreground">
            Protegidas por filtragem estrita no servidor: segredos nunca são transmitidos a jogadores.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {campaigns.length > 0 && (
            <select
              value={selectedCampaignId}
              onChange={(e) => {
                setSelectedCampaignId(e.target.value);
                setSearchQuery("");
              }}
              className="h-10 rounded-lg border border-border bg-input-background px-3 text-xs text-foreground outline-none focus:border-primary"
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  Campanha: {c.nome}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setIsCreating(!isCreating)}
            className="flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-bold uppercase tracking-wider text-primary-foreground hover:brightness-110 active:scale-95 shadow-md shadow-primary/20"
          >
            <Plus size={14} /> Nova Nota
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="border border-emerald-500/40 bg-emerald-950/20 p-3 text-sm text-emerald-300">
          {successMsg}
        </div>
      )}
      {error && (
        <div className="border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive-foreground">
          {error}
        </div>
      )}

      {!loading && notes.length > 0 && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <label htmlFor="campaign-note-search" className="sr-only">Buscar notas da campanha</label>
            <input
              id="campaign-note-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por título, conteúdo ou tipo..."
              className="min-h-11 w-full rounded-lg border border-border bg-input-background pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-primary"
            />
          </div>
          <span role="status" className="text-xs text-muted-foreground">
            {filteredNotes.length} de {notes.length} notas
          </span>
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
                  Privacidade Server-Side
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

            <div>
              <span className="block text-xs font-bold uppercase text-muted-foreground">
                Conteúdo do Texto
              </span>
              <EditableText
                label="Conteúdo do Texto"
                multiline
                value={novoConteudo}
                onChange={setNovoConteudo}
                placeholder="Escreva a pista, os segredos ou o relato..."
                className="mt-1 w-full rounded border border-border bg-input-background p-3 text-sm text-foreground outline-none focus:border-primary"
              />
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

      {/* Lista de Notas */}
      {loading ? (
        <div className="py-8 text-center text-xs text-muted-foreground">Carregando notas da campanha...</div>
      ) : notes.length === 0 ? (
        <Card className="py-12 text-center text-muted-foreground">
          <BookOpen size={28} className="mx-auto text-primary opacity-40 mb-2" />
          <p className="font-serif text-base text-foreground font-bold">Nenhuma nota cadastrada nesta campanha.</p>
          <p className="mt-1 text-xs">Crie pistas, cartas ou anotações secretas no botão acima.</p>
        </Card>
      ) : filteredNotes.length === 0 ? (
        <Card className="py-10 text-center text-muted-foreground">
          <Search size={24} aria-hidden="true" className="mx-auto mb-2 text-primary opacity-50" />
          <p className="font-serif text-base font-bold text-foreground">Nenhuma nota corresponde à busca.</p>
          <p className="mt-1 text-xs">Tente outro título, conteúdo ou tipo de registro.</p>
        </Card>
      ) : (
        <div id="campaign-notes-list" className="grid gap-4 md:grid-cols-2">
          {filteredNotes.map((note) => {
            const isEditing = editingNote?.id === note.id;

            return (
              <Card
                key={note.id}
                className={`flex flex-col justify-between border-2 transition ${
                  note.privada
                    ? "border-rose-500/25 bg-rose-950/5 hover:border-rose-500/40"
                    : "border-primary/25 bg-secondary/30 hover:border-primary/50"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 border-b border-border/80 pb-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <strong className="font-serif text-base font-bold text-foreground">
                          {note.titulo || "Sem título"}
                        </strong>
                        <span
                          className={`rounded px-1.5 py-0.2 text-[10px] font-bold uppercase tracking-wider ${
                            note.privada
                              ? "border border-rose-500/40 bg-rose-950/40 text-rose-300"
                              : "border border-emerald-500/40 bg-emerald-950/40 text-emerald-300"
                          }`}
                        >
                          {note.privada ? "Privada" : "Pública"}
                        </span>
                        <span className="rounded border border-border bg-black/40 px-1.5 py-0.2 text-[10px] uppercase text-muted-foreground">
                          {note.tipo}
                        </span>
                      </div>
                      <span className="text-[10px] text-muted-foreground">
                        Autor: {note.autor?.username || "Mestre"} ·{" "}
                        {new Date(note.updated_at || note.updatedAt).toLocaleDateString("pt-BR")}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setNoteToDelete(note)}
                      className="rounded p-1 text-muted-foreground hover:text-destructive"
                      title="Excluir nota"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {isEditing ? (
                    <form onSubmit={handleUpdateNote} className="mt-3 space-y-3">
                      <EditableText
                        label="Título da nota"
                        value={editingNote.titulo}
                        onChange={(value) => setEditingNote({ ...editingNote, titulo: value })}
                        className="w-full rounded border border-border bg-input-background px-2 py-1 text-xs text-foreground outline-none focus:border-primary"
                      />
                      <EditableText
                        label="Conteúdo da nota"
                        multiline
                        value={editingNote.conteudo}
                        onChange={(value) => setEditingNote({ ...editingNote, conteudo: value })}
                        className="w-full rounded border border-border bg-input-background p-2 text-xs text-foreground outline-none focus:border-primary"
                      />
                      <div className="flex items-center justify-between">
                        <EditableSelect
                          label="Privacidade da nota"
                          value={editingNote.privada ? "privada" : "publica"}
                          onChange={(value) => setEditingNote({ ...editingNote, privada: value === "privada" })}
                          options={[
                            { value: "privada", label: "Privada para o mestre" },
                            { value: "publica", label: "Visível aos jogadores" },
                          ]}
                          className="rounded border border-border bg-input-background px-2 py-1 text-xs text-foreground"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingNote(null)}
                            className="rounded px-2 py-1 text-xs text-muted-foreground hover:bg-secondary"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            className="rounded bg-primary px-3 py-1 text-xs font-bold uppercase text-primary-foreground hover:brightness-110"
                          >
                            Salvar
                          </button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <div className="mt-3">
                      <p className="whitespace-pre-wrap font-serif text-xs leading-relaxed text-foreground/90">
                        {note.conteudo}
                      </p>
                    </div>
                  )}
                </div>

                {!isEditing && (
                  <div className="mt-4 flex justify-end border-t border-border/60 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingNote(note)}
                      className="text-xs text-primary hover:underline font-semibold"
                    >
                      Editar Nota
                    </button>
                  </div>
                )}
              </Card>
            );
          })}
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
