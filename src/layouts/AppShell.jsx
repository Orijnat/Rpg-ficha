"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronDown,
  Coins,
  Compass,
  Crown,
  FileText,
  Flame,
  Footprints,
  Heart,
  LayoutDashboard,
  Map,
  Package,
  Search,
  ScrollText,
  Skull,
  Sparkles,
  Store,
  Swords,
  User,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../app/context/AuthContext";
import Cabecalho from "../app/components/Cabecalho";
// Modais de dados carregados sob demanda (não pesam na primeira pintura)
const DiceModal = dynamic(() => import("../app/components/dice/DiceModal"), { ssr: false });
const DiceFloatingTrigger = dynamic(() => import("../app/components/dice/DiceFloatingTrigger"), { ssr: false });

const normalizeNavigationText = (value) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase("pt-BR");

const PLAYER_NAV_GROUPS = [
  {
    label: "Mesa",
    items: [{ id: "mesa", href: "/mesa", label: "Durante a sessão", icon: <Swords size={16} /> }],
  },
  {
    label: "Meu herói",
    items: [
      { id: "personagem", href: "/personagem", label: "Personagem", icon: <ScrollText size={16} /> },
      { id: "habilidades", href: "/habilidades", label: "Habilidades", icon: <Sparkles size={16} /> },
      { id: "perfil", href: "/perfil", label: "Perfil", icon: <User size={16} /> },
    ],
  },
  {
    label: "Aventura",
    items: [
      { id: "contratos", href: "/contratos", label: "Contratos", icon: <FileText size={16} /> },
      { id: "anotacoes", href: "/anotacoes", label: "Diário", icon: <BookOpen size={16} /> },
      { id: "mundo", href: "/mundo", label: "Mundo", icon: <Compass size={16} /> },
      { id: "mapa-tatico", href: "/mapa-tatico", label: "Mapa Tático", icon: <Map size={16} /> },
    ],
  },
  {
    label: "Equipamentos & refúgio",
    items: [
      { id: "inventario", href: "/inventario", label: "Inventário", icon: <Package size={16} /> },
      { id: "banco", href: "/banco", label: "Banco", icon: <Coins size={16} /> },
      { id: "quarto", href: "/quarto", label: "Acampamento", icon: <Flame size={16} /> },
      { id: "montaria", href: "/montaria", label: "Montaria", icon: <Footprints size={16} /> },
    ],
  },
];

const MASTER_NAV_GROUPS = [
  {
    label: "Mesa",
    items: [
      { id: "mesa", href: "/mesa", label: "Durante a sessão", icon: <Swords size={16} /> },
      { id: "painel", href: "/admin", label: "Painel", icon: <LayoutDashboard size={16} /> },
      { id: "encontros", href: "/admin/encontros", label: "Encontros", icon: <Swords size={16} /> },
      { id: "mapa-tatico", href: "/mapa-tatico", label: "Mapa Tático", icon: <Map size={16} /> },
      { id: "mapas", href: "/admin/mapas", label: "Mapas & Névoa", icon: <Compass size={16} /> },
    ],
  },
  {
    label: "Campanha",
    items: [
      { id: "campanhas", href: "/admin/campanhas", label: "Campanhas", icon: <Users size={16} /> },
      { id: "sessoes", href: "/admin/sessoes", label: "Sessões & Cenas", icon: <Calendar size={16} /> },
      { id: "notas", href: "/admin/notas", label: "Segredos & Notas", icon: <FileText size={16} /> },
    ],
  },
  {
    label: "Biblioteca",
    items: [
      { id: "npcs", href: "/admin/npcs", label: "Bestiário (NPCs)", icon: <Skull size={16} /> },
      { id: "personagens", href: "/admin/personagens", label: "Ameaças & Heróis", icon: <ScrollText size={16} /> },
      { id: "habilidades", href: "/admin/habilidades", label: "Habilidades", icon: <Sparkles size={16} /> },
      { id: "classes", href: "/admin/classes", label: "Classes & Níveis", icon: <BookOpen size={16} /> },
      { id: "mercado", href: "/admin/mercado", label: "Mercado", icon: <Store size={16} /> },
    ],
  },
  {
    label: "Conta",
    items: [{ id: "perfil", href: "/perfil", label: "Perfil", icon: <User size={16} /> }],
  },
];

