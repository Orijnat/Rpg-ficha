"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Clock,
  Copy,
  Crown,
  HeartPulse,
  Plus,
  Save,
  Shield,
  ShieldAlert,
  ScrollText,
  Sparkles,
  Sword,
  Trash2,
} from "lucide-react";
import { Card, EditableFieldModal, EditableNumber, EditableSelect, EditableText, SectionHeader } from "../../../components/ui";
import ConfirmDialog from "../../../components/admin/ConfirmDialog";
import { deleteNpc, createNpc, fetchNpcById, updateNpc } from "../../../../lib/api";
import { useAuth } from "../../../context/AuthContext";
import { NpcAttributesCard, NpcAbilitiesCard, NPC_ATTR_DEFAULTS } from "../../../components/admin/NpcSheetBlocks";
import { ensureCanonicalSkills } from "../../../../lib/modifiers";

const PRESET_TAGS = [
  "Chefe",
  "Elite",
  "Lacaio",
  "Morto-Vivo",
  "Fera",
  "Humanoide",
  "Mágico",
  "Vendedor",
  "Infiltrador",
  "Guarda",
  "Cultista",
];

export default function EditNpcPage() {
  const { id } = useParams();
  const router = useRouter();
  const { token, isMaster } = useAuth();

  const [npc, setNpc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isOverwriteOpen, setIsOverwriteOpen] = useState(false);
  const [isVariantOpen, setIsVariantOpen] = useState(false);
  const [variantSuffix, setVariantSuffix] = useState(" (Elite)");
  const [variantHpMultiplier, setVariantHpMultiplier] = useState(1.5);
  const [customTagInput, setCustomTagInput] = useState("");

  // Esta guia sempre trabalha sobre uma CÓPIA do NPC (draft em sessionStorage por guia).
  // O NPC original no catálogo fica intocado até ação explícita do mestre.
  const draftKey = `rpg-npc-draft:${id}`;

  useEffect(() => {
    if (!id || !isMaster) return;
    try {
      const raw = window.sessionStorage.getItem(draftKey);
      if (raw) {
        const cached = JSON.parse(raw);
        if (cached && cached.id === id) {
          const frame = window.requestAnimationFrame(() => {
            setNpc(cached);
            setLoading(false);
          });
          return () => window.cancelAnimationFrame(frame);
        }
      }
    } catch {
      // sessionStorage indisponível ou draft corrompido — segue pelo servidor.
    }
    fetchNpcById(id, token)
      .then((data) => {
        setNpc(data);
        try {
          window.sessionStorage.setItem(draftKey, JSON.stringify(data));
        } catch {
          // Sem storage, a cópia vive só em memória (refresh perde, mas nada quebra).
        }
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isMaster, token]);

  // Persiste cada edição da cópia desta guia.
  useEffect(() => {
    if (!npc) return;
    try {
      window.sessionStorage.setItem(draftKey, JSON.stringify(npc));
    } catch {
      // Ignora — a edição continua em memória.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [npc]);

  if (!isMaster) return null;
  if (loading) return <div className="p-8 text-center text-sm text-muted-foreground">Carregando NPC...</div>;
  if (!npc) return <div className="p-8 text-center text-sm text-rose-400">{error || "NPC não encontrado."}</div>;

  const updateField = (patch) => setNpc((prev) => ({ ...prev, ...patch }));
  const updateExtras = (patch) =>
    setNpc((prev) => ({
      ...prev,
      dadosExtras: { ...(prev.dadosExtras || {}), ...patch },
    }));

  const atributosAtuais = { ...NPC_ATTR_DEFAULTS, ...(npc.dadosExtras?.attributes || {}) };
  const abilitiesAtuais = Array.isArray(npc.dadosExtras?.abilities) ? npc.dadosExtras.abilities : [];

  const toggleTag = (tag) => {
    const currentTags = npc.dadosExtras?.tags || [];
    const nextTags = currentTags.includes(tag)
      ? currentTags.filter((t) => t !== tag)
      : [...currentTags, tag];
    updateExtras({ tags: nextTags });
  };

  const addCustomTag = () => {
    if (!customTagInput.trim()) return;
    const currentTags = npc.dadosExtras?.tags || [];
    if (!currentTags.includes(customTagInput.trim())) {
      updateExtras({ tags: [...currentTags, customTagInput.trim()] });
    }
    setCustomTagInput("");
  };

  const addAction = () => {
    const current = npc.dadosExtras?.acoes || [];
    updateExtras({
      acoes: [...current, { nome: "Novo Golpe", descricao: "Efeito do golpe.", bonus: "+4", dano: "1d8+2" }],
    });
  };

  const updateAction = (index, patch) => {
    const current = npc.dadosExtras?.acoes || [];
    updateExtras({
      acoes: current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    });
  };

  const removeAction = (index) => {
    const current = npc.dadosExtras?.acoes || [];
    updateExtras({ acoes: current.filter((_, i) => i !== index) });
  };

  const addPericia = () => {
    const current = ensureCanonicalSkills(npc.dadosExtras?.pericias || []);
    updateExtras({ pericias: [...current, { name: "", attr: "FOR", trained: false, bonus: null }] });
  };

  const updatePericia = (index, patch) => {
    const current = ensureCanonicalSkills(npc.dadosExtras?.pericias || []);
    updateExtras({
      pericias: current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    });
  };

  const removePericia = (index) => {
    const current = ensureCanonicalSkills(npc.dadosExtras?.pericias || []);
    updateExtras({ pericias: current.filter((_, i) => i !== index) });
  };

  const buildPayload = () => ({
    nome: npc.nome,
    papel: npc.papel,
    descricao: npc.descricao,
    campanhaId: npc.campanhaId || undefined,
    hp: Number(npc.hp),
    hpMax: Number(npc.hpMax),
    ca: Number(npc.dadosExtras?.ca || 10),
    iniciativa: Number(npc.dadosExtras?.iniciativa || 0),
    avatar: npc.dadosExtras?.avatar || "",
    tags: npc.dadosExtras?.tags || [],
    status: npc.dadosExtras?.status || "Ativo",
    attitude: npc.dadosExtras?.attitude || "Hostil",
    sharedWithPlayers: Boolean(npc.dadosExtras?.sharedWithPlayers),
    acoes: npc.dadosExtras?.acoes || [],
    notasMestre: npc.dadosExtras?.notasMestre || "",
    pericias: ensureCanonicalSkills(npc.dadosExtras?.pericias || []),
    atributos: atributosAtuais,
    abilities: abilitiesAtuais,
  });

  const clearDraft = () => {
    try {
      window.sessionStorage.removeItem(draftKey);
    } catch {
      // sessionStorage indisponível.
    }
  };

  // Salva a cópia desta guia como um NOVO NPC no catálogo (o original fica intocado).
  const handleSaveAsNew = async () => {
    setSaving(true);
    setError("");
    setSuccessMsg("");

    try {
      const created = await createNpc(buildPayload(), token);
      clearDraft();
      router.push(`/admin/npcs/${created.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Persiste as alterações da cópia de trabalho no catálogo (mesmo NPC, dados sobrescritos).
  const handleSave = async () => {
    setSaving(true);
    setError("");
    setSuccessMsg("");

    try {
      const saved = await updateNpc(id, buildPayload(), token);
      setNpc(saved);
      clearDraft();
      setSuccessMsg("Alterações salvas no NPC.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Escapa explícito: sobrescreve o NPC original no catálogo.
  const handleOverwriteOriginal = async () => {
    setSaving(true);
    setError("");
    setSuccessMsg("");

    try {
      const saved = await updateNpc(id, buildPayload(), token);
      setNpc(saved);
      clearDraft();
      setSuccessMsg("Original sobrescrito no catálogo (e replicado na ficha desta guia).");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
      setIsOverwriteOpen(false);
    }
  };

  // Descarta a cópia de trabalho desta guia e recarrega o NPC original do catálogo.
  const handleRestoreOriginal = async () => {
    setError("");
    setSuccessMsg("");
    try {
      const fresh = await fetchNpcById(id, token);
      setNpc(fresh);
      try {
        window.sessionStorage.setItem(draftKey, JSON.stringify(fresh));
      } catch {
        // sessionStorage indisponível.
      }
      setSuccessMsg("Cópia descartada — ficha restaurada a partir do original do catálogo.");
    } catch (err) {
      setError(err.message);
    }
  };

  // Descarta a cópia de trabalho e volta ao catálogo.
  const handleDiscardCopy = () => {
    clearDraft();
    router.push("/admin/personagens");
  };

  const handleDuplicate = async () => {
    setDuplicating(true);
    setError("");
    try {
      // A variante nasce a partir da CÓPIA desta guia (inclui as edições atuais).
      const mult = Math.max(0.5, Number(variantHpMultiplier) || 1);
      const baseHpMax = Math.max(1, Number(npc.hpMax) || 1);
      const variantHpMax = Math.max(1, Math.round(baseHpMax * mult));
      const variantHp = Math.min(variantHpMax, Math.max(1, Math.round((Number(npc.hp) || baseHpMax) * mult)));
      const created = await createNpc(
        {
          ...buildPayload(),
          nome: `${npc.nome}${variantSuffix}`,
          hp: variantHp,
          hpMax: variantHpMax,
          tags: Array.from(new Set([...(npc.dadosExtras?.tags || []), "Variante", "Elite"])),
        },
        token
      );
      router.push(`/admin/npcs/${created.id}`);
    } catch (err) {
      setError(err.message);
      setDuplicating(false);
    }
  };

  const handleDelete = async () => {
    try {
      clearDraft();
      await deleteNpc(id, token);
      router.push("/admin/personagens");
    } catch (err) {
      setError(err.message);
      setIsDeleteOpen(false);
    }
  };

  const lastMod = npc.dadosExtras?.lastModifiedBy;
  const lastModAt = npc.dadosExtras?.lastModifiedAt;

  return (
    <form onSubmit={(event) => event.preventDefault()} className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b-2 border-primary/40 pb-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-primary">
            Gestão & Ficha Administrativa
          </span>
          <h1 className="mt-1 font-serif text-3xl font-black uppercase text-foreground">
            {npc.nome}
          </h1>
          {lastMod && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock size={12} className="text-primary" />
              Última alteração por <strong className="text-foreground">{lastMod.name}</strong> em{" "}
              {lastModAt ? new Date(lastModAt).toLocaleString("pt-BR") : "data recente"}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/personagem?inspect=${id}&type=npc`}
            target="_blank"
            rel="noreferrer noopener"
            title="Abre a ficha do monstro em uma nova guia (cópia local; o NPC do catálogo fica intacto)"
            className="flex min-h-11 items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/20 px-3 text-xs font-bold uppercase tracking-wider text-emerald-300 hover:bg-emerald-950/40"
          >
            <ScrollText size={14} /> Acessar Ficha
          </Link>
          <button
            type="button"
            onClick={() => setIsVariantOpen(true)}
            className="flex min-h-11 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 text-xs font-bold uppercase tracking-wider text-primary hover:bg-primary/20"
          >
            <Copy size={14} /> Duplicar / Criar Variante
          </button>
          <button
            type="button"
            onClick={() => setIsOverwriteOpen(true)}
            className="flex min-h-11 items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-950/20 px-3 text-xs font-bold uppercase tracking-wider text-amber-400 hover:bg-amber-950/40"
            title="Sobrescreve o NPC original no catálogo com os dados desta cópia"
          >
            <ShieldAlert size={14} /> Sobrepor original…
          </button>
          <button
            type="button"
            onClick={() => setIsDeleteOpen(true)}
            className="flex min-h-11 items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-950/20 px-3 text-xs font-bold uppercase tracking-wider text-rose-400 hover:bg-rose-950/40"
            title="Exclui o NPC original do catálogo (requer digitar o nome)"
          >
            <Trash2 size={14} /> Excluir
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAsNew}
            className="flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 font-serif text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-lg shadow-primary/20 hover:brightness-110 active:scale-95 disabled:opacity-50"
          >
            <Save size={15} />
            {saving ? "Salvando..." : "Salvar como novo NPC"}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="flex min-h-11 items-center gap-2 rounded-lg border border-primary/50 bg-primary/10 px-5 font-serif text-xs font-bold uppercase tracking-wider text-primary hover:bg-primary/20 active:scale-95 disabled:opacity-50"
          >
            <Save size={15} />
            {saving ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200/90">
        <p className="flex items-center gap-2">
          <ShieldAlert size={14} className="shrink-0 text-amber-400" />
          <span>
            <strong>Cópia de trabalho desta guia.</strong> O NPC original no catálogo fica intocado —
            cada guia aberta mantém a sua cópia (refresh não perde).
          </span>
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRestoreOriginal}
            className="rounded-lg border border-amber-500/40 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 transition hover:bg-amber-500/15"
          >
            Restaurar do original
          </button>
          <button
            type="button"
            onClick={handleDiscardCopy}
            className="rounded-lg border border-amber-500/40 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 transition hover:bg-amber-500/15"
          >
            Descartar cópia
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

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <Card className="space-y-4">
          <SectionHeader title="Identidade & Comportamento" icon={<Crown size={16} />} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Nome
              </span>
              <EditableText
                label="Nome do NPC"
                value={npc.nome}
                onChange={(value) => updateField({ nome: value })}
                className="mt-1 min-h-11 w-full rounded-lg border-2 border-border bg-input-background px-3 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>

            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Papel / Título
              </span>
              <EditableText
                label="Papel ou título do NPC"
                value={npc.papel || ""}
                onChange={(value) => updateField({ papel: value })}
                className="mt-1 min-h-11 w-full rounded-lg border-2 border-border bg-input-background px-3 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Atitude
              </span>
              <EditableSelect
                label="Atitude do NPC"
                value={npc.dadosExtras?.attitude || "Hostil"}
                onChange={(value) => updateExtras({ attitude: value })}
                options={[
                  { value: "Hostil", label: "Hostil (Ameaça)" },
                  { value: "Neutro", label: "Neutro (Intermediário)" },
                  { value: "Aliado", label: "Aliado (Companheiro)" },
                  { value: "Chefe", label: "Chefe (Boss)" },
                ]}
                className="mt-1 min-h-11 w-full rounded-lg border-2 border-border bg-input-background px-3 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>

            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Status Operacional
              </span>
              <EditableSelect
                label="Status operacional do NPC"
                value={npc.dadosExtras?.status || "Ativo"}
                onChange={(value) => updateExtras({ status: value })}
                options={[
                  { value: "Ativo", label: "Ativo" },
                  { value: "Inconsciente", label: "Inconsciente" },
                  { value: "Derrotado", label: "Derrotado / Morto" },
                  { value: "Fugiu", label: "Fugiu" },
                  { value: "Capturado", label: "Capturado" },
                ]}
                className="mt-1 min-h-11 w-full rounded-lg border-2 border-border bg-input-background px-3 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>

            {/* Compartilhar ficha com a mesa */}
            <div className="mt-4">
              <div className="rounded-xl border border-primary/25 bg-primary/10 px-4 py-3 transition hover:border-primary/50">
                <span className="flex flex-col">
                  <span className="text-xs font-bold uppercase tracking-wider text-primary">Compartilhar com a mesa</span>
                  <span className="mt-0.5 text-[10px] text-muted-foreground">
                    Jogadores da sua campanha veem esta ficha (somente leitura) em Mundo &gt; Fichas Compartilhadas.
                  </span>
                </span>
                <EditableSelect
                  label="Compartilhamento da ficha"
                  value={npc.dadosExtras?.sharedWithPlayers ? "shared" : "private"}
                  onChange={(value) => updateExtras({ sharedWithPlayers: value === "shared" })}
                  options={[
                    { value: "private", label: "Visível apenas ao mestre" },
                    { value: "shared", label: "Compartilhada com jogadores" },
                  ]}
                  className="mt-2 min-h-10 w-full justify-center rounded-lg border border-border bg-input-background px-3 text-xs font-bold text-foreground"
                />
              </div>
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Descrição
            </span>
            <EditableText
              label="Descrição do NPC"
              multiline
              value={npc.descricao || ""}
              onChange={(value) => updateField({ descricao: value })}
              className="mt-1 w-full rounded-lg border-2 border-border bg-input-background p-3 text-sm text-foreground outline-none focus:border-primary"
            />
          </div>
        </Card>

        <Card className="space-y-4">
          <SectionHeader title="Combate & Recursos" icon={<ShieldAlert size={16} />} />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <span className="block text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                PV Atual
              </span>
              <EditableNumber
                label="PV Atual"
                min={0}
                value={npc.hp}
                onChange={(value) => updateField({ hp: value })}
                className="mt-1 min-h-11 w-full justify-center rounded-lg border border-border bg-input-background text-center font-mono text-lg font-bold text-rose-400 outline-none focus:border-primary"
              />
            </div>
            <div>
              <span className="block text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                PV Máx
              </span>
              <EditableNumber
                label="PV máximo"
                min={1}
                value={npc.hpMax}
                onChange={(value) => updateField({ hpMax: value })}
                className="mt-1 min-h-11 w-full justify-center rounded-lg border border-border bg-input-background text-center font-mono text-lg font-bold text-foreground outline-none focus:border-primary"
              />
            </div>
            <div>
              <span className="block text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                CA
              </span>
              <EditableNumber
                label="Classe de armadura"
                min={0}
                value={npc.dadosExtras?.ca ?? 10}
                onChange={(value) => updateExtras({ ca: value })}
                className="mt-1 min-h-11 w-full justify-center rounded-lg border border-border bg-input-background text-center font-mono text-lg font-bold text-primary outline-none focus:border-primary"
              />
            </div>
            <div>
              <span className="block text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Iniciativa
              </span>
              <EditableNumber
                label="Iniciativa"
                value={npc.dadosExtras?.iniciativa ?? 0}
                onChange={(value) => updateExtras({ iniciativa: value })}
                className="mt-1 min-h-11 w-full justify-center rounded-lg border border-border bg-input-background text-center font-mono text-lg font-bold text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
              Tags
            </label>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_TAGS.map((tag) => {
                const active = (npc.dadosExtras?.tags || []).includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold transition ${
                      active
                        ? "bg-primary text-primary-foreground font-bold shadow-sm"
                        : "border border-border bg-secondary/60 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    }`}
                  >
                    {active ? `✓ ${tag}` : `+ ${tag}`}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 flex gap-2">
              <EditableText
                label="Tag personalizada"
                value={customTagInput}
                onChange={setCustomTagInput}
                placeholder="Outra tag..."
                className="h-8 min-w-0 flex-1 rounded border border-border bg-input-background px-2 text-xs text-foreground outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={addCustomTag}
                className="h-8 rounded border border-primary/40 bg-primary/10 px-3 text-xs font-bold text-primary hover:bg-primary/20"
              >
                Adicionar
              </button>
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1">
              Avatar URL
            </span>
            <EditableFieldModal
              type="url"
              label="Avatar do NPC (URL ou Imagem)"
              value={npc.dadosExtras?.avatar || ""}
              onChange={(value) => updateExtras({ avatar: value })}
              className="min-h-10 w-full rounded-lg border border-border bg-input-background px-3 text-xs text-foreground outline-none focus:border-primary"
            />
          </div>
        </Card>
      </div>

      {/* Atributos e Habilidades (mesmo formato do herói) */}
      <NpcAttributesCard attributes={atributosAtuais} onChange={(key, value) => updateExtras({ attributes: { ...atributosAtuais, [key]: value } })} />
      <NpcAbilitiesCard abilities={abilitiesAtuais} onChange={(list) => updateExtras({ abilities: list })} />

      <Card>
        <div className="flex items-center justify-between border-b border-border pb-3">
          <SectionHeader title="Ações & Ataques" icon={<Sword size={16} />} />
          <button
            type="button"
            onClick={addAction}
            className="flex min-h-9 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 text-xs font-bold text-primary hover:bg-primary/20"
          >
            <Plus size={14} /> Adicionar Ação
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {(npc.dadosExtras?.acoes || []).map((acao, index) => (
            <div
              key={index}
              className="grid gap-2 rounded-xl border border-border bg-secondary/40 p-3 sm:grid-cols-[1fr_90px_110px_36px]"
            >
              <div className="space-y-1">
                <EditableText
                  label={`Nome da ação ${index + 1}`}
                  value={acao.nome}
                  onChange={(value) => updateAction(index, { nome: value })}
                  placeholder="Nome do ataque"
                  className="w-full rounded border border-border bg-input-background px-2 py-1 text-xs font-bold text-foreground outline-none focus:border-primary"
                />
                <EditableText
                  label={`Descrição da ação ${index + 1}`}
                  value={acao.descricao}
                  onChange={(value) => updateAction(index, { descricao: value })}
                  placeholder="Descrição da ação..."
                  className="w-full rounded border border-border bg-input-background px-2 py-1 text-xs text-muted-foreground outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-muted-foreground">Bônus</label>
                <EditableText
                  label={`Bônus da ação ${index + 1}`}
                  value={acao.bonus}
                  onChange={(value) => updateAction(index, { bonus: value })}
                  placeholder="+4"
                  className="w-full rounded border border-border bg-input-background px-2 py-1 text-center text-xs font-mono text-foreground outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-muted-foreground">Dano</label>
                <EditableText
                  label={`Dano da ação ${index + 1}`}
                  value={acao.dano}
                  onChange={(value) => updateAction(index, { dano: value })}
                  placeholder="1d8+2"
                  className="w-full rounded border border-border bg-input-background px-2 py-1 text-center text-xs font-mono text-foreground outline-none focus:border-primary"
                />
              </div>
              <div className="flex items-end justify-center">
                <button
                  type="button"
                  onClick={() => removeAction(index)}
                  className="rounded p-1.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between border-b border-border pb-3">
          <SectionHeader title="Perícias" subtitle="Habilidades e treinamentos do NPC" icon={<Sparkles size={16} />} />
          <button
            type="button"
            onClick={addPericia}
            className="flex min-h-11 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 text-xs font-bold text-primary hover:bg-primary/20"
          >
            <Plus size={14} /> Adicionar Perícia
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {(npc.dadosExtras?.pericias || []).map((pericia, index) => (
            <div key={index} className="grid gap-2 rounded-xl border border-border bg-secondary/40 p-3 sm:grid-cols-[1fr_140px_36px]">
              <EditableText
                label={`Nome da perícia ${index + 1}`}
                value={pericia.name || ""}
                onChange={(value) => updatePericia(index, { name: value })}
                placeholder="Nome da perícia"
                className="w-full rounded border border-border bg-input-background px-2 py-1 text-xs font-bold text-foreground outline-none focus:border-primary"
              />
              <EditableSelect
                label={`Atributo da perícia ${index + 1}`}
                value={pericia.attr || "FOR"}
                onChange={(value) => updatePericia(index, { attr: value })}
                options={["FOR", "DES", "CON", "SAB", "ESP", "CAR", "INT"]}
                className="rounded border border-border bg-input-background px-2 py-1 text-xs text-foreground outline-none focus:border-primary"
              />
              <div className="flex items-end justify-center">
                <button
                  type="button"
                  onClick={() => removePericia(index)}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                  title="Remover perícia"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <SectionHeader title="Segredos & Táticas do Mestre (Confidencial)" icon={<Sparkles size={16} />} />
        <EditableText
          label="Notas privadas do mestre"
          multiline
          value={npc.dadosExtras?.notasMestre || ""}
          onChange={(value) => updateExtras({ notasMestre: value })}
          placeholder="Fraquezas, táticas secretas e tesouro dropado..."
          className="mt-3 w-full rounded-lg border-2 border-border bg-input-background p-3 text-sm text-foreground outline-none focus:border-primary"
        />
      </Card>

      {/* Modal de Duplicação e Criação de Variante */}
      {isVariantOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl border-2 border-primary/50 bg-[#0f1118] p-6 shadow-2xl">
            <h3 className="font-serif text-lg font-bold uppercase text-foreground">
              Criar Variante do NPC
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Gera um clone independente para você ajustar dificuldade e estatísticas.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground">
                  Sufixo do Nome da Variante:
                </label>
                <input
                  type="text"
                  value={variantSuffix}
                  onChange={(e) => setVariantSuffix(e.target.value)}
                  placeholder="Ex.: (Alfa), (Elite), (Chefe)"
                  className="mt-1 min-h-10 w-full rounded border border-border bg-input-background px-3 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted-foreground">
                  Multiplicador de PV ({variantHpMultiplier}x = {Math.round(npc.hpMax * variantHpMultiplier)} PV):
                </label>
                <input
                  type="range"
                  min="0.5"
                  max="3"
                  step="0.1"
                  value={variantHpMultiplier}
                  onChange={(e) => setVariantHpMultiplier(Number(e.target.value))}
                  className="mt-2 w-full accent-primary"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsVariantOpen(false)}
                className="rounded-lg border border-border px-4 py-2 text-xs font-bold uppercase text-muted-foreground hover:bg-secondary"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={duplicating}
                onClick={handleDuplicate}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-bold uppercase text-primary-foreground hover:brightness-110 disabled:opacity-50"
              >
                {duplicating ? "Clonando..." : "Criar Variante"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmação de sobrescrita do original (escape explícito do mestre) */}
      <ConfirmDialog
        isOpen={isOverwriteOpen}
        title={`Sobrescrever o NPC original "${npc.nome}"?`}
        message="Esta ação substitui os dados do NPC no catálogo pelos desta cópia de trabalho. Encontros e tabelas que referenciam este NPC passarão a usar os dados sobrescritos. Prefira 'Salvar como novo NPC' para preservar o original."
        requireTypedText={npc.nome}
        onConfirm={handleOverwriteOriginal}
        onCancel={() => setIsOverwriteOpen(false)}
      />

      {/* Confirmação de Exclusão */}
      <ConfirmDialog
        isOpen={isDeleteOpen}
        title={`Excluir NPC "${npc.nome}"?`}
        message="Esta ação é definitiva e removerá este NPC de todos os encontros da campanha. Esta exclusão será registrada na trilha de auditoria."
        requireTypedText={npc.nome}
        onConfirm={handleDelete}
        onCancel={() => setIsDeleteOpen(false)}
      />
    </form>
  );
}
