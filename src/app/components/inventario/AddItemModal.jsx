"use client";

import { useEffect, useRef, useState } from "react";
import { Package, X, Plus } from "lucide-react";
import { USE_KINDS } from "../../../lib/items";
import { CATEGORIAS_ITEM, MOEDAS, RARIDADES } from "../../../lib/market";
import { useStableCallback } from "../../../hooks/useStableCallback";
import { EditableFieldModal, EditableNumber, EditableSelect, EditableText } from "../ui";

const inputClass =
  "h-9 w-full rounded-lg border border-[#4a3d2a]/60 bg-[#0f0d0a]/60 px-3 text-xs text-[#f1e7d2] outline-none placeholder:text-[#6b5a3e]/60 focus:border-[var(--theme-accent)]/60";
const labelClass =
  "flex flex-col gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#cbb288]";

/**
 * Modal de cadastro completo de item para o inventário.
 * Nome (obrigatório), descrição, categoria, raridade, preço + moeda,
 * quantidade, peso e perfil de uso opcional (com durabilidade/cargas/efeito).
 */
export function AddItemModal({ open, onClose, onAdd }) {
  if (!open) return null;
  return <AddItemDialog onClose={onClose} onAdd={onAdd} />;
}

function AddItemDialog({ onClose, onAdd }) {
  const [name, setName] = useState("");
  const [descricao, setDescricao] = useState("");
  const [categoria, setCategoria] = useState(CATEGORIAS_ITEM[0]);
  const [raridade, setRaridade] = useState("Comum");
  const [qty, setQty] = useState(1);
  const [weight, setWeight] = useState(1);
  const [preco, setPreco] = useState("");
  const [moeda, setMoeda] = useState("ouro");
  const [kind, setKind] = useState("");
  const [durability, setDurability] = useState("");
  const [durabilityMax, setDurabilityMax] = useState("");
  const [charges, setCharges] = useState("");
  const [chargesMax, setChargesMax] = useState("");
  const [efeito, setEfeito] = useState("");
  const [duracao, setDuracao] = useState("");
  const [unidade, setUnidade] = useState("rodadas");
  const dialogRef = useRef(null);
  const stableOnClose = useStableCallback(onClose);

  useEffect(() => {
    dialogRef.current?.querySelector('button[aria-label="Fechar"]')?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        stableOnClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [stableOnClose]);

  const trimmedName = name.trim();
  const canSubmit = trimmedName.length > 0;
  const isWeapon = kind === "melee" || kind === "ranged";
  const usesCharges = kind === "magic" || kind === "consumable";
  const rarity = RARIDADES.find((entry) => entry.id === raridade) || RARIDADES[0];

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!canSubmit) return;

    const use = kind
      ? {
          kind,
          ...(isWeapon && {
            durability: durability === "" ? null : Math.max(0, Math.floor(Number(durability) || 0)),
            durabilityMax: durabilityMax === "" ? null : Math.max(1, Math.floor(Number(durabilityMax) || 1)),
          }),
          ...(usesCharges && {
            charges: charges === "" ? null : Math.max(0, Math.floor(Number(charges) || 0)),
            chargesMax: chargesMax === "" ? null : Math.max(1, Math.floor(Number(chargesMax) || 1)),
          }),
          ...(kind === "consumable" && {
            efeito: efeito.trim() || null,
            duracao: duracao === "" ? null : Math.max(0, Math.floor(Number(duracao) || 0)),
            unidade,
          }),
        }
      : undefined;

    onAdd({
      name: trimmedName,
      descricao: descricao.trim(),
      categoria,
      raridade,
      preco: preco === "" ? "" : Math.max(0, Number(preco) || 0),
      moeda,
      qty: Math.max(0, Math.floor(Number(qty) || 0)),
      weight: Math.max(0, Number(weight) || 0),
      use,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      role="presentation"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--theme-accent)]/55 ring-1 ring-inset ring-[var(--theme-accent)]/20 bg-[#16120d] text-[#f1e7d2] shadow-2xl shadow-black/80"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-item-modal-title"
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.02] px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--theme-accent)]/30 bg-[var(--theme-accent)]/10 text-[var(--theme-accent)]">
              <Package size={16} />
            </span>
            <div>
              <h3 id="add-item-modal-title" className="text-sm font-semibold tracking-wide text-[#f5efdf]">
                Cadastrar Item
              </h3>
              <p className="text-[11px] text-[#cbb288]">Mochila &amp; equipamentos</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-lg p-1.5 text-[#cbb288] transition-colors hover:bg-white/10 hover:text-[#f5efdf]"
          >
            <X size={18} />
          </button>
        </div>

        {/* Corpo */}
        <div data-lenis-prevent className="flex-1 overflow-y-auto px-5 py-4">
          <div className={labelClass}>
            <span>Nome do item *</span>
            <EditableText
              label="Nome do item"
              value={name}
              onChange={setName}
              placeholder="Ex.: Espada Longa, Poção de Cura 2d4+2…"
              maxLength={120}
              className={inputClass}
            />
          </div>

          <div className={`mt-3 ${labelClass}`}>
            <span>Descrição</span>
            <EditableText
              label="Descrição do item"
              multiline
              value={descricao}
              onChange={setDescricao}
              placeholder="Aparência, história, propriedades especiais…"
              maxLength={500}
              className="w-full resize-none rounded-lg border border-[#4a3d2a]/60 bg-[#0f0d0a]/60 px-3 py-2 text-xs text-[#f1e7d2] outline-none placeholder:text-[#6b5a3e]/60 focus:border-[var(--theme-accent)]/60"
            />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className={labelClass}>
              <span>Categoria</span>
              <EditableSelect
                label="Categoria do item"
                value={categoria}
                onChange={setCategoria}
                options={CATEGORIAS_ITEM}
                className={inputClass}
              />
            </div>
            <div className={labelClass}>
              <span>Raridade</span>
              <EditableSelect
                label="Raridade do item"
                value={raridade}
                onChange={setRaridade}
                options={RARIDADES.map((entry) => ({ value: entry.id, label: entry.label }))}
                className={inputClass}
              />
            </div>
          </div>
          <p className="mt-1.5">
            <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${rarity.color}`}>
              {rarity.label}
            </span>
          </p>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className={labelClass}>
              <span>Quantidade</span>
              <EditableNumber
                label="Quantidade"
                min={0}
                max={9999}
                value={qty}
                onChange={setQty}
                className={inputClass}
              />
            </div>
            <div className={labelClass}>
              <span>Peso por unidade</span>
              <EditableFieldModal
                type="number"
                decimal
                label="Peso por unidade"
                min={0}
                max={9999}
                value={weight}
                onChange={setWeight}
                className={inputClass}
              />
            </div>
          </div>

          <div className="mt-3 grid grid-cols-5 gap-3">
            <div className={`col-span-3 ${labelClass}`}>
              <span>Preço (opcional)</span>
              <EditableNumber
                label="Preço do item"
                min={0}
                max={99999999}
                value={preco}
                onChange={setPreco}
                allowEmpty
                placeholder="—"
                className={inputClass}
              />
            </div>
            <div className={`col-span-2 ${labelClass}`}>
              <span>Moeda</span>
              <EditableSelect
                label="Moeda do item"
                value={moeda}
                onChange={setMoeda}
                options={MOEDAS.map((entry) => ({ value: entry.id, label: entry.label }))}
                className={inputClass}
              />
            </div>
          </div>

          <div className={`mt-3 ${labelClass}`}>
            <span>Perfil de uso (opcional)</span>
            <EditableSelect
              label="Perfil de uso do item"
              value={kind}
              onChange={setKind}
              options={[
                { value: "", label: "Sem perfil — item comum" },
                ...USE_KINDS.map((option) => ({ value: option.id, label: option.label })),
              ]}
              className={inputClass}
            />
          </div>

          {isWeapon && (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className={labelClass}>
                <span>Durabilidade</span>
                <EditableNumber
                  label="Durabilidade"
                  min={0}
                  max={999}
                  value={durability}
                  onChange={setDurability}
                  allowEmpty
                  placeholder="∞"
                  className={inputClass}
                />
              </div>
              <div className={labelClass}>
                <span>Durabilidade máx.</span>
                <EditableNumber
                  label="Durabilidade máxima"
                  min={1}
                  max={999}
                  value={durabilityMax}
                  onChange={setDurabilityMax}
                  allowEmpty
                  placeholder="—"
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {usesCharges && (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className={labelClass}>
                <span>Cargas</span>
                <EditableNumber
                  label="Cargas atuais"
                  min={0}
                  max={999}
                  value={charges}
                  onChange={setCharges}
                  allowEmpty
                  placeholder={kind === "consumable" ? "usa qtd." : "∞"}
                  className={inputClass}
                />
              </div>
              <div className={labelClass}>
                <span>Cargas máx.</span>
                <EditableNumber
                  label="Cargas máximas"
                  min={1}
                  max={999}
                  value={chargesMax}
                  onChange={setChargesMax}
                  allowEmpty
                  placeholder="—"
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {kind === "consumable" && (
            <>
              <div className={`mt-3 ${labelClass}`}>
                <span>Efeito ao usar</span>
                <EditableText
                  label="Efeito ao usar"
                  value={efeito}
                  onChange={setEfeito}
                  placeholder="Ex.: Pés Leves, Pele de Pedra…"
                  maxLength={120}
                  className={inputClass}
                />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className={labelClass}>
                  <span>Duração</span>
                  <EditableNumber
                    label="Duração"
                    min={0}
                    max={999}
                    value={duracao}
                    onChange={setDuracao}
                    allowEmpty
                    placeholder="—"
                    className={inputClass}
                  />
                </div>
                <div className={labelClass}>
                  <span>Unidade</span>
                  <EditableSelect
                    label="Unidade de duração"
                    value={unidade}
                    onChange={setUnidade}
                    options={[
                      { value: "rodadas", label: "Rodadas" },
                      { value: "minutos", label: "Minutos" },
                    ]}
                    className={inputClass}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Rodapé */}
        <div className="flex items-center justify-end gap-2 border-t border-white/10 bg-white/[0.02] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground transition hover:border-white/20 hover:text-foreground active:scale-95"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-[var(--theme-accent)]/50 bg-[var(--theme-accent)]/15 px-4 text-xs font-bold uppercase tracking-wider text-[var(--theme-accent)] transition hover:bg-[var(--theme-accent)]/25 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus size={14} />
            Cadastrar Item
          </button>
        </div>
      </form>
    </div>
  );
}
