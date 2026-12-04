# Decisões do MVP

Use esta página para retomar as escolhas em aberto. Quando uma decisão for aprovada, registre o motivo e vincule a spec ou o ADR correspondente. O [escopo confirmado](../docs/specs/triagem-de-atendimento.md) vem da definição inicial do projeto.

| Escolha em aberto | Proposta | O que muda com a alternativa |
| --- | --- | --- |
| Stack e fila | TypeScript e PostgreSQL. Gravar mensagem e trabalho pendente na mesma transação. Um processo de triagem busca e executa o trabalho depois. | Uma fila dedicada com Redis permite escalar a execução de forma independente. Exige garantir a publicação do trabalho após a gravação, por exemplo com uma tabela de saída transacional. |
| Falha de IA | Retentar falhas temporárias com espera crescente e limite. Encaminhar saídas inválidas e tentativas esgotadas para triagem manual. | Triagem manual imediata elimina a espera por retentativas e transfere cada oscilação à equipe. |
| Primeira integração | Usar simulador para demonstrar o sucesso, as saídas inválidas e os períodos de indisponibilidade. | Provedor real já permite medir qualidade, latência e consumo do modelo. Depende da escolha do provedor e introduz custo por tentativa. |
| Categorias e prioridades | Confirmar o departamento de cada assunto, quando a prioridade é alta e como lidar com vários assuntos na mesma mensagem. O exemplo já associa cobrança duplicada a financeiro e prioridade alta. | As regras escolhidas determinam o esquema, os exemplos rotulados e os encaminhamentos. |
| Canal e equipe | Definir a origem da mensagem, como o canal repete entregas e como o funcionário envia o texto aprovado. | O canal determina os identificadores de deduplicação, a confirmação de recebimento e o contrato de envio. |
| Liberação de encaminhamento | Combinar uma amostra rotulada com cenários de falha induzida. Definir limites para acerto, cobertura e casos críticos antes de liberar o encaminhamento automático. | Os limites determinam quantos casos vão à equipe e quais erros podem justificar voltar ao modo assistido. |

## Comportamento proposto durante falhas

1. Confirmar o recebimento só após gravação durável. Se a gravação falhar, devolver um erro que permita ao remetente repetir a entrega.
2. Usar o identificador da mensagem no canal para que reenvios sejam vinculados ao mesmo atendimento.
3. Registrar tentativa, motivo e horário de retentativa. Durante a espera, mostrar o caso no painel e permitir que a equipe assuma o atendimento.
4. Conservar a mensagem original e o motivo da falha para triagem manual. Uma resposta atrasada da IA deve respeitar uma decisão humana já registrada.

O tempo de espera e o número de tentativas ficam em aberto até discutir quanto tempo a equipe pode aguardar pela IA. A capacidade de recuperar mensagens após perda do próprio banco depende da estratégia de backup e restauração do ambiente.
