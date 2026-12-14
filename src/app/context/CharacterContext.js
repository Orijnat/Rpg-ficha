"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { syncCharacterWithBackend, verifyBankPasswordOnBackend, fetchCharacterFromBackend, postBattleLogEvent } from "../../lib/api";
import {
  avancarTreinoHabilidade,
  criarSolicitacaoHabilidade,
  aprovarHabilidade,
  rejeitarHabilidade,
  podeTreinarHabilidade,
} from "../../lib/abilities";
import { ensureCanonicalSkills } from "../../lib/modifiers";
import { levelUpGate, hitDieMax } from "../../lib/leveling";
import { addRaceBonus } from "../../lib/races";
import { applyItemUse, tickActiveEffects } from "../../lib/items";
import {
  clearEffectsOnRest,
  consumeSupplyItem,
  repairInventoryItem,
  repairAllInventoryItems,
} from "../../lib/camp";
import { useAuth } from "./AuthContext";

// Fichas de monstro abertas pelo mestre (?inspect=<id>&type=npc) trabalham sobre uma
// CÓPIA local mantida no sessionStorage da guia: nada sincroniza e nada grava no catálogo.
function readSheetStore(isNpcSheet, key) {
  try {
    return (isNpcSheet ? window.sessionStorage : window.localStorage).getItem(key);
  } catch {
    return null;
  }
}

function writeSheetStore(isNpcSheet, key, value) {
  try {
    (isNpcSheet ? window.sessionStorage : window.localStorage).setItem(key, value);
  } catch {
    // Storage indisponível — a ficha vive só em memória.
  }
}

function removeSheetStore(isNpcSheet, key) {
  try {
    (isNpcSheet ? window.sessionStorage : window.localStorage).removeItem(key);
  } catch {
    // Ignora.
  }
}

import { createBlankCharacterData } from "../../lib/defaultCharacter";

const CharacterContext = createContext(null);

