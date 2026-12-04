# Atendimento Inteligente

Sistema de triagem para uma empresa que recebe cerca de 500 mensagens de clientes por dia. O backend registra cada mensagem, a IA sugere a classificação e a resposta, e a equipe acompanha o atendimento num painel. Um funcionário revisa a resposta antes do envio.

O MVP tem um formulário no endereço local, um painel da equipe e um worker de triagem com OpenAI ou simulador. O [Vault](vault/INDEX.md) reúne o escopo, as decisões e os cenários de avaliação.

## Arquitetura

```mermaid
flowchart LR
  F[Formulário] --> A[API Express]
  A -->|Grava mensagem e fila| B[(PostgreSQL)]
  W[Worker TypeScript] <-->|Busca trabalho e registra resultado| B
  W <-->|Mensagem e JSON estruturado| I[OpenAI ou simulador]
  P[Painel da equipe] <-->|Consulta e revisão| A
```

O usuário recebe um protocolo depois de o PostgreSQL persistir a mensagem. O worker classifica de forma assíncrona. O painel consulta o estado da fila e permite ajustar a classificação e revisar a resposta. [ADR da fila](docs/adr/0001-fila-no-postgresql.md)

## Executar localmente

Use Node.js 24.10 ou mais recente e Docker com Compose. Execute os comandos na raiz do repositório.

```powershell
npm.cmd ci
Copy-Item .env.example .env
docker compose up -d --wait db
```

No `.env`, preencha `PANEL_PASSWORD` com uma senha de sua escolha. Se precisar trocar `POSTGRES_PORT`, ajuste a porta em `DATABASE_URL` também.

Execute `npm.cmd start` em um terminal e `npm.cmd run worker` em outro.

- Formulário em `http://localhost:3000/`. Aceita nome, e-mail e mensagem. Mostra o protocolo e o horário de recebimento.
- Painel em `http://localhost:3000/painel`. Use o usuário `equipe` e a senha configurada. Filtre por equipe, verifique a data e hora em Brasília, assuma a triagem ou revise e aprove uma resposta.
- No modo simulador, envie “fui cobrado 2x” ou “quero deixar um feedback” pelo formulário. Atualize o painel e abra Financeiro ou Setor de feedback.

O backend local usa uma conta compartilhada de equipe. A ação de aprovar salva o texto revisado no atendimento. O envio ao cliente depende da escolha do canal de saída.

### Usar a OpenAI

No `.env`, selecione `TRIAGE_PROVIDER=openai` e preencha `OPENAI_API_KEY` com a chave do seu projeto OpenAI. Reinicie o worker. O modelo padrão é `gpt-6-luna`. Para trocar `OPENAI_MODEL`, escolha um modelo que aceite Responses API, Structured Outputs e `reasoning.effort=none`. [Guia da API](https://developers.openai.com/api/docs/quickstart)

O worker envia o texto da mensagem, o esquema de saída e as instruções de triagem. Os campos separados de nome e e-mail ficam no banco. O texto livre pode conter dados digitados pelo cliente. O log `openai_usage` informa o modelo e as contagens de tokens retornadas pela API.

## Verificar o MVP

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run test:integration
```

Os testes da OpenAI usam respostas HTTP simuladas. Os testes de integração usam o PostgreSQL do `.env` ou de `TEST_DATABASE_URL`. Cada teste cria e remove seu próprio esquema. Para experimentar falhas localmente, use `TRIAGE_PROVIDER=simulator`, altere `TRIAGE_SIMULATION` para `invalida` ou `indisponivel` e reinicie o worker.

O [workflow de CI](.github/workflows/ci.yml) executa essas verificações e valida a infraestrutura de trabalho em pushes na `main` e em pull requests para a `main`. O deploy aguarda a escolha do ambiente de hospedagem.

## Infraestrutura de trabalho

A base de `ia-infra-default` inclui instruções para Codex e Claude Code, skills de projeto e um relatório opcional de uso de tokens. Comece pelo [índice do Vault](vault/INDEX.md) e abra somente as referências relevantes para a tarefa.

Para validar a infraestrutura, use Node.js 18 ou mais recente.

```powershell
npm.cmd --prefix scripts/ai-infra-validation install
npm.cmd --prefix scripts/ai-infra-validation run verify
node --test scripts/ai-usage-report.test.mjs
```

Os commits seguem Conventional Commits, por exemplo, `chore: import AI project infrastructure` e `docs: define triage MVP decisions`.
