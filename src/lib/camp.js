/**
 * Regras puras do módulo Acampamento & Downtime (/quarto):
 * - Detecção e consumo de suprimentos/rações no descanso
 * - Limpeza de efeitos temporários ao descansar
 * - Reparo de durabilidade de equipamentos desgastados
 * - Normalização e conversão de notas legadas para checklist de missão
 */

const SUPPLY_KEYWORDS = [
  "ração",
  "racao",
  "rações",
  "racoes",
  "suprimento",
  "suprimentos",
  "provisão",
  "provisao",
  "provisões",
  "provisoes",
  "comida",
  "alimento",
  "cantil",
  "kit de acampamento",
  "lenha",
];

function cloneInventory(inventory = []) {
  return (Array.isArray(inventory) ? inventory : []).map((entry) => ({
    ...entry,
    ...(entry?.use ? { use: { ...entry.use } } : {}),
  }));
}

/** Verifica se o item da mochila conta como suprimento/ração utilizável no acampamento. */
export function isSupplyItem(item) {
  if (!item || typeof item !== "object") return false;
  const qty = Number(item.qty ?? item.quantidade ?? 0);
  if (!Number.isFinite(qty) || qty <= 0) return false;
  const name = String(item.name ?? "").toLowerCase();
  const category = String(item.categoria ?? "").toLowerCase();
  return (
    SUPPLY_KEYWORDS.some((kw) => name.includes(kw)) ||
    category === "suprimento" ||
    category === "provisao" ||
    category === "provisão"
  );
}

/** Lista suprimentos disponíveis com quantidade > 0. */
export function findSupplyItems(inventory = []) {
  return (Array.isArray(inventory) ? inventory : []).filter(isSupplyItem);
}

/** Consome 1 unidade de um suprimento/ração do inventário. */
export function consumeSupplyItem(inventory = [], itemId) {
  if (!itemId) {
    return { ok: false, inventory: Array.isArray(inventory) ? inventory : [], itemName: null, remainingQty: 0 };
  }
  const inv = cloneInventory(inventory);
  const index = inv.findIndex((item) => item.id === itemId);
  if (index === -1) {
    return { ok: false, inventory: Array.isArray(inventory) ? inventory : [], itemName: null, remainingQty: 0 };
  }
  const target = inv[index];
  const currentQty = Math.max(0, Number(target.qty ?? target.quantidade ?? 0));
  if (currentQty <= 0) {
    return { ok: false, inventory: Array.isArray(inventory) ? inventory : [], itemName: target.name ?? null, remainingQty: 0 };
  }
  const remainingQty = Math.max(0, currentQty - 1);
  inv[index] = {
    ...target,
    qty: remainingQty,
    quantidade: remainingQty,
    esgotado: remainingQty === 0,
    depleted: remainingQty === 0,
  };
  return {
    ok: true,
    inventory: inv,
    itemName: target.name || "Suprimento",
    remainingQty,
  };
}

/**
 * Resolve quais efeitos temporários expiram durante um descanso:
 * - Descanso curto (1h): encerra efeitos de "rodadas" e efeitos em "minutos" com duração <= 60.
 * - Descanso longo (8h): encerra todos os efeitos temporários de "rodadas" e "minutos".
 */
export function clearEffectsOnRest(activeEffects = [], restType = "long") {
  const list = Array.isArray(activeEffects) ? activeEffects : [];
  const cleared = [];
  const remaining = [];

  for (const effect of list) {
    if (!effect || typeof effect !== "object") continue;
    if (restType === "long") {
      cleared.push(effect);
      continue;
    }
    const unit = effect.unidade === "minutos" ? "minutos" : "rodadas";
    const dur = Number(effect.remaining ?? 0);
    if (unit === "rodadas" || dur <= 60) {
      cleared.push(effect);
    } else {
      remaining.push({ ...effect, remaining: dur - 60 });
    }
  }

  return { activeEffects: remaining, cleared };
}

/** Retorna itens do inventário que possuem durabilidade abaixo do máximo. */
export function getRepairableItems(inventory = []) {
  return (Array.isArray(inventory) ? inventory : []).filter((item) => {
    const dur = Number(item?.use?.durability);
    const max = Number(item?.use?.durabilityMax);
    return Number.isFinite(dur) && Number.isFinite(max) && max > 0 && dur < max;
  });
}

/** Restaura a durabilidade de um item específico (padrão: até durabilityMax). */
export function repairInventoryItem(inventory = [], itemId, amount = null) {
  const inv = cloneInventory(inventory);
  const index = inv.findIndex((item) => item.id === itemId);
  if (index === -1) {
    return { ok: false, inventory: Array.isArray(inventory) ? inventory : [], itemName: null, before: 0, after: 0, max: 0 };
  }
  const target = inv[index];
  const dur = Number(target?.use?.durability);
  const max = Number(target?.use?.durabilityMax);
  if (!Number.isFinite(dur) || !Number.isFinite(max) || max <= 0 || dur >= max) {
    return { ok: false, inventory: Array.isArray(inventory) ? inventory : [], itemName: target.name ?? null, before: dur || 0, after: dur || 0, max: max || 0 };
  }
  const next = amount == null || !Number.isFinite(Number(amount))
    ? max
    : Math.min(max, Math.max(dur, dur + Math.max(1, Math.floor(Number(amount)))));

  inv[index] = {
    ...target,
    use: {
      ...target.use,
      durability: next,
    },
  };

  return {
    ok: true,
    inventory: inv,
    itemName: target.name || "Equipamento",
    before: dur,
    after: next,
    max,
  };
}

/** Restaura todos os equipamentos desgastados do inventário até a durabilidade máxima. */
export function repairAllInventoryItems(inventory = []) {
  const inv = cloneInventory(inventory);
  let repairedCount = 0;

  for (let i = 0; i < inv.length; i += 1) {
    const item = inv[i];
    const dur = Number(item?.use?.durability);
    const max = Number(item?.use?.durabilityMax);
    if (Number.isFinite(dur) && Number.isFinite(max) && max > 0 && dur < max) {
      inv[i] = {
        ...item,
        use: {
          ...item.use,
          durability: max,
        },
      };
      repairedCount += 1;
    }
  }

  return { ok: repairedCount > 0, inventory: inv, repairedCount };
}

/** Normaliza itens do checklist de preparação da missão. */
export function normalizeCampChecklist(list = []) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((entry) => entry && typeof entry === "object")
    .map((entry, idx) => ({
      id: typeof entry.id === "string" && entry.id.trim() ? entry.id : `camp-${idx + 1}`,
      text: String(entry.text ?? "").trim(),
      done: Boolean(entry.done),
    }))
    .filter((entry) => entry.text.length > 0);
}

/** Converte texto legado de roomNotes em itens de checklist, ignorando linhas vazias. */
export function parseLegacyRoomNotesToChecklist(roomNotes = "", makeId = (i) => `legacy-${Date.now()}-${i}`) {
  const lines = String(roomNotes ?? "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s\-*•\[\]xX]+/, "").trim())
    .filter(Boolean);

  return lines.map((text, idx) => ({
    id: makeId(idx),
    text: text.slice(0, 160),
    done: false,
  }));
}