const ATTRIBUTE_ALIASES = {
  FOR: "forca",
  DES: "destreza",
  CON: "constituicao",
  SAB: "sabedoria",
  ESP: "espirito",
  CAR: "carisma",
  INT: "inteligencia",
  forca: "FOR",
  destreza: "DES",
  constituicao: "CON",
  sabedoria: "SAB",
  espirito: "ESP",
  carisma: "CAR",
  inteligencia: "INT",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const asUuid = (value) => (typeof value === "string" && UUID_RE.test(value) ? value : undefined);

// Reduz qualquer valor a texto curto para campos texto(n) do Zod do backend.
// A associação `classe` (include do Sequelize) chega como OBJETO
// ({ id, slug, nome, dadoDeVida }) — preferimos o slug (casa com o currentSlug
// do classGuardError) e o nome como fallback; qualquer outro tipo é descartado.
const asTextoCurto = (value, max = 80) => {
  if (value && typeof value === "object") {
    value = value.slug ?? value.nome ?? value.name;
  }
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
};

// Erro "genérico" = vale repetir sozinho: falha de rede (sem status), 408, 429 ou 5xx.
// 4xx (400/401/403/404/409/422…) é determinístico — repetir não muda o resultado.
const isRetryableSyncError = (error) => {
  const status = error?.status;
  if (!status) return true;
  if (status === 408 || status === 429) return true;
  return status >= 500;
};

function normalizeCharacterForSync(charData, activeChar) {
  if (!charData) return charData;
  const forca = Number(charData.FOR ?? charData.forca ?? 10);
  const destreza = Number(charData.DES ?? charData.destreza ?? 10);
  const constituicao = Number(charData.CON ?? charData.constituicao ?? 10);
  const sabedoria = Number(charData.SAB ?? charData.sabedoria ?? 10);
  const espirito = Number(charData.ESP ?? charData.espirito ?? 10);
  const carisma = Number(charData.CAR ?? charData.carisma ?? 10);
  const inteligencia = Number(charData.INT ?? charData.inteligencia ?? 10);

  return {
    ...charData,
    id: charData.id || activeChar?.id,
    name: charData.name || activeChar?.name,
    FOR: forca,
    DES: destreza,
    CON: constituicao,
    SAB: sabedoria,
    ESP: espirito,
    CAR: carisma,
    INT: inteligencia,
    forca,
    destreza,
    constituicao,
    sabedoria,
    espirito,
    carisma,
    inteligencia,
    attributes: {
      ...(charData.attributes || {}),
      FOR: forca,
      DES: destreza,
      CON: constituicao,
      SAB: sabedoria,
      ESP: espirito,
      CAR: carisma,
      INT: inteligencia,
      forca,
      destreza,
      constituicao,
      sabedoria,
      espirito,
      carisma,
      inteligencia,
    },
    // O backend resolve a raça pelo vínculo FK (raceId) ou pelo slug (race) —
    // enviar o slug garante persistência mesmo com raceId em formato de slug (fallback offline).
    race: (charData.dadosExtras && charData.dadosExtras.race) || undefined,
    // Slug/local-id (ex.: "humano") nunca é um uuid válido para o Zod do backend —
    // nesse caso o vínculo FK é refeito pelo servidor a partir do slug.
    raceId: asUuid(charData.raceId),
    // O backend resolve a classe pelo vínculo FK (classId) ou pelo slug (class) —
    // o Dado de Vida vem da classe (a raça não define mais o dado de vida).
    classId: asUuid(charData.classId ?? charData.classeId),
    class: (charData.dadosExtras && charData.dadosExtras.class) || undefined,
    // O backend serializa a associação da classe como OBJETO em `classe` (include
    // do Sequelize) — o Zod espera texto(80). Envia só o slug legível (ou omite);
    // o vínculo real vai por classId/class.
    classe: asTextoCurto(charData.dadosExtras?.class ?? charData.classe, 80),
  };
}

export function CharacterProvider({ children }) {
  const [data, setData] = useState(() => createBlankCharacterData());
  const [hydrated, setHydrated] = useState(false);
  const [hydratedKey, setHydratedKey] = useState(null);
  const [bankUnlocked, setBankUnlocked] = useState(false);
  const [bankInput, setBankInput] = useState("");
  const [bankError, setBankError] = useState(false);
  const [syncStatus, setSyncStatus] = useState("idle");
  const [syncError, setSyncError] = useState(null);
  // Retentativa automática de sync em erros genéricos (rede/5xx/408/429):
  // backoff 5s → 10s → 20s → 40s → 60s, máx. 5 tentativas; a ficha LOCAL nunca
  // é descartada. Erros determinísticos (4xx, incl. 409/422) não repetem.
  const MAX_AUTO_RETRY = 5;
  const autoRetryRef = useRef({ attempts: 0, timer: null });
  const [autoRetryAttempt, setAutoRetryAttempt] = useState(0);
  const lastSyncErrorRef = useRef(null);
  const retrySyncRef = useRef(null);
  const latestData = useRef(data);
  const syncSequence = useRef(0);
  const skipSyncRef = useRef(false);
  // Versão remota conhecida (updatedAt do servidor). Usada para concorrência otimista;
  // não vive no estado porque cada save do servidor a invalida e re-dispararia o efeito de sync.
  const remoteVersionRef = useRef(null);

  const clearAutoRetry = () => {
    if (autoRetryRef.current.timer) clearTimeout(autoRetryRef.current.timer);
    autoRetryRef.current.timer = null;
    autoRetryRef.current.attempts = 0;
    setAutoRetryAttempt(0);
  };

  // Agenda a próxima tentativa automática (até MAX_AUTO_RETRY). `force` nunca
  // repete sozinho: sobrescrever a nuvem é decisão explícita do jogador (409).
  const scheduleAutoRetry = (error, { force = false } = {}) => {
    if (force || !isRetryableSyncError(error)) return;
    const state = autoRetryRef.current;
    if (state.attempts >= MAX_AUTO_RETRY) {
      // Esgotou as tentativas: zera o contador — a ficha segue LOCAL e o botão manual continua valendo.
      state.attempts = 0;
      setAutoRetryAttempt(0);
      return;
    }
    state.attempts += 1;
    const delay = Math.min(60000, 5000 * 2 ** (state.attempts - 1));
    setAutoRetryAttempt(state.attempts);
    if (state.timer) clearTimeout(state.timer);
    state.timer = setTimeout(() => {
      state.timer = null;
      retrySyncRef.current?.();
    }, delay);
  };

  const { activeCharacter, token, user, loading: authLoading, isMaster, upsertCharacter } = useAuth();

  // Cópia de trabalho do monstro (guia do mestre via ?inspect=...&type=npc)
  const isNpcSheet = Boolean(activeCharacter?.__npc);
  const cacheKey = isNpcSheet
    ? `rpg-npc-sheet:v1:${user?.id || "anonymous"}:${activeCharacter?.id || "default"}`
    : `bruxeiro-sheet:v2:${user?.id || "anonymous"}:${activeCharacter?.id || "default"}`;

  // Remove caches legados (v1) que podiam estar contaminados com dados de demonstração.
  useEffect(() => {
    try {
      const stale = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith("bruxeiro-sheet:") && !key.startsWith("bruxeiro-sheet:v2:")) {
          stale.push(key);
        }
      }
      stale.forEach((key) => window.localStorage.removeItem(key));
    } catch {
      // Ignora indisponibilidade do storage.
    }
  }, []);

  // O cache só é usado como fallback quando não existe personagem vindo da API.
  useEffect(() => {
    if (authLoading || activeCharacter) return;
    try {
      const saved = readSheetStore(isNpcSheet, cacheKey);
      if (saved) setData({ ...createBlankCharacterData(), ...JSON.parse(saved) });
      else setData(createBlankCharacterData());
    } catch {
      setData(createBlankCharacterData());
    } finally {
      setHydrated(true);
      setHydratedKey(cacheKey);
    }
  }, [activeCharacter, authLoading, cacheKey, isNpcSheet]);

  // Monta a ficha local a partir do personagem retornado pelo backend
  const buildSheetFromActive = (activeChar) => {
    if (!activeChar) return null;
    const blank = createBlankCharacterData();
    const atributos = {
      FOR: activeChar.forca ?? activeChar.FOR ?? activeChar.attributes?.FOR,
      DES: activeChar.destreza ?? activeChar.DES ?? activeChar.attributes?.DES,
      CON: activeChar.constituicao ?? activeChar.CON ?? activeChar.attributes?.CON,
      SAB: activeChar.sabedoria ?? activeChar.SAB ?? activeChar.attributes?.SAB,
      ESP: activeChar.espirito ?? activeChar.ESP ?? activeChar.attributes?.ESP,
      CAR: activeChar.carisma ?? activeChar.CAR ?? activeChar.attributes?.CAR,
      INT: activeChar.inteligencia ?? activeChar.INT ?? activeChar.attributes?.INT,
    };
    const pickCollection = (canonical, alias, fallback) =>
      canonical ?? alias ?? fallback;
    const moedas = Object.keys(activeChar.moedas ?? {}).length
      ? activeChar.moedas
      : (activeChar.currencies ?? {});
    return (current) => ({
      ...blank,
      ...activeChar,
      ...atributos,
      xp: activeChar.xp ?? activeChar.experiencia ?? blank.xp,
      skills: ensureCanonicalSkills(pickCollection(activeChar.pericias, activeChar.skills, blank.skills)),
      inventory: pickCollection(activeChar.itensInventario, activeChar.inventory, blank.inventory),
      contracts: pickCollection(activeChar.contratosDados, activeChar.contracts, blank.contracts),
      players: activeChar.jogadores ?? activeChar.players ?? blank.players,
      npcs: activeChar.npcs ?? blank.npcs,
      notesImages: pickCollection(activeChar.imagensAnotacoes, activeChar.notesImages, blank.notesImages),
      latina: activeChar.latina ?? moedas.latina ?? moedas.platina ?? blank.latina,
      ouro: activeChar.ouro ?? moedas.ouro ?? blank.ouro,
      prata: activeChar.prata ?? moedas.prata ?? blank.prata,
      cobre: activeChar.cobre ?? moedas.cobre ?? blank.cobre,
      abilities: pickCollection(
        activeChar.dadosExtras?.abilities,
        activeChar.abilities,
        current.abilities ?? blank.abilities ?? []
      ),
      levelAbilities: pickCollection(
        activeChar.dadosExtras?.levelAbilities,
        activeChar.levelAbilities,
        current.levelAbilities ?? blank.levelAbilities ?? {}
      ),
      dadosExtras: {
        ...blank.dadosExtras,
        ...(current.dadosExtras || {}),
        ...(activeChar.dadosExtras || {}),
        abilities: pickCollection(
          activeChar.dadosExtras?.abilities,
          activeChar.abilities,
          current.abilities ?? blank.abilities ?? []
        ),
        levelAbilities: pickCollection(
          activeChar.dadosExtras?.levelAbilities,
          activeChar.levelAbilities,
          current.levelAbilities ?? blank.levelAbilities ?? {}
        ),
      },
    });
  };

  // Atualiza ficha quando o personagem ativo da conta logada mudar
  useEffect(() => {
    if (authLoading || !activeCharacter) return;
    setHydrated(false);
    setHydratedKey(null);
    remoteVersionRef.current = activeCharacter?.updatedAt ?? null;
    setData(buildSheetFromActive(activeCharacter));
    setHydrated(true);
    setHydratedKey(cacheKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCharacter, authLoading, cacheKey]);

  const adoptRemoteCharacter = (remoteChar) => {
    if (remoteChar?.updatedAt) remoteVersionRef.current = remoteChar.updatedAt;
    setData((current) => (current.id ? current : { ...current, id: remoteChar.id, userId: remoteChar.userId ?? current.userId }));
    upsertCharacter?.(remoteChar);
  };

  // Descarta a versão remota e sobrescreve a nuvem com o rascunho local (decisão do jogador)
  const overwriteCloud = () => retrySync({ force: true });

  // Descarta a versão local e repuxa a ficha do backend (resolve conflitos 409)
  const reloadFromCloud = async () => {
    if (isNpcSheet) return false; // a cópia de trabalho é local por definição
    if (!activeCharacter?.id) return false;
    try {
      const fresh = await fetchCharacterFromBackend(activeCharacter.id, token);
      if (!fresh) return false;
      const builder = buildSheetFromActive(fresh);
      if (!builder) return false;
      skipSyncRef.current = false; // repuxar da nuvem reidrata a ficha real e reativa o sync
      remoteVersionRef.current = fresh.updatedAt ?? null;
      setData(builder);
      setSyncStatus("saved");
      setSyncError(null);
      return true;
    } catch (error) {
      setSyncError(error);
      setSyncStatus("error");
      return false;
    }
  };

  useEffect(() => {
    if (!hydrated || hydratedKey !== cacheKey) {
      return;
    }

    latestData.current = data;
    writeSheetStore(isNpcSheet, cacheKey, JSON.stringify(data));

    // Sem ficha ativa (ex.: mestre sem ficha própria): o cache local anônimo NUNCA sincroniza —
    // evita empurrar um rascunho velho para a nuvem por acidente.
    if (!activeCharacter && !isNpcSheet) {
      setSyncStatus("idle");
      return;
    }

    if (isNpcSheet) {
      // Cópia de trabalho do monstro: nunca sincroniza nem oferece conflito.
      setSyncStatus("offline");
      return;
    }
    if (skipSyncRef.current) {
      // Ficha foi "restaurada para os dados padrão" localmente: nunca sobrescrever a nuvem com isso.
      setSyncStatus("offline");
      return;
    }
    // Só sincroniza com uma ficha identificada. Nunca cai no fallback do personagem ativo:
    // após "restaurar padrão" ou importar arquivo, a ficha local não tem id e nada é enviado.
    const targetId = data?.id;
    if (!targetId) {
      // Não existe ficha vinculada: nunca cria silenciosamente uma nova a partir de dados locais.
      setSyncStatus("idle");
      return;
    }

    // Edição nova supersede qualquer retentativa automática pendente — este efeito já sincroniza.
    clearAutoRetry();

    // Sincronização em segundo plano com o backend (debounce de 800ms)
    const sequence = ++syncSequence.current;
    setSyncStatus("saving");
    setSyncError(null);
    const timer = setTimeout(() => {
      const payload = normalizeCharacterForSync({ ...data, id: targetId, updatedAt: remoteVersionRef.current ?? data?.updatedAt }, activeCharacter);
      syncCharacterWithBackend(payload, token)
        .then((result) => {
          if (sequence !== syncSequence.current) return;
          const remoteChar = result?.id ? result : result?.character ?? null;
          if (remoteChar?.updatedAt) remoteVersionRef.current = remoteChar.updatedAt;
          if (remoteChar?.id && !latestData.current?.id) {
            adoptRemoteCharacter(remoteChar);
          }
          lastSyncErrorRef.current = null;
          clearAutoRetry();
          setSyncStatus(result ? "saved" : "offline");
        })
        .catch((error) => {
          if (sequence !== syncSequence.current) return;
          lastSyncErrorRef.current = error;
          setSyncError(error);
          setSyncStatus(error.status === 409 ? "conflict" : "error");
          if (error.status !== 409) scheduleAutoRetry(error);
        });
    }, 800);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey, data, hydrated, hydratedKey, token, activeCharacter]);

  const retrySync = async (options = {}) => {
    const sequence = ++syncSequence.current;
    setSyncStatus("saving");
    setSyncError(null);
    try {
      if (isNpcSheet) {
        if (sequence === syncSequence.current) setSyncStatus("offline");
        return;
      }
      if (!activeCharacter) {
        if (sequence === syncSequence.current) setSyncStatus("idle");
        return;
      }
      if (skipSyncRef.current) {
        if (sequence === syncSequence.current) setSyncStatus("offline");
        return;
      }
      const targetId = latestData.current?.id;
      if (!targetId) {
        if (sequence === syncSequence.current) setSyncStatus("idle");
        return;
      }
      const force = options?.force === true;
      const payload = normalizeCharacterForSync({
        ...latestData.current,
        id: targetId,
        ...(force ? { force: true } : { updatedAt: remoteVersionRef.current ?? latestData.current?.updatedAt }),
      }, activeCharacter);
      const result = await syncCharacterWithBackend(payload, token);
      if (sequence !== syncSequence.current) return;
      const remoteChar = result?.id ? result : result?.character ?? null;
      if (remoteChar?.updatedAt) remoteVersionRef.current = remoteChar.updatedAt;
      if (remoteChar?.id && !latestData.current?.id) {
        adoptRemoteCharacter(remoteChar);
      }
      setSyncStatus(result ? "saved" : "offline");
      lastSyncErrorRef.current = null;
      clearAutoRetry();
    } catch (error) {
      if (sequence === syncSequence.current) {
        lastSyncErrorRef.current = error;
        setSyncError(error);
        setSyncStatus(error.status === 409 ? "conflict" : "error");
        if (error.status !== 409) scheduleAutoRetry(error, { force });
      }
    }
  };

  // Mantém a ref apontada para o retrySync mais recente (auto-retry e evento "online")
  useEffect(() => {
    retrySyncRef.current = retrySync;
  });

  // Volta a tentar sozinho quando a rede retorna (se a última falha era retentável)
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handleOnline = () => {
      const lastError = lastSyncErrorRef.current;
      if (lastError && isRetryableSyncError(lastError)) {
        clearAutoRetry();
        retrySyncRef.current?.();
      }
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Limpa o timer de retentativa ao desmontar
  useEffect(() => () => {
    if (autoRetryRef.current.timer) clearTimeout(autoRetryRef.current.timer);
  }, []);

  const upd = (key, value) => {
    setData((current) => {
      const parsedVal =
        typeof value === "number"
          ? value
          : Number.isNaN(Number(value))
            ? value
            : Number(value);
      const next = { ...current, [key]: parsedVal };
      const alias = ATTRIBUTE_ALIASES[key];
      if (alias) {
        next[alias] = parsedVal;
        next.attributes = {
          ...(current.attributes || {}),
          [key]: parsedVal,
          [alias]: parsedVal,
        };
      }
      return next;
    });
  };

  const updExtra = (key, value) => {
    setData((current) => ({
      ...current,
      dadosExtras: {
        ...(current.dadosExtras || {}),
        [key]: value,
      },
    }));
  };

  const updSkill = (index, patch) => {
    setData((current) => {
      const next = [...(current.skills || [])];
      if (next[index]) {
        next[index] = { ...next[index], ...patch };
      }
      return { ...current, skills: next };
    });
  };

  const toggleSkillTrained = (skillName) => {
    setData((current) => {
      const next = [...(current.skills || [])];
      const idx = next.findIndex((s) => s.name.toLowerCase() === String(skillName).toLowerCase());
      if (idx !== -1) {
        next[idx] = { ...next[idx], trained: !next[idx].trained };
      }
      return { ...current, skills: next };
    });
  };

  const setSkills = (newSkills) => {
    setData((current) => ({
      ...current,
      skills: Array.isArray(newSkills) ? newSkills : current.skills,
    }));
  };

  const addItem = (itemData) => {
    const payload = itemData && typeof itemData === "object" ? itemData : {};
    const name = String(payload.name ?? "").trim();
    if (!name) return; // item sem nome não é criado
    const qty = Math.max(0, Math.floor(Number(payload.qty) || 1));
    const weight = Math.max(0, Number(payload.weight ?? 1) || 0);
    const item = { id: uid(), name, qty, weight };
    if (typeof payload.descricao === "string" && payload.descricao.trim()) {
      item.descricao = payload.descricao.trim();
    }
    if (typeof payload.categoria === "string" && payload.categoria.trim()) {
      item.categoria = payload.categoria.trim();
    }
    if (typeof payload.raridade === "string" && payload.raridade.trim()) {
      item.raridade = payload.raridade.trim();
    }
    const preco = Number(payload.preco);
    if (Number.isFinite(preco) && preco >= 0 && payload.preco !== "" && payload.preco != null) {
      item.preco = preco;
      item.moeda = typeof payload.moeda === "string" && payload.moeda ? payload.moeda : "ouro";
    }
    if (payload.use?.kind) {
      item.use = { ...payload.use };
    }
    setData((current) => ({
      ...current,
      inventory: [...current.inventory, item],
    }));
  };

  const removeItem = (id) => {
    setData((current) => ({
      ...current,
      inventory: current.inventory.filter((item) => item.id !== id),
    }));
  };

  // Aplica o próximo estado de forma síncrona no ref para que cliques rápidos
  // consecutivos (Atacar/Usar) sempre partam do dado mais fresco, sem esperar o render.
  const commitSheet = (nextData) => {
    latestData.current = nextData;
    setData(nextData);
  };

  const configureItemUse = (id, usePatch) => {
    const current = latestData.current;
    commitSheet({
      ...current,
      inventory: (current.inventory || []).map((item) =>
        item.id === id ? { ...item, use: { ...(item.use || {}), ...usePatch } } : item
      ),
    });
  };

  const postItemLog = (mensagem, dados) => {
    const campanhaId = latestData.current?.campanhaId;
    if (!token || !campanhaId) return;
    postBattleLogEvent(campanhaId, { tipo: "recursos", mensagem, dados }, token).catch(() => {});
  };

  const updateDadosExtras = (patch) => {
    setData((current) => ({
      ...current,
      dadosExtras: { ...(current.dadosExtras || {}), ...patch },
    }));
  };

  // A raça é escolhida UMA ÚNICA VEZ pelo jogador; depois disso só o mestre
  // pode alterar (proteção de defesa em profundidade — a UI já trava o select e o servidor barra 403).
  // A raça NÃO define mais o Dado de Vida — ela apenas SOMA seu bônus 5e clássico
  // sobre os status definidos pelo jogador (nunca sobrescreve).
  const updateRace = (raca) => {
    if (!raca) return; // limpeza não é permitida ao jogador
    setData((current) => {
      const hadRace = Boolean(current.raceId) || Boolean(current.dadosExtras?.race);
      if (hadRace) return current; // já escolhida: no-op
      const baseAttrs = {
        FOR: current.FOR, DES: current.DES, CON: current.CON,
        SAB: current.SAB, ESP: current.ESP, CAR: current.CAR, INT: current.INT,
      };
      const boosted = addRaceBonus(baseAttrs, raca);
      return {
        ...current,
        ...boosted,
        raceId: raca.id,
        attributes: {
          ...(current.attributes || {}),
          ...boosted,
        },
        dadosExtras: {
          ...(current.dadosExtras || {}),
          race: raca.slug ?? raca.id ?? null,
        },
      };
    });
  };

  // A classe é escolhida UMA ÚNICA VEZ pelo jogador; depois disso só o mestre
  // pode alterar (mesmo contrato da raça). A classe define o DADO DE VIDA e a
  // VIDA MÁXIMA inicial do herói (só na criação — heróis evoluídos não são cortados).
  const updateClass = (classe) => {
    if (!classe) return; // limpeza não é permitida ao jogador
    setData((current) => {
      const hadClass = Boolean(current.classId) || Boolean(current.dadosExtras?.class);
      if (hadClass) return current; // já escolhida: no-op
      // Vida máxima inicial = valor máximo do Dado de Vida da classe (só no nível 1).
      const heroLevel = Math.max(1, Number(current.level) || 1);
      const initialHp = heroLevel <= 1 ? hitDieMax(classe.hitDie, 8) : null;
      return {
        ...current,
        classId: classe.id,
        ...(initialHp ? { hp: initialHp, hpMax: initialHp } : {}),
        dadosExtras: {
          ...(current.dadosExtras || {}),
          class: classe.slug ?? null,
          hitDie: classe.hitDie ?? current.dadosExtras?.hitDie ?? "1d8",
        },
      };
    });
  };

  // Subida de nível estilo D&D: a UI rola o Dado de Vida no rolador de dados
  // (com animação/modal) e aplica o ganho aqui — 1 rolagem por nível, exige XP suficiente.
  const applyLevelUp = (gain, details = {}) => {
    const current = latestData.current;
    const gate = levelUpGate(current.level, current.xp ?? current.dadosExtras?.xp ?? 0);
    if (!gate.ok) {
      return { ok: false, message: gate.message };
    }
    const appliedGain = Math.max(1, Math.floor(Number(gain) || 1));
    commitSheet({
      ...current,
      level: gate.nextLevel,
      hpMax: (Number(current.hpMax) || 1) + appliedGain,
      hp: (Number(current.hp) || 0) + appliedGain,
      // A subida consome a liberação: o próximo nível exige um novo feito liberado.
      dadosExtras: { ...(current.dadosExtras || {}), levelUpLiberado: false },
    });
    const hitDie = details.hitDie || current.dadosExtras?.hitDie || "1d8";
    postItemLog(`Subiu para o nível ${gate.nextLevel} (+${appliedGain} HP máx. — Dado de Vida ${hitDie}).`, {
      level: gate.nextLevel,
      hpMaxGain: appliedGain,
      hitDie,
      ...details,
    });
    return { ok: true, level: gate.nextLevel, gain: appliedGain, hitDie };
  };

  const consumeItem = (id) => {
    const current = latestData.current;
    const result = applyItemUse(current.inventory || [], current.dadosExtras?.activeEffects || [], id);
    if (!result.ok) return result;
    commitSheet({
      ...current,
      inventory: result.inventory,
      dadosExtras: { ...(current.dadosExtras || {}), activeEffects: result.activeEffects },
    });
    postItemLog(result.message, { itemId: id, ...(result.logDados || {}) });
    return result;
  };

  const tickActiveEffect = (effectId, amount = 1) => {
    const current = latestData.current;
    const effects = current.dadosExtras?.activeEffects || [];
    const target = effects.find((effect) => effect.id === effectId);
    if (!target) return { expired: null };
    const remaining = Math.max(0, Number(target.remaining ?? 0) - amount);
    const updated =
      remaining === 0
        ? effects.filter((effect) => effect.id !== effectId)
        : effects.map((effect) => (effect.id === effectId ? { ...effect, remaining } : effect));
    commitSheet({
      ...current,
      dadosExtras: { ...(current.dadosExtras || {}), activeEffects: updated },
    });
    return { expired: remaining === 0 ? target : null };
  };

  // Avança uma rodada: decrementa TODOS os efeitos temporizados em "rodadas" e expira os zerados
  const advanceRoundEffects = () => {
    const current = latestData.current;
    const effects = current.dadosExtras?.activeEffects || [];
    if (!effects.some((effect) => effect.unidade === "rodadas")) return [];
    const { activeEffects, expired } = tickActiveEffects(effects, "rodadas", 1);
    commitSheet({
      ...current,
      dadosExtras: { ...(current.dadosExtras || {}), activeEffects },
    });
    for (const effect of expired) {
      postItemLog(`Efeito "${effect.nome}" expirou (${effect.origem}).`, { efeito: effect.nome, origem: effect.origem });
    }
    return expired;
  };

  const removeActiveEffect = (effectId) => {
    const current = latestData.current;
    commitSheet({
      ...current,
      dadosExtras: {
        ...(current.dadosExtras || {}),
        activeEffects: (current.dadosExtras?.activeEffects || []).filter((effect) => effect.id !== effectId),
      },
    });
  };

  /**
   * Aplica descanso completo no acampamento em uma única atualização atômica:
   * PV, PE, Insanidade, consumo opcional de suprimento, limpeza de efeitos e horas de treino.
   */
  const applyCampRest = ({
    hp,
    peCurrent,
    insanityCurrent,
    trainingAbilityId = null,
    trainingHours = 0,
    supplyItemId = null,
    clearEffectsType = null,
    logMessage = "",
    logDados = {},
  } = {}) => {
    const current = latestData.current;
    const prevExtras = current.dadosExtras || {};
    let nextInventory = current.inventory || [];
    let supplyResult = { ok: false, itemName: null, remainingQty: 0 };

    if (supplyItemId) {
      supplyResult = consumeSupplyItem(nextInventory, supplyItemId);
      if (supplyResult.ok) {
        nextInventory = supplyResult.inventory;
      }
    }

    let nextActiveEffects = prevExtras.activeEffects || [];
    let clearedEffects = [];
    if (clearEffectsType) {
      const fx = clearEffectsOnRest(nextActiveEffects, clearEffectsType);
      nextActiveEffects = fx.activeEffects;
      clearedEffects = fx.cleared;
    }

    let nextAbilities = current.abilities || [];
    let trainedAbilityName = null;
    if (trainingAbilityId && trainingHours > 0) {
      nextAbilities = nextAbilities.map((hab) => {
        if (hab.id !== trainingAbilityId || !podeTreinarHabilidade(hab)) return hab;
        trainedAbilityName = hab.name || "Habilidade";
        return avancarTreinoHabilidade(hab, trainingHours);
      });
    }

    const nextExtras = {
      ...prevExtras,
      ...(typeof peCurrent === "number" ? { peCurrent } : {}),
      ...(typeof insanityCurrent === "number" ? { insanityCurrent } : {}),
      activeEffects: nextActiveEffects,
      abilities: nextAbilities,
    };

    commitSheet({
      ...current,
      ...(typeof hp === "number" ? { hp } : {}),
      inventory: nextInventory,
      abilities: nextAbilities,
      dadosExtras: nextExtras,
    });

    if (logMessage) {
      postItemLog(logMessage, {
        ...logDados,
        ...(supplyResult.ok ? { supplyConsumed: supplyResult.itemName, supplyRemaining: supplyResult.remainingQty } : {}),
        ...(clearedEffects.length > 0 ? { effectsCleared: clearedEffects.length } : {}),
        ...(trainedAbilityName ? { trainedAbility: trainedAbilityName, trainingHours } : {}),
      });
    }

    return {
      supplyResult,
      clearedEffects,
      trainedAbilityName,
    };
  };

  const repairCampItem = (itemId) => {
    const current = latestData.current;
    const res = repairInventoryItem(current.inventory || [], itemId);
    if (!res.ok) return res;
    commitSheet({
      ...current,
      inventory: res.inventory,
    });
    postItemLog(`Equipamento reparado no acampamento: ${res.itemName} (${res.before} → ${res.after}/${res.max}).`, {
      itemId,
      itemName: res.itemName,
      durabilityBefore: res.before,
      durabilityAfter: res.after,
    });
    return res;
  };

  const repairAllCampItems = () => {
    const current = latestData.current;
    const res = repairAllInventoryItems(current.inventory || []);
    if (!res.ok) return res;
    commitSheet({
      ...current,
      inventory: res.inventory,
    });
    postItemLog(`Manutenção no acampamento: ${res.repairedCount} equipamento(s) restaurado(s).`, {
      repairedCount: res.repairedCount,
    });
    return res;
  };

  const updItem = (id, patch) => {
    setData((current) => ({
      ...current,
      inventory: current.inventory.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const addContract = (values = {}) => {
    setData((current) => ({
      ...current,
      contracts: [...current.contracts, {
        id: uid(),
        title: typeof values.title === "string" ? values.title : "",
        reward: typeof values.reward === "string" ? values.reward : "",
        done: Boolean(values.done),
      }],
    }));
  };

  const removeContract = (id) => {
    setData((current) => ({
      ...current,
      contracts: current.contracts.filter((contract) => contract.id !== id),
    }));
  };

  const updContract = (id, patch) => {
    setData((current) => ({
      ...current,
      contracts: current.contracts.map((contract) => (contract.id === id ? { ...contract, ...patch } : contract)),
    }));
  };

  const addPerson = (list, values = {}) => {
    const image = values.image && typeof values.image === "object"
      ? {
          ...(typeof values.image.url === "string" ? { url: values.image.url } : {}),
          ...(values.image.id !== undefined && values.image.id !== null
            ? {
                id: String(values.image.id),
                ...(typeof values.image.name === "string" ? { name: values.image.name } : {}),
              }
            : {}),
        }
      : null;
    setData((current) => ({
      ...current,
      [list]: [...current[list], {
        id: uid(),
        name: typeof values.name === "string" ? values.name : "",
        note: typeof values.note === "string" ? values.note : "",
        ...(image && Object.keys(image).length > 0 ? { image } : {}),
      }],
    }));
  };

  const removePerson = (list, id) => {
    setData((current) => ({
      ...current,
      [list]: current[list].filter((person) => person.id !== id),
    }));
  };

  const updPerson = (list, id, patch) => {
    setData((current) => ({
      ...current,
      [list]: current[list].map((person) => (person.id === id ? { ...person, ...patch } : person)),
    }));
  };

  const updBank = (index, item) => {
    setData((current) => {
      const next = [...current.bankSlots];
      next[index] = { item };
      return { ...current, bankSlots: next };
    });
  };

  const depositToBank = (slotIndex, inventoryItemId, qty) => {
    setData((current) => {
      const slot = current.bankSlots[slotIndex];
      const item = (current.inventory || []).find((entry) => entry.id === inventoryItemId);
      if (!slot || slot.item || !item) return current;
      const itemQty = Math.max(1, Number(item.qty ?? item.quantidade) || 1);
      const amount = Math.min(Math.max(1, Math.floor(Number(qty) || itemQty)), itemQty);
      const weight = Number(item.weight ?? item.peso) > 0 ? Number(item.weight ?? item.peso) : 1;
      const next = [...current.bankSlots];
      next[slotIndex] = {
        item: item.name,
        qty: amount,
        weight,
        storedItem: { ...item, id: uid(), qty: amount },
      };
      const remaining = itemQty - amount;
      const inventory = remaining > 0
        ? current.inventory.map((entry) =>
            entry.id === inventoryItemId
              ? { ...entry, qty: remaining, quantidade: remaining, esgotado: false, depleted: false }
              : entry
          )
        : current.inventory.filter((entry) => entry.id !== inventoryItemId);
      return { ...current, bankSlots: next, inventory };
    });
  };

  const withdrawFromBank = (slotIndex, qty) => {
    setData((current) => {
      const slot = current.bankSlots[slotIndex];
      if (!slot?.item) return current;
      const slotQty = Math.max(1, Number(slot.qty) || 1);
      const amount = Math.min(Math.max(1, Math.floor(Number(qty) || slotQty)), slotQty);
      const weight = Number(slot.weight ?? slot.storedItem?.weight ?? slot.storedItem?.peso) > 0
        ? Number(slot.weight ?? slot.storedItem?.weight ?? slot.storedItem?.peso)
        : 1;
      const stored = slot.storedItem && typeof slot.storedItem === "object" ? slot.storedItem : null;
      const base = stored ? { ...stored } : { name: slot.item, weight };
      const restored = { ...base, id: uid(), qty: amount, weight };
      if (stored?.quantidade != null) restored.quantidade = amount;
      const next = [...current.bankSlots];
      const remaining = slotQty - amount;
      next[slotIndex] = remaining > 0
        ? { ...slot, qty: remaining, storedItem: stored ? { ...stored, qty: remaining } : undefined }
        : { item: "" };
      return {
        ...current,
        bankSlots: next,
        inventory: [...current.inventory, restored],
      };
    });
  };

  const addAbility = (ability, isMasterActor = false) => {
    const id = ability?.id || uid();
    const baseAbility = {
      id,
      name: ability?.name || "Nova Habilidade",
      type: ability?.type || "ativa",
      reqLevel: Number(ability?.reqLevel) || 1,
      cost: ability?.cost || "1 PE",
      attr: ability?.attr || "FOR",
      rollFormula: ability?.rollFormula || "",
      damageType: ability?.damageType || "",
      range: ability?.range || "Corpo a corpo",
      description: ability?.description || "",
      trainingHours: Number(ability?.trainingHours) || 0,
      masteryLevel: ability?.masteryLevel || "aprendiz",
      isTraining: false,
      ...ability,
    };
    const newAbility = criarSolicitacaoHabilidade(baseAbility, isMasterActor || isMaster);
    setData((current) => {
      const list = current.abilities || [];
      const nextAbilities = [...list, newAbility];
      let nextLevelAbilities = current.levelAbilities || current.dadosExtras?.levelAbilities || {};
      if (ability?.assignToLevel) {
        nextLevelAbilities = {
          ...nextLevelAbilities,
          [Number(ability.assignToLevel)]: newAbility.id,
        };
      }
      return {
        ...current,
        abilities: nextAbilities,
        levelAbilities: nextLevelAbilities,
        dadosExtras: {
          ...(current.dadosExtras || {}),
          abilities: nextAbilities,
          levelAbilities: nextLevelAbilities,
        },
      };
    });
    return newAbility;
  };

  const removeAbility = (id) => {
    setData((current) => {
      const list = current.abilities || [];
      const nextAbilities = list.filter((hab) => hab.id !== id);
      const prevLevelAbilities = current.levelAbilities || current.dadosExtras?.levelAbilities || {};
      const nextLevelAbilities = { ...prevLevelAbilities };
      for (const [lvl, habId] of Object.entries(nextLevelAbilities)) {
        if (habId === id) {
          delete nextLevelAbilities[lvl];
        }
      }
      return {
        ...current,
        abilities: nextAbilities,
        levelAbilities: nextLevelAbilities,
        dadosExtras: {
          ...(current.dadosExtras || {}),
          abilities: nextAbilities,
          levelAbilities: nextLevelAbilities,
        },
      };
    });
  };

  const updAbility = (id, patch, isMasterActor = false) => {
    setData((current) => {
      const list = current.abilities || [];
      const isMasterEffective = isMasterActor || isMaster;
      const nextAbilities = list.map((hab) => {
        if (hab.id !== id) return hab;
        const updated = { ...hab, ...patch, updatedAt: new Date().toISOString() };
        // Toda edição realizada por jogador re-submete a habilidade para aprovação do Mestre
        if (!isMasterEffective) {
          updated.approvalStatus = "pendente";
          updated.submittedBy = "jogador";
          updated.masterFeedback = null;
        }
        return updated;
      });
      return {
        ...current,
        abilities: nextAbilities,
        dadosExtras: {
          ...(current.dadosExtras || {}),
          abilities: nextAbilities,
        },
      };
    });
  };

  const approveAbility = (id, feedback = null) => {
    setData((current) => {
      const list = current.abilities || [];
      const nextAbilities = list.map((hab) => (hab.id === id ? aprovarHabilidade(hab, feedback) : hab));
      return {
        ...current,
        abilities: nextAbilities,
        dadosExtras: {
          ...(current.dadosExtras || {}),
          abilities: nextAbilities,
        },
      };
    });
  };

  const rejectAbility = (id, feedback = "Rejeitada pelo mestre.") => {
    setData((current) => {
      const list = current.abilities || [];
      const nextAbilities = list.map((hab) => (hab.id === id ? rejeitarHabilidade(hab, feedback) : hab));
      return {
        ...current,
        abilities: nextAbilities,
        dadosExtras: {
          ...(current.dadosExtras || {}),
          abilities: nextAbilities,
        },
      };
    });
  };

  const trainAbility = (id, hours = 1) => {
    setData((current) => {
      const list = current.abilities || [];
      const nextAbilities = list.map((hab) => {
        if (hab.id !== id) return hab;
        if (!podeTreinarHabilidade(hab)) {
          return hab;
        }
        return avancarTreinoHabilidade(hab, hours);
      });
      return {
        ...current,
        abilities: nextAbilities,
        dadosExtras: {
          ...(current.dadosExtras || {}),
          abilities: nextAbilities,
        },
      };
    });
  };

  const setAbilityTrainingFocus = (id) => {
    setData((current) => {
      const list = current.abilities || [];
      const target = list.find((h) => h.id === id);
      if (target && !podeTreinarHabilidade(target)) {
        return current;
      }
      const nextAbilities = list.map((hab) => ({
        ...hab,
        isTraining: hab.id === id ? !hab.isTraining : false,
      }));
      return {
        ...current,
        abilities: nextAbilities,
        dadosExtras: {
          ...(current.dadosExtras || {}),
          abilities: nextAbilities,
        },
      };
    });
  };

  const assignLevelAbility = (level, abilityId) => {
    const lvlNum = Number(level);
    if (!lvlNum || lvlNum < 1 || lvlNum > 20) return;
    setData((current) => {
      const prev = current.levelAbilities || current.dadosExtras?.levelAbilities || {};
      const nextLevelAbilities = {
        ...prev,
        [lvlNum]: abilityId,
      };
      return {
        ...current,
        levelAbilities: nextLevelAbilities,
        dadosExtras: {
          ...(current.dadosExtras || {}),
          levelAbilities: nextLevelAbilities,
        },
      };
    });
  };

  const unassignLevelAbility = (level) => {
    const lvlNum = Number(level);
    if (!lvlNum) return;
    setData((current) => {
      const prev = current.levelAbilities || current.dadosExtras?.levelAbilities || {};
      const nextLevelAbilities = { ...prev };
      delete nextLevelAbilities[lvlNum];
      return {
        ...current,
        levelAbilities: nextLevelAbilities,
        dadosExtras: {
          ...(current.dadosExtras || {}),
          levelAbilities: nextLevelAbilities,
        },
      };
    });
  };

  const tryUnlock = async () => {
    if (!activeCharacter?.id) {
      setBankError(true);
      return;
    }
    const remoteResult = await verifyBankPasswordOnBackend(activeCharacter.id, bankInput);
    // Senha personalizada da ficha ou senha do login do dono — validadas pelo servidor.
    // Offline: sem validação local (não há senha em texto puro no navegador).
    if (remoteResult === true) {
      setBankUnlocked(true);
      setBankError(false);
      return;
    }
    setBankError(true);
  };

  // Importa um backup JSON por cima da ficha ATIVA (a UI exige confirmação tipada).
  // Identidade do arquivo é descartada: id/userId/campanhaId vêm da ficha ativa da sessão.
  // Sem ficha ativa, o conteúdo fica só no navegador e nunca é sincronizado.
  const loadCharacter = (importedData) => {
    if (importedData && typeof importedData === "object") {
      const { id: _id, userId: _userId, campanhaId: _campanhaId, ...imported } = importedData;
      const currentId = activeCharacter?.id;
      skipSyncRef.current = false; // restauração explícita reidrata a ficha e reativa o sync
      setData({
        ...createBlankCharacterData(),
        ...imported,
        ...(currentId ? { id: currentId, userId: activeCharacter?.userId } : {}),
      });
    }
  };

  const resetCharacter = () => {
    skipSyncRef.current = true; // nunca sincroniza a ficha em branco por cima da nuvem
    setData(createBlankCharacterData());
    removeSheetStore(isNpcSheet, cacheKey);
  };

  const value = {
    data,
    setData,
    loadCharacter,
    resetCharacter,
    hydrated,
    bankUnlocked,
    setBankUnlocked,
    bankInput,
    setBankInput,
    bankError,
    syncStatus,
    syncError,
    autoRetryAttempt,
    retrySync,
    reloadFromCloud,
    overwriteCloud,
    setBankError,
    upd,
    updExtra,
    updSkill,
    toggleSkillTrained,
    setSkills,
    addItem,
    removeItem,
    updItem,
    configureItemUse,
    consumeItem,
    tickActiveEffect,
    advanceRoundEffects,
    removeActiveEffect,
    applyCampRest,
    repairCampItem,
    repairAllCampItems,
    updateDadosExtras,
    updateRace,
    updateClass,
    applyLevelUp,
    addContract,
    removeContract,
    updContract,
    addPerson,
    removePerson,
    updPerson,
    updBank,
    depositToBank,
    withdrawFromBank,
    tryUnlock,
    addAbility,
    removeAbility,
    updAbility,
    approveAbility,
    rejectAbility,
    trainAbility,
    setAbilityTrainingFocus,
    assignLevelAbility,
    unassignLevelAbility,
  };

  return <CharacterContext.Provider value={value}>{children}</CharacterContext.Provider>;

}

function uid() {
  const cryptoObj = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (cryptoObj?.getRandomValues) {
    const bytes = new Uint8Array(8);
    cryptoObj.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
}

export function useCharacter() {
  const context = useContext(CharacterContext);

  if (!context) {
    throw new Error("useCharacter must be used within a CharacterProvider");
  }

  return context;
}
