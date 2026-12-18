"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Dices, HeartPulse, History, Play, Plus, Swords, Timer, Trophy, Users } from "lucide-react";
import { Card, SectionHeader } from "../../components/ui";
import ConfirmDialog from "../../components/admin/ConfirmDialog";
import { BattleLogEntryRow } from "../../components/batalha/BattleLogPanel";
import CreateEncounterModal from "../../components/admin/CreateEncounterModal";
import EncounterEffectModal from "../../components/admin/EncounterEffectModal";
import EncounterParticipantsModal from "../../components/admin/EncounterParticipantsModal";
import EndTurnModal from "../../components/admin/EndTurnModal";
import {
  createEncounter,
  deleteEncounter,
  fetchCharacterFromBackend,
  listBattleLog,
  listCampaigns,
  listCharacters,
  listEncounters,
  listNpcs,
  updateCharacterOnBackend,
  updateEncounter,
} from "../../../lib/api";
import { normalizeLegacyBattleLogEntry } from "../../../lib/battleLog";
import { CONDITIONS_LIST, advanceTurn, applyHealthChange } from "../../../lib/modifiers";
import {
  expireEncounterEffectsAtTurnEnd,
  expireEncounterEffectsByTime,
} from "../../../lib/encounterEffects.mjs";
import { rollDice } from "../../../lib/dice";
import { getEncounterXpReward } from "../../../lib/encounter";
import { EncounterXpPanel } from "../../components/admin/EncounterXpPanel";
import FinalizarEncounterModal from "../../components/admin/FinalizarEncounterModal";
import { useAuth } from "../../context/AuthContext";

