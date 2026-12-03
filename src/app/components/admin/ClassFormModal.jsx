"use client";

import { useState, useEffect, useMemo } from "react";
import { X, BookOpen, Crown, Plus, Trash2, Save, ChevronDown, ChevronUp } from "lucide-react";
import { CLASS_ABILITY_ATTRS } from "../../../lib/classes";
import { EditableNumber, EditableSelect, EditableText } from "../ui";

const HIT_DICE = ["1d4", "1d6", "1d8", "1d10", "1d12", "1d20"];
const TIPOS = [
  { id: "magia", nome: "Sinal / Magia" },
  { id: "ativa", nome: "Ação Ativa" },
  { id: "passiva", nome: "Passiva" },
  { id: "reacao", nome: "Reação" },
];

const emptyAbility = (nivel = 1) => ({
  key: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  nivel,
  nome: "",
  tipo: "ativa",
  custo: "",
  atributo: "ESP",
  formula: "",
  danoTipo: "",
  alcance: "",
  descricao: "",
});

const emptyForm = {
  nome: "",
  dadoDeVida: "1d8",
  atributoPrimario: "FOR",
  atributoSecundario: "CON",
  descricao: "",
  ordem: 0,
  abilities: [],
};

function fromApi(classe) {
  if (!classe) return emptyForm;
  return {
    nome: classe.name ?? "",
    dadoDeVida: String(classe.hitDie ?? "1d8").toLowerCase(),
    atributoPrimario: classe.primaryAttribute ?? "FOR",
    atributoSecundario: classe.secondaryAttribute ?? "CON",
    descricao: classe.description ?? "",
    ordem: Number(classe.ordem) || 0,
    abilities: (Array.isArray(classe.abilities) ? classe.abilities : []).map((ability, index) => ({
      key: ability.id ?? `ab-${index}`,
      nivel: Number(ability.reqLevel ?? ability.nivel) || 1,
      nome: ability.name ?? "",
      tipo: ability.type ?? "ativa",
      custo: ability.cost ?? "",
      atributo: ability.attr ?? "ESP",
      formula: ability.rollFormula ?? ability.formula ?? "",
      danoTipo: ability.damageType ?? ability.danoTipo ?? "",
      alcance: ability.range ?? ability.alcance ?? "",
      descricao: ability.description ?? "",
    })),
  };
}

