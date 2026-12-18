# Memória — documentacao-rpg

## Estado
Agente criado para arquitetura, instalação, contratos, permissões, banco, deploy e troubleshooting.

## Regra
Documentar comportamento implementado sem incluir segredos, senhas ou tokens.

## Pendência
Consolidar a documentação dos novos agentes e skills em um índice do workspace.

## Entrega recente — 2026-10-22
- Criado `docs/RELATORIO-REVISAO-AGENTES.md` com o relatório de entregas,
  pendências, evidências de validação e ordem sugerida para os agentes.
- Incluído disclaimer de que a mecânica do RPG é provisória e aguardará a
  especificação detalhada do proprietário antes de refatorações de regras.

## Entrega recente — 2026-12-18
- Atualizado `docs/RELATORIO_GERAL_E_MELHORIAS.md` com o histórico local até 14/12, validações atuais (195 testes, lint sem erros/46 avisos) e pendências de CI, documentação, build Next.js e storage de uploads.
- O documento explicita que deploy e comportamento em produção não foram confirmados.
- Criado `docs/MAPA-ECOSSISTEMA.md` para mapear frontend, backend, persistência, deploy, agentes e critérios de auditoria de arquivos; README e índice de agentes apontam para o mapa.
- Criado o agente `.github/agents/auditor-arquivos-rpg.agent.md` com evidências obrigatórias, classificação de utilidade e limites seguros para exclusão.
- Atualizado `docs/ARCHITECTURE.md` para refletir o fluxo de fim de turno, dano e expiração de efeitos no encontro.
