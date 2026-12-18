# Memória — auditor-arquivos-rpg

## Escopo
- Mapear frontend `Rpg-ficha` e backend `Rpg-backend` quando ambos estiverem acessíveis.
- Avaliar código, rotas, configurações, dados, testes, documentação, agentes e skills.

## Invariantes
- Ausência de import direto não prova que um arquivo seja inútil; verificar convenções,
  configuração, assets públicos, migrations, runtime e governança.
- Registrar arquivos referenciados mas ausentes sem assumir que foram apagados.
- Preservar todos os arquivos com alterações staged, unstaged ou untracked de autoria incerta.
- Exclusões limitadas a candidatos de alta confiança, caminho único e sem mudanças locais;
  nunca remover migrations, dados, segredos, configs, workflows, agentes ou skills sem
  confirmação específica.
- Não fazer remoções em lote, exclusão recursiva, commit ou push.

## Mapa de referência
- `docs/MAPA-ECOSSISTEMA.md`
- Instruções completas: `.github/agents/auditor-arquivos-rpg.agent.md`
