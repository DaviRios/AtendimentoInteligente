# Triagem de atendimento

## Escopo confirmado

- A referência de volume é de cerca de 500 mensagens por dia, com casos como cobrança duplicada, dificuldade de acesso à conta e cancelamento de assinatura.
- O canal de entrada é um formulário com nome, e-mail e mensagem. O sistema gera o protocolo e registra a data e hora de recebimento no banco. O horário aparece no painel em Brasília, inclusive na fila de feedback.
- O backend armazena a mensagem e o trabalho de triagem em PostgreSQL. Um worker executa a triagem em TypeScript. O painel organiza os atendimentos por equipe.
- As equipes são Financeiro, Suporte, Vendas, Depósito, Secretaria de reunião e Setor de feedback.
- A IA sugere uma resposta. O funcionário acessa a mensagem original, pode editar a sugestão e aprovar o texto. A entrega ao cliente depende da definição do canal de saída.
- Mensagens recebidas continuam recuperáveis durante indisponibilidade da API de IA.

## Exemplos e contrato preliminar

Para “fui cobrado 2x”, o exemplo do projeto define a seguinte classificação.

```json
{
  "categoria": "financeiro",
  "prioridade": "alta",
  "assunto": "cobrança duplicada"
}
```

A saída usada pelo worker inclui `sugestaoResposta`. O modo OpenAI usa um esquema estruturado que admite `resultado: null` para casos ambíguos. O modo simulador reconhece “quero deixar um feedback” e o encaminha ao Setor de feedback. No simulador, os exemplos sem correspondência ficam na fila manual. Prioridade indefinida aparece como “A definir”.

## Cenários de aceitação

| Cenário | Resultado observável |
| --- | --- |
| O cliente envia “fui cobrado 2x” e a IA devolve a classificação do exemplo | O painel exibe a mensagem original e a classificação. O atendimento aparece na fila do departamento mapeado para financeiro. |
| Um formulário é reenviado com o mesmo identificador e conteúdo | O backend devolve o protocolo e o horário originais. O painel mostra um único atendimento. |
| O cliente envia “quero deixar um feedback” | O simulador encaminha ao Setor de feedback e o painel exibe o horário original de recebimento. |
| A IA devolve JSON malformado, campo obrigatório ausente ou categoria fora da lista aprovada | O backend envia para triagem manual e preserva a mensagem original. |
| A IA atribui prioridade alta a outro assunto | O backend rejeita a combinação e encaminha o atendimento para triagem manual. |
| A API de IA cai após o recebimento da mensagem | A mensagem permanece na fila, com retentativas limitadas. Esgotar as tentativas transfere o caso à triagem manual. |
| A OpenAI sinaliza limitação de tráfego ou indisponibilidade temporária | A espera usa o maior valor entre o intervalo do worker e `Retry-After`, se presente. |
| A OpenAI recusa ou sinaliza erro de autenticação ou de saldo | O caso passa à triagem manual com a mensagem original. |
| Um funcionário assume um caso durante o processamento | O resultado atrasado do worker respeita o encaminhamento manual. |
| A IA sugere uma resposta | O funcionário pode revisar o texto e a aprovação registra a versão revisada no atendimento. |

Os testes exercitam o recebimento pelo backend, o retorno controlado do provedor de IA e a consulta do atendimento. Os cenários de durabilidade usam PostgreSQL real e uma nova instância do backend para simular o reinício.

## Fatias do MVP

1. **Receber e recuperar.** Formulário, protocolo idempotente e fila persistida consultável no painel.
2. **Classificar e encaminhar.** OpenAI, simulador, contrato de saída, equipes e sugestão de resposta.
3. **Tratar falhas e revisar respostas.** Retentativas, encaminhamento manual, edição e registro da aprovação.

O [registro de decisões](../../vault/decisoes.md) detalha as escolhas em aberto e a [avaliação](../avaliacao-triagem.md) descreve como medir os resultados.
