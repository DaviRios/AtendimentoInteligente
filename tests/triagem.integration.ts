import { strict as assert } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import pg from 'pg';
import { listar, migrate, receber, assumir } from '../src/database.ts';
import { simular, processarProximo } from '../src/triagem.ts';

const databaseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('Defina TEST_DATABASE_URL ou DATABASE_URL para os testes de integração.');

const name = 'Pessoa Cliente';
const email = 'cliente@example.test';

async function withDatabase(run: (pool: pg.Pool) => Promise<void>) {
  const schema = 'test_' + randomUUID().replaceAll('-', '');
  const admin = new pg.Pool({ connectionString: databaseUrl });
  const pool = new pg.Pool({ connectionString: databaseUrl, options: '-c search_path=' + schema });
  try {
    await admin.query(`CREATE SCHEMA ${schema}`);
    await migrate(pool);
    await run(pool);
  } finally {
    await pool.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin.end();
  }
}

test('classifica cobrança duplicada e registra o recebimento na fila de feedback', async () => {
  await withDatabase(async (pool) => {
    await receber(pool, randomUUID(), { nome: name, email, mensagem: 'fui cobrado 2x' });
    assert.equal(await processarProximo(pool, simular('normal')), true);
    const financial = (await listar(pool, 'financeiro', false, 1)).atendimentos[0];
    assert.equal(financial.estado, 'encaminhado');
    assert.equal(financial.prioridade, 'alta');
    assert.equal(financial.assunto, 'cobrança duplicada');
    assert.ok(financial.sugestao);

    const feedback = await receber(pool, randomUUID(), { nome: name, email, mensagem: 'Quero deixar um feedback' });
    assert.ok(feedback.protocolo);
    assert.equal(await processarProximo(pool, simular('normal')), true);
    const queue = (await listar(pool, 'feedback', false, 1)).atendimentos;
    assert.equal(queue.length, 1);
    assert.equal(queue[0].recebidoEm.toISOString(), feedback.protocolo.recebidoEm.toISOString());
  });
});

test('encaminha uma saída inválida para revisão sem repetir a tentativa', async () => {
  await withDatabase(async (pool) => {
    await receber(pool, randomUUID(), { nome: name, email, mensagem: 'fui cobrado 2x' });
    assert.equal(await processarProximo(pool, simular('invalida')), true);
    assert.equal(await processarProximo(pool, simular('normal')), false);
    const manual = (await listar(pool, null, true, 1)).atendimentos[0];
    assert.equal(manual.estado, 'triagem_manual');
    assert.equal(manual.tentativas, 1);
    assert.equal(manual.categoria, null);
    assert.equal(manual.mensagem, 'fui cobrado 2x');
  });
});

test('mantém a mensagem durante a espera e encerra a retentativa após três falhas temporárias', async () => {
  await withDatabase(async (pool) => {
    await receber(pool, randomUUID(), { nome: name, email, mensagem: 'fui cobrado 2x' });
    const unavailable = simular('indisponivel');
    assert.equal(await processarProximo(pool, unavailable), true);
    assert.equal(await processarProximo(pool, unavailable), false);
    const pending = (await listar(pool, null, false, 1)).atendimentos[0];
    assert.equal(pending.estado, 'pendente');
    assert.equal(pending.mensagem, 'fui cobrado 2x');
    for (let attempt = 2; attempt <= 3; attempt++) {
      await pool.query('UPDATE atendimentos SET disponivel_em = clock_timestamp()');
      assert.equal(await processarProximo(pool, unavailable), true);
    }
    const manual = (await listar(pool, null, true, 1)).atendimentos[0];
    assert.equal(manual.tentativas, 3);
    assert.equal(manual.estado, 'triagem_manual');
    assert.equal(await processarProximo(pool, simular('normal')), false);
  });
});

test('respeita o prazo de retentativa indicado pelo provedor', async () => {
  await withDatabase(async (pool) => {
    await receber(pool, randomUUID(), { nome: name, email, mensagem: 'fui cobrado 2x' });
    assert.equal(await processarProximo(pool, async () => ({ tipo: 'indisponivel', tentarAposSegundos: 90 })), true);
    const { rows } = await pool.query(`
      SELECT estado, disponivel_em >= statement_timestamp() + interval '85 seconds' AS respeita_prazo
      FROM atendimentos
    `);
    assert.deepEqual(rows[0], { estado: 'pendente', respeita_prazo: true });
  });
});

test('um worker concorrente não assume o mesmo caso e a resposta tardia respeita a decisão humana', async () => {
  await withDatabase(async (pool) => {
    const created = await receber(pool, randomUUID(), { nome: name, email, mensagem: 'fui cobrado 2x' });
    assert.ok(created.protocolo);
    const started = Promise.withResolvers<void>();
    const resume = Promise.withResolvers<void>();
    const running = processarProximo(pool, async (message, signal) => {
      started.resolve();
      await resume.promise;
      return simular('normal')(message, signal);
    });
    try {
      await started.promise;
      assert.equal(await processarProximo(pool, simular('normal')), false);
      const inFlight = (await listar(pool, null, false, 1)).atendimentos[0];
      assert.equal(await assumir(pool, created.protocolo.id, inFlight.revisao), true);
    } finally {
      resume.resolve();
      await running;
    }
    const manual = (await listar(pool, null, true, 1)).atendimentos[0];
    assert.equal(manual.estado, 'triagem_manual');
    assert.equal(manual.categoria, null);
  });
});

test('recupera trabalho cujo worker caiu antes de registrar a saída', async () => {
  await withDatabase(async (pool) => {
    await receber(pool, randomUUID(), { nome: name, email, mensagem: 'fui cobrado 2x' });
    await pool.query(`
      UPDATE atendimentos
      SET estado = 'processando', tentativas = 1, lease = gen_random_uuid(),
          lease_expira_em = clock_timestamp() - interval '1 second'
    `);
    assert.equal(await processarProximo(pool, simular('normal')), true);
    const [ticket] = (await listar(pool, 'financeiro', false, 1)).atendimentos;
    assert.equal(ticket.estado, 'encaminhado');
    assert.equal(ticket.tentativas, 2);
  });
});
