import { createHash, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import type pg from 'pg';
import { aprovarResposta, assumir, encaminhar, listar, receber } from './database.ts';
import { equipes, isEquipe, isPrioridade, isRecord, parseFormulario, text, uuid } from './domain.ts';

const webRoot = fileURLToPath(new URL('../web/', import.meta.url));

export function createApp(pool: pg.Pool, password: string) {
  if (!password) throw new Error('Defina PANEL_PASSWORD no arquivo .env.');
  const app = express();
  const staffSecret = createHash('sha256').update('equipe:' + password).digest();
  app.disable('x-powered-by');
  app.use((_request, response, next) => {
    response.set({
      'Content-Security-Policy': "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    });
    next();
  });

  const authenticate = (request: Request, response: Response, next: NextFunction) => {
    const header = request.get('Authorization');
    if (header?.startsWith('Basic ')) {
      const provided = createHash('sha256').update(Buffer.from(header.slice(6), 'base64')).digest();
      if (timingSafeEqual(staffSecret, provided)) return next();
    }
    response.set('WWW-Authenticate', 'Basic realm="Painel de atendimento", charset="UTF-8"');
    response.status(401).json({ erro: 'Entre com o usuário e a senha da equipe.' });
  };

  app.get('/', (_request, response) => response.sendFile('formulario.html', { root: webRoot }));
  app.get('/painel', authenticate, (_request, response) => response.sendFile('painel.html', { root: webRoot }));
  app.use('/assets', express.static(webRoot + 'assets', { index: false }));

  const jsonBody = express.json({ limit: '40kb' });
  app.post('/api/atendimentos', jsonBody, async (request, response) => {
    const key = request.get('Idempotency-Key');
    const details = parseFormulario(request.body);
    if (!key || !uuid.test(key) || !details) {
      response.status(400).json({ erro: 'Confira o nome, o e-mail e a mensagem e tente novamente.' });
      return;
    }
    const result = await receber(pool, key, details);
    if (!result.protocolo) {
      response.status(409).json({ erro: 'Este identificador pertence a outro envio.' });
      return;
    }
    response.status(result.criado ? 201 : 200).json(result.protocolo);
  });

  app.use('/api/painel', authenticate);
  app.get('/api/painel/atendimentos', async (request, response) => {
    const filter = request.query.equipe;
    const page = Number(request.query.pagina ?? 1);
    if ((filter !== undefined && filter !== 'manual' && !isEquipe(filter)) ||
      !Number.isSafeInteger(page) || page < 1 || page > 1_000_000) {
      response.status(400).json({ erro: 'Filtro ou página inválidos.' });
      return;
    }
    const listing = await listar(pool, isEquipe(filter) ? filter : null, filter === 'manual', page);
    response.json({ ...listing, equipes });
  });

  app.patch('/api/painel/atendimentos/:id', jsonBody, async (request, response) => {
    const { id } = request.params;
    const body: unknown = request.body;
    if (!uuid.test(id) || !isRecord(body) || typeof body.revisao !== 'number' ||
      !Number.isInteger(body.revisao) || body.revisao < 0 || body.revisao > 2_147_483_647) {
      response.status(400).json({ erro: 'Identificador ou versão do atendimento inválidos.' });
      return;
    }
    const version = body.revisao;
    let changed: boolean;
    if (body.acao === 'assumir') {
      changed = await assumir(pool, id, version);
    } else if (body.acao === 'encaminhar') {
      const subject = text(body.assunto, 160);
      if (!subject || !isEquipe(body.categoria) || !isPrioridade(body.prioridade)) {
        response.status(400).json({ erro: 'Informe o assunto, a equipe e a prioridade.' });
        return;
      }
      changed = await encaminhar(pool, id, version, body.categoria, body.prioridade, subject);
    } else if (body.acao === 'aprovar') {
      const reply = text(body.resposta, 3000);
      if (!reply) {
        response.status(400).json({ erro: 'Escreva o texto que deseja aprovar.' });
        return;
      }
      changed = await aprovarResposta(pool, id, version, reply);
    } else {
      response.status(400).json({ erro: 'Ação inválida.' });
      return;
    }
    if (!changed) {
      response.status(409).json({ erro: 'O atendimento mudou. Atualize a fila para continuar.' });
      return;
    }
    response.json({ atualizado: true });
  });

  app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
    const type = (error as { type?: string }).type;
    if (type === 'entity.parse.failed') {
      response.status(400).json({ erro: 'O formato da solicitação é inválido.' });
    } else if (type === 'entity.too.large') {
      response.status(413).json({ erro: 'A solicitação excede o tamanho permitido.' });
    } else {
      console.error('Falha de atendimento.', (error as { code?: string }).code ?? 'erro interno');
      response.status(503).json({ erro: 'Serviço indisponível no momento. Tente novamente.' });
    }
  });

  return app;
}
