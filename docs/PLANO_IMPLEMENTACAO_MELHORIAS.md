# Plano de implementação de melhorias — Grimorium

**Tipo:** proposta de produto e roteiro para avaliação, não uma especificação aprovada.  
**Pesquisa consultada em:** 03/12/2026.  
**Escopo:** frontend `Rpg-ficha` e, quando necessário, API e banco `Rpg-backend`.

## 1. Objetivo

Reunir oportunidades de evolução do Grimorium a partir de uma leitura da documentação do projeto e de uma pesquisa ampla, porém representativa, das ferramentas conhecidas usadas por mestres e jogadores de RPG de mesa. O objetivo não é copiar funcionalidades nem substituir a proposta própria do Grimorium: é selecionar padrões que reduzam atrito e conectem melhor recursos já existentes.

O mercado é grande e muda continuamente; portanto, “ampla” significa cobrir as principais categorias e produtos de referência, não inventariar literalmente todas as aplicações existentes. A pesquisa foi baseada em páginas públicas, sobretudo documentação e páginas oficiais. Não houve teste prático de usabilidade dos concorrentes, levantamento estatístico de participação de mercado ou validação com jogadores do Grimorium. Recursos podem depender de sistema de RPG, plano, plataforma ou atualizações posteriores.

## 2. Ponto de partida: o que o Grimorium já oferece

Segundo o [`README.md`](../README.md) e [`ARCHITECTURE.md`](./ARCHITECTURE.md), o Grimorium já reúne:

- ficha de personagem para um sistema próprio d20, com 7 atributos, 19 perícias, progressão e rolagens com vantagem/desvantagem;
- módulos de jogador para inventário, cofre, contratos/missões, NPCs, notas, montaria, habilidades e mapa tático;
- painel do mestre com campanhas, personagens, sessões, encontros, XP, classes, mercado, NPCs, notas, mapa tático e auditoria;
- salvamento local-first em `localStorage`, sincronização automática, retentativas e resolução explícita de conflitos de versão;
- exportação e importação manual de backup JSON, além de temas visuais.

Esses recursos são a base do plano. As sugestões abaixo devem ser verificadas contra a aplicação real e com seus usuários antes de se concluir que algo está ausente ou precisa ser refeito. Em particular, encontros, campanhas, mapas, notas e backup já existem: as propostas são para avaliar como torná-los mais fáceis de usar, conectados ou completos.

## 3. Panorama comparativo