export default function ClassFormModal({ isOpen, classe = null, onClose, onSave }) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState({}); // índice da habilidade com detalhes abertos
  const isEdit = Boolean(classe?.id);

  useEffect(() => {
    if (!isOpen) return;
    setForm(fromApi(classe));
    setError("");
    setExpanded({});
  }, [isOpen, classe]);

  const sortedAbilities = useMemo(
    () => [...form.abilities].sort((a, b) => a.nivel - b.nivel || a.nome.localeCompare(b.nome)),
    [form.abilities]
  );

  if (!isOpen) return null;

  const set = (patch) => setForm((current) => ({ ...current, ...patch }));

  const setAbility = (key, patch) =>
    setForm((current) => ({
      ...current,
      abilities: current.abilities.map((ability) => (ability.key === key ? { ...ability, ...patch } : ability)),
    }));

  const removeAbility = (key) =>
    setForm((current) => ({ ...current, abilities: current.abilities.filter((ability) => ability.key !== key) }));

  const addAbility = () => {
    const highest = form.abilities.reduce((max, ability) => Math.max(max, Number(ability.nivel) || 1), 0);
    const newAbility = emptyAbility(Math.min(20, Math.max(1, highest + 1)));
    setForm((current) => ({ ...current, abilities: [...current.abilities, newAbility] }));
    setExpanded((current) => ({ ...current, [newAbility.key]: true }));
  };

  const handleSave = () => {
    if (!form.nome.trim()) {
      setError("Informe o nome da classe.");
      return;
    }
    const abilities = sortedAbilities
      .map((ability) => ({
        nivel: Math.max(1, Math.min(20, Number(ability.nivel) || 1)),
        nome: String(ability.nome || "").trim(),
        tipo: ability.tipo || "ativa",
        custo: String(ability.custo || "").trim(),
        atributo: ability.atributo || "ESP",
        formula: String(ability.formula || "").trim(),
        danoTipo: String(ability.danoTipo || "").trim(),
        alcance: String(ability.alcance || "").trim(),
        descricao: String(ability.descricao || "").trim(),
      }))
      .filter((ability) => ability.nome);
    onSave({
      nome: form.nome.trim(),
      dadoDeVida: form.dadoDeVida,
      atributoPrimario: form.atributoPrimario || null,
      atributoSecundario: form.atributoSecundario || null,
      descricao: form.descricao.trim(),
      ordem: Number(form.ordem) || 0,
      abilities,
    });
  };

  const inputClass =
    "h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 text-xs text-zinc-100 outline-none focus:border-amber-500/60 placeholder:text-zinc-600";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md animate-in fade-in duration-200">
      <div
        data-lenis-prevent
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? "Editar classe" : "Nova classe"}
        className="custom-scroll flex max-h-[92vh] w-full max-w-2xl flex-col overflow-y-auto rounded-2xl border border-[var(--theme-accent)]/55 ring-1 ring-inset ring-[var(--theme-accent)]/20 bg-zinc-950 p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-300">
              <BookOpen size={18} />
            </div>
            <div>
              <h2 className="flex items-center gap-2 font-serif text-base font-bold text-zinc-100">
                {isEdit ? "Editar Classe" : "Nova Classe"}
                {isEdit && (
                  <span className="flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.2 text-[9px] font-bold uppercase text-amber-300">
                    <Crown size={10} /> Mestre
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-zinc-500">Catálogo global — qualquer mestre pode editar; a progressão vale para todos os heróis da classe.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200">
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2 flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            <span>Nome da Classe *</span>
            <EditableText label="Nome da classe" value={form.nome} onChange={(value) => set({ nome: value })} placeholder="Ex.: Cavaleiro do Eclipse" className={inputClass} />
          </div>
          <div className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            <span>Dado de Vida</span>
            <EditableSelect label="Dado de vida" value={form.dadoDeVida} onChange={(value) => set({ dadoDeVida: value })} options={HIT_DICE} className={inputClass} />
          </div>
          <div className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            <span>Ordem no catálogo</span>
            <EditableNumber label="Ordem no catálogo" min={0} max={10000} value={form.ordem} onChange={(value) => set({ ordem: value })} className={inputClass} />
          </div>
          <div className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            <span>Atributo Primário</span>
            <EditableSelect label="Atributo primário" value={form.atributoPrimario} onChange={(value) => set({ atributoPrimario: value })} options={CLASS_ABILITY_ATTRS} className={inputClass} />
          </div>
          <div className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            <span>Atributo Secundário</span>
            <EditableSelect label="Atributo secundário" value={form.atributoSecundario} onChange={(value) => set({ atributoSecundario: value })} options={CLASS_ABILITY_ATTRS} className={inputClass} />
          </div>
          <div className="sm:col-span-2 flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            <span>Descrição / flavor</span>
            <EditableText label="Descrição da classe" multiline value={form.descricao} onChange={(value) => set({ descricao: value })} placeholder="O que esta classe representa na mesa?" className="w-full resize-none rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 text-xs leading-snug text-zinc-100 outline-none focus:border-amber-500/60 placeholder:text-zinc-600" />
          </div>
        </div>

        {/* Editor de Habilidades de Nível */}
        <div className="mt-4">
          <div className="flex items-center justify-between border-t border-zinc-800 pt-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">Habilidades de Nível (fixas da classe)</h3>
              <p className="text-[10px] text-zinc-500">Desbloqueiam ao herói subir de nível — não passam pela aprovação.</p>
            </div>
            <button type="button" onClick={addAbility} className="flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300 transition hover:bg-amber-500/25 active:scale-95">
              <Plus size={13} /> Adicionar
            </button>
          </div>

          {sortedAbilities.length === 0 ? (
            <p className="mt-2 rounded-xl border border-dashed border-zinc-800 bg-zinc-950/60 p-3 text-center text-[11px] text-zinc-500">
              Nenhuma habilidade de nível cadastrada. A classe nasce silenciosa — o mestre escreve a progressão.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {sortedAbilities.map((ability) => {
                const isOpen = Boolean(expanded[ability.key]);
                return (
                  <li key={ability.key} className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <EditableNumber
                        label={`Nível da habilidade ${ability.nome || "nova"}`}
                        min={1}
                        max={20}
                        value={ability.nivel}
                        onChange={(value) => setAbility(ability.key, { nivel: value })}
                        className="h-9 w-16 rounded-lg border border-zinc-800 bg-zinc-950 text-center font-mono text-sm font-bold text-amber-300 outline-none focus:border-amber-500/60"
                      />
                      <EditableText
                        label={`Nome da habilidade ${ability.nivel}`}
                        value={ability.nome}
                        onChange={(value) => setAbility(ability.key, { nome: value })}
                        placeholder="Nome da habilidade"
                        className={`${inputClass} min-w-0 flex-1`}
                      />
                      <EditableSelect
                        label={`Tipo da habilidade ${ability.nome || ability.nivel}`}
                        value={ability.tipo}
                        onChange={(value) => setAbility(ability.key, { tipo: value })}
                        options={TIPOS.map((tipo) => ({ value: tipo.id, label: tipo.nome }))}
                        className="h-9 rounded-lg border border-zinc-800 bg-zinc-950 px-2 text-[11px] text-zinc-200 outline-none focus:border-amber-500/60"
                      />
                      <button type="button" onClick={() => setExpanded((current) => ({ ...current, [ability.key]: !isOpen }))} aria-label={isOpen ? "Ocultar detalhes" : "Mostrar detalhes"} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200">
                        {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </button>
                      <button type="button" onClick={() => removeAbility(ability.key)} aria-label="Remover habilidade" className="rounded-lg p-2 text-zinc-600 transition hover:bg-rose-950/60 hover:text-rose-300">
                        <Trash2 size={15} />
                      </button>
                    </div>
                    {isOpen && (
                      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <EditableText label={`Custo da habilidade ${ability.nome || ability.nivel}`} value={ability.custo} onChange={(value) => setAbility(ability.key, { custo: value })} placeholder="Custo (ex.: 2 PE)" className={inputClass} />
                        <EditableSelect label={`Atributo da habilidade ${ability.nome || ability.nivel}`} value={ability.atributo} onChange={(value) => setAbility(ability.key, { atributo: value })} options={CLASS_ABILITY_ATTRS} className={inputClass} />
                        <EditableText label={`Fórmula da habilidade ${ability.nome || ability.nivel}`} value={ability.formula} onChange={(value) => setAbility(ability.key, { formula: value })} placeholder="Fórmula (ex.: 1d8+2)" className={inputClass} />
                        <EditableText label={`Tipo de dano da habilidade ${ability.nome || ability.nivel}`} value={ability.danoTipo} onChange={(value) => setAbility(ability.key, { danoTipo: value })} placeholder="Tipo de dano" className={inputClass} />
                        <EditableText label={`Alcance da habilidade ${ability.nome || ability.nivel}`} value={ability.alcance} onChange={(value) => setAbility(ability.key, { alcance: value })} placeholder="Alcance" className={`${inputClass} col-span-2 sm:col-span-1`} />
                        <EditableText label={`Descrição da habilidade ${ability.nome || ability.nivel}`} multiline value={ability.descricao} onChange={(value) => setAbility(ability.key, { descricao: value })} placeholder="Descrição / efeito" className="col-span-2 resize-none rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 text-[11px] text-zinc-100 outline-none focus:border-amber-500/60 placeholder:text-zinc-600 sm:col-span-3" />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {error && <p className="mt-2 text-xs font-semibold text-rose-400">{error}</p>}

        <div className="mt-4 flex items-center justify-end gap-2 border-t border-zinc-800 pt-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-zinc-800 px-4 py-2 text-xs font-bold uppercase tracking-wider text-zinc-400 transition hover:bg-zinc-900">
            Cancelar
          </button>
          <button type="button" onClick={handleSave} className="flex min-h-11 items-center gap-2 rounded-lg border border-amber-500/60 bg-amber-500/20 px-5 text-xs font-bold uppercase tracking-wider text-amber-300 transition hover:bg-amber-500/30 active:scale-95">
            <Save size={14} /> Salvar Classe
          </button>
        </div>
      </div>
    </div>
  );
}
