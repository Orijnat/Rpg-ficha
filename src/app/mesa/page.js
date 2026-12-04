"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Crown,
  Dices,
  FileText,
  Map,
  Package,
  RefreshCw,
  ScrollText,
  Swords,
} from "lucide-react";
import RecursosCombate from "../components/RecursosCombate";
import { Card, HPBar, SectionHeader } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useCharacter } from "../context/CharacterContext";
import { useDice } from "../context/DiceContext";
import { listBattleLog, listCampaigns, listEncounters } from "../../lib/api";
import {
  formatSessionLogTime,
  getActiveEncounterSummary,
  getRecentBattleLogEntries,
} from "../../lib/sessionOverview";

const DanoCuraPainel = dynamic(() => import("../components/DanoCuraPainel"), { ssr: false });

const PLAYER_ACTIONS = [
  { href: "/personagem", label: "Ficha", description: "Atributos, PV e ações do herói.", icon: <BookOpen size={18} /> },
  { href: "/mapa-tatico", label: "Mapa tático", description: "Acompanhe a posição da mesa.", icon: <Map size={18} /> },
  { href: "/anotacoes", label: "Diário", description: "Consulte suas anotações da aventura.", icon: <FileText size={18} /> },
  { href: "/inventario", label: "Inventário", description: "Acesse equipamentos, itens e consumíveis.", icon: <Package size={18} /> },
];

const MASTER_ACTIONS = [
  { href: "/admin/encontros", label: "Encontros", description: "Conduza o combate e a iniciativa.", icon: <Swords size={18} /> },
  { href: "/mapa-tatico", label: "Mapa tático", description: "Abra o mapa compartilhado da mesa.", icon: <Map size={18} /> },
  { href: "/admin/sessoes", label: "Sessões & cenas", description: "Consulte cenas, objetivos e registros.", icon: <BookOpen size={18} /> },
  { href: "/admin/notas", label: "Segredos & notas", description: "Acesse as ferramentas privadas do mestre.", icon: <FileText size={18} /> },
];

