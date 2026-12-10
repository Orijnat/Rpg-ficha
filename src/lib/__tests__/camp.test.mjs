import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isSupplyItem,
  findSupplyItems,
  consumeSupplyItem,
  clearEffectsOnRest,
  getRepairableItems,
  repairInventoryItem,
  repairAllInventoryItems,
  normalizeCampChecklist,
  parseLegacyRoomNotesToChecklist,
} from "../camp.js";

describe("camp.js — suprimentos/rações", () => {
  it("identifica rações e suprimentos com quantidade > 0", () => {
    const inv = [
      { id: "1", name: "Ração de viagem", qty: 3 },
      { id: "2", name: "Cantil de água", qty: 0 },
      { id: "3", name: "Espada longa", qty: 1 },
      { id: "4", name: "Carne seca", qty: 2, categoria: "suprimento" },
    ];
    assert.equal(isSupplyItem(inv[0]), true);
    assert.equal(isSupplyItem(inv[1]), false);
    assert.equal(isSupplyItem(inv[2]), false);
    assert.equal(isSupplyItem(inv[3]), true);
    assert.deepEqual(findSupplyItems(inv).map((i) => i.id), ["1", "4"]);
  });

  it("consome 1 unidade de suprimento e marca esgotado ao zerar", () => {
    const inv = [{ id: "1", name: "Ração de viagem", qty: 1 }];
    const res = consumeSupplyItem(inv, "1");
    assert.equal(res.ok, true);
    assert.equal(res.remainingQty, 0);
    assert.equal(res.inventory[0].qty, 0);
    assert.equal(res.inventory[0].esgotado, true);
    assert.equal(inv[0].qty, 1, "não muta o array original");
  });

  it("falha ao consumir item inexistente ou zerado", () => {
    const inv = [{ id: "1", name: "Ração", qty: 0 }];
    assert.equal(consumeSupplyItem(inv, "1").ok, false);
    assert.equal(consumeSupplyItem(inv, "999").ok, false);
  });
});

describe("camp.js — limpeza de efeitos ao descansar", () => {
  const effects = [
    { id: "a", nome: "Fúria", remaining: 3, unidade: "rodadas" },
    { id: "b", nome: "Elixir curto", remaining: 30, unidade: "minutos" },
    { id: "c", nome: "Bênção prolongada", remaining: 120, unidade: "minutos" },
  ];

  it("descanso curto expira rodadas e minutos <= 60, reduzindo minutos maiores", () => {
    const res = clearEffectsOnRest(effects, "short");
    assert.deepEqual(res.cleared.map((e) => e.id), ["a", "b"]);
    assert.deepEqual(res.activeEffects, [{ id: "c", nome: "Bênção prolongada", remaining: 60, unidade: "minutos" }]);
  });

  it("descanso longo limpa todos os efeitos temporários", () => {
    const res = clearEffectsOnRest(effects, "long");
    assert.equal(res.cleared.length, 3);
    assert.equal(res.activeEffects.length, 0);
  });
});

describe("camp.js — reparo de equipamentos", () => {
  const inv = [
    { id: "w1", name: "Espada", use: { kind: "melee", durability: 2, durabilityMax: 10 } },
    { id: "w2", name: "Arco", use: { kind: "ranged", durability: 8, durabilityMax: 8 } },
    { id: "w3", name: "Machado quebrado", use: { kind: "melee", durability: 0, durabilityMax: 6 } },
    { id: "p1", name: "Poção", use: { kind: "consumable" } },
  ];

  it("lista apenas itens com durabilidade abaixo do máximo", () => {
    assert.deepEqual(getRepairableItems(inv).map((i) => i.id), ["w1", "w3"]);
  });

  it("repara um item até o máximo sem mutar o original", () => {
    const res = repairInventoryItem(inv, "w3");
    assert.equal(res.ok, true);
    assert.equal(res.before, 0);
    assert.equal(res.after, 6);
    assert.equal(res.inventory.find((i) => i.id === "w3").use.durability, 6);
    assert.equal(inv[2].use.durability, 0);
  });

  it("repara todos os equipamentos desgastados", () => {
    const res = repairAllInventoryItems(inv);
    assert.equal(res.ok, true);
    assert.equal(res.repairedCount, 2);
    assert.equal(getRepairableItems(res.inventory).length, 0);
  });
});

describe("camp.js — checklist e notas legadas", () => {
  it("normaliza checklist descartando textos vazios", () => {
    const list = normalizeCampChecklist([
      { id: "1", text: "  Comprar flechas  ", done: true },
      { id: "2", text: "   ", done: false },
    ]);
    assert.deepEqual(list, [{ id: "1", text: "Comprar flechas", done: true }]);
  });

  it("converte linhas de roomNotes legado em itens de checklist", () => {
    const legacy = "- Carta do barão\n* Chaves do porão\n\n  Poção reserva";
    const items = parseLegacyRoomNotesToChecklist(legacy, (i) => `id-${i}`);
    assert.deepEqual(items, [
      { id: "id-0", text: "Carta do barão", done: false },
      { id: "id-1", text: "Chaves do porão", done: false },
      { id: "id-2", text: "Poção reserva", done: false },
    ]);
  });
});
