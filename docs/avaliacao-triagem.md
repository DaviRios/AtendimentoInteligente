# Avaliação da triagem

## Validar cada saída

| Camada | Pergunta | Exemplo |
| --- | --- | --- |
| Estrutura | A saída é JSON e segue o contrato? | A classificação precisa conter os campos obrigatórios, com valores e tipos permitidos. |
| Regra de negócio | O resultado pode ser usado para encaminhar o atendimento? | O backend resolve a categoria em um mapa aprovado de departamentos. |
| Qualidade | A classificação corresponde ao que o cliente pediu? | “Fui cobrado 2x” no departamento de contas e acesso pode passar pelo esquema e ainda estar errado. |
| Revisão | O texto está adequado para enviar? | O funcionário pode editar uma sugestão que promete estorno antes de haver confirmação. |

## Medir com exemplos rotulados

Monte uma amostra sintética com os três assuntos iniciais, variações de escrita, casos ambíguos e mensagens com mais de um pedido. Registre a categoria e a prioridade esperadas após revisar as regras com o responsável pelo processo. Reserve exemplos para avaliação sem incluí-los no prompt. Salve a versão do conjunto, do contrato e do modelo usados em cada execução.

Métricas propostas para decidir se a triagem pode começar a encaminhar automaticamente.

| Métrica | Como calcular |
| --- | --- |
| Saídas inválidas | Saídas rejeitadas pelo contrato ÷ saídas recebidas |
| Encaminhamentos corretos | Encaminhamentos que acertam o departamento esperado ÷ encaminhamentos automáticos avaliados |
| Cobertura automática | Mensagens encaminhadas automaticamente ÷ mensagens avaliadas |
| Casos de prioridade alta identificados | Casos rotulados como altos e classificados como altos ÷ total de casos rotulados como altos |
| Sugestões que exigem revisão substancial | Sugestões com correção de fato, promessa ou orientação ÷ sugestões revisadas |

Leia cobertura junto com acerto. Assim dá para distinguir um sistema que resolve os casos frequentes de um que parece preciso porque encaminha poucos casos. Os limites de aceitação e o tamanho da amostra serão definidos com o dono do processo.

## Exercitar falhas controladas

- Simular timeout, HTTP 429 e HTTP 5xx e consultar se o atendimento permanece disponível.
- Reiniciar o processo que executa a triagem após o recebimento e durante uma tentativa. Verificar que o trabalho pode ser recuperado e que o painel continua mostrando um único atendimento.
- Simular saída fora do contrato e saída formalmente válida com classificação incorreta. Conferir se a primeira é bloqueada e se a segunda aparece como erro na avaliação rotulada.
- Reenviar a mesma mensagem com o mesmo identificador de origem e conferir se o recebimento é idempotente.
- Simular recuperação da IA depois que um funcionário assumiu o caso. Conferir se a decisão humana continua em vigor.

Registre a versão do modelo, a duração das tentativas, os motivos de falha e os tokens reportados pelo provedor se estiverem disponíveis. Use identificadores dos casos e exemplos sintéticos nas evidências versionadas.
