# Relatório geral do Grimorium e melhorias recomendadas

**Data:** 3 de dezembro de 2026

**Escopo:** análise documental e leitura seletiva do frontend `Rpg-ficha` e do backend `Rpg-backend`.

## Resumo executivo

O Grimorium é uma plataforma web de RPG baseada em um sistema próprio. Reúne ficha de personagem, recursos para jogadores e ferramentas de preparação e administração para mestres. A persistência local da ficha, seguida de sincronização com a API e tratamento de conflitos, é um diferencial importante para continuidade quando a conexão falha.

A principal oportunidade é tornar o conjunto mais fácil de usar e mais confiável sem aumentar a quantidade de telas e opções antes de validar as necessidades. Recomenda-se priorizar consistência de testes e documentação, observar usuários em tarefas reais e, então, melhorar o acesso à campanha e a conexão entre informações existentes.

Este documento consolida uma avaliação baseada na documentação e em partes do código. Não representa uma auditoria completa de segurança, teste de usabilidade, execução da aplicação ou confirmação de todos os comportamentos em produção.

## Visão geral do sistema

- **Frontend — `Rpg-ficha`:** aplicação em Next.js e React, com autenticação, navegação, ficha de personagem e áreas para jogadores e mestres.
- **Backend — `Rpg-backend`:** API REST em Express, Sequelize e PostgreSQL, responsável por autenticação, campanhas, personagens, sessões, NPCs, encontros e outros recursos.
- **Persistência e sincronização:** a ficha é armazenada primeiro no navegador e sincronizada com a API; a documentação descreve retentativas e resolução explícita de conflitos de versão.
- **Funcionalidades documentadas:** ficha com atributos, perícias e rolagens; inventário, cofre, missões, notas, montaria e habilidades; ferramentas de mestre para campanhas, sessões, encontros, mercado, NPCs, mapas e administração.
- **Hospedagem descrita:** frontend na Vercel, API no Render e banco no Supabase. Configurações e estado de produção devem ser confirmados nos ambientes antes de qualquer alteração operacional.

## Pontos fortes

1. **Resiliência local-first:** o uso local permite continuar trabalhando na ficha durante falhas de conexão, e conflitos de sincronização não devem ser resolvidos por sobrescrita silenciosa.
2. **Produto integrado para um sistema próprio:** ficha e ferramentas de campanha convivem no mesmo produto, em vez de depender exclusivamente de um VTT genérico.
3. **Separação de responsabilidades:** a arquitetura documenta bibliotecas de regras e cálculos separadas da interface, facilitando manutenção e testes.
4. **Recursos de segurança no servidor:** a documentação e o código incluem validações, controles de origem, limites de requisição, autorização por campanha e tratamento de conteúdo privado em áreas relevantes.
5. **Base funcional ampla:** os módulos atendem boa parte das necessidades de preparação e operação de uma campanha, oferecendo espaço para melhorar a integração entre eles.

## Riscos e oportunidades

### 1. Complexidade percebida

O número de módulos e opções pode dificultar a orientação de novos usuários. O shell de navegação, o onboarding e os editores de campo em modal ajudam, mas devem ser avaliados em tarefas reais: modais podem reduzir a densidade visual e também aumentar cliques ou interromper tarefas frequentes.

### 2. Cobertura e automação de testes

A documentação consultada apresenta informações divergentes sobre quantidade de testes e execução na integração contínua. É necessário conferir os scripts e pipelines vigentes e estabelecer verificações automáticas para testes, lint e build nos dois repositórios.

### 3. Processo de publicação

A documentação descreve publicação manual do backend. Sem validações coordenadas, frontend e API podem ficar em versões incompatíveis. A automação deve incluir verificações e procedimentos de retorno seguros, sem publicar automaticamente mudanças não validadas.

### 4. Persistência de arquivos

A documentação operacional alerta que o armazenamento local do serviço de backend pode ser efêmero. Caso uploads sejam essenciais, avaliar armazenamento persistente de objetos, política de retenção e teste de restauração.

### 5. Consistência documental

Revisar `docs/DATABASE_SCHEMA.md`, `docs/ARCHITECTURE.md` e `docs/RUNBOOK-PRODUCAO.md` em conjunto para eliminar divergências de modelo, contagem de testes, deploy e limitações operacionais.

### 6. Autenticação no navegador

A documentação registra armazenamento de token no navegador. Isso tem trade-offs, especialmente se houver execução de script malicioso na origem. Avaliar alternativas como cookies `HttpOnly`, `Secure` e `SameSite` exigiria desenho de migração e proteção CSRF; não deve ser alterado sem análise de compatibilidade e ameaça.

## Melhorias recomendadas e prioridades

### P0 — confiabilidade e validação

- Criar ou consolidar CI para executar testes, lint e build do frontend e backend em alterações relevantes.
- Cobrir com testes de integração os fluxos de autenticação, permissões, sincronização offline, conflitos e exportação/importação.
- Fazer sessões curtas de observação com jogadores e mestres em desktop e celular; registrar tarefas, hesitações, falhas e tempo para conclusão.
- Atualizar os documentos de arquitetura, banco e operação com dados conferidos nos scripts e ambientes atuais.

**Critérios de conclusão:** verificações automatizadas reproduzíveis nos dois repositórios; divergências documentais resolvidas ou explicitamente anotadas; problemas de usabilidade priorizados com evidências de observação.

### P1 — acesso à campanha e localização de informação

- Se a validação confirmar a necessidade, oferecer uma página inicial da campanha ativa com próximos passos, sessão ou encontro em andamento, notas recentes e atalhos adequados ao papel.
- Evoluir as buscas contextuais existentes para busca entre personagens, NPCs, sessões e notas, respeitando permissões no backend e privacidade do mestre.
- Criar referências entre entidades já existentes — como sessão, NPC, missão, local e nota — evitando duplicação de conteúdo.

**Critérios de conclusão:** cada resultado de busca respeita autorização do usuário; os atalhos levam aos destinos corretos; referências mantêm acesso consistente e não expõem conteúdo privado.

### P2 — operação durante sessões e qualidade de longo prazo

- Revisar o fluxo de combate durante uma sessão: iniciativa, turnos, condições, pontos de vida e histórico de rolagens.
- Distinguir alterações temporárias do encontro de mudanças permanentes na ficha.
- Validar os fluxos mais usados em celular, com teclado e leitor de tela; avaliar também `prefers-reduced-motion`.
- Se arquivos forem essenciais, migrá-los para armazenamento persistente e testar periodicamente a restauração de backups.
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