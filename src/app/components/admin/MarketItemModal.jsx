"use client";

import { useEffect, useState } from "react";
import { Coins, Package, Sparkles, X } from "lucide-react";
import {
  CATEGORIAS_ITEM,
  MOEDAS,
  RARIDADES,
  REGIOES_CANONICAS,
  validateMarketItem,
} from "../../../lib/market";
import { EditableFieldModal, EditableNumber, EditableSelect, EditableText } from "../ui";

export default function MarketItemModal({
  isOpen,
  initialItem = null,
  availableRegions = REGIOES_CANONICAS,
  availableVendors = [],
  onSave,
  onClose,
}) {
  const [formData, setFormData] = useState({
    nome: "",
    regiao: availableRegions[0] || "Capital Valíria & Terras da Coroa",
    vendedor: availableVendors[0]?.nome || "",
    tipo: CATEGORIAS_ITEM[0] || "Armas",
    quantidade: 1,
    preco: 10,
    moeda: "ouro",
    peso: 1.0,
    raridade: "Comum",
    descricao: "",
    requisitos: "",
  });

  const [isCustomRegion, setIsCustomRegion] = useState(false);
  const [customRegion, setCustomRegion] = useState("");
  const [isCustomVendor, setIsCustomVendor] = useState(false);
  const [customVendor, setCustomVendor] = useState("");
  const [errors, setErrors] = useState([]);

  useEffect(() => {
    if (initialItem) {
      setFormData({
        id: initialItem.id,
        nome: initialItem.nome || "",
        regiao: initialItem.regiao || availableRegions[0] || "",
        vendedor: initialItem.vendedor || availableVendors[0]?.nome || "",
        tipo: initialItem.tipo || CATEGORIAS_ITEM[0],
        quantidade: initialItem.quantidade !== undefined ? initialItem.quantidade : 1,
        preco: initialItem.preco !== undefined ? initialItem.preco : 10,
        moeda: initialItem.moeda || "ouro",
        peso: initialItem.peso !== undefined ? initialItem.peso : 1.0,
        raridade: initialItem.raridade || "Comum",
        descricao: initialItem.descricao || "",
        requisitos: initialItem.requisitos || "",
      });
      setIsCustomRegion(!availableRegions.includes(initialItem.regiao));
      setCustomRegion(!availableRegions.includes(initialItem.regiao) ? initialItem.regiao : "");
      const vendorNames = availableVendors.map((v) => v.nome || v);
      setIsCustomVendor(!vendorNames.includes(initialItem.vendedor));
      setCustomVendor(!vendorNames.includes(initialItem.vendedor) ? initialItem.vendedor : "");
    } else {
      setFormData({
        nome: "",
        regiao: availableRegions[0] || "Capital Valíria & Terras da Coroa",
        vendedor: availableVendors[0]?.nome || "",
        tipo: CATEGORIAS_ITEM[0] || "Armas",
        quantidade: 1,
        preco: 10,
        moeda: "ouro",
        peso: 1.0,
        raridade: "Comum",
        descricao: "",
        requisitos: "",
      });
      setIsCustomRegion(false);
      setCustomRegion("");
      setIsCustomVendor(false);
      setCustomVendor("");
    }
    setErrors([]);
  }, [initialItem, isOpen, availableRegions, availableVendors]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();

    const finalRegion = isCustomRegion ? customRegion.trim() : formData.regiao;
    const finalVendor = isCustomVendor ? customVendor.trim() : formData.vendedor;

    const payload = {
      ...formData,
      regiao: finalRegion,
      vendedor: finalVendor,
      quantidade: Number(formData.quantidade) || 0,
      preco: Number(formData.preco) || 0,
      peso: Number(Number(formData.peso || 0).toFixed(2)),
    };

    const validation = validateMarketItem(payload);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    onSave(payload);
  };

  return (
    <div data-lenis-prevent className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md overflow-y-auto">
      <div className="relative my-8 w-full max-w-2xl rounded-2xl border border-[var(--theme-accent)]/55 ring-1 ring-inset ring-[var(--theme-accent)]/20 bg-[#0f1118] p-6 shadow-2xl shadow-black/80">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-white/10 hover:text-foreground"
        >
          <X size={18} />
        </button>

        <div className="flex items-center gap-3 border-b border-border/80 pb-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/50 bg-primary/20 text-primary">
            <Package size={22} />
          </div>
          <div>
            <h3 className="font-serif text-lg font-black uppercase tracking-wider text-foreground">
              {initialItem ? "Editar Item de Mercado" : "Novo Item de Mercado"}
            </h3>
            <span className="text-[11px] font-bold uppercase tracking-widest text-primary">
              Comércio & Entrepostos do Mundo
            </span>
          </div>
        </div>

        {errors.length > 0 && (
          <div className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive-foreground space-y-1">
            {errors.map((err, i) => (
              <p key={i}>• {err}</p>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Nome e Raridade */}
          <div className="grid gap-3 sm:grid-cols-[1.5fr_1fr]">
            <div className="block text-xs font-semibold text-muted-foreground">
              <span>Nome do Item *</span>
              <EditableText
                label="Nome do item"
                value={formData.nome}
                onChange={(value) => setFormData({ ...formData, nome: value })}
                placeholder="Ex: Espada de Aço Valiriano"
                className="mt-1 min-h-10 w-full rounded-lg border border-border bg-input-background px-3 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="block text-xs font-semibold text-muted-foreground">
              <span>Raridade</span>
              <EditableSelect
                label="Raridade do item"
                value={formData.raridade}
                onChange={(value) => setFormData({ ...formData, raridade: value })}
                options={RARIDADES.map((rar) => ({ value: rar.id, label: rar.label }))}
                className="mt-1 min-h-10 w-full rounded-lg border border-border bg-input-background px-3 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Região do Mundo */}
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground mb-1">
              <span>Região do Mundo *</span>
              <button
                type="button"
                onClick={() => setIsCustomRegion(!isCustomRegion)}
                className="text-[11px] text-primary hover:underline"
              >
                {isCustomRegion ? "Selecionar Região Existente" : "+ Nova Região Customizada"}
              </button>
            </div>
            {isCustomRegion ? (
              <EditableFieldModal
                type="text"
                label="Nova região"
                value={customRegion}
                onChange={setCustomRegion}
                placeholder="Digite o nome da nova região..."
                className="min-h-10 w-full rounded-lg border border-primary/50 bg-input-background px-3 text-sm text-foreground outline-none focus:border-primary"
              />
            ) : (
              <EditableSelect
                label="Região do mundo"
                value={formData.regiao}
                onChange={(value) => setFormData({ ...formData, regiao: value })}
                options={availableRegions}
                className="min-h-10 w-full rounded-lg border border-border bg-input-background px-3 text-sm text-foreground outline-none focus:border-primary"
              />
            )}
          </div>

          {/* Vendedor e Categoria */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground mb-1">
                <span>Vendedor / Mercador *</span>
                <button
                  type="button"
                  onClick={() => setIsCustomVendor(!isCustomVendor)}
                  className="text-[11px] text-primary hover:underline"
                >
                  {isCustomVendor ? "Selecionar Vendedor" : "+ Novo Vendedor"}
                </button>
              </div>
              {isCustomVendor ? (
                <EditableFieldModal
                  type="text"
                  label="Novo vendedor ou mercador"
                  value={customVendor}
                  onChange={setCustomVendor}
                  placeholder="Nome do mercador ou tenda..."
                  className="min-h-10 w-full rounded-lg border border-primary/50 bg-input-background px-3 text-sm text-foreground outline-none focus:border-primary"
                />
              ) : (
                <EditableSelect
                  label="Vendedor ou mercador"
                  value={formData.vendedor}
                  onChange={(value) => setFormData({ ...formData, vendedor: value })}
                  options={availableVendors.map((vendor) => {
                    const name = typeof vendor === "string" ? vendor : vendor.nome;
                    const title = typeof vendor === "object" && vendor.titulo ? ` (${vendor.titulo})` : "";
                    return { value: name, label: `${name}${title}` };
                  })}
                  className="min-h-10 w-full rounded-lg border border-border bg-input-background px-3 text-sm text-foreground outline-none focus:border-primary"
                />
              )}
            </div>

            <div className="block text-xs font-semibold text-muted-foreground">
              <span>Categoria / Tipo de Item *</span>
              <EditableSelect
                label="Categoria do item"
                value={formData.tipo}
                onChange={(value) => setFormData({ ...formData, tipo: value })}
                options={CATEGORIAS_ITEM}
                className="mt-1 min-h-10 w-full rounded-lg border border-border bg-input-background px-3 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Estoque, Preço, Moeda e Peso */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="block text-xs font-semibold text-muted-foreground">
              <span>Quantidade (Estoque)</span>
              <EditableNumber
                label="Quantidade em estoque"
                min={0}
                value={formData.quantidade}
                onChange={(value) => setFormData({ ...formData, quantidade: value })}
                className="mt-1 min-h-10 w-full rounded-lg border border-border bg-input-background px-3 text-center text-sm font-bold text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="block text-xs font-semibold text-muted-foreground">
              <span>Preço</span>
              <EditableFieldModal
                type="number"
                decimal
                label="Preço do item"
                min={0}
                value={formData.preco}
                onChange={(value) => setFormData({ ...formData, preco: value })}
                className="mt-1 min-h-10 w-full rounded-lg border border-border bg-input-background px-3 text-center text-sm font-bold text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="block text-xs font-semibold text-muted-foreground">
              <span>Moeda</span>
              <EditableSelect
                label="Moeda do item"
                value={formData.moeda}
                onChange={(value) => setFormData({ ...formData, moeda: value })}
                options={MOEDAS.map((coin) => ({ value: coin.id, label: coin.label }))}
                className="mt-1 min-h-10 w-full rounded-lg border border-border bg-input-background px-2 text-xs font-semibold text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="block text-xs font-semibold text-muted-foreground">
              <span>Peso (kg)</span>
              <EditableFieldModal
                type="number"
                decimal
                label="Peso do item"
                min={0}
                value={formData.peso}
                onChange={(value) => setFormData({ ...formData, peso: value })}
                className="mt-1 min-h-10 w-full rounded-lg border border-border bg-input-background px-3 text-center text-sm font-bold text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Requisitos */}
          <div className="block text-xs font-semibold text-muted-foreground">
            <span>Requisitos de Uso (opcional)</span>
            <EditableText
              label="Requisitos de uso"
              value={formData.requisitos}
              onChange={(value) => setFormData({ ...formData, requisitos: value })}
              placeholder="Ex: FOR 13, Treinado em Armas Marciais, Mago..."
              className="mt-1 min-h-10 w-full rounded-lg border border-border bg-input-background px-3 text-sm text-foreground outline-none focus:border-primary"
            />
          </div>

          {/* Descrição e Efeitos */}
          <div className="block text-xs font-semibold text-muted-foreground">
            <span>Descrição, Dano, Defesa ou Efeito Tático</span>
            <EditableText
              label="Descrição e efeito do item"
              multiline
              value={formData.descricao}
              onChange={(value) => setFormData({ ...formData, descricao: value })}
              placeholder="Ex: Dano 1d8 cortante. Versátil (1d10). Causa +1d4 de dano de fogo..."
              className="mt-1 w-full rounded-lg border border-border bg-input-background p-3 text-sm text-foreground outline-none focus:border-primary resize-y"
            />
          </div>

          {/* Botões de Ação */}
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-3 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-lg border border-border bg-secondary px-4 py-2 text-xs font-bold uppercase tracking-wider text-secondary-foreground transition hover:border-primary/50 active:scale-95"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-11 rounded-lg border-2 border-primary/50 bg-primary px-5 py-2 text-xs font-black uppercase tracking-wider text-primary-foreground shadow-lg shadow-primary/30 transition hover:brightness-110 active:scale-95"
            >
              {initialItem ? "Salvar Alterações" : "Cadastrar no Mercado"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
