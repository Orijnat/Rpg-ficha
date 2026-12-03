export const NOTE_TEMPLATES = [
  {
    id: "player-clue",
    label: "Pista para jogadores",
    titulo: "Pista: ",
    conteudo: "O que os jogadores encontram:\n\nContexto da descoberta:\n",
    tipo: "handout",
    privada: false,
  },
  {
    id: "master-secret",
    label: "Segredo do mestre",
    titulo: "Segredo: ",
    conteudo: "Informação reservada ao mestre:\n\nComo e quando pode ser revelada:\n",
    tipo: "anotacao",
    privada: true,
  },
  {
    id: "session-recap",
    label: "Recapitulação da sessão",
    titulo: "Recapitulação: ",
    conteudo: "Acontecimentos importantes:\n\nDecisões do grupo:\n\nConsequências e próximos passos:\n",
    tipo: "diario",
    privada: true,
  },
];

export const SESSION_TEMPLATES = [
  {
    id: "investigation",
    label: "Investigação",
    titulo: "Investigação",
    cenas: [
      { titulo: "Apresentação do mistério", descricao: "Apresente o problema e o que está em jogo." },
      { titulo: "Busca por pistas", descricao: "Registre pistas, fontes e possíveis revelações." },
      { titulo: "Conclusão", descricao: "Mostre as consequências e indique o próximo caminho." },
    ],
    objetivos: ["Encontrar pistas relevantes", "Descobrir quem ou o que está por trás do mistério"],
  },
  {
    id: "exploration",
    label: "Exploração",
    titulo: "Exploração",
    cenas: [
      { titulo: "Preparação da jornada", descricao: "Defina o ponto de partida e os riscos conhecidos." },
      { titulo: "Descobertas pelo caminho", descricao: "Anote locais, encontros e escolhas relevantes." },
      { titulo: "Destino", descricao: "Registre o que o grupo encontra ao chegar." },
    ],
    objetivos: ["Atravessar a região", "Encontrar o destino ou recurso procurado"],
  },
  {
    id: "confrontation",
    label: "Confronto",
    titulo: "Confronto decisivo",
    cenas: [
      { titulo: "Preparação", descricao: "Apresente o conflito e as posições iniciais." },
      { titulo: "Confronto", descricao: "Registre objetivos, riscos e mudanças durante a cena." },
      { titulo: "Desfecho", descricao: "Anote consequências, recompensas e novas ameaças." },
    ],
    objetivos: ["Resolver o conflito", "Definir as consequências para a campanha"],
  },
];

export function getNoteTemplate(id) {
  const template = NOTE_TEMPLATES.find((item) => item.id === id);
  return template ? { ...template } : null;
}

export function getSessionTemplate(id) {
  const template = SESSION_TEMPLATES.find((item) => item.id === id);
  return template
    ? {
        ...template,
        cenas: template.cenas.map((cena) => ({ ...cena })),
        objetivos: [...template.objetivos],
      }
    : null;
}

export function matchesSearchTerm(values, query) {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return true;

  return values.some((value) => normalizeSearchText(value).includes(normalizedQuery));
}

export function filterCampaignNotes(notes, query) {
  if (!Array.isArray(notes)) return [];
  return notes.filter((note) => matchesSearchTerm([
    note.titulo,
    note.conteudo,
    note.tipo,
    note.privada ? "privada mestre" : "pública jogadores",
  ], query));
}

export function filterCampaignSessions(sessions, query) {
  if (!Array.isArray(sessions)) return [];
  return sessions.filter((session) => matchesSearchTerm([
    session.titulo,
    session.numero,
    session.estado,
    session.dataAgendada ?? session.data,
    session.resumo,
    ...(session.cenas || []).flatMap((cena) => [cena.titulo, cena.descricao]),
    ...(session.objetivos || []).map((objetivo) => objetivo.texto ?? objetivo.descricao),
    ...(session.dadosExtras?.registro || []).flatMap((evento) => [evento.autor, evento.evento]),
  ], query));
}

function normalizeSearchText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim();
}