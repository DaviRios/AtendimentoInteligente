# Comandos do projeto

| Verificação | Comando |
| --- | --- |
| Dependências da aplicação | `npm.cmd ci` |
| Banco local | `docker compose up -d --wait db` |
| Backend e worker | `npm.cmd start` e `npm.cmd run worker`, em terminais separados |
| Tipos e referências não usadas | `npm.cmd run check` |
| Testes de contrato | `npm.cmd test` |
| Testes HTTP e PostgreSQL | `npm.cmd run test:integration` com PostgreSQL local em execução |
| Dependências do validador | `npm.cmd --prefix scripts/ai-infra-validation install` |
| Infra de IA | `npm.cmd --prefix scripts/ai-infra-validation run verify` |
| Relatório de uso | `node --test scripts/ai-usage-report.test.mjs` |
| Espaços e finais de linha no diff | `git diff --check` |

A autorização do usuário e as permissões do ambiente são requisitos distintos. Restrinja o escopo e registre comandos, bloqueios e resultados observados.
