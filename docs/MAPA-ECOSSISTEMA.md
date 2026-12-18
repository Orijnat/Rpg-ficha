# Mapa do ecossistema Grimorium

**Atualizado:** 18 de dezembro de 2026
**Escopo:** repositórios disponíveis `Rpg-ficha` e `Rpg-backend`; mapa por
responsabilidade, não inventário linha a linha de cada arquivo.

## Visão geral

```text
Navegador
  └─ Rpg-ficha: Next.js App Router + React + Tailwind
      ├─ telas públicas, jogador e mestre
      ├─ contextos locais de autenticação, ficha, dados e tema
      └─ src/lib/api.js ── HTTP /api ──► Rpg-backend: Express
                                         ├─ rotas → controllers → services/models
                                         ├─ validação Zod e autorização server-side
                                         └─ Sequelize ──► PostgreSQL (Supabase)
```

O frontend e o backend são repositórios distintos. O frontend usa `src/lib/api.js`
como cliente HTTP; as chamadas de domínio não devem criar persistência paralela
em Route Handlers do Next. O backend é a autoridade de autorização e persistência.

## Repositório frontend — `Rpg-ficha`

| Área | Localização | Responsabilidade |
|---|---|---|
| Rotas e composição | `src/app/` | App Router: landing, login/registro/convite, áreas do jogador, painel `/admin`, mapa tático e hub de sessões. |
| Componentes e layouts | `src/app/components/`, `src/components/`, `src/layouts/` | UI compartilhada, editor da ficha, dados, combate, mapa, painéis de jogador/mestre e shell de navegação. |
| Estado e sessão | `src/app/context/`, `src/app/providers.jsx` | Autenticação/perfil, ficha e sincronização, rolador e tema. |
| Regras e integração | `src/lib/`, `src/hooks/` | Funções de domínio testáveis, cliente API, validações, permissões auxiliares e hooks de interface. |
| Testes | `src/lib/__tests__/` | Testes nativos do Node para regras, integrações auxiliares e regressões. `npm test` é o comando canônico do frontend. |
| Configuração | `package.json`, `next.config.mjs`, `postcss.config.mjs`, `eslint.config.mjs`, `vercel.json`, `.env.example` | Dependências, build, lint, variáveis de exemplo e deploy do frontend. |
| Documentação e colaboração | `README.md`, `docs/`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.github/agents/`, `.github/skills/`, `.agents/` | Setup, arquitetura, decisões, produção, segurança, agentes, skills e memórias. |
| Estáticos | `public/` | Arquivos referenciados por URL pública; podem ser carregados dinamicamente sem import JavaScript. |

### Fluxo da ficha

1. `AuthContext` resolve a sessão e o perfil no backend.
2. `CharacterContext` hidrata a ficha; `localStorage` permite preservar e editar
   uma cópia local durante falhas de rede.
3. As regras e transformações reutilizáveis ficam em `src/lib/`; páginas e
   componentes apresentam os dados.
4. `src/lib/api.js` envia alterações à API. Conflitos e erros de sync têm estados
   explícitos; backend continua sendo a autoridade da sessão e permissões.

### Domínios mais relevantes

- Jogador: personagem, inventário, banco/cofre, contratos, mundo/contatos,
  acampamento, montaria, habilidades, anotações e rolagens.
- Mestre: campanhas, personagens, NPCs, encontros/iniciativa, log de batalha,
  sessões/cenas, mapas táticos, notas privadas, classes, mercado e auditoria.
- Regras locais: modificadores, progressão, dados, habilidades, itens,
  encontros e temas. Funções puras têm testes próprios quando aplicável.

## Repositório backend — `Rpg-backend`

| Área | Localização | Responsabilidade |
|---|---|---|
| Inicialização | `src/server.js`, `src/config/` | Servidor Express, middleware, configuração, headers, CORS, limites e health check. |
| API | `src/routes/`, `src/controllers/` | Rotas REST e orquestração do domínio; incluem autenticação, personagens, campanhas, encontros, iniciativa, log, mapa, NPCs, sessões, arquivos, rolagens e recursos do mestre. |
| Contratos e domínio | `src/schemas/`, `src/services/` | Validação de entrada, autorização/serialização e lógica compartilhada entre controladores. |
| Persistência | `src/models/`, `database/migrations/`, `database/banco.sql` | Sequelize, PostgreSQL, migrações versionadas e schema canônico. |
| Operação | `database/migrate.js`, `database/backup.js`, `database/cleanup-uploads-orfaos.js`, `docker-compose.yml`, `.env.example` | Migrações, backup/restore, limpeza de uploads e configuração local/operacional. |
| Testes | `test/`, script `npm test` | Test runner nativo; cobre validação, segurança, campanhas, encontros e outros fluxos. |
| Documentação | `README.md`, `docs/` | Instalação, modelo de dados e operação. |

As alterações do backend seguem autorização por perfil, campanha e proprietário.
Dados de mestre não devem ser protegidos apenas por ocultação na interface.
Migrações e restauração de banco têm impacto persistente: nunca remover ou alterar
esses arquivos como simples limpeza de código.

## Hospedagem e arquivos

- Frontend: deploy documentado na Vercel; `vercel.json` aponta para Next.js,
  `npm run build` e URLs limpas.
- Backend: API Express hospedada no Render, com processo de deploy separado do
  frontend conforme documentação operacional.
- Banco: PostgreSQL no Supabase, gerido pelo backend e por migrations.
- Uploads privados: há fluxo de API para arquivos; o runbook alerta que o disco
  do serviço pode ser efêmero. Verificar a política antes de considerar uploads
  ou arquivos armazenados dispensáveis.
- Estado local: `localStorage` e caches do navegador não são equivalentes ao
  banco; dados locais não devem ser apagados por auditoria de arquivos.

## Agentes, skills e documentação

- `.github/agents/`: instruções de agentes especializados acionáveis no workspace.
- `.github/skills/`: procedimentos especializados e seus recursos.
- `.agents/memory/`: continuidade e convenções acumuladas; pode conter contexto
  operacional que não está importado diretamente pelo código.
- `docs/`: documentação viva e relatórios históricos. Ausência de referências
  em código não é evidência suficiente para remover documentação ou decisões.
- O agente [auditor-arquivos-rpg](../.github/agents/auditor-arquivos-rpg.agent.md)
  usa este mapa como ponto de partida para classificar arquivos como essenciais,
  úteis, a revisar ou candidatos à remoção.

## Critérios para avaliar utilidade de arquivos

Um arquivo pode participar do sistema por import estático, convenção do
framework, descoberta por diretório, configuração, script npm, execução de
migration, URL pública, carregamento dinâmico, documentação operacional ou
governança. A auditoria precisa cobrir esses mecanismos antes de recomendar
remoção.

Nunca classificar como inútil somente por falta de import direto. Arquivos de
rotas Next, `public/`, variáveis de ambiente, migrations, SQL, políticas,
workflows, testes de segurança, documentação histórica, agentes, skills e
memórias exigem verificação especializada. Arquivos modificados ou não
versionados devem ser preservados quando sua autoria ou finalidade não estiver
clara.

## Limites deste mapa

- O mapa foi derivado das árvores e documentação locais; não confirma estado de
  produção, dados ativos ou serviços hospedados.
- Inventário de arquivos é mutável; use `git ls-files`, estado do Git, busca de
  referências e manifests antes de cada auditoria.
- O usuário marcou `docs/REGRAS-DECISOES.md` para esta solicitação, mas o caminho
  não foi encontrado no working tree nem entre os arquivos versionados do
  frontend. A ausência fica registrada para conferência; nenhum arquivo foi
  criado ou removido com base apenas nisso.
