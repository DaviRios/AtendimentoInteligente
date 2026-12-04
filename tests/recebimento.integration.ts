import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import pg from 'pg';
import { createApp } from '../src/app.ts';
import { migrate } from '../src/database.ts';

const databaseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('Defina TEST_DATABASE_URL ou DATABASE_URL para os testes de integração.');

const password = 'senha-de-teste';
const staff = { Authorization: 'Basic ' + Buffer.from('equipe:' + password).toString('base64') };
const message = { nome: 'Pessoa Cliente', email: 'cliente@example.test', mensagem: 'Fui cobrado 2x' };

test('o mesmo envio sobrevive ao reinício e continua na fila com o horário original', async () => {
  const schema = 'test_' + randomUUID().replaceAll('-', '');
  const admin = new pg.Pool({ connectionString: databaseUrl });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const openPool = () => new pg.Pool({ connectionString: databaseUrl, options: '-c search_path=' + schema });
  let pool = openPool();
  let server;
  try {
    await migrate(pool);
    server = createApp(pool, password).listen(0, '127.0.0.1');
    await once(server, 'listening');
    let address = server.address();
    assert.ok(address && typeof address !== 'string');
    const key = randomUUID();
    const submit = (base: string, data = message) => fetch(base + '/api/atendimentos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify(data),
    });
    let base = 'http://127.0.0.1:' + address.port;
    const before = Date.now();
    const created = await submit(base);
    assert.equal(created.status, 201);
    const receipt = await created.json();
    assert.ok(Date.parse(receipt.recebidoEm) >= before - 1000);
    assert.ok(Date.parse(receipt.recebidoEm) <= Date.now() + 1000);
    assert.equal((await fetch(base + '/api/painel/atendimentos')).status, 401);

    server.close();
    await once(server, 'close');
    await pool.end();
    pool = openPool();
    await migrate(pool);
    server = createApp(pool, password).listen(0, '127.0.0.1');
    await once(server, 'listening');
    address = server.address();
    assert.ok(address && typeof address !== 'string');
    base = 'http://127.0.0.1:' + address.port;

    const retried = await submit(base);
    assert.equal(retried.status, 200);
    assert.deepEqual(await retried.json(), receipt);
    assert.equal((await submit(base, { ...message, mensagem: 'Outro assunto' })).status, 409);
    const listing = await fetch(base + '/api/painel/atendimentos', { headers: staff });
    assert.equal(listing.status, 200);
    const { atendimentos } = await listing.json();
    assert.equal(atendimentos.length, 1);
    assert.deepEqual(atendimentos[0].mensagem, message.mensagem);
    assert.equal(atendimentos[0].recebidoEm, receipt.recebidoEm);
    assert.equal(atendimentos[0].estado, 'pendente');

    const edit = (data: Record<string, unknown>) => fetch(base + '/api/painel/atendimentos/' + receipt.id, {
      method: 'PATCH',
      headers: { ...staff, 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    assert.equal((await edit({ acao: 'assumir', revisao: 0 })).status, 200);
    assert.equal((await edit({
      acao: 'encaminhar', revisao: 1, categoria: 'financeiro', prioridade: 'alta', assunto: 'cobrança duplicada',
    })).status, 200);
    assert.equal((await edit({ acao: 'aprovar', revisao: 2, resposta: 'Vamos verificar sua cobrança.' })).status, 200);
    assert.equal((await edit({ acao: 'aprovar', revisao: 2, resposta: 'Substituir a aprovação.' })).status, 409);
    const updatedListing = await fetch(base + '/api/painel/atendimentos?equipe=financeiro', { headers: staff });
    const { atendimentos: updated } = await updatedListing.json();
    assert.equal(updated[0].recebidoEm, receipt.recebidoEm);
    assert.equal(updated[0].respostaAprovada, 'Vamos verificar sua cobrança.');
  } finally {
    if (server?.listening) {
      server.close();
      await once(server, 'close');
    }
    await pool.end();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  }
});
