# Triagem de atendimento

## Escopo confirmado

- A referência de volume é de cerca de 500 mensagens por dia, com casos como cobrança duplicada, dificuldade de acesso à conta e cancelamento de assinatura.
- O backend recebe e armazena a mensagem. A IA interpreta o assunto e produz uma classificação. O sistema usa a classificação para encaminhar o atendimento ao departamento responsável e exibe o caso no painel.
- A IA sugere uma resposta. O funcionário acessa a mensagem original, revisa a sugestão e decide o texto a enviar.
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

A resposta sugerida pode integrar a saída da IA, em um campo próprio. Um exemplo seria “Obrigado por avisar. Vamos verificar os lançamentos e retornar com uma atualização.” A taxonomia completa, as regras de prioridade e o encaminhamento de casos ambíguos aguardam decisão.

## Cenários de aceitação

| Cenário | Resultado observável |
| --- | --- |
| O cliente envia “fui cobrado 2x” e a IA devolve a classificação do exemplo | O painel exibe a mensagem original e a classificação. O atendimento aparece na fila do departamento mapeado para financeiro. |
| A IA devolve JSON malformado, campo obrigatório ausente ou categoria fora da lista aprovada | O backend detecta o erro antes de aplicar o encaminhamento. A mensagem original continua recuperável. |
| A API de IA cai após o recebimento da mensagem | A mensagem permanece recuperável, inclusive após reiniciar o processo de triagem. |
| A IA sugere uma resposta | O funcionário pode revisar o texto antes de qualquer envio ao cliente. |

Os pontos de teste propostos são o recebimento pelo backend, o retorno controlado do provedor de IA e a consulta do atendimento no painel. Os cenários de durabilidade devem usar o banco real da aplicação para exercitar o comportamento após reinício.

## Fatias propostas

1. **Receber e recuperar.** Gravar a mensagem e o trabalho de triagem antes de confirmar o recebimento. Mostrar o atendimento pendente no painel. Testar reinício e reenvio da mesma mensagem.
2. **Classificar e encaminhar.** Validar o resultado de IA, aplicar o mapa de departamentos e mostrar classificação e sugestão. Depende da primeira fatia e da taxonomia.
3. **Tratar falhas e revisar respostas.** Aplicar a política de retentativa e triagem manual. Permitir que o funcionário corrija a classificação e revise o texto. O envio depende do canal de atendimento escolhido.

O [registro de decisões](../../vault/decisoes.md) detalha as escolhas em aberto e a [avaliação](../avaliacao-triagem.md) descreve como medir os resultados.
