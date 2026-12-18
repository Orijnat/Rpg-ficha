# Relatório geral do Grimorium e melhorias recomendadas

**Data:** 18 de dezembro de 2026

**Escopo:** histórico Git e estado atual do frontend `Rpg-ficha`, documentação do projeto, configuração `vercel.json` e validações locais. O último commit disponível nesta cópia é de 14/12/2026; publicação em produção e alterações posteriores não foram verificadas. Os achados gerais de arquitetura e segurança preservados da edição anterior não foram re-auditados nesta atualização.

## Resumo executivo

O Grimorium é uma plataforma web de RPG baseada em um sistema próprio. Além da ficha e das ferramentas para jogadores e mestres, as últimas entregas ampliaram a tela de acampamento e descanso e melhoraram os cadastros de contratos, companheiros e NPCs, incluindo imagens opcionais. A suíte local passou de 162 testes documentados para 195 testes executados com sucesso nesta revisão.

As prioridades agora são resolver a limitação de persistência dos uploads, destravar e revalidar o build após a correção de segurança do Next.js, automatizar verificações de qualidade e atualizar a documentação desatualizada. Melhorias de experiência devem continuar sendo validadas com jogadores e mestres antes de ampliar o escopo.

Este documento consolida evidências do histórico Git, documentação e verificações executadas nesta cópia. Não representa uma auditoria completa de segurança, teste de usabilidade nem confirmação de todos os comportamentos ou deploys em produção.

## Visão geral do sistema

- **Frontend — `Rpg-ficha`:** aplicação em Next.js e React, com autenticação, navegação, ficha de personagem e áreas para jogadores e mestres.
- **Backend — `Rpg-backend`:** API REST em Express, Sequelize e PostgreSQL, responsável por autenticação, campanhas, personagens, sessões, NPCs, encontros e outros recursos.
- **Persistência e sincronização:** a ficha é armazenada primeiro no navegador e sincronizada com a API; a documentação descreve retentativas e resolução explícita de conflitos de versão.
- **Funcionalidades documentadas:** ficha com atributos, perícias e rolagens; inventário, cofre, missões, notas, montaria e habilidades; ferramentas de mestre para campanhas, sessões, encontros, mercado, NPCs, mapas e administração.
- **Hospedagem descrita:** frontend na Vercel, API no Render e banco no Supabase. Configurações e estado de produção devem ser confirmados nos ambientes antes de qualquer alteração operacional.
- **Configuração Vercel:** `vercel.json` define framework Next.js, `npm run build` e `cleanUrls`; não há configuração específica de deploy além disso no arquivo.

## Atualizações recentes

| Data | Entrega | Resultado e limites conhecidos |
|---|---|---|
| 10/12/2026 | **Acampamento & Downtime** em `/quarto`: descanso, consumo de suprimentos, limpeza de efeitos temporários, reparo de equipamentos, vigília e checklist de missão. | A lógica de domínio ganhou testes próprios; o endereço `/quarto` foi mantido. A experiência visual completa não foi revalidada nesta revisão. |
| 14/12/2026 | **Modais de cadastro** para contratos, companheiros da mesa e NPCs/contatos pessoais. | Campos obrigatórios são validados antes de criar registros; personagens compartilhados pelo mestre permanecem somente leitura. Os dados continuam no fluxo local-first existente. |
| 14/12/2026 | **Imagens opcionais** para companheiros e NPCs pessoais, por URL HTTP(S) ou upload privado de imagem. | A interface reutiliza o endpoint de upload atual e URLs assinadas; imagens enviadas ficam sujeitas à efemeridade do disco do serviço no Render. Não houve alteração de backend nesta entrega. |
| 14/12/2026 | **Plano de melhorias** documentado. | O plano é uma proposta, não uma especificação aprovada; suas sugestões devem ser priorizadas por evidências de uso. |

Antes desta atualização documental, a cópia estava na branch `main`, sincronizada com `origin/main` e sem alterações locais. Isso não comprova que cada alteração esteja ativa em produção.

## Pontos fortes

1. **Resiliência local-first:** o uso local permite continuar trabalhando na ficha durante falhas de conexão, e conflitos de sincronização não devem ser resolvidos por sobrescrita silenciosa.
2. **Produto integrado para um sistema próprio:** ficha e ferramentas de campanha convivem no mesmo produto, em vez de depender exclusivamente de um VTT genérico.
3. **Separação de responsabilidades:** a arquitetura documenta bibliotecas de regras e cálculos separadas da interface, facilitando manutenção e testes.
4. **Recursos de segurança no servidor:** a documentação e o código incluem validações, controles de origem, limites de requisição, autorização por campanha e tratamento de conteúdo privado em áreas relevantes.
5. **Base funcional ampla:** os módulos atendem boa parte das necessidades de preparação e operação de uma campanha, oferecendo espaço para melhorar a integração entre eles.

## Riscos e oportunidades

### 1. Complexidade percebida

O número de módulos e opções pode dificultar a orientação de novos usuários. O shell de navegação, o onboarding e os editores de campo em modal ajudam, mas devem ser avaliados em tarefas reais: modais podem reduzir a densidade visual e também aumentar cliques ou interromper tarefas frequentes.

### 2. Cobertura, automação e documentação de testes
Nesta revisão, `npm test` concluiu com **195/195 testes passando**. `npm run lint` terminou sem erros, mas reportou **46 avisos**. Em contraste, `README.md` e `docs/ARCHITECTURE.md` ainda registram 162 testes; a arquitetura também informa que o CI não executa testes. Não foi encontrado workflow em `.github/workflows/` nesta cópia.

