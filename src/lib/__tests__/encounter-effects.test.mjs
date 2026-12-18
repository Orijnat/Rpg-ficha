import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  expireEncounterEffectsAtTurnEnd,
  expireEncounterEffectsByTime,
} from "../encounterEffects.mjs";

describe("encounterEffects — duração por turnos do alvo", () => {
  it("não consome efeito no turno em que foi aplicado; expira ao fim do próximo turno do alvo", () => {
    const combatants = [{
      id: "hero-1",
      name: "Arin",
      timedEffects: [{
        id: "effect-1",
        name: "Atordoado",
        durationType: "turns",
        remainingTurns: 1,
        appliedAtTurnSequence: 4,
      }],
    }];

    const sameTurn = expireEncounterEffectsAtTurnEnd(combatants, "hero-1", 4, 1000);
    assert.equal(sameTurn.expired.length, 0);
    assert.equal(sameTurn.combatants[0].timedEffects[0].remainingTurns, 1);

    const nextTurn = expireEncounterEffectsAtTurnEnd(combatants, "hero-1", 5, 1000);
    assert.deepEqual(nextTurn.expired.map((effect) => effect.effectName), ["Atordoado"]);
    assert.deepEqual(nextTurn.combatants[0].timedEffects, []);
    assert.equal(combatants[0].timedEffects.length, 1, "não muta os dados originais");
  });

  it("reduz o contador apenas no turno do combatente afetado", () => {
    const combatants = [{
      id: "hero-1",
      name: "Arin",
      timedEffects: [{
        id: "effect-1",
        name: "Abençoado",
        durationType: "turns",
        remainingTurns: 2,
        appliedAtTurnSequence: 1,
      }],
    }];

    const otherTurn = expireEncounterEffectsAtTurnEnd(combatants, "npc-1", 2, 1000);
    assert.equal(otherTurn.combatants[0].timedEffects[0].remainingTurns, 2);

    const targetTurn = expireEncounterEffectsAtTurnEnd(combatants, "hero-1", 2, 1000);
    assert.equal(targetTurn.combatants[0].timedEffects[0].remainingTurns, 1);
    assert.deepEqual(targetTurn.expired, []);
  });
});

describe("encounterEffects — duração por tempo real", () => {
  it("remove somente efeitos cujo horário de expiração já passou", () => {
    const combatants = [{
      id: "hero-1",
      name: "Arin",
      timedEffects: [
        { id: "expired", name: "Veneno", durationType: "time", expiresAt: "2026-12-18T10:00:00.000Z" },
        { id: "active", name: "Escudo", durationType: "time", expiresAt: "2026-12-18T10:02:00.000Z" },
        { id: "invalid", name: "Efeito legado", durationType: "time", expiresAt: "invalid" },
        { id: "legacy", name: "Fúria", durationType: "turns", remainingTurns: 2, appliedAtTurnSequence: 0 },
      ],
    }];
    const now = Date.parse("2026-12-18T10:01:00.000Z");

    const result = expireEncounterEffectsByTime(combatants, now);

    assert.deepEqual(result.expired.map((effect) => effect.effectName), ["Veneno"]);
    assert.deepEqual(
      result.combatants[0].timedEffects.map((effect) => effect.id),
      ["active", "invalid", "legacy"]
    );
    assert.equal(combatants[0].timedEffects.length, 4, "não muta os dados originais");
  });

  it("não altera o array quando nenhum efeito expirou", () => {
    const combatants = [{ id: "hero-1", timedEffects: [] }];
    const result = expireEncounterEffectsByTime(combatants, 1000);

    assert.equal(result.combatants, combatants);
    assert.deepEqual(result.expired, []);
  });
});
