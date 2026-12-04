# 0001. Fila de triagem no PostgreSQL

## Contexto

O sistema precisa manter as mensagens recuperáveis durante uma falha na API de IA. O volume de referência é de cerca de 500 mensagens por dia.

## Decisão

Usar PostgreSQL para a mensagem e o trabalho de triagem. Um único `INSERT` cria o atendimento no estado pendente antes de emitir o protocolo. A chave gerada pelo formulário torna o reenvio idempotente dentro do mesmo fluxo de envio.

O worker usa bloqueio de linha com `SKIP LOCKED` para assumir um atendimento disponível. Cada tentativa recebe um identificador e um prazo. Um processo seguinte pode recuperar uma tentativa expirada. Se um funcionário assumir o caso enquanto a classificação estiver em curso, o sistema invalida o identificador da tentativa anterior.

## Consequências

A persistência e a fila usam o mesmo serviço. A fila dedicada com Redis foi considerada, mas exigiria coordenar a gravação no banco com a publicação na fila. Com PostgreSQL, a frequência de consulta e os índices da fila passam a fazer parte do custo do banco.

Uma interrupção após chamar o provedor e antes de registrar o resultado pode levar a outra chamada. O sistema aplica apenas o resultado da tentativa que ainda detém o trabalho. A recuperação após perda do próprio banco depende de backup e restauração do ambiente.
