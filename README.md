# Atendimento Inteligente

Sistema de triagem para uma empresa que recebe cerca de 500 mensagens de clientes por dia. O backend registra cada mensagem, a IA sugere a classificação e a resposta, e a equipe acompanha o atendimento num painel. Um funcionário revisa a resposta antes do envio.

O MVP tem um formulário público no endereço local, um painel da equipe e um worker com um simulador de IA. O [Vault](vault/INDEX.md) reúne o escopo, as decisões e os cenários de avaliação.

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
- Envie “fui cobrado 2x” ou “quero deixar um feedback” pelo formulário. Atualize o painel e abra Financeiro ou Setor de feedback. Outras mensagens ficam disponíveis em Triagem manual.

O backend local usa uma conta compartilhada de equipe. A ação de aprovar salva o texto revisado no atendimento. O envio ao cliente depende da escolha do canal de saída.

## Verificar o MVP

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run test:integration
```

Os testes de integração usam o PostgreSQL do `.env` ou de `TEST_DATABASE_URL`. Cada teste cria e remove seu próprio esquema. Para experimentar falhas no worker, altere `TRIAGE_SIMULATION` para `invalida` ou `indisponivel` e reinicie o worker. O modo padrão é `normal`.

## Infraestrutura de trabalho

A base de `ia-infra-default` inclui instruções para Codex e Claude Code, skills de projeto e um relatório opcional de uso de tokens. Comece pelo [índice do Vault](vault/INDEX.md) e abra somente as referências relevantes para a tarefa.

Para validar a infraestrutura, use Node.js 18 ou mais recente.

```powershell
npm.cmd --prefix scripts/ai-infra-validation install
npm.cmd --prefix scripts/ai-infra-validation run verify
node --test scripts/ai-usage-report.test.mjs
```

Os commits seguem Conventional Commits, por exemplo, `chore: import AI project infrastructure` e `docs: define triage MVP decisions`.