function QuickAction({ action }) {
  return (
    <Link
      href={action.href}
      className="group flex min-h-16 items-center gap-3 rounded-xl border border-primary/20 bg-background/45 p-3 transition hover:border-primary/50 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary" aria-hidden="true">
        {action.icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-cinzel text-sm font-bold text-foreground">{action.label}</span>
        <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">{action.description}</span>
      </span>
      <ArrowRight size={16} className="shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
    </Link>
  );
}

export default function MesaPage() {
  const { activeCharacter, isMaster, isInspecting, token } = useAuth();
  const { data, hydrated } = useCharacter();
  const { requestRoll } = useDice();
  const [campaigns, setCampaigns] = useState([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState("");
  const [encounterInfo, setEncounterInfo] = useState({ status: "idle", summary: null, error: "" });
  const [battleLog, setBattleLog] = useState({ campaignId: "", status: "idle", entries: [], error: "" });
  const [logRefreshKey, setLogRefreshKey] = useState(0);
  const isMasterView = isMaster && !isInspecting;
  const canShowSessionLog = isMasterView || (!isMaster && !isInspecting);
  const characterCampaignId = data?.campanhaId || activeCharacter?.campanhaId || "";
  const logCampaignId = String(
    isMasterView ? selectedCampaignId : canShowSessionLog ? characterCampaignId : ""
  );
  const hasCurrentLog = battleLog.campaignId === logCampaignId;
  const isCharacterLoading = Boolean(activeCharacter?.id && !hydrated);
  const hasCharacter = Boolean(hydrated && activeCharacter?.id && data?.id);
  const actions = isMasterView ? MASTER_ACTIONS : PLAYER_ACTIONS;
  const characterName = data?.name || activeCharacter?.name || activeCharacter?.nome || "Aventureiro";
  const currentHp = Math.max(0, Number(data?.hp) || 0);
  const maxHp = Math.max(1, Number(data?.hpMax) || 1);
  const extras = data?.dadosExtras || {};
  const peCurrent = Math.max(0, Number(extras.peCurrent) || 0);
  const peMax = Math.max(0, Number(extras.peMax) || 0);

  const handleQuickRoll = () => {
    requestRoll({ sides: 20, label: "Rolagem rápida da sessão", allowContest: false });
  };

  useEffect(() => {
    if (!isMasterView || !token) {
      setCampaigns([]);
      setSelectedCampaignId("");
      setEncounterInfo({ status: "idle", summary: null, error: "" });
      return undefined;
    }

    let cancelled = false;
    setEncounterInfo({ status: "loading", summary: null, error: "" });
    listCampaigns(token)
      .then((result) => {
        if (cancelled) return;
        const availableCampaigns = Array.isArray(result) ? result : [];
        setCampaigns(availableCampaigns);
        setSelectedCampaignId((currentId) =>
          availableCampaigns.some((campaign) => String(campaign.id) === currentId)
            ? currentId
            : String(availableCampaigns[0]?.id || "")
        );
        if (availableCampaigns.length === 0) {
          setEncounterInfo({ status: "no-campaigns", summary: null, error: "" });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setCampaigns([]);
          setSelectedCampaignId("");
          setEncounterInfo({ status: "error", summary: null, error: error.message });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isMasterView, token]);

  useEffect(() => {
    if (!isMasterView || !token || !selectedCampaignId) return undefined;

    let cancelled = false;
    let fetching = false;
    setEncounterInfo({ status: "loading", summary: null, error: "" });

    const refreshEncounter = async () => {
      if (fetching) return;
      fetching = true;
      try {
        const encounters = await listEncounters(selectedCampaignId, token);
        if (!cancelled) {
          setEncounterInfo({
            status: "ready",
            summary: getActiveEncounterSummary(encounters),
            error: "",
          });
        }
      } catch (error) {
        if (!cancelled) setEncounterInfo({ status: "error", summary: null, error: error.message });
      } finally {
        fetching = false;
      }
    };

    refreshEncounter();
    const intervalId = window.setInterval(refreshEncounter, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [isMasterView, selectedCampaignId, token]);

  useEffect(() => {
    if (!token || !logCampaignId) {
      setBattleLog({
        campaignId: logCampaignId,
        status: logCampaignId && !token ? "error" : "unavailable",
        entries: [],
        error: logCampaignId && !token ? "Sua sessão expirou. Entre novamente para acompanhar o registro." : "",
      });
      return undefined;
    }

    let cancelled = false;
    let fetching = false;
    setBattleLog((current) => ({
      campaignId: logCampaignId,
      status: current.campaignId === logCampaignId && current.entries.length ? "refreshing" : "loading",
      entries: current.campaignId === logCampaignId ? current.entries : [],
      error: "",
    }));

    const refreshBattleLog = async () => {
      if (cancelled || fetching) return;
      fetching = true;
      try {
        const response = await listBattleLog(logCampaignId, { limit: 8 }, token);
        if (!cancelled) {
          setBattleLog({
            campaignId: logCampaignId,
            status: "ready",
            entries: getRecentBattleLogEntries(response),
            error: "",
          });
        }
      } catch (error) {
        if (!cancelled) {
          setBattleLog((current) => {
            const hasCachedEntries = current.campaignId === logCampaignId && current.entries.length > 0;
            return {
              campaignId: logCampaignId,
              status: hasCachedEntries ? "stale" : "error",
              entries: hasCachedEntries ? current.entries : [],
              error: error.message || "Falha ao carregar o registro da sessão.",
            };
          });
        }
      } finally {
        fetching = false;
      }
    };

    refreshBattleLog();
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") refreshBattleLog();
    }, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [logCampaignId, logRefreshKey, token]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Card variant={isMasterView ? "war-room" : "grimoire"} className="border-primary/30 p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-primary">
              {isMasterView ? <Crown size={15} aria-hidden="true" /> : <Swords size={15} aria-hidden="true" />}
              {isMasterView ? "Central do mestre" : "Aventura em andamento"}
            </p>
            <h1 className="font-decorative text-2xl font-black text-foreground sm:text-3xl">
              Durante a sessão
            </h1>
            <p className="mt-2 font-journal text-base leading-6 text-muted-foreground sm:text-lg">
              {isMasterView
                ? "Acesse combate, mapa e preparação da campanha sem procurar pelas ferramentas."
                : "Seus recursos e atalhos de jogo reunidos em um só lugar."}
            </p>
          </div>
          <button
            type="button"
            onClick={handleQuickRoll}
            className="flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-primary/50 bg-primary/15 px-5 py-3 font-cinzel text-sm font-bold text-primary transition hover:bg-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Dices size={18} aria-hidden="true" />
            Rolar d20
          </button>
        </div>
      </Card>

      {isCharacterLoading && !isMasterView ? (
        <Card>
          <p role="status" className="text-sm text-muted-foreground">Carregando a ficha ativa…</p>
        </Card>
      ) : hasCharacter ? (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {isInspecting ? "Ficha em consulta" : "Herói ativo"}
              </p>
              <h2 className="mt-1 font-cinzel text-xl font-black text-foreground">{characterName}</h2>
              <p className="mt-1 text-sm text-muted-foreground">Nível {Number(data?.level) || 1}</p>
            </div>
            <Link
              href="/personagem"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-primary/30 px-3 py-2 text-sm font-semibold text-primary transition hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Abrir ficha <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1.4fr)_repeat(2,minmax(0,1fr))] sm:items-center">
            <div>
              <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                <span className="font-semibold text-foreground">Pontos de vida</span>
                <span className="font-mono font-bold text-foreground" aria-label={`${currentHp} de ${maxHp} pontos de vida`}>
                  {currentHp} / {maxHp} PV
                </span>
              </div>
              <HPBar hp={currentHp} max={maxHp} />
            </div>
            <div className="rounded-xl border border-primary/15 bg-background/40 p-3">
              <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Classe de armadura</span>
              <span className="mt-1 block font-cinzel text-xl font-bold text-foreground">{Number(extras.armorClass ?? 10)}</span>
            </div>
            <div className="rounded-xl border border-primary/15 bg-background/40 p-3">
              <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Pontos de energia</span>
              <span className="mt-1 block font-cinzel text-xl font-bold text-foreground">
                {peMax > 0 ? `${peCurrent} / ${peMax}` : "Não configurado"}
              </span>
            </div>
          </div>
        </Card>
      ) : !isMasterView ? (
        <Card className="border-amber-400/25">
          <h2 className="font-cinzel text-base font-bold text-foreground">Nenhuma ficha ativa</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Abra sua ficha para acompanhar PV, recursos e ações durante a aventura.
          </p>
          <Link href="/personagem" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg border border-primary/30 px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            Abrir ficha <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </Card>
      ) : null}

      <section aria-label="Atalhos da mesa" className="space-y-4">
        <SectionHeader
          title="Atalhos da mesa"
          subtitle={isMasterView ? "Ferramentas de condução para esta sessão." : "Vá direto ao que precisa durante a partida."}
          icon={<Swords size={18} />}
        />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {actions.map((action) => <QuickAction key={action.href} action={action} />)}
        </div>
      </section>

      {hasCharacter && !isMasterView && (
        <section aria-label="Painéis de combate do personagem" className="grid items-start gap-4 xl:grid-cols-2">
          <Card className="space-y-4">
            <SectionHeader title="Vitalidade" subtitle="Registre dano ou cura sem sair da mesa." icon={<Swords size={17} />} />
            <DanoCuraPainel />
          </Card>
          <Card className="space-y-4">
            <SectionHeader title="Recursos de combate" subtitle="Iniciativa, defesa e recursos do herói." icon={<Crown size={17} />} />
            <RecursosCombate />
          </Card>
        </section>
      )}

      {isMasterView && (
        <section aria-label="Resumo do combate" className="space-y-4">
          <SectionHeader
            title="Combate atual"
            subtitle="Acompanhe o encontro ativo e o turno sem sair da central."
            icon={<Activity size={18} />}
          />
          <Card className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {campaigns.length > 1 ? (
                <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
                  Campanha
                  <select
                    value={selectedCampaignId}
                    onChange={(event) => setSelectedCampaignId(event.target.value)}
                    className="min-h-11 rounded-lg border border-border bg-input-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {campaigns.map((campaign) => (
                      <option key={campaign.id} value={campaign.id}>{campaign.nome}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="text-sm font-semibold text-foreground">
                  {campaigns[0]?.nome || "Campanha"}
                </p>
              )}
              <p className="text-xs text-muted-foreground">Atualização automática a cada 5 segundos</p>
            </div>

            {encounterInfo.status === "loading" && (
              <p role="status" className="text-sm text-muted-foreground">Carregando o encontro ativo…</p>
            )}
            {encounterInfo.status === "error" && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive-foreground">
                Não foi possível atualizar o combate: {encounterInfo.error}
              </p>
            )}
            {encounterInfo.status === "no-campaigns" && (
              <div className="rounded-lg border border-primary/15 bg-background/40 p-4">
                <p className="text-sm text-muted-foreground">Você ainda não tem uma campanha para acompanhar.</p>
                <Link href="/admin/campanhas" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline">
                  Criar ou abrir campanha <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            )}
            {encounterInfo.status === "ready" && !encounterInfo.summary && (
              <div className="rounded-lg border border-primary/15 bg-background/40 p-4">
                <p className="text-sm text-muted-foreground">Nenhum encontro está ativo nesta campanha.</p>
                <Link href="/admin/encontros" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline">
                  Abrir encontros <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            )}

            {encounterInfo.summary && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Encontro em andamento</p>
                    <h3 className="mt-1 font-cinzel text-lg font-bold text-foreground">
                      {encounterInfo.summary.encounter.nome || "Encontro sem nome"}
                    </h3>
                  </div>
                  <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-sm font-bold text-primary">
                    Rodada {encounterInfo.summary.round}
                  </span>
                </div>

                {encounterInfo.summary.currentTurn ? (
                  <div role="status" className="rounded-xl border border-primary/30 bg-primary/10 p-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-primary">Turno atual</p>
                    <p className="mt-1 font-cinzel text-base font-bold text-foreground">
                      {encounterInfo.summary.currentTurn.name || "Combatente"}
                    </p>
                  </div>
                ) : (
                  <p role="status" className="text-sm text-muted-foreground">
                    {encounterInfo.summary.combatants.length > 0
                      ? "A ordem de turno ainda não foi iniciada."
                      : "Adicione combatentes para iniciar a ordem de iniciativa."}
                  </p>
                )}

                {encounterInfo.summary.combatants.length > 0 && (
                  <ol aria-label="Ordem de iniciativa" className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2">
                    {encounterInfo.summary.combatants.map((combatant, index) => {
                      const isCurrentTurn = index === encounterInfo.summary.currentTurnIndex;
                      const initiative = Number(combatant.initiative);
                      return (
                        <li
                          key={combatant.id || `${combatant.name || "combatente"}-${index}`}
                          aria-current={isCurrentTurn ? "step" : undefined}
                          className={`flex items-center justify-between gap-3 rounded-lg border p-3 text-sm ${
                            isCurrentTurn
                              ? "border-primary/40 bg-primary/10 text-foreground"
                              : "border-border bg-background/40 text-muted-foreground"
                          }`}
                        >
                          <span className="min-w-0 truncate font-semibold">
                            {index + 1}. {combatant.name || `Combatente ${index + 1}`}
                          </span>
                          <span className="shrink-0 font-mono text-xs">
                            {Number.isFinite(initiative) ? `Ini ${initiative}` : "Sem iniciativa"}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                )}

                <Link href="/admin/encontros" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-primary/30 px-3 py-2 text-sm font-semibold text-primary transition hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  Gerenciar combate <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            )}
          </Card>
        </section>
      )}

      {canShowSessionLog && (
        <section aria-label="Registro da sessão" className="space-y-4">
          <SectionHeader
            title="Ações recentes"
            subtitle="Rolagens e acontecimentos compartilhados no encontro."
            icon={<ScrollText size={18} />}
          />
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">Atualização automática a cada 10 segundos enquanto esta página estiver aberta.</p>
              <button
                type="button"
                onClick={() => setLogRefreshKey((current) => current + 1)}
                disabled={!logCampaignId || battleLog.status === "loading" || battleLog.status === "refreshing"}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-primary/30 px-3 py-2 text-sm font-semibold text-primary transition hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw size={15} className={battleLog.status === "loading" || battleLog.status === "refreshing" ? "animate-spin" : ""} aria-hidden="true" />
                Atualizar
              </button>
            </div>

            {!logCampaignId && (
              <p className="rounded-lg border border-primary/15 bg-background/40 p-3 text-sm text-muted-foreground">
                {canShowSessionLog && !isMasterView
                  ? "Vincule seu personagem a uma campanha para acompanhar o registro compartilhado."
                  : "Selecione uma campanha para acompanhar as ações."}
              </p>
            )}
            {logCampaignId && (battleLog.campaignId !== logCampaignId || battleLog.status === "loading") && (
              <p role="status" className="text-sm text-muted-foreground">Carregando ações recentes…</p>
            )}
            {hasCurrentLog && battleLog.status === "error" && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive-foreground">
                Não foi possível carregar o registro: {battleLog.error}
              </p>
            )}
            {hasCurrentLog && battleLog.status === "stale" && (
              <p role="status" className="text-sm text-amber-300">
                Sem conexão com o servidor. Exibindo as últimas ações carregadas; {battleLog.error}
              </p>
            )}
            {hasCurrentLog && battleLog.status === "ready" && battleLog.entries.length === 0 && (
              <p className="rounded-lg border border-primary/15 bg-background/40 p-3 text-sm text-muted-foreground">
                Ainda não há ações registradas no encontro desta campanha.
              </p>
            )}
            {hasCurrentLog && battleLog.entries.length > 0 && (
              <ol aria-label="Ações recentes do encontro" className="max-h-80 space-y-2 overflow-y-auto">
                {battleLog.entries.map((entry, index) => {
                  const time = formatSessionLogTime(entry.timestamp);
                  return (
                    <li
                      key={entry.id || `${entry.timestamp || "acao"}-${index}`}
                      className="rounded-lg border border-border bg-background/40 p-3"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <p className="text-xs font-semibold text-primary">
                          {entry.autor || "Sistema"}{entry.papel ? ` · ${entry.papel === "mestre" ? "Mestre" : "Jogador"}` : ""}
                        </p>
                        {time && <time dateTime={entry.timestamp} className="text-xs text-muted-foreground">{time}</time>}
                      </div>
                      <p className="mt-1 break-words text-sm leading-6 text-foreground">{entry.mensagem || "Ação registrada."}</p>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
        </section>
      )}
    </div>
  );
}