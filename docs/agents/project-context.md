# Contexto do projeto

- **Objetivo.** Triar cerca de 500 mensagens de clientes por dia e encaminhar cada atendimento ao departamento responsável. A equipe revisa sugestões de resposta antes do envio.
- **Operação.** O cliente envia a mensagem. O backend registra o atendimento, a IA sugere uma classificação e o funcionário acompanha o resultado pelo painel.
- **Estado.** A infraestrutura de trabalho foi importada de `ia-infra-default`. A aplicação está em definição.
- **Ambiente de desenvolvimento.** Workspace em Windows com PowerShell e Git. Node.js executa o validador da infraestrutura e os testes de telemetria.
- **Fontes.** [Escopo](../specs/triagem-de-atendimento.md), [decisões do MVP](../../vault/decisoes.md) e [avaliação](../avaliacao-triagem.md).

Separe fatos observados, hipóteses e decisões em aberto. Registre comandos em [command-policy.md](command-policy.md).
