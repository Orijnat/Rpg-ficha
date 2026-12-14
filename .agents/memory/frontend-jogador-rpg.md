# Memória — frontend-jogador-rpg

## Complemento — 2026-12-14 (imagens opcionais em companheiros/NPCs)
- Modais da página Mundo aceitam link HTTP(S) ou um upload PNG/JPEG/GIF/WebP até 5MB; um método por registro.
- Upload reutiliza `uploadArquivo`/`mintArquivoUrls`/`deleteArquivo`, armazena ID/nome, não URL assinada; nota de efemeridade aparece porque `private_uploads` do Render pode sumir em restart/deploy (decisão aceita pelo usuário).
- `playerImages.mjs` centraliza validação/normalização; testes `player-images.test.mjs` cobrem protocolos, credenciais, extensão/MIME e limite.
- Testes 195/195; lint 0 erros (5 warnings existentes de `CharacterContext`); build compila/gera 30 rotas, mas pode terminar no gate de vulnerabilidade do Next.

## Entrega — 2026-12-14 (modais de cadastro do jogador)
- Criado `src/app/components/CharacterEntryModal.jsx` reutilizável, com required validation, foco restaurado, trap de Tab, Escape/backdrop, erro associado ao campo e layout responsivo.
- Integrado à página de contratos (título/recompensa) e à página Mundo (companheiros/NPCs pessoais: nome/nota); registros continuam na ficha pessoal e fichas compartilhadas pelo mestre seguem somente leitura.
- `CharacterContext.addContract` e `addPerson` aceitam os dados submetidos sem criar registros vazios.
- ESLint direcionado: 0 erros, 5 avisos preexistentes em `CharacterContext`; testes: 191/191; build compilou e gerou rotas mas Next 16.4.3 bloqueou finalização no gate de vulnerabilidade; `git diff --check` limpo.
- Nenhum contrato/backend alterado, nenhum commit. Pendente opcional: upgrade de segurança do Next e validação visual no navegador.

## Estado
Agente criado para a Área do Jogador. Deve preservar componentes, contratos e tokens existentes.

## Responsabilidades
Ficha, inventário, diário, contratos, montaria, banco, navegação, acessibilidade e estados de UI.

## Dependências
Ler `orchestrator.md`, `frontend-artisan.md` e `contrato-integracao.md` antes de atuar.

## Pendências
Expandir testes de fluxos do jogador e validar contratos quando novos endpoints forem criados.