### 3. Processo de publicação
O README descreve deploy automático do frontend na Vercel e deploy manual do backend no Render. Sem validações coordenadas, frontend e API podem ficar em versões incompatíveis. O build registrado em 14/12 compilou e gerou as rotas, mas foi interrompido pelo bloqueio de segurança do Next.js 16.4.3; esta revisão não repetiu o build. A automação deve incluir verificações e procedimentos de retorno seguros, sem publicar mudanças não validadas.

### 4. Persistência de arquivos
O fluxo recente de imagens reutiliza uploads privados, mas a documentação operacional alerta que o armazenamento local do serviço de backend pode ser efêmero. Se essas imagens forem importantes para a campanha, avaliar armazenamento persistente de objetos, política de retenção, remoção de arquivos órfãos e teste de restauração.

### 5. Consistência documental
Atualizar `README.md` e `docs/ARCHITECTURE.md` com o número real de testes e os módulos recentes; revisar `docs/RUNBOOK-PRODUCAO.md` para refletir o impacto operacional dos uploads de imagens. Alinhar também as orientações de CI e deploy com a configuração efetivamente existente.

### 6. Segurança de dependências e autenticação
A falha de build registrada em 14/12 requer atualizar o Next.js para uma versão corrigida e compatível, seguida de testes de build e validação visual. Não se deve tratar a geração das rotas como build de produção concluído.

A documentação registra armazenamento de token no navegador. Isso tem trade-offs, especialmente se houver execução de script malicioso na origem. Avaliar alternativas como cookies `HttpOnly`, `Secure` e `SameSite` exigiria desenho de migração e proteção CSRF; não deve ser alterado sem análise de compatibilidade e ameaça.

## Melhorias recomendadas e prioridades

### P0 — confiabilidade e validação

- Atualizar a contagem documentada de testes e configurar CI para executar testes, lint e build do frontend e backend em alterações relevantes; atualmente não há workflow no frontend.
- Cobrir com testes de integração os fluxos de autenticação, permissões, sincronização offline, conflitos e exportação/importação.
- Atualizar o Next.js para uma versão corrigida compatível e confirmar que o build de produção termina com sucesso.
- Definir se a efemeridade dos uploads é aceitável; caso as imagens precisem sobreviver a deploys/restarts, migrar para armazenamento persistente antes de depender delas.
- Fazer sessões curtas de observação com jogadores e mestres em desktop e celular; registrar tarefas, hesitações, falhas e tempo para conclusão.
- Atualizar README, arquitetura e runbook com módulos recentes, quantidade de testes e limites de armazenamento de imagens.

**Critérios de conclusão:** verificações automatizadas reproduzíveis nos dois repositórios; build de produção concluído; divergências documentais resolvidas ou explicitamente anotadas; problemas de usabilidade priorizados com evidências de observação.

### P1 — acesso à campanha e localização de informação

- Se a validação confirmar a necessidade, oferecer uma página inicial da campanha ativa com próximos passos, sessão ou encontro em andamento, notas recentes e atalhos adequados ao papel.
- Evoluir as buscas contextuais existentes para busca entre personagens, NPCs, sessões e notas, respeitando permissões no backend e privacidade do mestre.
- Criar referências entre entidades já existentes — como sessão, NPC, missão, local e nota — evitando duplicação de conteúdo.

**Critérios de conclusão:** cada resultado de busca respeita autorização do usuário; os atalhos levam aos destinos corretos; referências mantêm acesso consistente e não expõem conteúdo privado.

### P2 — operação durante sessões e qualidade de longo prazo

- Revisar o fluxo de combate durante uma sessão: iniciativa, turnos, condições, pontos de vida e histórico de rolagens.
- Distinguir alterações temporárias do encontro de mudanças permanentes na ficha.
- Validar os fluxos mais usados em celular, com teclado e leitor de tela; avaliar também `prefers-reduced-motion`.
- Avaliar a estratégia de autenticação com análise de ameaça, compatibilidade e plano de migração.

**Critérios de conclusão:** fluxos críticos funcionam em telas pequenas e com teclado; dados temporários e permanentes são claramente diferenciados; restauração e permissões têm testes documentados.

## Plano de execução sugerido

1. Conferir scripts de teste e pipelines atuais; alinhar documentação e números usando os comandos reais dos projetos.
2. Observar alguns jogadores e mestres executando tarefas frequentes, sem orientar durante a primeira tentativa; agrupar os pontos de atrito encontrados.
3. Corrigir primeiro os problemas confirmados de navegação e acesso à campanha, mantendo as permissões no servidor como requisito.
4. Validar o fluxo de encontros e a experiência móvel antes de ampliar funcionalidades.
5. Tratar mudanças de armazenamento e autenticação como projetos separados, com avaliação de risco, migração e plano de retorno.

## Conclusão

O Grimorium já combina um sistema próprio, ferramentas para jogadores e mestres e uma estratégia local-first. A recomendação é consolidar confiabilidade e documentação, validar a experiência com usuários e integrar melhor os módulos existentes antes de adicionar funcionalidades extensas. Assim, as melhorias atacam a sensação de excesso de informação sem criar novas telas sem evidência de necessidade.

## Referências internas consultadas

- `README.md` e `package.json` de `Rpg-ficha`.
- `README.md` e `package.json` de `Rpg-backend`.
- `docs/ARCHITECTURE.md` e `docs/DATABASE_SCHEMA.md` de `Rpg-ficha`.
- `docs/SEGURANCA.md` e `docs/RUNBOOK-PRODUCAO.md` de `Rpg-ficha`.
- Código seletivo de autenticação, sincronização, validação, segurança, sessões, notas, campanhas, encontros e exportação.