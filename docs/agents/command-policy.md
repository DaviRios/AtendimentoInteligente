# Comandos do projeto

| Verificação | Comando |
| --- | --- |
| Dependências do validador | `npm.cmd --prefix scripts/ai-infra-validation install` |
| Infra de IA | `npm.cmd --prefix scripts/ai-infra-validation run verify` |
| Relatório de uso | `node --test scripts/ai-usage-report.test.mjs` |
| Espaços e finais de linha no diff | `git diff --check` |

A autorização do usuário e as permissões do ambiente são requisitos distintos. Restrinja o escopo e registre comandos, bloqueios e resultados observados.
