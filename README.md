# Atendimento Inteligente

Sistema de triagem para uma empresa que recebe cerca de 500 mensagens de clientes por dia. O backend registra cada mensagem, a IA sugere a classificação e a resposta, e a equipe acompanha o atendimento num painel. Um funcionário revisa a resposta antes do envio.

O projeto está na fase de definição do MVP. O [Vault](vault/INDEX.md) reúne o escopo, as decisões a confirmar e os cenários de avaliação.

## Infraestrutura de trabalho

A base de `ia-infra-default` inclui instruções para Codex e Claude Code, skills de projeto e um relatório opcional de uso de tokens. Comece pelo [índice do Vault](vault/INDEX.md) e abra somente as referências relevantes para a tarefa.

Para validar a infraestrutura, use Node.js 18 ou mais recente.

```powershell
npm.cmd --prefix scripts/ai-infra-validation install
npm.cmd --prefix scripts/ai-infra-validation run verify
node --test scripts/ai-usage-report.test.mjs
```

Os commits seguem Conventional Commits, por exemplo, `chore: import AI project infrastructure` e `docs: define triage MVP decisions`.