| Categoria e referência | Ponto positivo observado nas fontes consultadas | Ideia aplicável ao Grimorium |
|---|---|---|
| **Ferramentas oficiais e ficha — [D&D Beyond](https://www.dndbeyond.com/en/players)** | Criação guiada, fichas interativas, opções pré-criadas e rolagens a partir das ações do personagem. | Tornar a primeira experiência menos intimidante e aproximar as ações da ficha das regras e rolagens relevantes. |
| **VTT e compêndio — [Roll20](https://help.roll20.net/hc/en-us/articles/360039178694-Compendium)** | Consulta de regras integrada ao jogo; entradas podem preencher fichas ou gerar referências compartilháveis. | Avaliar acesso contextual a regras e dados do próprio sistema, sem depender de materiais licenciados de terceiros. |
| **VTT extensível — [Foundry VTT](https://foundryvtt.com/article/canvas-layers) e [compêndios](https://foundryvtt.com/article/compendium)** | Camadas de cena, registros reutilizáveis, encontros e conteúdo extensível por sistemas e módulos. | Revisar o mapa tático e a organização de conteúdo reutilizável; adotar extensibilidade apenas onde exista demanda concreta. |
| **Automação de regras — [Fantasy Grounds](https://www.fantasygrounds.com/features)** | Integra ações de combate, condições e efeitos a regras específicas, reduzindo cálculos manuais durante a sessão. | Identificar cálculos repetidos e automatizáveis do sistema próprio, com explicação do resultado e opção de conferência. |
| **Mesa virtual simples — [Owlbear Rodeo](https://docs.owlbear.rodeo/docs/getting-started)** | Entrada rápida pelo navegador, foco em mapas e tokens e possibilidade de ampliar a experiência com extensões. | Manter os fluxos frequentes simples e reduzir a quantidade de configuração necessária para começar a jogar. |
| **Narrativa e ambientação — [Alchemy RPG](https://alchemyrpg.com/dungeonsanddragons)** | Cenas, atmosfera audiovisual, ferramentas narrativas e alternativa a uma mesa centrada sempre em combate tático. | Considerar apresentação de cenas, handouts e áudio como melhorias opcionais, sem tornar efeitos visuais requisito para jogar. |
| **Fluxo integrado e multiplataforma — [Quest Portal](https://www.questportal.com/features)** | Agrupa fichas, mapas, iniciativa, agendamento de sessões e recursos web/móveis; apresenta criação guiada e modelos. | Priorizar fluxo completo da campanha e acessibilidade entre dispositivos antes de competir como VTT completo. |
| **Campanha e permissões — [Demiplane](https://www.demiplane.com/blog/campaigns-have-arrived)** | Grupos, fichas compartilhadas sob permissão, escolha de fontes para criação e recursos vinculados à campanha. | Tornar claras as permissões por campanha e facilitar o acesso do mestre ao que precisa sem expor conteúdo privado. |
| **Wiki e campanha conectadas — [World Anvil](https://www.worldanvil.com/features/dnd-campaign-manager)** | Conecta locais, personagens, mapas, cronologia, sessões e conteúdo privado/público; transforma notas de jogo em histórico. | Relacionar entidades e sessões existentes, separar segredos do mestre e facilitar a consulta do histórico. |
| **Gestão estruturada de mundo — [Kanka](https://kanka.io/use-cases/game-masters)** | Categorias ligadas, relações entre entidades, missões, cronologias, calendários e controles de visibilidade. | Permitir que NPCs, missões, locais e anotações se referenciem mutuamente, com busca e visibilidade coerente. |
| **Atlas e wiki — [LegendKeeper](https://www.legendkeeper.com/features)** | Mapas com marcadores ligados a páginas, busca, links, modelos, colaboração e conteúdo organizado por níveis. | Conectar elementos do mapa tático e do mundo às páginas relevantes, se isso resolver uma necessidade confirmada. |
| **Base de conhecimento flexível — [Obsidian](https://obsidian.md/help/links)** | Links internos e backlinks tornam visíveis conexões entre notas; o ecossistema de plugins permite personalização. | Investir em referências cruzadas e navegação entre notas, NPCs e sessões, sem obrigar o usuário a manter uma wiki separada. |
| **Construção de personagem — [Pathbuilder 2e](https://pathbuilder2e.com) e [Hero Lab Online](https://www.wolflair.com/hlo)** | Guiam escolhas, aplicam validações e cálculos específicos do sistema e acompanham personagens em diferentes dispositivos. | Melhorar orientação e validação da ficha própria; oferecer planejamento de progressão só se testes mostrarem valor para os jogadores. |
| **Automação em chat — [Avrae](https://avrae.io)** | Integra fichas, rolagens, macros e acompanhamento de iniciativa em canais do Discord. | Priorizar ações rápidas e histórico legível de rolagens; avaliar integrações externas como etapa posterior. |
| **Mesa sandbox — [Tabletop Simulator](https://store.steampowered.com/app/286160/Tabletop_Simulator/)** | Permite mesas e peças personalizadas, conteúdo comunitário e automação por scripts, sem impor um sistema de RPG único. | Usar como referência de liberdade e conteúdo criado pela comunidade, sem replicar um sandbox 3D fora do escopo atual. |

### Padrões que aparecem em mais de uma categoria

1. **Menos trabalho para começar:** criação guiada, modelos, conteúdo de exemplo e acesso com poucos passos.
2. **Informação perto da ação:** rolar, consultar uma regra, conferir uma ficha ou atualizar um encontro sem trocar repetidamente de área.
3. **Campanha como contexto compartilhado:** fichas, sessões, NPCs, locais, missões e notas conectados, não apenas armazenados em módulos isolados.
4. **Controle de revelação:** conteúdo do mestre, conteúdo compartilhado e conteúdo do jogador com visibilidade explícita.
5. **Adequação à mesa real:** uso confortável em celular/tablet e também em sessões presenciais, remotas ou híbridas.
6. **Liberdade com recuperação:** personalização, exportação e dados portáveis sem sacrificar a segurança do salvamento.

## 4. Backlog de melhorias proposto

As prioridades são uma ordem inicial para discussão, não compromissos de prazo. “Validar” significa observar o fluxo atual e conversar/testar com usuários antes de construir outra versão do mesmo recurso.

### P0 — Descoberta e evidência

**4.1. Mapear tarefas e atritos reais**

- Observar jogadores novos e experientes, além de mestres, realizando tarefas comuns: entrar numa campanha, localizar uma informação, atualizar a ficha, consultar uma nota e conduzir um encontro.
- Registrar duração, erros, dúvidas, dispositivo e frequência da tarefa; separar problemas de interface, regra, dados e conectividade.
- Criar uma linha de base antes de escolher métricas e metas. Não registrar conteúdo privado da campanha em telemetria.

**Critério de saída:** lista priorizada de problemas comprovados, tarefas de referência e métricas que possam ser comparadas depois das mudanças.

### P1 — Entrada, orientação e navegação

**4.2. Onboarding e primeira sessão**

- Avaliar um percurso curto que explique o papel de jogador/mestre, conduza à campanha e permita conhecer uma ficha de demonstração ou conteúdo de exemplo.
- Explicar termos e cálculos do sistema próprio no contexto em que são usados; permitir ignorar a orientação e voltar a ela.
- Não bloquear a ficha nem substituir a forma atual de jogar para quem já conhece o sistema.

**Critérios de aceite sugeridos:** usuário novo identifica como entrar/criar uma campanha e concluir uma ação básica sem ajuda externa; onboarding funciona em tela pequena e pode ser dispensado.

**4.3. Visão inicial da campanha e atalhos**

- Verificar se a rota inicial atual coloca em evidência o próximo passo útil para cada papel.
- Se confirmado o problema, compor uma página inicial de campanha com atalhos para ficha, sessão/encontro, últimas notas e informações recentes; apresentar apenas conteúdo autorizado para aquele papel.
- Reaproveitar sessões, campanhas e notas já existentes, evitando duplicar fontes de dados.

**Critérios de aceite sugeridos:** o usuário chega às tarefas mais frequentes em menos navegações do que na linha de base; a visão de jogador não revela dados exclusivos do mestre.

**4.4. Busca global e navegação rápida**

- Avaliar busca em campanhas, personagens, NPCs, sessões, notas, missões e demais conteúdos já existentes.
- Exibir tipo do resultado, campanha e permissões; oferecer filtros e abrir diretamente o registro.
- Incluir pesquisa contextual nas listas antes de desenvolver indexação ou busca complexa em toda a plataforma.

**Critérios de aceite sugeridos:** encontrar um registro pelo nome ou termo conhecido sem navegar manualmente por cada módulo; resultados e trechos respeitam permissões do backend.

### P2 — Continuidade da campanha e uso durante a sessão

**4.5. Entidades e notas conectadas**

- Criar referências entre registros existentes — por exemplo, sessão ↔ NPC ↔ missão ↔ local ↔ anotação — com backlinks e navegação de retorno.
- Permitir notas privadas do mestre e conteúdo que possa ser compartilhado com jogadores; definir regras para revelação e pré-visualização.
- Construir uma linha do tempo de sessões/acontecimentos somente depois de validar a estrutura e a necessidade com mestres.

**Critérios de aceite sugeridos:** uma referência abre o registro correto; relações inválidas ou removidas não quebram a leitura; jogadores nunca obtêm dados privados por URL, busca, API ou exportação.

**4.6. Fluxo de sessão e encontro**

- Auditar o fluxo atual de sessão e encontro antes de alterá-lo; já há recursos correspondentes no Grimorium.
- Testar se são úteis controles mais rápidos para iniciativa, turno/rodada, PV, condições, notas e rolagens vinculadas ao personagem, além de histórico que explique o motivo/resultado da rolagem.
- Diferenciar claramente estado temporário do encontro de alterações persistentes na ficha.

**Critérios de aceite sugeridos:** mestre consegue avançar/encerrar um turno e corrigir uma ação sem perder o estado; mudanças persistem de acordo com o comportamento definido; testes cobrem mestre, jogador, reconexão e permissões.

**4.7. Regras e ações contextuais**

- Levantar cálculos e consultas que hoje exigem alternar entre ficha, regras, rolagem e encontro.
- Mostrar modificadores, fórmula e origem do resultado; preservar possibilidade de ajuste manual autorizado e registrar alterações quando relevante.
- Organizar somente o conteúdo próprio ou licenciado. Não copiar textos, imagens ou compêndios de terceiros sem autorização.

**Critérios de aceite sugeridos:** o usuário consegue entender de onde veio um resultado e repetir a ação sem recálculo manual; regras são cobertas por testes automatizados para casos normais e limites.

**4.8. Agendamento e memória pós-sessão**

- Verificar se grupos precisam de confirmação de presença, lembretes, resumo de sessão, diário do jogador ou recapitulação.
- Preferir conectar essas informações às sessões e anotações existentes; não criar um calendário/diário paralelo se os usuários não precisarem dele.
- Separar relatório público, notas do mestre e anotações pessoais.

**Critérios de aceite sugeridos:** registro de sessão pode ser consultado depois e ligado aos acontecimentos da campanha; compartilhamento tem estados de visibilidade explícitos.

### P3 — Acesso em diferentes dispositivos e apresentação

**4.9. Experiência móvel e acessibilidade**

- Testar prioritariamente ficha, rolagem, inventário, campanhas, sessão e encontro em larguras de celular e tablet.
- Revisar alvos de toque, hierarquia da informação, foco/teclado, rótulos, contraste, mensagens de erro, leitor de tela e respeito a `prefers-reduced-motion`.
- Não assumir que layout desktop comprimido é suficiente para uso à mesa.

**Critérios de aceite sugeridos:** tarefas-chave são concluídas sem rolagem horizontal involuntária; controles podem ser usados por toque e teclado; mudanças não removem a indicação de sincronização já existente.

**4.10. Revisão do mapa tático e recursos de mesa**

- Fazer uma revisão comparativa do mapa atual, confirmando necessidades antes de acrescentar camadas, medição, visibilidade de tokens, marcadores, névoa, iluminação ou transições de cena.
- Priorizar carregamento, controles claros, permissões e desempenho; efeitos visuais e recursos avançados devem ser opcionais.
- Definir se o Grimorium quer ser apoio ao mapa atual ou um VTT completo. A pesquisa não justifica por si só assumir o escopo de Roll20/Foundry.

**Critérios de aceite sugeridos:** mapa continua utilizável sem recursos visuais avançados; alterações compartilhadas aparecem para os participantes autorizados e sobrevivem a reconexão.

### P4 — Personalização, interoperabilidade e crescimento

**4.11. Importação, exportação e portabilidade**

- O Grimorium já oferece backup JSON da ficha. Avaliar extensão documentada e versionada para incluir os dados de campanha que os usuários realmente precisam transportar.
- Validar arquivo importado, apresentar prévia, explicar conflitos e oferecer recuperação em caso de falha; não sobrescrever dados silenciosamente.
- Documentar formato e regras de privacidade antes de prometer interoperabilidade com outros produtos.

**Critérios de aceite sugeridos:** exportação restaura os dados suportados em uma conta de teste; importação inválida não corrompe a ficha nem a campanha; formatos antigos têm comportamento explicitamente testado.

**4.12. Modelos e extensibilidade controlada**

- Investigar modelos de campanha, NPCs, notas e encontros reutilizáveis; começar com modelos internos antes de criar marketplace ou sistema de plugins.
- Avaliar campos personalizados ou configurações por campanha se o sistema próprio demandar variações reais.
- Definir limites de segurança, validação, versionamento e compatibilidade antes de permitir código executável ou extensões de terceiros.

**Critérios de aceite sugeridos:** modelo pode ser reutilizado sem compartilhar inadvertidamente dados da campanha original; mudanças na configuração são validadas e compatíveis com registros existentes.

**4.13. Integrações externas**

- Considerar integração com chat, calendário ou VTT externo só após validar demanda e definir permissões, autenticação, dependência operacional e suporte.
- Priorizar exportação/importação bem documentada antes de integrações bidirecionais que possam gerar conflitos.
- Bots e plataformas de terceiros devem operar com autorização explícita e acesso mínimo aos dados.

**Critério de saída:** benefício, manutenção, privacidade e comportamento em falhas estão documentados e aprovados antes de desenvolver a integração.

## 5. Sequência sugerida

1. **Descoberta:** mapear tarefas, testar os fluxos atuais e medir o estado inicial.
2. **Primeiro acesso:** validar onboarding e página da campanha; entregar somente as mudanças que resolverem problemas observados.
3. **Consulta:** melhorar busca, atalhos e ligação entre registros, começando pelos tipos de conteúdo mais usados.
4. **Sessão:** otimizar encontros e registros de sessão sem duplicar os módulos que já existem.
5. **Qualidade multiplataforma:** corrigir atritos móveis, acessibilidade e desempenho nos fluxos prioritários.
6. **Expansão:** avaliar portabilidade de campanha, modelos, configurações e integrações com base no uso e feedback.

Cada etapa deve ser reordenada conforme evidências dos jogadores e mestres. Não há estimativas de esforço confiáveis antes de definir os detalhes, rever os modelos de dados e validar a procura.

## 6. Requisitos transversais para qualquer implementação

- **Preservar local-first:** não remover o salvamento local, a retentativa ou o tratamento explícito de conflito sem uma alternativa melhor e validada.
- **Permissões no servidor:** controles visuais não substituem autorização na API. Testar acesso direto por URL, endpoint, busca, exportação e recursos relacionados.
- **Integridade dos dados:** mudanças de esquema devem usar migrações idempotentes e compatíveis com dados existentes; definir recuperação antes de operações destrutivas.
- **Consistência de experiência:** usar temas e componentes existentes, mantendo estados de carregamento, erro, vazio e sincronização compreensíveis.
- **Privacidade:** não enviar notas, nomes de personagens, conteúdo de campanha ou segredos para analytics/serviços externos sem necessidade e consentimento adequados.
- **Conteúdo e licenças:** distinguir regras próprias, conteúdo aberto e material protegido; obter direitos antes de distribuir compêndios, ilustrações ou texto de editoras.
- **Acessibilidade e movimento:** manter navegação por teclado, contraste suficiente, rótulos acessíveis e suporte a movimento reduzido.

## 7. Estratégia de validação recomendada

Para cada mudança funcional, selecionar apenas os testes pertinentes e expandir conforme o risco:

1. Testes unitários para regras, cálculos, validação e transformação de dados.
2. Testes de API e autorização para jogador, mestre e membro de outra campanha.
3. Testes de integração para persistência, migrações, sincronização offline e conflitos de versão.
4. Testes ponta a ponta dos fluxos principais, incluindo telas pequenas e permissões.
5. Teste manual com usuários para onboarding, busca e fluxo de sessão; comparar com a linha de base em vez de depender só de opinião interna.

Não lançar uma funcionalidade de visibilidade/compartilhamento sem testar explicitamente que o conteúdo do mestre não aparece para jogadores não autorizados.

## 8. Fontes consultadas

Fontes públicas consultadas em 03/12/2026. Páginas e recursos podem mudar; consultar novamente antes de iniciar uma implementação.

- [D&D Beyond — ferramentas para jogadores](https://www.dndbeyond.com/en/players) e [fichas de personagem](https://www.dndbeyond.com/resources/1779-d-d-character-sheets).
- [Roll20 — compêndio](https://help.roll20.net/hc/en-us/articles/360039178694-Compendium) e [recursos](https://help.roll20.net/hc/en-us/articles/360037774633-Feature-Breakdown).
- [Foundry VTT — camadas de cena](https://foundryvtt.com/article/canvas-layers), [compêndios](https://foundryvtt.com/article/compendium) e [orientação para jogadores](https://foundryvtt.com/article/player-orientation).
- [Fantasy Grounds — funcionalidades](https://www.fantasygrounds.com/features).
- [Owlbear Rodeo — primeiros passos](https://docs.owlbear.rodeo/docs/getting-started).
- [Alchemy RPG — D&D e ferramentas de sessão](https://alchemyrpg.com/dungeonsanddragons).
- [Quest Portal — funcionalidades](https://www.questportal.com/features) e [documentação](https://www.questportal.com/documentation).
- [Demiplane — campanhas](https://www.demiplane.com/blog/campaigns-have-arrived).
- [World Anvil — gerenciador de campanhas](https://www.worldanvil.com/features/dnd-campaign-manager).
- [Kanka — ferramentas para mestres](https://kanka.io/use-cases/game-masters) e [funcionalidades](https://kanka.io/features).
- [LegendKeeper — funcionalidades](https://www.legendkeeper.com/features) e [ferramentas para RPG](https://www.legendkeeper.com/rpgs).
- [Obsidian — links internos](https://obsidian.md/help/links) e [backlinks](https://obsidian.md/help/backlinks).
- [Pathbuilder 2e](https://pathbuilder2e.com) e [Hero Lab Online](https://www.wolflair.com/hlo).
- [Avrae](https://avrae.io).
- [Tabletop Simulator — Steam](https://store.steampowered.com/app/286160/Tabletop_Simulator/).

---

Este documento é uma pesquisa e proposta de roteiro. Não implementa as funcionalidades listadas, não define estimativas de prazo e não autoriza por si só mudanças no produto ou compromissos de lançamento.