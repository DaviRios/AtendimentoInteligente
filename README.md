# Infra de IA para projetos

Base para **Codex** e **Claude Code** com oito skills, cinco papéis de subagentes, exemplos de MCP e ferramentas opcionais de execução.

## Primeiro uso

1. Copie todo o conteúdo para a raiz do novo projeto, incluindo arquivos e diretórios que começam com ponto. Se já houver arquivos com o mesmo nome, integre as instruções e configurações existentes.
2. Preencha [contexto](docs/agents/project-context.md), [comandos](docs/agents/command-policy.md) e [índice do Vault](vault/INDEX.md) com fatos e verificações do projeto.
3. Inicie uma sessão a partir da raiz. No Codex, experimente `$discover-project`. No Claude Code, experimente `/discover-project`. Consulte o [fluxo](docs/agents/workflow.md) para as outras skills.
4. Para validar a infraestrutura, use Node.js 18 ou posterior e rode os comandos abaixo. As dependências ficam no diretório do validador.

   ```sh
   npm --prefix scripts/ai-infra-validation install
   npm --prefix scripts/ai-infra-validation run verify
   node --test scripts/ai-usage-report.test.mjs
   ```

| Caminho | Conteúdo |
| --- | --- |
| `AGENTS.md` e `CLAUDE.md` | Instruções compartilhadas e entrada do Claude Code |
| `.agents/skills/` e `.claude/skills/` | Skills canônicas, referências, metadados Codex e wrappers Claude |
| `.codex/agents/` e `.claude/agents/` | Exploração, pesquisa, planejamento e dois eixos de revisão |
| `.codex/config.toml` e `.claude/settings.json` | Configurações locais dos clientes |
| `docs/agents/` e `vault/` | Contexto, comandos, domínio, fluxo, checkpoints e telemetria |
| [mcp/](mcp/README.md) | Ativação opcional e exemplos HTTP e stdio |
| [sandbox/](sandbox/README.md) | Inspeção offline e trava para clientes de terminal Linux |
| [extras/github/](extras/github/README.md) | Workflow opcional de detecção de segredos |

Cada projeto define sua stack, rastreador e estilo visual. As políticas da organização e do cliente continuam valendo no ambiente escolhido.
