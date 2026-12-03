"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Calendar, Crown, Package, ScrollText, Sparkles, Swords, X } from "lucide-react";

const GUIDES = {
  player: {
    eyebrow: "Guia do aventureiro",
    title: "Sua jornada começa aqui",
    description: "Conheça os passos essenciais para preparar seu personagem e chegar pronto à mesa.",
    icon: BookOpen,
    steps: [
      { href: "/personagem", title: "Revise sua ficha", description: "Confira seus dados e complete as escolhas do personagem.", icon: ScrollText },
      { href: "/habilidades", title: "Explore habilidades", description: "Veja técnicas disponíveis e acompanhe seu treinamento.", icon: Sparkles },
      { href: "/inventario", title: "Prepare sua mochila", description: "Organize itens e confira sua capacidade de carga.", icon: Package },
    ],
  },
  master: {
    eyebrow: "Guia do mestre",
    title: "Prepare a próxima sessão",
    description: "Use estes atalhos para organizar a mesa, os encontros e as anotações da campanha.",
    icon: Crown,
    steps: [
      { href: "/admin/campanhas", title: "Organize a campanha", description: "Gerencie mesas e convide os jogadores para participar.", icon: BookOpen },
      { href: "/admin/encontros", title: "Prepare um encontro", description: "Monte os desafios que aguardam o grupo.", icon: Swords },
      { href: "/admin/sessoes", title: "Planeje a sessão", description: "Estruture cenas e acompanhe a continuidade da história.", icon: Calendar },
    ],
  },
};

export default function FirstStepsGuide({ role, userId }) {
  const [isReady, setIsReady] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const guide = GUIDES[role];
  const storageKey = role && userId != null
    ? `grimorium:first-steps:${role}:${encodeURIComponent(String(userId))}`
    : null;

  useEffect(() => {
    if (!storageKey) {
      setIsReady(false);
      return;
    }

    let dismissed = false;
    try {
      dismissed = window.localStorage.getItem(storageKey) === "dismissed";
    } catch {
      // O guia continua disponível mesmo quando o armazenamento não pode ser acessado.
    }
    setIsOpen(!dismissed);
    setIsReady(true);
  }, [storageKey]);

  if (!guide || !storageKey || !isReady) return null;

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => {
          try {
            window.localStorage.removeItem(storageKey);
          } catch {
            // Reabrir o guia não depende do armazenamento.
          }
          setIsOpen(true);
        }}
        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <BookOpen size={14} aria-hidden="true" />
        Ver primeiros passos
      </button>
    );
  }

  const GuideIcon = guide.icon;

  return (
    <section
      aria-labelledby="first-steps-title"
      className="relative overflow-hidden rounded-2xl border border-primary/30 bg-card/90 p-4 shadow-lg sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/40 bg-primary/10 text-primary">
            <GuideIcon size={19} aria-hidden="true" />
          </span>
          <div>
            <p className="font-cinzel text-[10px] font-bold uppercase tracking-[0.2em] text-primary">{guide.eyebrow}</p>
            <h2 id="first-steps-title" className="mt-1 font-cinzel text-lg font-bold text-foreground sm:text-xl">
              {guide.title}
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{guide.description}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            try {
              window.localStorage.setItem(storageKey, "dismissed");
            } catch {
              // O usuário ainda pode ocultar o guia nesta sessão.
            }
            setIsOpen(false);
          }}
          aria-label="Dispensar guia de primeiros passos"
          className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:static sm:shrink-0"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <ol className="mt-4 grid gap-2 sm:grid-cols-3">
        {guide.steps.map((step, index) => {
          const StepIcon = step.icon;
          return (
            <li key={step.href}>
              <Link
                href={step.href}
                className="group flex h-full min-h-[6.5rem] items-start gap-3 rounded-xl border border-border/80 bg-background/45 p-3 transition hover:border-primary/50 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <StepIcon size={15} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-cinzel text-xs font-bold text-foreground">
                    <span className="mr-1 text-primary">{index + 1}.</span>{step.title}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{step.description}</span>
                </span>
                <ArrowRight size={14} aria-hidden="true" className="mt-1 shrink-0 text-primary opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100 group-focus-visible:opacity-100" />
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}