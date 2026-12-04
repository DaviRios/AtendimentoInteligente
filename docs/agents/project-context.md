# Contexto do projeto

- **Objetivo.** Triar cerca de 500 mensagens de clientes por dia e encaminhar cada atendimento ao departamento responsável. A equipe revisa sugestões de resposta antes do envio.
- **Operação.** O cliente envia a mensagem. O backend registra o atendimento, a IA sugere uma classificação e o funcionário acompanha o resultado pelo painel.
- **Estado.** MVP local com formulário, fila durável, painel de seis equipes e worker com OpenAI ou simulador. A equipe pode assumir, encaminhar e aprovar textos. O GitHub Actions executa a CI.
- **Stack.** TypeScript em Node.js, Express, PostgreSQL e interface em HTML, CSS e JavaScript. O Compose sobe o banco local.
- **Ambiente de desenvolvimento.** Workspace em Windows com PowerShell e Git. O [README](../../README.md) documenta a execução.
- **Fontes.** [Escopo](../specs/triagem-de-atendimento.md), [decisões do MVP](../../vault/decisoes.md) e [avaliação](../avaliacao-triagem.md).

Separe fatos observados, hipóteses e decisões em aberto. Registre comandos em [command-policy.md](command-policy.md).