const createEffectId = () =>
  globalThis.crypto?.randomUUID?.() || `effect-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const TURN_ACTION_LABELS = {
  ataque: "Ataque",
  magia_habilidade: "Magia / habilidade",
  movimento: "Movimento",
  defesa: "Defesa",
  interacao: "Interação",
  outro: "Outro",
};

function formatEffectTimeRemaining(expiresAt, now) {
  const parsedExpiry = Date.parse(expiresAt);
  if (!Number.isFinite(parsedExpiry)) return "duração inválida";
  const remainingSeconds = Math.ceil((parsedExpiry - now) / 1000);
  if (remainingSeconds <= 0) return "expirado";
  if (remainingSeconds >= 3600) {
    const hours = Math.floor(remainingSeconds / 3600);
    const minutes = Math.floor((remainingSeconds % 3600) / 60);
    return minutes ? `${hours}h ${minutes}min` : `${hours}h`;
  }
  if (remainingSeconds >= 60) {
    return `${Math.floor(remainingSeconds / 60)}min ${remainingSeconds % 60}s`;
  }
  return `${remainingSeconds}s`;
}

export default function AdminEncontrosPage() {
  const { token, isMaster } = useAuth();

  const [campaigns, setCampaigns] = useState([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState("");
  const [encounters, setEncounters] = useState([]);
  const [heroes, setHeroes] = useState([]);
  const [npcs, setNpcs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [turnModalOpen, setTurnModalOpen] = useState(false);
  const [conditionToApply, setConditionToApply] = useState(null);
  const realtimeExpirationRef = useRef(false);

  // Criação
  const [isCreating, setIsCreating] = useState(false);

  // Encontro ativo sendo conduzido
  const [activeEncounter, setActiveEncounter] = useState(null);

  // Exclusão
  const [encounterToDelete, setEncounterToDelete] = useState(null);

  const [openConditionPickerId, setOpenConditionPickerId] = useState(null);
  const [distributing, setDistributing] = useState(false);
  const [confirmDistribute, setConfirmDistribute] = useState(false);
  const [finalizeOpen, setFinalizeOpen] = useState(false);
  const [participantsOpen, setParticipantsOpen] = useState(false);

  // Log persistente da batalha: entradas marcadas pelo encontro a que pertencem,
  // para nunca renderizar eventos do encontro anterior enquanto a carga está em curso
  const [battleLogState, setBattleLogState] = useState({ encounterId: null, entradas: null });

  const fetchBattleLog = useCallback(async (campId, encounterId, { silent = false } = {}) => {
    if (!campId || !encounterId) return;
    try {
      const data = await listBattleLog(campId, { encontroId: encounterId, limit: 200 }, token);
      setBattleLogState({ encounterId, entradas: Array.isArray(data?.entradas) ? data.entradas : [] });
    } catch (err) {
      if (!silent) {
        console.warn("Log de batalha indisponível, usando histórico legado:", err?.message || err);
        setBattleLogState({ encounterId, entradas: null }); // null = servidor indisponível → fallback legado
      }
    }
  }, [token]);

  useEffect(() => {
    if (!isMaster) return;
    listCampaigns(token)
      .then((camps) => {
        setCampaigns(camps || []);
        if (camps && camps.length > 0) {
          setSelectedCampaignId(camps[0].id);
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));

    listCharacters(token).then((data) => setHeroes(data || [])).catch(() => {});
    listNpcs({}, token).then((data) => setNpcs(data || [])).catch(() => {});
  }, [isMaster, token]);

  const loadEncounters = async (campId) => {
    if (!campId) return;
    try {
      const data = await listEncounters(campId, token);
      const list = Array.isArray(data) ? data : [];
      setEncounters(list);
      const active = list.find((e) => e.ativo) || list[0] || null;
      setActiveEncounter(active);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (selectedCampaignId) {
      loadEncounters(selectedCampaignId);
    }
  }, [selectedCampaignId]);

  // Polling leve do log da batalha enquanto o encontro está aberto
  useEffect(() => {
    if (!selectedCampaignId || !activeEncounter?.id) return undefined;
    fetchBattleLog(selectedCampaignId, activeEncounter.id);
    const id = window.setInterval(
      () => fetchBattleLog(selectedCampaignId, activeEncounter.id, { silent: true }),
      5000
    );
    return () => window.clearInterval(id);
  }, [fetchBattleLog, selectedCampaignId, activeEncounter?.id]);

  const handleCreateEncounter = async (payload) => {
    const nome = String(payload?.nome || "").trim();
    if (!nome) return { ok: false, message: "O nome do encontro é obrigatório." };
    if (!selectedCampaignId) {
      return { ok: false, message: "Selecione ou crie uma campanha antes de forjar o encontro." };
    }
    try {
      const created = await createEncounter(
        selectedCampaignId,
        {
          nome,
          tipo: payload?.tipo || "combate",
          ativo: true,
          recursos: { xp: Number(payload?.xp) || 0, tesouro: String(payload?.tesouro || "").trim() },
        },
        token
      );
      setSuccessMsg("Encontro forjado com sucesso.");
      loadEncounters(selectedCampaignId);
      setActiveEncounter(created);
      return { ok: true, created };
    } catch (err) {
      return { ok: false, message: err?.message || "Falha ao forjar o encontro." };
    }
  };

  const syncEncounterUpdate = useCallback(async (patch, logMsg = null, logTipo = "sistema") => {
    if (!activeEncounter) return null;
    try {
      const updated = await updateEncounter(
        activeEncounter.id,
        {
          ...patch,
          novoEventoLog: logMsg,
          tipoEventoLog: logTipo,
        },
        token
      );
      setActiveEncounter(updated);
      setEncounters((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
      fetchBattleLog(selectedCampaignId, updated.id, { silent: true });
      return updated;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }, [activeEncounter, fetchBattleLog, selectedCampaignId, token]);

  const activeCombatants = activeEncounter?.dadosExtras?.iniciativa || [];
  const hasRealtimeEffects = activeCombatants.some((combatant) =>
    Array.isArray(combatant?.timedEffects)
    && combatant.timedEffects.some(
      (effect) => effect?.durationType === "time" && Number.isFinite(Date.parse(effect.expiresAt))
    )
  );

  useEffect(() => {
    if (!isMaster || !activeEncounter?.id || !hasRealtimeEffects) return undefined;

    const intervalId = window.setInterval(async () => {
      const now = Date.now();
      setClockNow(now);
      if (realtimeExpirationRef.current) return;

      const result = expireEncounterEffectsByTime(
        activeEncounter.dadosExtras?.iniciativa || [],
        now
      );
      if (!result.expired.length) return;

      realtimeExpirationRef.current = true;
      const expiredMessage = result.expired
        .map((effect) => `${effect.effectName} em ${effect.combatantName}`)
        .join(", ");
      try {
        const updated = await syncEncounterUpdate(
          {
            dadosExtras: {
              ...(activeEncounter.dadosExtras || {}),
              iniciativa: result.combatants,
            },
          },
          `Efeito(s) encerrado(s) automaticamente: ${expiredMessage}.`,
          "condicao"
        );
        if (updated) setSuccessMsg(`${expiredMessage} expirou e foi removido do encontro.`);
      } finally {
        realtimeExpirationRef.current = false;
      }
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [activeEncounter, hasRealtimeEffects, isMaster, syncEncounterUpdate]);

  const handleAddHeroToEncounter = async (char) => {
    const list = activeEncounter.dadosExtras?.iniciativa || [];
    const combatantId = `pc-${char.id}`;
    if (list.some((item) => item.id === combatantId)) return;

    const newList = [
      ...list,
      {
        id: combatantId,
        name: char.name,
        type: "Herói",
        hp: char.hp,
        hpMax: char.hpMax,
        initiative: 0,
        conditions: [],
      },
    ];

    await syncEncounterUpdate(
      { dadosExtras: { ...(activeEncounter.dadosExtras || {}), iniciativa: newList } },
      `Herói ${char.name} entrou no combate.`,
      "entrada"
    );
  };

  const handleAddNpcToEncounter = async (npc) => {
    const list = activeEncounter.dadosExtras?.iniciativa || [];
    const combatantId = `npc-${npc.id}-${list.length + 1}`;

    const newList = [
      ...list,
      {
        id: combatantId,
        name: npc.nome,
        type: "NPC",
        hp: npc.hp,
        hpMax: npc.hpMax,
        initiative: Number(npc.dadosExtras?.iniciativa || 0),
        conditions: [],
      },
    ];

    await syncEncounterUpdate(
      { dadosExtras: { ...(activeEncounter.dadosExtras || {}), iniciativa: newList } },
      `Ameaça ${npc.nome} posicionada no campo de batalha.`,
      "entrada"
    );
  };

  const handleAdjustHp = (combatantId, delta) => {
    const list = activeEncounter.dadosExtras?.iniciativa || [];
    const item = list.find((c) => c.id === combatantId);
    if (!item) return;

    const res = applyHealthChange(item.hp, item.hpMax || 10, delta);
    const updatedList = list.map((c) => (c.id === combatantId ? { ...c, hp: res.currentHp } : c));

    syncEncounterUpdate(
      { dadosExtras: { ...(activeEncounter.dadosExtras || {}), iniciativa: updatedList } },
      `${item.name} sofreu ${delta < 0 ? `${Math.abs(delta)} de dano` : `${delta} de cura`} (PV: ${res.currentHp}/${item.hpMax}).`,
      delta < 0 ? "dano" : "cura"
    );
  };

  const handleToggleCondition = (combatantId, condId) => {
    const list = activeEncounter.dadosExtras?.iniciativa || [];
    const item = list.find((c) => c.id === combatantId);
    if (!item) return;

    const conditions = Array.isArray(item.conditions) ? item.conditions : [];
    if (conditions.includes(condId)) {
      const updatedList = list.map((combatant) =>
        combatant.id === combatantId
          ? { ...combatant, conditions: conditions.filter((id) => id !== condId) }
          : combatant
      );
      syncEncounterUpdate(
        { dadosExtras: { ...(activeEncounter.dadosExtras || {}), iniciativa: updatedList } },
        `Removida condição ${condId} de ${item.name}.`,
        "condicao"
      );
      return;
    }

    const timedEffects = Array.isArray(item.timedEffects) ? item.timedEffects : [];
    const timedEffect = timedEffects.find((effect) => effect.conditionId === condId);
    if (timedEffect) {
      handleRemoveTimedEffect(combatantId, timedEffect.id);
      return;
    }

    const condition = CONDITIONS_LIST.find((entry) => entry.id === condId);
    if (condition) setConditionToApply({ combatantId, condition });
  };

  const handleRemoveTimedEffect = (combatantId, effectId) => {
    const list = activeEncounter?.dadosExtras?.iniciativa || [];
    const item = list.find((combatant) => combatant.id === combatantId);
    if (!item) return;

    const effects = Array.isArray(item.timedEffects) ? item.timedEffects : [];
    const effect = effects.find((entry) => entry.id === effectId);
    if (!effect) return;
    const updatedList = list.map((combatant) =>
      combatant.id === combatantId
        ? { ...combatant, timedEffects: effects.filter((entry) => entry.id !== effectId) }
        : combatant
    );

    syncEncounterUpdate(
      { dadosExtras: { ...(activeEncounter.dadosExtras || {}), iniciativa: updatedList } },
      `Removido efeito ${effect.name || effect.conditionId} de ${item.name}.`,
      "condicao"
    );
  };

  const handleApplyCondition = async ({ durationType, durationValue, timeUnit }) => {
    if (!conditionToApply || !activeEncounter) return false;
    const { combatantId, condition } = conditionToApply;
    const extras = activeEncounter.dadosExtras || {};
    const list = Array.isArray(extras.iniciativa) ? extras.iniciativa : [];
    const item = list.find((combatant) => combatant.id === combatantId);
    if (!item) {
      setError("O combatente não está mais neste encontro.");
      return false;
    }

    const conditions = Array.isArray(item.conditions) ? item.conditions : [];
    const timedEffects = Array.isArray(item.timedEffects) ? item.timedEffects : [];
    if (conditions.includes(condition.id) || timedEffects.some((effect) => effect.conditionId === condition.id)) {
      setError(`${condition.name} já está aplicada em ${item.name}.`);
      return false;
    }

    const now = Date.now();
    let updatedItem;
    let eventMessage;

    if (durationType === "permanent") {
      updatedItem = { ...item, conditions: [...conditions, condition.id] };
      eventMessage = `Aplicada condição ${condition.name} em ${item.name} sem duração.`;
    } else {
      const amount = Number(durationValue);
      if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1000000) {
        setError("A duração informada é inválida.");
        return false;
      }

      const effect = {
        id: createEffectId(),
        conditionId: condition.id,
        name: condition.name,
        durationType,
        appliedAt: new Date(now).toISOString(),
      };

      if (durationType === "turns") {
        const sequence = Number(extras.turnSequence);
        effect.remainingTurns = amount;
        effect.appliedAtTurnSequence = Number.isSafeInteger(sequence) && sequence >= 0 ? sequence : 0;
        eventMessage = `Aplicado ${condition.name} em ${item.name} por ${amount} turno(s) do alvo.`;
      } else if (durationType === "time") {
        const unitMs = timeUnit === "hours" ? 60 * 60 * 1000 : 60 * 1000;
        const expiresAt = now + amount * unitMs;
        if (!Number.isFinite(expiresAt) || !Number.isFinite(new Date(expiresAt).getTime())) {
          setError("A duração por tempo excede o limite permitido.");
          return false;
        }
        effect.expiresAt = new Date(expiresAt).toISOString();
        eventMessage = `Aplicado ${condition.name} em ${item.name} por ${amount} ${timeUnit === "hours" ? "hora(s)" : "minuto(s)"}.`;
      } else {
        setError("Selecione uma duração válida para o efeito.");
        return false;
      }

      updatedItem = { ...item, timedEffects: [...timedEffects, effect] };
    }

    const updatedList = list.map((combatant) =>
      combatant.id === combatantId ? updatedItem : combatant
    );
    const updated = await syncEncounterUpdate(
      { dadosExtras: { ...extras, iniciativa: updatedList } },
      eventMessage,
      "condicao"
    );
    if (updated) {
      setError("");
      setSuccessMsg(`${condition.name} aplicado em ${item.name}.`);
    }
    return Boolean(updated);
  };

  const handleRollAllInitiatives = () => {
    const list = activeEncounter.dadosExtras?.iniciativa || [];
    const updated = list.map((item) => {
      const roll = rollDice({ sides: 20, label: `Iniciativa: ${item.name}` });
      return { ...item, initiative: roll.total };
    });

    updated.sort((a, b) => Number(b.initiative) - Number(a.initiative));

    syncEncounterUpdate(
      {
        dadosExtras: {
          ...(activeEncounter.dadosExtras || {}),
          iniciativa: updated,
          activeTurnIndex: 0,
        },
      },
      "Iniciativa rolada para todos os combatentes e reordenada.",
      "iniciativa"
    );
  };

  const handleEndTurn = async ({ actionType, description, damage, targetId, applyDamageToHp }) => {
    if (!activeEncounter) return false;
    const extras = activeEncounter.dadosExtras || {};
    const list = Array.isArray(extras.iniciativa) ? extras.iniciativa : [];
    if (!list.length) {
      setError("Adicione combatentes à iniciativa antes de encerrar um turno.");
      return false;
    }

    const requestedIndex = Number(extras.activeTurnIndex) || 0;
    const currentIndex = ((requestedIndex % list.length) + list.length) % list.length;
    const activeCombatant = list[currentIndex];
    const currentRound = Number(extras.combatRound) || 1;
    const next = advanceTurn(list, currentIndex, currentRound);
    let updatedList = list;
    let target = targetId ? list.find((combatant) => combatant.id === targetId) : null;
    let hpChange = null;

    if (applyDamageToHp) {
      const damageAmount = Number(damage);
      if (!target || !Number.isSafeInteger(damageAmount) || damageAmount <= 0) {
        setError("Selecione um alvo válido e informe um dano inteiro maior que zero.");
        return false;
      }
      hpChange = applyHealthChange(target.hp, target.hpMax || 10, -damageAmount);
      updatedList = list.map((combatant) =>
        combatant.id === target.id ? { ...combatant, hp: hpChange.currentHp } : combatant
      );
    }

    const sequence = Number(extras.turnSequence);
    const currentSequence = Number.isSafeInteger(sequence) && sequence >= 0 ? sequence : 0;
    const effectResult = expireEncounterEffectsAtTurnEnd(
      updatedList,
      activeCombatant.id,
      currentSequence,
      Date.now()
    );
    updatedList = effectResult.combatants;

    const details = [
      `${activeCombatant.name} encerrou o turno · ${TURN_ACTION_LABELS[actionType] || "Ação"}.`,
      description ? `Ação: ${description}.` : "",
    ];
    if (damage > 0) {
      const targetName = target?.name ? ` em ${target.name}` : "";
      details.push(`Dano informado: ${damage}${targetName}${applyDamageToHp ? " (aplicado aos PV)" : " (somente no log)"}.`);
    }
    if (hpChange && target) {
      details.push(`PV de ${target.name}: ${hpChange.previousHp} → ${hpChange.currentHp}.`);
    }
    if (effectResult.expired.length) {
      const expiredNames = effectResult.expired
        .map((effect) => `${effect.effectName} (${effect.combatantName})`)
        .join(", ");
      details.push(`Efeito(s) encerrado(s): ${expiredNames}.`);
    }
    details.push(`Próximo turno: ${next.activeCombatant?.name || "—"} · Rodada ${next.round}.`);

    const updated = await syncEncounterUpdate(
      {
        dadosExtras: {
          ...extras,
          iniciativa: updatedList,
          activeTurnIndex: next.turnIndex,
          combatRound: next.round,
          turnSequence: currentSequence + 1,
        },
      },
      details.filter(Boolean).join(" "),
      "turno"
    );
    if (updated) {
      setError("");
      setSuccessMsg(`${activeCombatant.name} encerrou o turno. Turno de ${next.activeCombatant?.name || "—"} iniciado.`);
    }
    return Boolean(updated);
  };

  const handleDistributeXp = async () => {
    if (!activeEncounter) return;
    const reward = getEncounterXpReward(activeEncounter);
    if (reward <= 0) {
      setConfirmDistribute(false);
      setError("Defina uma recompensa de XP maior que zero.");
      return;
    }
    const combatants = (activeEncounter.dadosExtras?.iniciativa || []).filter((c) => c.type === "Herói");
    if (combatants.length === 0) {
      setConfirmDistribute(false);
      setError("Nenhum herói no encontro para receber XP.");
      return;
    }
    const perHero = Math.floor(reward / combatants.length);
    setDistributing(true);
    setError("");
    try {
      const heroIds = combatants.map((combatant) => String(combatant.id).replace(/^pc-/, ""));
      const freshes = await Promise.all(
        heroIds.map((heroId) => fetchCharacterFromBackend(heroId, token).catch(() => null))
      );
      const missingIndex = freshes.findIndex((hero) => !hero);
      if (missingIndex !== -1) {
        setError(`Não foi possível ler o XP atual de ${combatants[missingIndex]?.name || "um herói"}. Nada foi alterado.`);
        setConfirmDistribute(false);
        return;
      }
      const awarded = [];
      const awardedNewXp = new Map();
      for (const [index, combatant] of combatants.entries()) {
        const charId = heroIds[index];
        const freshHero = freshes[index];
        const currentXp = Number(freshHero.xp ?? freshHero.experiencia) || 0;
        const newXp = currentXp + perHero;
        await updateCharacterOnBackend(charId, { xp: newXp }, token);
        awarded.push({ id: charId, name: freshHero.name || combatant.name });
        awardedNewXp.set(String(charId), newXp);
      }
      if (awardedNewXp.size > 0) {
        setHeroes((prev) =>
          prev.map((h) => (awardedNewXp.has(String(h.id)) ? { ...h, xp: awardedNewXp.get(String(h.id)) } : h))
        );
      }
      const names = awarded.map((h) => h.name).join(", ") || "nenhum herói encontrado";
      await syncEncounterUpdate(
        { dadosExtras: { ...(activeEncounter.dadosExtras || {}), xpDistribuidoEm: new Date().toISOString() } },
        `Recompensa de ${reward} XP (total) distribuída — ${perHero} XP por herói — para: ${names}.`,
        "recursos"
      );
      setSuccessMsg(`${reward} XP (total) dividido em ${perHero} XP para cada um dos ${awarded.length} herói(s).`);
      setConfirmDistribute(false);
    } catch (err) {
      setError(err.message || "Falha ao distribuir XP.");
      setConfirmDistribute(false);
    } finally {
      setDistributing(false);
    }
  };

  const handleFinalizeEncounter = async (rows) => {
    if (!activeEncounter) return { ok: false, message: "Nenhum encontro ativo." };
    setError("");
    try {
      const xpRows = rows.filter((row) => row.included && Math.max(0, Math.floor(Number(row.xp) || 0)) > 0);
      const freshes = await Promise.all(
        xpRows.map((row) => fetchCharacterFromBackend(row.id, token).catch(() => null))
      );
      const missingIndex = freshes.findIndex((hero) => !hero);
      if (missingIndex !== -1) {
        return {
          ok: false,
          message: `Não foi possível ler o XP atual de ${xpRows[missingIndex]?.name || "um herói"}. Nada foi alterado.`,
        };
      }
      const freshById = new Map(xpRows.map((row, index) => [String(row.id), freshes[index]]));
      const vitoria = [];
      const derrota = [];
      const fuga = [];
      const xpGained = new Map();
      for (const row of rows) {
        if (row.outcome === "derrota") derrota.push(row.name);
        else if (row.outcome === "fuga") fuga.push(row.name);
        else vitoria.push(row.name);
        const amount = Math.max(0, Math.floor(Number(row.xp) || 0));
        const hero = freshById.get(String(row.id));
        if (hero && row.included && amount > 0) {
          const currentXp = Number(hero.xp ?? hero.experiencia) || 0;
          const newXp = currentXp + amount;
          await updateCharacterOnBackend(hero.id, { xp: newXp }, token);
          xpGained.set(String(hero.id), newXp);
        }
      }
      if (xpGained.size > 0) {
        setHeroes((prev) => prev.map((h) => (xpGained.has(String(h.id)) ? { ...h, xp: xpGained.get(String(h.id)) } : h)));
      }
      const summary = rows
        .map((row) =>
          row.outcome === "vitoria"
            ? `${row.name} +${row.xp} XP`
            : row.outcome === "derrota"
              ? `${row.name} (derrota)`
              : `${row.name} (fugiu)`
        )
        .join("; ");
      const detalhes = [`Encontro "${activeEncounter.nome}" finalizado. ${summary}.`];
      if (derrota.length > 0) detalhes.push(`Derrota: ${derrota.join(", ")}.`);
      if (fuga.length > 0) detalhes.push(`Fugiram: ${fuga.join(", ")}.`);
      const updated = await updateEncounter(
        activeEncounter.id,
        {
          ativo: false,
          dadosExtras: {
            ...(activeEncounter.dadosExtras || {}),
            ...(xpGained.size > 0 ? { xpDistribuidoEm: new Date().toISOString() } : {}),
            finalizadoEm: new Date().toISOString(),
            resultado: {
              vitoria,
              derrota,
              fuga,
              xpPorHeroi: Object.fromEntries(rows.map((row) => [row.name, row.included ? row.xp : 0])),
            },
          },
          novoEventoLog: detalhes.join(" "),
          tipoEventoLog: "recursos",
        },
        token
      );
      setActiveEncounter(updated);
      setEncounters((prev) => prev.map((encounterItem) => (encounterItem.id === updated.id ? updated : encounterItem)));
      fetchBattleLog(selectedCampaignId, updated.id, { silent: true });
      setSuccessMsg(
        xpGained.size > 0
          ? `Encontro finalizado — ${xpGained.size} herói(s) receberam XP.`
          : "Encontro finalizado sem distribuição de XP."
      );
      return { ok: true };
    } catch (err) {
      return { ok: false, message: err?.message || "Falha ao finalizar o encontro." };
    }
  };

  const handleDeleteEncounter = async () => {
    if (!encounterToDelete) return;
    try {
      await deleteEncounter(encounterToDelete.id, token);
      setEncounterToDelete(null);
      setSuccessMsg("Encontro removido com sucesso.");
      loadEncounters(selectedCampaignId);
    } catch (err) {
      setError(err.message);
      setEncounterToDelete(null);
    }
  };

  if (!isMaster) return null;

  const currentInitiative = activeEncounter?.dadosExtras?.iniciativa || [];
  const currentRound = activeEncounter?.dadosExtras?.combatRound || 1;
  const currentTurnIndex = activeEncounter?.dadosExtras?.activeTurnIndex || 0;
  const activeCombatant = currentInitiative.length
    ? currentInitiative[((currentTurnIndex % currentInitiative.length) + currentInitiative.length) % currentInitiative.length]
    : null;
  const legacyCombatLog = (activeEncounter?.dadosExtras?.logHistorico || []).map(
    normalizeLegacyBattleLogEntry
  );
  // Prefere o log persistido no servidor; cai no legado (JSONB) enquanto ele não responde
  const battleLog =
    activeEncounter?.id && battleLogState.encounterId === activeEncounter.id
      ? battleLogState.entradas
      : null;
  const combatLog = battleLog?.length ? battleLog : legacyCombatLog;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b-2 border-primary/40 pb-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-primary">
            Câmara do Mestre · Sala de Guerra Tática
          </span>
          <h1 className="mt-1 font-serif text-3xl font-black uppercase tracking-wider text-foreground">
            Encontros, Condições & Histórico
          </h1>
          <p className="text-xs text-muted-foreground">
            Gerencie rodadas, iniciativa sincronizada, condições ativas e histórico de alterações em tempo real.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {campaigns.length > 0 && (
            <select
              value={selectedCampaignId}
              onChange={(e) => setSelectedCampaignId(e.target.value)}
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
            onClick={() => setIsCreating(true)}
            className="flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-bold uppercase tracking-wider text-primary-foreground hover:brightness-110 active:scale-95 shadow-md shadow-primary/20"
          >
            <Plus size={14} /> Novo Encontro
          </button>
        </div>
      </div>

      {successMsg && (
        <div role="status" aria-live="polite" className="border border-emerald-500/40 bg-emerald-950/20 p-3 text-sm text-emerald-300">
          {successMsg}
        </div>
      )}
      {error && (
        <div role="alert" aria-live="assertive" className="border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive-foreground">
          {error}
        </div>
      )}

      {/* Modal de Criação de Encontro */}
      <CreateEncounterModal
        isOpen={isCreating}
        onClose={() => setIsCreating(false)}
        onSubmit={handleCreateEncounter}
        onCreated={() => setParticipantsOpen(true)}
      />

      {/* Seletor de Encontro Ativo */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase text-muted-foreground">Encontros:</span>
        {encounters.map((enc) => (
          <button
            key={enc.id}
            type="button"
            onClick={() => setActiveEncounter(enc)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold uppercase transition ${
              activeEncounter?.id === enc.id
                ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                : "border border-border bg-secondary/50 text-muted-foreground hover:border-primary/40 hover:text-foreground"
            }`}
          >
            {enc.nome}
          </button>
        ))}
      </div>

      {activeEncounter ? (
        <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
          {/* Coluna 1: Rastreador de Iniciativa, Rodadas e Condições */}
          <div className="space-y-4">
            <Card className="border-2 border-primary/30">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <div className="flex items-center gap-3">
                  <SectionHeader title={activeEncounter.nome} icon={<Swords size={16} />} />
                  <span className="rounded-full border border-primary/40 bg-primary/15 px-2.5 py-0.5 font-serif text-xs font-bold text-primary">
                    Rodada {currentRound}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRollAllInitiatives}
                    className="flex min-h-11 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 text-xs font-semibold text-primary hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Dices size={14} /> Rolar Todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setTurnModalOpen(true)}
                    disabled={!activeCombatant || activeEncounter.ativo === false}
                    className="flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-bold uppercase text-primary-foreground hover:brightness-110 active:scale-95 shadow-sm shadow-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Play size={13} /> Passar Turno
                  </button>
                  {activeEncounter.ativo !== false ? (
                    <button
                      type="button"
                      onClick={() => setFinalizeOpen(true)}
                      className="flex min-h-9 items-center gap-1.5 rounded-lg border border-amber-500/60 bg-amber-500/20 px-3 text-xs font-bold uppercase text-amber-200 transition hover:bg-amber-500/30 active:scale-95"
                      title="Quem recebe XP, quanto e o desfecho de cada herói — encerra o encontro"
                    >
                      <Trophy size={13} /> Finalizar
                    </button>
                  ) : (
                    <span className="flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      <Trophy size={13} /> Finalizado
                    </span>
                  )}
                </div>
              </div>

              {/* Alocação de Participantes no Encontro */}
              <div className="mt-4 border-b border-border/70 pb-3">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Adicionar Participantes:
                </p>
                <button
                  type="button"
                  onClick={() => setParticipantsOpen(true)}
                  className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 text-xs font-bold uppercase tracking-wider text-primary hover:bg-primary/20 active:scale-95"
                >
                  <Users size={14} /> Adicionar Heróis / NPCs ao Encontro
                </button>
              </div>

              {/* Lista de Combatentes */}
              <div className="mt-4 space-y-2.5">
                {currentInitiative.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    Nenhum combatente na iniciativa. Use o botão abaixo para alocar participantes ou aguarde os jogadores enviarem de suas fichas.
                  </p>
                ) : (
                  currentInitiative.map((c, index) => {
                    const isActive = index === (currentTurnIndex % currentInitiative.length);
                    const isNpc = c.type === "NPC";
                    const isDead = Number(c.hp || 0) <= 0;
                    const itemConditions = Array.isArray(c.conditions) ? c.conditions : [];
                    const itemTimedEffects = Array.isArray(c.timedEffects) ? c.timedEffects : [];
                    const isPickerOpen = openConditionPickerId === c.id;

                    return (
                      <div
                        key={c.id}
                        className={`rounded-xl border-2 p-3 transition-all ${
                          isActive
                            ? "border-primary bg-primary/15 shadow-lg shadow-primary/15"
                            : "border-border bg-secondary/40"
                        }`}
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-serif text-xs font-bold ${
                                isActive
                                  ? "bg-primary text-primary-foreground"
                                  : "border border-border bg-background text-muted-foreground"
                              }`}
                            >
                              {index + 1}
                            </span>
                            <div>
                              <div className="flex items-center gap-2">
                                <strong className="text-sm font-semibold text-foreground">
                                  {c.name}
                                </strong>
                                <span
                                  className={`rounded px-1.5 py-0.2 text-[10px] font-bold uppercase ${
                                    isNpc ? "bg-accent/20 text-accent" : "bg-primary/20 text-primary"
                                  }`}
                                >
                                  {c.type}
                                </span>
                                {isActive && (
                                  <span className="rounded bg-primary/20 px-1.5 py-0.2 text-[10px] font-bold text-primary">
                                    Turno Ativo
                                  </span>
                                )}
                              </div>
                              {/* Chips de Condições */}
                              <div className="mt-1 flex flex-wrap gap-1">
                                {itemConditions.map((condId) => (
                                  <button
                                    key={condId}
                                    type="button"
                                    onClick={() => handleToggleCondition(c.id, condId)}
                                    aria-label={`Remover condição ${CONDITIONS_LIST.find((condition) => condition.id === condId)?.name || condId} de ${c.name}`}
                                    className="min-h-11 rounded bg-rose-950/40 px-2 text-[11px] font-semibold text-rose-300 border border-rose-500/30 hover:bg-rose-900/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                  >
                                    {CONDITIONS_LIST.find((condition) => condition.id === condId)?.name || condId} ×
                                  </button>
                                ))}
                                {itemTimedEffects.map((effect) => (
                                  <button
                                    key={effect.id}
                                    type="button"
                                    onClick={() => handleRemoveTimedEffect(c.id, effect.id)}
                                    aria-label={`Remover efeito ${effect.name || effect.conditionId} de ${c.name}`}
                                    title="Remover efeito"
                                    className="inline-flex min-h-11 items-center gap-1 rounded border border-cyan-500/30 bg-cyan-950/40 px-2 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-900/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                  >
                                    <Timer size={10} aria-hidden="true" />
                                    {effect.name || effect.conditionId}
                                    <span className="text-cyan-100/70">
                                      {effect.durationType === "turns"
                                        ? `${effect.remainingTurns} ${Number(effect.remainingTurns) === 1 ? "turno" : "turnos"}`
                                        : formatEffectTimeRemaining(effect.expiresAt, clockNow)}
                                    </span>
                                    ×
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenConditionPickerId(isPickerOpen ? null : c.id)
                                  }
                                  aria-expanded={isPickerOpen}
                                  aria-label={`${isPickerOpen ? "Fechar seletor de condições de" : "Aplicar condição a"} ${c.name}`}
                                  className="min-h-11 rounded border border-border px-2 text-[11px] text-muted-foreground hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                >
                                  + Condição
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Ajustes de PV */}
                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1 font-mono text-xs font-semibold mr-2">
                              <HeartPulse size={13} className={isDead ? "text-rose-500" : "text-emerald-400"} />
                              <span>
                                {c.hp}/{c.hpMax}
                              </span>
                            </div>

                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => handleAdjustHp(c.id, -5)}
                                className="rounded px-1.5 py-0.5 text-[10px] font-bold text-rose-400 hover:bg-rose-500/20"
                              >
                                -5
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAdjustHp(c.id, -1)}
                                className="rounded px-1.5 py-0.5 text-[10px] font-bold text-rose-400 hover:bg-rose-500/20"
                              >
                                -1
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAdjustHp(c.id, 1)}
                                className="rounded px-1.5 py-0.5 text-[10px] font-bold text-emerald-400 hover:bg-emerald-500/20"
                              >
                                +1
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAdjustHp(c.id, 5)}
                                className="rounded px-1.5 py-0.5 text-[10px] font-bold text-emerald-400 hover:bg-emerald-500/20"
                              >
                                +5
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Picker de Condições */}
                        {isPickerOpen && (
                          <div className="mt-3 border-t border-border pt-2 flex flex-wrap gap-1">
                            {CONDITIONS_LIST.map((cond) => {
                              const active =
                                itemConditions.includes(cond.id)
                                || itemTimedEffects.some((effect) => effect.conditionId === cond.id);
                              return (
                                <button
                                  key={cond.id}
                                  type="button"
                                  onClick={() => handleToggleCondition(c.id, cond.id)}
                                  className={`min-h-11 rounded px-2 text-[11px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                                    active
                                      ? "bg-rose-600 text-white font-bold"
                                      : "border border-border bg-secondary text-muted-foreground hover:border-primary"
                                  }`}
                                >
                                  {active ? `✓ ${cond.name}` : cond.name}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </div>

          {/* Coluna 2: Recompensa de XP + Histórico de Alterações em Tempo Real (Combat Log) */}
          <div className="flex flex-col gap-4">
            <EncounterXpPanel
              encounter={activeEncounter}
              heroes={heroes}
              onDistribute={() => setConfirmDistribute(true)}
              distributing={distributing}
              onFinalizeEncounter={() => setFinalizeOpen(true)}
            />
            <Card className="h-full max-h-[600px] flex flex-col justify-between">
              <div>
                <SectionHeader title="Histórico de Alterações" icon={<History size={16} />} />
                <p className="mt-1 text-xs text-muted-foreground">
                  Eventos, dano, condições e iniciativas registradas no combate.
                </p>

                <div data-lenis-prevent className="mt-4 space-y-2 max-h-[420px] overflow-y-auto pr-1">
                  {combatLog.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">
                      Nenhum evento registrado ainda.
                    </p>
                  ) : (
                    combatLog.slice().reverse().map((entry) => (
                      <BattleLogEntryRow key={entry.id} entry={entry} dense />
                    ))
                  )}
                </div>
              </div>

              <div className="mt-4 border-t border-border pt-2 flex justify-between items-center text-xs text-muted-foreground">
                <span>{combatLog.length} eventos no log</span>
                <button
                  type="button"
                  onClick={() => setEncounterToDelete(activeEncounter)}
                  className="text-rose-400 hover:underline"
                >
                  Excluir Encontro
                </button>
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      {/* Modal de Alocação de Participantes */}
      <EncounterParticipantsModal
        isOpen={participantsOpen}
        onClose={() => setParticipantsOpen(false)}
        encounter={activeEncounter}
        heroes={heroes}
        npcs={npcs}
        onAddHero={handleAddHeroToEncounter}
        onAddNpc={handleAddNpcToEncounter}
      />

      <EndTurnModal
        isOpen={turnModalOpen}
        combatant={activeCombatant}
        round={currentRound}
        targets={currentInitiative}
        onClose={() => setTurnModalOpen(false)}
        onConfirm={handleEndTurn}
      />

      {conditionToApply && (
        <EncounterEffectModal
          condition={conditionToApply.condition}
          combatantName={
            currentInitiative.find((combatant) => combatant.id === conditionToApply.combatantId)?.name
            || "combatente"
          }
          onClose={() => setConditionToApply(null)}
          onApply={handleApplyCondition}
        />
      )}

      {/* Modal de Finalização do Encontro */}
      <FinalizarEncounterModal
        isOpen={finalizeOpen}
        onClose={() => setFinalizeOpen(false)}
        encounter={activeEncounter}
        heroes={heroes}
        onFinalize={handleFinalizeEncounter}
      />

      {/* Confirmação de Distribuição de XP */}
      <ConfirmDialog
        isOpen={confirmDistribute}
        title={`Distribuir ${getEncounterXpReward(activeEncounter)} XP para a party?`}
        message={`Cada herói presente no encontro (${(activeEncounter?.dadosExtras?.iniciativa || []).filter((c) => c.type === "Herói").map((c) => c.name).join(", ") || "nenhum"}) receberá ${Math.floor(getEncounterXpReward(activeEncounter) / Math.max(1, (activeEncounter?.dadosExtras?.iniciativa || []).filter((c) => c.type === "Herói").length))} XP na ficha (total do encontro dividido). Esta ação não pode ser desfeita automaticamente.`}
        confirmText="Distribuir XP"
        cancelText="Cancelar"
        dangerLevel="warning"
        onConfirm={handleDistributeXp}
        onCancel={() => setConfirmDistribute(false)}
      />

      {/* Confirmação de Exclusão */}
      <ConfirmDialog
        isOpen={Boolean(encounterToDelete)}
        title={`Excluir encontro "${encounterToDelete?.nome}"?`}
        message="O encontro e todo o seu histórico de combate serão excluídos da campanha."
        onConfirm={handleDeleteEncounter}
        onCancel={() => setEncounterToDelete(null)}
      />
    </div>
  );
}