export default function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [navQuery, setNavQuery] = useState("");
  const {
    isMaster,
    isAuthenticated,
    loading,
    isInspecting,
    activeCharacter,
    activeCharacterId,
    playerCharacters,
    inspectCharacter,
    stopInspecting,
    user,
  } = useAuth();

  const isAuthRoute = pathname === "/login" || pathname === "/registro";
  const isLandingPage = pathname === "/";
  const isStandaloneSheet = Boolean(pathname?.includes("/admin/personagens/") && pathname?.endsWith("/ficha"));
  const hideNavigation = isAuthRoute || isLandingPage || isStandaloneSheet;
  const isMasterNavigation = isMaster && !isInspecting;
  const navGroups = isMasterNavigation ? MASTER_NAV_GROUPS : PLAYER_NAV_GROUPS;
  const normalizedNavQuery = normalizeNavigationText(navQuery.trim());
  const visibleNavGroups = normalizedNavQuery
    ? navGroups
      .map((group) => {
        const groupMatches = normalizeNavigationText(group.label).includes(normalizedNavQuery);
        const items = groupMatches
          ? group.items
          : group.items.filter((item) => normalizeNavigationText(`${item.label} ${item.href}`).includes(normalizedNavQuery));
        return { ...group, items };
      })
      .filter((group) => group.items.length > 0)
    : navGroups;
  const navResultCount = visibleNavGroups.reduce((count, group) => count + group.items.length, 0);
  const isActiveItem = (item) => item.href === "/admin"
    ? pathname === item.href
    : pathname === item.href || pathname?.startsWith(`${item.href}/`);
  const activeGroup = navGroups.find((group) => group.items.some(isActiveItem));
  const activeItem = activeGroup?.items.find(isActiveItem);

  const renderNavLink = (item, closeMenu = false) => {
    const active = isActiveItem(item);
    const activeClass = isMasterNavigation
      ? "border-amber-400/70 bg-gradient-to-r from-amber-500/25 via-amber-500/15 to-transparent text-amber-200 font-bold shadow-[0_0_18px_rgba(245,158,11,0.18)]"
      : "border-primary/70 bg-gradient-to-r from-primary/25 via-primary/10 to-transparent text-primary font-bold shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_18%,transparent)]";
    const activeIconClass = isMasterNavigation ? "text-amber-300 drop-shadow-[0_0_8px_#f59e0b]" : "text-primary drop-shadow-[0_0_8px_var(--primary)]";
    const activeMarkerClass = isMasterNavigation ? "bg-amber-400 shadow-[0_0_8px_#f59e0b]" : "bg-primary shadow-[0_0_8px_var(--primary)]";

    return (
      <Link
        key={item.id}
        href={item.href}
        aria-current={active ? "page" : undefined}
        onClick={closeMenu ? (event) => {
          event.currentTarget.closest("nav")?.querySelectorAll("details[open]").forEach((details) => details.removeAttribute("open"));
          setNavQuery("");
        } : undefined}
        className={`group flex min-h-11 items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 ${
          active
            ? activeClass
            : "border-transparent text-muted-foreground hover:border-primary/20 hover:bg-primary/10 hover:text-foreground"
        }`}
      >
        <span className={`shrink-0 transition-transform duration-200 group-hover:scale-110 ${active ? activeIconClass : "opacity-75"}`}>
          {item.icon}
        </span>
        <span>{item.label}</span>
        {active && <span className={`ml-auto h-2 w-2 shrink-0 rotate-45 ${activeMarkerClass}`} />}
      </Link>
    );
  };

  const renderNavigationSearch = () => (
    <div className="relative">
      <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <input
        type="text"
        value={navQuery}
        onChange={(event) => setNavQuery(event.target.value)}
        placeholder="Buscar página ou recurso"
        aria-label="Buscar página ou recurso na navegação"
        className="min-h-11 w-full rounded-xl border border-primary/25 bg-background/70 pl-9 pr-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      />
      {navQuery && (
        <button
          type="button"
          onClick={() => setNavQuery("")}
          aria-label="Limpar busca da navegação"
          className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-primary/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}
      {normalizedNavQuery && (
        <p aria-live="polite" className="sr-only">
          {navResultCount} {navResultCount === 1 ? "destino encontrado" : "destinos encontrados"}
        </p>
      )}
    </div>
  );

  const renderNavigationGroups = (closeMenu = false) => visibleNavGroups.length > 0
    ? visibleNavGroups.map((group) => (
      <details key={group.label} open={Boolean(normalizedNavQuery) || activeGroup?.label === group.label} className={`group/nav rounded-xl border p-1.5 ${closeMenu ? "border-border/70 bg-card/60" : "border-border/60 bg-background/25"}`}>
        <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-2.5 text-xs font-semibold text-muted-foreground transition hover:bg-primary/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
          <span>{group.label}</span>
          <ChevronDown size={14} className="transition-transform group-open/nav:rotate-180" aria-hidden="true" />
        </summary>
        <div className="mt-1 space-y-1">
          {group.items.map((item) => renderNavLink(item, closeMenu))}
        </div>
      </details>
    ))
    : <p role="status" className="rounded-xl border border-border/70 bg-background/50 px-3 py-4 text-center text-sm text-muted-foreground">Nenhuma página ou recurso encontrado.</p>;

  useEffect(() => {
    document.title = "Grimorium";
  }, []);

  useEffect(() => {
    if (loading) return;

    if (!isAuthenticated && !isAuthRoute && pathname !== "/") {
      router.replace("/login");
    } else if (isAuthenticated && isAuthRoute) {
      router.replace(isMaster ? "/admin" : "/personagem");
    }
  }, [loading, isAuthenticated, isAuthRoute, isMaster, pathname, router]);

  return (
    <div
      data-theme={isLandingPage ? "amber" : undefined}
      className="relative min-h-screen overflow-x-clip text-[var(--theme-body)] transition-colors duration-300"
      style={{
        backgroundColor: isLandingPage ? "#090b0e" : "var(--theme-bg, #0b0d12)",
        color: isLandingPage ? "#ebd9be" : "var(--theme-body, #e8d5b0)",
        fontFamily: "'Inter', sans-serif",
      }}
    >
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          background: isLandingPage
            ? "radial-gradient(circle at top left, rgba(214,154,61,0.13), transparent 35%), radial-gradient(circle at top right, rgba(120,97,255,0.08), transparent 30%), linear-gradient(180deg, rgba(255,255,255,0.02), transparent 18%)"
            : "radial-gradient(circle at top left, var(--theme-glow-1, rgba(214,154,61,0.13)), transparent 35%), radial-gradient(circle at top right, var(--theme-glow-2, rgba(120,97,255,0.08)), transparent 30%), linear-gradient(180deg, rgba(255,255,255,0.02), transparent 18%)",
        }}
      />
      <div
        className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full blur-3xl transition-colors duration-500"
        style={{ backgroundColor: isLandingPage ? "rgba(214,154,61,0.1)" : "var(--theme-glow-1, rgba(214,154,61,0.1))" }}
      />
      <div
        className="pointer-events-none absolute right-0 top-80 h-96 w-96 rounded-full blur-3xl transition-colors duration-500"
        style={{ backgroundColor: isLandingPage ? "rgba(79,143,107,0.1)" : "var(--theme-glow-3, rgba(79,143,107,0.1))" }}
      />

      {!hideNavigation && <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-background focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-foreground focus:ring-2 focus:ring-primary">Pular para o conteúdo</a>}
      {!hideNavigation && <Cabecalho />}

      {!hideNavigation && (
        <nav
          aria-label={isMasterNavigation ? "Navegação do mestre" : "Navegação do jogador"}
          className="sticky top-[73px] z-20 border-b border-primary/25 bg-background/95 py-2 backdrop-blur-2xl lg:fixed lg:inset-y-0 lg:left-0 lg:top-0 lg:z-30 lg:w-64 lg:border-b-0 lg:border-r lg:bg-card/95 lg:px-4 lg:py-6 lg:shadow-[4px_0_35px_rgba(0,0,0,0.85)]"
          style={{
            boxShadow: "4px 0 40px rgba(0,0,0,0.85), inset -1px 0 0 color-mix(in srgb, var(--primary) 22%, transparent)",
            backgroundImage: "radial-gradient(circle at 10% 0%, color-mix(in srgb, var(--primary) 8%, transparent) 0%, transparent 40%)"
          }}
        >
          <div className="mx-auto max-w-6xl px-3 sm:px-6 lg:max-w-none lg:px-0">
            <div className="mb-5 hidden items-center gap-3 border-b border-primary/25 px-2 pb-5 lg:flex">
              <Image src="/ambar-vulcanico.svg" alt="Grimorium" width={44} height={44} priority className="h-11 w-11 rounded-xl shadow-[0_0_22px_color-mix(in_srgb,var(--primary)_40%,transparent)]" />
              <div>
                <h2 className="font-decorative text-lg font-black tracking-wider gold-gradient-text">Grimorium</h2>
                <p className="font-journal text-xs italic text-amber-100/70">Códice &amp; Sala de Guerra</p>
              </div>
            </div>

            <div className="hidden lg:block">
              <div className="mb-3 flex items-center gap-2 px-3">
                {isMasterNavigation ? <Crown size={13} className="text-amber-400" /> : <span className="h-1.5 w-1.5 rotate-45 bg-primary shadow-[0_0_6px_var(--primary)]" />}
                <span className="font-cinzel text-[10px] font-bold uppercase tracking-[0.2em] text-primary/90">
                  {isMasterNavigation ? "Câmara do Mestre" : activeCharacter?.__npc ? "Ficha do Monstro" : isMaster ? "Ficha do Jogador" : "Área do Jogador"}
                </span>
              </div>
              <div className="space-y-2">
                {renderNavigationSearch()}
                {normalizedNavQuery && <p className="px-2 text-xs text-muted-foreground">{navResultCount} {navResultCount === 1 ? "destino" : "destinos"}</p>}
                {renderNavigationGroups()}
                {isMaster && isInspecting && (
                  <button
                    type="button"
                    onClick={stopInspecting}
                    className="flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-amber-400/40 px-3.5 py-2 text-sm font-bold text-amber-300 transition hover:bg-amber-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <X size={16} /> Sair da inspeção
                  </button>
                )}
              </div>
            </div>

            <details className="group/mobile relative lg:hidden">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl border border-primary/30 bg-card/90 px-3 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="shrink-0 text-primary">{activeItem?.icon ?? <LayoutDashboard size={16} />}</span>
                  <span className="truncate">{activeItem?.label ?? "Navegação"}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Menu <ChevronDown size={15} className="transition-transform group-open/mobile:rotate-180" aria-hidden="true" />
                </span>
              </summary>
              <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[min(70vh,32rem)] overflow-y-auto rounded-2xl border border-primary/30 bg-background/98 p-3 shadow-2xl backdrop-blur-xl">
                <div className="space-y-2">
                  {renderNavigationSearch()}
                  {normalizedNavQuery && <p className="px-2 text-xs text-muted-foreground">{navResultCount} {navResultCount === 1 ? "destino" : "destinos"}</p>}
                  {renderNavigationGroups(true)}
                  {isMaster && isInspecting && (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.currentTarget.closest("nav")?.querySelectorAll("details[open]").forEach((details) => details.removeAttribute("open"));
                        stopInspecting();
                      }}
                      className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-amber-400/40 px-3 text-sm font-bold text-amber-300"
                    >
                      <X size={16} /> Sair da inspeção
                    </button>
                  )}
                </div>
              </div>
            </details>
          </div>
        </nav>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className={
          isAuthRoute
            ? "relative flex min-h-screen w-full items-center justify-center p-4 sm:p-6"
            : isLandingPage
              ? "relative w-full"
            : isStandaloneSheet
              ? "relative w-full"
              : "relative mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:ml-64 lg:max-w-none lg:px-10 lg:py-8"
        }
      >

        {!hideNavigation && isAuthenticated && !loading && (
          <div className="mb-5 flex min-h-10 items-center justify-between gap-3 border-b border-border/70 pb-3 text-xs">
            <nav aria-label="Localização atual" className="flex min-w-0 items-center gap-2 text-muted-foreground">
              <span className="shrink-0">Grimorium</span>
              <span aria-hidden="true">/</span>
              <span className="shrink-0">{activeGroup?.label ?? (isMaster ? "Mestre" : "Jogador")}</span>
              {activeItem && <>
                <span aria-hidden="true">/</span>
                <span aria-current="page" className="truncate font-semibold text-foreground">{activeItem.label}</span>
              </>}
            </nav>
            <span className="hidden shrink-0 rounded-full border border-primary/25 bg-primary/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-primary sm:inline-flex">
              {isMaster ? "Mestre" : "Aventureiro"}
            </span>
          </div>
        )}

        {children}
      </main>

      <DiceModal />
      {!hideNavigation && <DiceFloatingTrigger />}

      <style>{`
        .custom-scroll::-webkit-scrollbar { width: 4px; }
        .custom-scroll::-webkit-scrollbar-track { background: transparent; }
        .custom-scroll::-webkit-scrollbar-thumb { background: var(--theme-accent-glow, rgba(201,134,42,0.3)); border-radius: 2px; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
}
