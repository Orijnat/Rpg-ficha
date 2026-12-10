"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bed,
  Check,
  CheckCircle2,
  Clock,
  Dices,
  Eye,
  Flame,
  Footprints,
  Heart,
  Package,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { useCharacter } from "../context/CharacterContext";
import { useDice } from "../context/DiceContext";
import { Card, EditableText, SectionHeader } from "../components/ui";
import RestControls from "../components/RestControls";
import { listMounts, updateMount } from "../../lib/api";
import {
  findSupplyItems,
  getRepairableItems,
  normalizeCampChecklist,
  parseLegacyRoomNotesToChecklist,
} from "../../lib/camp";
import { getGrauTreinamento, podeTreinarHabilidade } from "../../lib/abilities";
import {
  calculateProficiencyBonusByLevel,
  calculateSkillBonus,
  formatModifier,
} from "../../lib/modifiers";

const WATCH_SHIFTS = [
  "1º Turno (Anoitecer)",
  "2º Turno (Madrugada)",
  "3º Turno (Alvorada)",
];

const QUICK_PREP_ITEMS = [
  "Repor munição na aljava",
  "Preparar poções de cura",
  "Revisar contratos ativos",
  "Verificar rações e cantil",
];

function makeChecklistId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `prep-${crypto.randomUUID()}`;
  }
  return `prep-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function QuartoPage() {
  const {
    data,
    upd,
    updExtra,
    applyCampRest,
    repairCampItem,
    repairAllCampItems,
    removeActiveEffect,
    setAbilityTrainingFocus,
  } = useCharacter();
  const { requestRoll } = useDice();

  const characterId = data?.id ?? null;

  // Opções aplicadas ao realizar um descanso
  const [clearEffectsOnRestOpt, setClearEffectsOnRestOpt] = useState(true);
  const [consumeSupplyOpt, setConsumeSupplyOpt] = useState(false);
  const [selectedSupplyId, setSelectedSupplyId] = useState("");

  // Feedbacks temporários
  const [restNotice, setRestNotice] = useState("");
  const [repairNotice, setRepairNotice] = useState("");
  const noticeTimerRef = useRef(null);
  const repairTimerRef = useRef(null);

  // Vigília noturna
  const [watchShift, setWatchShift] = useState(WATCH_SHIFTS[0]);
  const [lastWatchRoll, setLastWatchRoll] = useState(null);

  // Montarias reais da API (/montaria)
  const [mountsState, setMountsState] = useState({ status: "idle", list: [] });

  // Checklist de preparação da missão
  const [newChecklistText, setNewChecklistText] = useState("");

  useEffect(() => {
    return () => {
      window.clearTimeout(noticeTimerRef.current);
      window.clearTimeout(repairTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!characterId) return undefined;
    let cancelled = false;

    listMounts(characterId)
      .then((rows) => {
        if (cancelled) return;
        const normalized = (Array.isArray(rows) ? rows : []).map((m) => ({
          id: m.id,
          nome: m.nome || "Montaria",
          hp: Number(m.hp ?? 0),
          hpMax: Math.max(1, Number(m.hpMax ?? 1)),
          alive: m?.dadosExtras?.alive !== false && Number(m.hp ?? 0) > 0,
        }));
        setMountsState({ status: "ready", list: normalized });
      })
      .catch(() => {
        if (!cancelled) setMountsState({ status: "error", list: [] });
      });

    return () => {
      cancelled = true;
    };
  }, [characterId]);

  const extras = data?.dadosExtras || {};
  const peCurrent = Math.max(0, Number(extras.peCurrent ?? 0));
  const peMax = Math.max(0, Number(extras.peMax ?? 0));
  const insanityCurrent = Math.max(0, Number(extras.insanityCurrent ?? 0));
  const insanityMax = Math.max(0, Number(extras.insanityMax ?? 0));

  const activeEffects = useMemo(
    () => (Array.isArray(extras.activeEffects) ? extras.activeEffects : []),
    [extras.activeEffects]
  );

  const supplyItems = useMemo(
    () => findSupplyItems(data?.inventory || []),
    [data?.inventory]
  );

  const effectiveSupplyId = useMemo(() => {
    if (supplyItems.some((item) => item.id === selectedSupplyId)) {
      return selectedSupplyId;
    }
    return supplyItems[0]?.id || "";
  }, [supplyItems, selectedSupplyId]);

  const repairableItems = useMemo(
    () => getRepairableItems(data?.inventory || []),
    [data?.inventory]
  );

  const trainableAbilities = useMemo(
    () => (data?.abilities || []).filter((hab) => podeTreinarHabilidade(hab)),
    [data?.abilities]
  );

  const activeTraining = useMemo(
    () => trainableAbilities.find((hab) => hab.isTraining) || null,
    [trainableAbilities]
  );

  const checklist = useMemo(
    () => normalizeCampChecklist(extras.campChecklist || []),
    [extras.campChecklist]
  );

  const aliveMounts = useMemo(
    () => mountsState.list.filter((m) => m.alive),
    [mountsState.list]
  );
  const injuredMounts = useMemo(
    () => aliveMounts.filter((m) => m.hp < m.hpMax),
    [aliveMounts]
  );

  const profBonus = calculateProficiencyBonusByLevel(data?.level ?? 1);
  const watchSkills = useMemo(() => {
    const skills = Array.isArray(data?.skills) ? data.skills : [];
    return ["Percepção", "Sobrevivência"].map((name) => {
      const found = skills.find((s) => s.name === name) || {
        name,
        attr: name === "Percepção" ? "ESP" : "SAB",
        trained: false,
        bonus: null,
      };
      const calc = calculateSkillBonus(found, data, profBonus);
      return { name, attr: calc.attr, total: calc.total, formatted: calc.formatted };
    });
  }, [data, profBonus]);

  const showRestNotice = (msg) => {
    setRestNotice(msg);
    window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setRestNotice(""), 6000);
  };

  const showRepairNotice = (msg) => {
    setRepairNotice(msg);
    window.clearTimeout(repairTimerRef.current);
    repairTimerRef.current = window.setTimeout(() => setRepairNotice(""), 4500);
  };

  /**
   * Callback recebido do RestControls após cálculo do descanso pelo motor de regras.
   * Executa atualização atômica no CharacterContext e cura montarias reais na API.
   */
  const handleUpdateCharacter = async ({
    hp,
    peCurrent: nextPe,
    insanityCurrent: nextInsanity,
    type,
    result,
  }) => {
    const isLong = type === "long";
    const trainingHours = activeTraining ? (isLong ? 4 : 1) : 0;
    const supplyIdToConsume = isLong && consumeSupplyOpt ? effectiveSupplyId : null;

    const restSummary = applyCampRest({
      hp,
      peCurrent: nextPe,
      insanityCurrent: isLong ? nextInsanity : undefined,
      trainingAbilityId: activeTraining?.id || null,
      trainingHours,
      supplyItemId: supplyIdToConsume,
      clearEffectsType: clearEffectsOnRestOpt ? type : null,
      logMessage: result?.description || (isLong ? "Descanso Longo realizado." : "Descanso Curto realizado."),
      logDados: { restType: type },
    });

    // Cura montarias reais do banco no Descanso Longo
    let healedMountsCount = 0;
    let mountHealWarning = "";
    if (isLong && characterId && injuredMounts.length > 0) {
      const settled = await Promise.allSettled(
        injuredMounts.map((mount) => updateMount(characterId, mount.id, { hp: mount.hpMax }))
      );
      const healedIds = new Set();
      settled.forEach((outcome, idx) => {
        if (outcome.status === "fulfilled") {
          healedMountsCount += 1;
          healedIds.add(injuredMounts[idx].id);
        }
      });
      if (healedIds.size > 0) {
        setMountsState((prev) => ({
          ...prev,
          list: prev.list.map((m) => (healedIds.has(m.id) ? { ...m, hp: m.hpMax } : m)),
        }));
      }
      if (healedMountsCount < injuredMounts.length) {
        mountHealWarning = " (não foi possível curar todas as montarias no servidor)";
      }
    }

    const parts = [];
    if (!isLong) {
      parts.push(`Descanso Curto realizado! +${result.hpHealed} PV, +${result.peRestored} PE recuperados`);
    } else {
      parts.push("Descanso Longo completo! PV e PE restaurados ao máximo");
      if (result.insanityReduced > 0) {
        parts.push(`Insanidade −${result.insanityReduced}`);
      }
    }
    if (restSummary.trainedAbilityName) {
      parts.push(`+${trainingHours}h de treino em ${restSummary.trainedAbilityName}`);
    }
    if (restSummary.clearedEffects.length > 0) {
      parts.push(`${restSummary.clearedEffects.length} efeito(s) encerrado(s)`);
    }
    if (restSummary.supplyResult?.ok) {
      parts.push(`−1 × ${restSummary.supplyResult.itemName}`);
    }
    if (healedMountsCount > 0) {
      parts.push(`${healedMountsCount} montaria(s) recuperada(s)`);
    }

    showRestNotice(`${parts.join(" · ")}.${mountHealWarning}`);
  };

  const handleSelectTraining = (nextId) => {
    if (!nextId) {
      if (activeTraining) setAbilityTrainingFocus(activeTraining.id);
      return;
    }
    if (activeTraining?.id !== nextId) {
      setAbilityTrainingFocus(nextId);
    }
  };

  const handleRollWatch = async (skill) => {
    const roll = await requestRoll({
      sides: 20,
      count: 1,
      modifier: skill.total,
      label: `Vigília (${watchShift}) — ${skill.name}`,
      allowContest: false,
    });
    if (roll) {
      setLastWatchRoll({
        shift: watchShift,
        skill: skill.name,
        total: roll.total,
        kept: roll.kept,
        modifier: roll.modifier,
        crit: roll.isCriticalSuccess,
        fumble: roll.isCriticalFailure,
      });
    }
  };

  const handleRepairOne = (itemId) => {
    const res = repairCampItem(itemId);
    if (res?.ok) {
      showRepairNotice(`${res.itemName} reparado (${res.before} → ${res.after}/${res.max}).`);
    }
  };

  const handleRepairAll = () => {
    const res = repairAllCampItems();
    if (res?.ok) {
      showRepairNotice(`${res.repairedCount} equipamento(s) restaurado(s) à durabilidade máxima.`);
    }
  };

  const saveChecklist = (nextList) => {
    updExtra("campChecklist", nextList);
  };

  const handleAddChecklistItem = (textToAdd) => {
    const clean = String(textToAdd ?? newChecklistText).trim();
    if (!clean) return;
    saveChecklist([
      ...checklist,
      { id: makeChecklistId(), text: clean.slice(0, 160), done: false },
    ]);
    if (textToAdd === undefined) setNewChecklistText("");
  };

  const handleToggleChecklist = (id) => {
    saveChecklist(
      checklist.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
  };

  const handleRemoveChecklist = (id) => {
    saveChecklist(checklist.filter((item) => item.id !== id));
  };

  const handleClearDoneChecklist = () => {
    saveChecklist(checklist.filter((item) => !item.done));
  };

  const handleImportLegacyNotes = () => {
    const imported = parseLegacyRoomNotesToChecklist(data?.roomNotes, () => makeChecklistId());
    if (imported.length === 0) {
      upd("roomNotes", "");
      return;
    }
    saveChecklist([...checklist, ...imported]);
    upd("roomNotes", "");
  };

  const activeHours = Math.max(0, Number(activeTraining?.trainingHours || 0));
  const activeGrade = activeTraining ? getGrauTreinamento(activeHours) : null;
  const legacyRoomNotes = String(data?.roomNotes ?? "").trim();

  return (
    <div className="space-y-5">
      {/* Resumo rápido do Acampamento */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="medallion-plate rounded-xl p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-cinzel font-bold uppercase tracking-wider text-muted-foreground">
            <Heart size={13} className="text-rose-400" />
            <span>Vitalidade</span>
          </div>
          <div className="mt-1 font-mono text-base font-bold text-foreground">
            {data?.hp ?? 0} / {data?.hpMax ?? 1}
          </div>
        </div>

        <div className="medallion-plate rounded-xl p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-cinzel font-bold uppercase tracking-wider text-muted-foreground">
            <Sparkles size={13} className="text-amber-400" />
            <span>Energia (PE)</span>
          </div>
          <div className="mt-1 font-mono text-base font-bold text-foreground">
            {peCurrent} / {peMax}
          </div>
        </div>

        <div className="medallion-plate rounded-xl p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-cinzel font-bold uppercase tracking-wider text-muted-foreground">
            <Shield size={13} className="text-violet-400" />
            <span>Insanidade</span>
          </div>
          <div className="mt-1 font-mono text-base font-bold text-foreground">
            {insanityCurrent} / {insanityMax}
          </div>
        </div>

        <div className="medallion-plate rounded-xl p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-cinzel font-bold uppercase tracking-wider text-muted-foreground">
            <Clock size={13} className="text-primary" />
            <span>Efeitos</span>
          </div>
          <div className="mt-1 font-mono text-base font-bold text-foreground">
            {activeEffects.length} ativo(s)
          </div>
        </div>

        <div className="medallion-plate rounded-xl p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-cinzel font-bold uppercase tracking-wider text-muted-foreground">
            <Wrench size={13} className="text-amber-400" />
            <span>Manutenção</span>
          </div>
          <div className="mt-1 font-mono text-base font-bold text-foreground">
            {repairableItems.length} pendente(s)
          </div>
        </div>

        <div className="medallion-plate rounded-xl p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-cinzel font-bold uppercase tracking-wider text-muted-foreground">
            <Footprints size={13} className="text-emerald-400" />
            <span>Montarias</span>
          </div>
          <div className="mt-1 font-mono text-base font-bold text-foreground">
            {mountsState.status === "ready"
              ? aliveMounts.length === 0
                ? "Nenhuma"
                : injuredMounts.length > 0
                  ? `${injuredMounts.length} ferida(s)`
                  : `${aliveMounts.length} saudável(is)`
              : "—"}
          </div>
        </div>
      </div>

      {/* Painel de Descanso & Recuperação */}
      <Card>
        <SectionHeader
          title="Acampamento & Descanso"
          subtitle="Recupere vigor, avance treinos, encerre buffs expirados e restaure montarias"
          icon={<Bed size={15} />}
        />

        {restNotice && (
          <div
            role="status"
            aria-live="polite"
            className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-950/40 p-3 text-xs font-semibold text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.2)]"
          >
            <Check size={14} className="shrink-0" />
            <span>{restNotice}</span>
          </div>
        )}

        {/* Opções pré-descanso */}
        <div className="mb-4 grid grid-cols-1 gap-3 rounded-xl border border-primary/20 bg-background/45 p-3.5 sm:grid-cols-2">
          <label className="flex min-h-11 cursor-pointer items-start gap-2.5 text-xs text-foreground">
            <input
              type="checkbox"
              checked={clearEffectsOnRestOpt}
              onChange={(e) => setClearEffectsOnRestOpt(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-primary/40 accent-amber-500"
            />
            <span>
              <strong className="block font-cinzel text-xs text-foreground">
                Encerrar efeitos temporários
              </strong>
              <span className="text-muted-foreground">
                Curto expira rodadas/≤60 min; Longo limpa todos ({activeEffects.length} ativo(s)).
              </span>
            </span>
          </label>

          <div className="space-y-2">
            <label className="flex min-h-11 cursor-pointer items-start gap-2.5 text-xs text-foreground">
              <input
                type="checkbox"
                checked={consumeSupplyOpt && supplyItems.length > 0}
                disabled={supplyItems.length === 0}
                onChange={(e) => setConsumeSupplyOpt(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-primary/40 accent-amber-500 disabled:opacity-40"
              />
              <span>
                <strong className="block font-cinzel text-xs text-foreground">
                  Consumir 1 suprimento no Descanso Longo
                </strong>
                <span className="text-muted-foreground">
                  {supplyItems.length > 0
                    ? `${supplyItems.length} tipo(s) de ração/suprimento na mochila.`
                    : "Nenhuma ração ou suprimento encontrado no inventário."}
                </span>
              </span>
            </label>

            {consumeSupplyOpt && supplyItems.length > 0 && (
              <select
                value={effectiveSupplyId}
                onChange={(e) => setSelectedSupplyId(e.target.value)}
                aria-label="Selecionar suprimento para consumir no descanso longo"
                className="min-h-10 w-full rounded-lg border border-primary/30 bg-card px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {supplyItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.qty ?? item.quantidade ?? 1}x restante)
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <RestControls
          character={data}
          updateCharacter={handleUpdateCharacter}
        />
      </Card>

      {/* Treino no Acampamento + Vigília Noturna */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Foco de Treino */}
        <Card>
          <SectionHeader
            title="Foco de Treino no Descanso"
            subtitle="Escolha qual habilidade aprovada evolui ao descansar (+1h curto / +4h longo)"
            icon={<Flame size={15} />}
          />

          {trainableAbilities.length === 0 ? (
            <div className="rounded-xl border border-dashed border-primary/20 p-5 text-center font-journal text-xs italic text-muted-foreground">
              Nenhuma habilidade aprovada disponível para treino. Adicione ou aprove habilidades na aba Habilidades.
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="camp-training-select"
                  className="mb-1.5 block font-cinzel text-[11px] font-bold uppercase tracking-wider text-muted-foreground"
                >
                  Habilidade em foco
                </label>
                <select
                  id="camp-training-select"
                  value={activeTraining?.id || ""}
                  onChange={(e) => handleSelectTraining(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-primary/30 bg-background/70 px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Nenhum treino selecionado</option>
                  {trainableAbilities.map((hab) => (
                    <option key={hab.id} value={hab.id}>
                      {hab.name} ({Math.max(0, Number(hab.trainingHours || 0))}h)
                    </option>
                  ))}
                </select>
              </div>

              {activeTraining && activeGrade && (
                <div className="rounded-xl border border-primary/25 bg-background/50 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-cinzel text-sm font-bold text-foreground truncate">
                      {activeTraining.name}
                    </span>
                    <span className="rounded-full border border-primary/30 bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                      {activeGrade.nome}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${Math.min(100, (activeHours / 50) * 100)}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{activeHours}h acumuladas</span>
                    <span>Meta Mestre: 50h</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Vigília Noturna */}
        <Card>
          <SectionHeader
            title="Vigília Noturna"
            subtitle="Organize o turno de guarda e role testes de atenção no acampamento"
            icon={<Eye size={15} />}
          />

          <div className="space-y-3.5">
            <div>
              <label
                htmlFor="watch-shift-select"
                className="mb-1.5 block font-cinzel text-[11px] font-bold uppercase tracking-wider text-muted-foreground"
              >
                Turno de guarda
              </label>
              <select
                id="watch-shift-select"
                value={watchShift}
                onChange={(e) => setWatchShift(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-primary/30 bg-background/70 px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {WATCH_SHIFTS.map((shift) => (
                  <option key={shift} value={shift}>
                    {shift}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {watchSkills.map((skill) => (
                <button
                  key={skill.name}
                  type="button"
                  onClick={() => handleRollWatch(skill)}
                  className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-primary/35 bg-primary/10 px-3.5 py-2.5 text-left transition hover:border-primary/60 hover:bg-primary/20 active:scale-95"
                >
                  <span className="min-w-0">
                    <span className="block font-cinzel text-xs font-bold text-foreground">
                      Rolar {skill.name}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {skill.attr} · Bônus {skill.formatted}
                    </span>
                  </span>
                  <Dices size={16} className="shrink-0 text-primary" />
                </button>
              ))}
            </div>

            {lastWatchRoll && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-primary/25 bg-background/50 px-3.5 py-2.5 text-xs text-foreground"
              >
                <span className="text-muted-foreground">{lastWatchRoll.shift} · {lastWatchRoll.skill}: </span>
                <strong className="font-mono text-sm text-primary">{lastWatchRoll.total}</strong>
                <span className="ml-1.5 text-muted-foreground">
                  (d20={lastWatchRoll.kept} {formatModifier(lastWatchRoll.modifier)})
                </span>
                {lastWatchRoll.crit && <span className="ml-2 font-bold text-emerald-400">Crítico!</span>}
                {lastWatchRoll.fumble && <span className="ml-2 font-bold text-rose-400">Falha crítica!</span>}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Manutenção de Equipamentos + Efeitos Ativos */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Reparo de Equipamentos */}
        <Card>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <SectionHeader
              title="Manutenção & Reparo"
              subtitle="Amole lâminas, ajuste cordas e recupere durabilidade"
              icon={<Wrench size={15} />}
            />
            {repairableItems.length > 1 && (
              <button
                type="button"
                onClick={handleRepairAll}
                className="flex min-h-10 items-center gap-1.5 rounded-xl border border-primary/40 bg-primary/15 px-3 font-cinzel text-xs font-bold text-primary transition hover:bg-primary/25 active:scale-95"
              >
                <Wrench size={13} />
                <span>Reparar tudo ({repairableItems.length})</span>
              </button>
            )}
          </div>

          {repairNotice && (
            <div
              role="status"
              aria-live="polite"
              className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/35 px-3 py-2 text-xs text-emerald-300"
            >
              <Check size={13} className="shrink-0" />
              <span>{repairNotice}</span>
            </div>
          )}

          {repairableItems.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl border border-dashed border-primary/20 p-5 text-xs text-muted-foreground">
              <Package size={15} className="shrink-0 text-primary/70" />
              <span>Todos os equipamentos com controle de durabilidade estão intactos.</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {repairableItems.map((item) => {
                const dur = Number(item.use.durability);
                const max = Number(item.use.durabilityMax);
                const isBroken = dur <= 0;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-background/50 p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-cinzel text-sm font-bold text-foreground">
                          {item.name}
                        </span>
                        {isBroken && (
                          <span className="rounded-md border border-rose-500/40 bg-rose-950/50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-300">
                            Quebrado
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        Durabilidade: <strong className="font-mono text-foreground">{dur}/{max}</strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRepairOne(item.id)}
                      className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-primary/40 bg-primary/15 px-3 font-cinzel text-xs font-bold text-primary transition hover:bg-primary/25 active:scale-95"
                    >
                      <Wrench size={13} />
                      <span>Reparar</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Efeitos Temporários Ativos */}
        <Card>
          <SectionHeader
            title="Efeitos & Poções Ativas"
            subtitle="Buffs e consumíveis com duração correndo no personagem"
            icon={<Clock size={15} />}
          />

          {activeEffects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-primary/20 p-5 text-xs italic text-muted-foreground">
              Nenhum efeito temporário ativo no momento.
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeEffects.map((effect) => (
                <div
                  key={effect.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-background/50 p-3"
                >
                  <div className="min-w-0">
                    <div className="truncate font-cinzel text-sm font-bold text-foreground">
                      {effect.nome}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {effect.origem ? `${effect.origem} · ` : ""}
                      Restam <strong className="font-mono text-primary">{effect.remaining}</strong> {effect.unidade}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeActiveEffect(effect.id)}
                    aria-label={`Encerrar efeito ${effect.nome}`}
                    className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-950/30 text-rose-300 transition hover:bg-rose-900/50 active:scale-95"
                    title="Encerrar efeito manualmente"
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Checklist de Preparação da Missão */}
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <SectionHeader
            title="Checklist de Preparação da Missão"
            subtitle="Pendências antes de levantar acampamento para a próxima cena"
            icon={<CheckCircle2 size={15} />}
          />
          {checklist.some((item) => item.done) && (
            <button
              type="button"
              onClick={handleClearDoneChecklist}
              className="min-h-10 rounded-xl border border-primary/30 bg-background/60 px-3 text-xs font-semibold text-muted-foreground transition hover:border-primary/50 hover:text-foreground active:scale-95"
            >
              Limpar concluídos
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAddChecklistItem();
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            value={newChecklistText}
            onChange={(e) => setNewChecklistText(e.target.value)}
            placeholder="Ex.: Comprar flechas de prata, entregar carta ao taverneiro..."
            aria-label="Novo item do checklist de preparação"
            className="min-h-11 flex-1 rounded-xl border border-primary/30 bg-background/70 px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            type="submit"
            disabled={!newChecklistText.trim()}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-primary/50 bg-primary/20 px-4 font-cinzel text-xs font-bold uppercase tracking-wider text-primary transition hover:bg-primary/30 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus size={14} />
            <span>Adicionar</span>
          </button>
        </form>

        {/* Sugestões rápidas */}
        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_PREP_ITEMS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => handleAddChecklistItem(preset)}
              className="min-h-9 rounded-lg border border-primary/20 bg-background/50 px-2.5 py-1 text-xs text-muted-foreground transition hover:border-primary/45 hover:text-foreground active:scale-95"
            >
              + {preset}
            </button>
          ))}
        </div>

        {checklist.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-primary/20 p-5 text-center font-journal text-xs italic text-muted-foreground">
            Nenhum lembrete de preparação adicionado.
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {checklist.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-background/45 px-3 py-2"
              >
                <label className="flex min-h-10 flex-1 cursor-pointer items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() => handleToggleChecklist(item.id)}
                    className="h-4 w-4 shrink-0 rounded border-primary/40 accent-amber-500"
                  />
                  <span className={item.done ? "line-through text-muted-foreground" : "text-foreground"}>
                    {item.text}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => handleRemoveChecklist(item.id)}
                  aria-label={`Remover ${item.text}`}
                  className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-rose-950/40 hover:text-rose-300 active:scale-95"
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}

        {/* Preservação de notas legadas do quarto */}
        {legacyRoomNotes && (
          <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-950/20 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-cinzel text-xs font-bold uppercase tracking-wider text-amber-300">
                Anotações anteriores do quarto
              </span>
              <button
                type="button"
                onClick={handleImportLegacyNotes}
                className="min-h-9 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 active:scale-95"
              >
                Converter linhas em checklist
              </button>
            </div>
            <div className="mt-2">
              <EditableText
                value={data.roomNotes}
                onChange={(value) => upd("roomNotes", value)}
                className="w-full font-journal text-xs sm:text-sm leading-relaxed text-foreground"
                multiline
                label="Notas anteriores do quarto"
              />
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
