# Decisões do MVP

## Aprovadas

| Decisão | Efeito no projeto |
| --- | --- |
| TypeScript e PostgreSQL com fila no banco | O formulário confirma o recebimento após persistir a mensagem e o trabalho de triagem. Um worker busca os trabalhos disponíveis. [ADR](../docs/adr/0001-fila-no-postgresql.md) |
| OpenAI como provedora | O worker usa a Responses API com JSON Schema. O GPT-6 Luna é o padrão configurável. O modo simulador está disponível para desenvolvimento e testes locais. |
| Retentativas limitadas para falhas temporárias | A saída inválida segue direto para triagem manual. Uma falha temporária mantém o caso recuperável no painel até o sucesso ou o esgotamento das tentativas. |
| Formulário com nome, e-mail e mensagem | A equipe recebe o conteúdo e a data e hora de recebimento registrada pelo banco. O formulário usa uma chave de envio para retentativas. |
| Seis equipes | Financeiro, Suporte, Vendas, Depósito, Secretaria de reunião e Setor de feedback. Cada equipe tem seu filtro no painel. |
| Cobrança duplicada | Encaminhamento a Financeiro com prioridade alta. |

## Valores usados na demonstração

- O banco guarda o instante como `timestamptz` e a interface exibe em `America/Sao_Paulo`.
- O worker faz até três tentativas, com espera mínima de 5 e 15 segundos entre elas. Respeita `Retry-After` se a OpenAI solicitar uma espera maior. O prazo de uma chamada é de 10 segundos. Um trabalho assumido pelo worker volta a ficar disponível após 60 segundos se o processo for interrompido.
- O simulador tem dois exemplos de encaminhamento, cobrança duplicada e feedback explícito. Mensagens sem correspondência nesses exemplos ficam para triagem manual.
- A resposta aprovada fica registrada no atendimento, com o texto revisado e o horário de aprovação.

## Ainda em decisão

| Escolha | O que precisa ser definido |
| --- | --- |
| Prioridade e mensagens com vários assuntos | Outros casos de prioridade alta, quais níveis usar e como dividir ou encaminhar mensagens com mais de um pedido. |
| Entrega da resposta | Envio simulado ou integração de saída por e-mail. |
| Liberação | Quantos exemplos rotular e quais limites usar para acerto, cobertura e casos críticos. [Avaliação](../docs/avaliacao-triagem.md) |
| Deploy | Hospedagem do backend, do worker e do PostgreSQL. |

[Escopo e cenários](../docs/specs/triagem-de-atendimento.md)
