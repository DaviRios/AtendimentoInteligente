import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import OpenAI from 'openai';
import { createOpenAIProvider } from '../src/openai.ts';

const signal = new AbortController().signal;
const classification = {
  categoria: 'financeiro',
  prioridade: 'alta',
  assunto: 'cobrança duplicada',
  sugestaoResposta: 'Podemos verificar os lançamentos.',
};

function successfulResponse(result: unknown, type = 'output_text', status = 'completed', usage?: object) {
  return Response.json({
    object: 'response',
    status,
    model: 'gpt-6-luna',
    usage,
    output: [{
      type: 'message',
      content: type === 'refusal' ? [{ type, refusal: 'Recusa' }] : [{ type, text: JSON.stringify(result) }],
    }],
  });
}

test('envia a mensagem à Responses API com JSON Schema e devolve o contrato aceito pelo worker', async (t) => {
  const log = t.mock.method(console, 'info', () => undefined);
  const usage = { input_tokens: 350, output_tokens: 80, total_tokens: 430 };
  const client = new OpenAI({
    apiKey: 'test-key',
    baseURL: 'https://example.test/v1',
    fetch: async (url, init) => {
      assert.equal(String(url), 'https://example.test/v1/responses');
      const body = JSON.parse(String(init?.body));
      assert.equal(body.model, 'gpt-6-luna');
      assert.equal(body.input, 'Fui cobrado 2x');
      assert.equal(body.store, false);
      assert.equal(body.text.format.type, 'json_schema');
      assert.equal(body.text.format.strict, true);
      const { categoria } = body.text.format.schema.properties.resultado.anyOf[0].properties;
      assert.deepEqual(categoria.enum, ['financeiro', 'suporte', 'vendas', 'deposito', 'secretaria_reuniao', 'feedback']);
      return successfulResponse({ resultado: classification }, 'output_text', 'completed', usage);
    },
  });
  const provider = createOpenAIProvider(client, 'gpt-6-luna');
  assert.deepEqual(await provider('Fui cobrado 2x', signal), {
    tipo: 'saida',
    json: JSON.stringify(classification),
  });
  assert.deepEqual(log.mock.calls.map((call) => call.arguments), [
    ['openai_usage', JSON.stringify({ model: 'gpt-6-luna', ...usage })],
  ]);
});

test('recusa, saída incompleta e mensagem ambígua vão para revisão', async () => {
  for (const response of [
    successfulResponse({ resultado: null }),
    successfulResponse(null, 'refusal'),
    successfulResponse({ resultado: classification }, 'output_text', 'incomplete'),
  ]) {
    const client = new OpenAI({ apiKey: 'test-key', fetch: async () => response });
    const provider = createOpenAIProvider(client, 'gpt-6-luna');
    assert.deepEqual(await provider('Preciso de ajuda', signal), { tipo: 'revisar' });
  }
});

test('o worker recebe a política de retentativa sem retries internos do SDK', async () => {
  const cases = [
    [429, 'rate_limit_exceeded', { 'Retry-After': '90' }, { tipo: 'indisponivel', tentarAposSegundos: 90 }],
    [503, 'server_is_overloaded', { 'Retry-After-Ms': '90000' }, { tipo: 'indisponivel', tentarAposSegundos: 90 }],
    [409, 'lock_timeout', {}, { tipo: 'indisponivel' }],
    [503, 'server_is_overloaded', { 'X-Should-Retry': 'false' }, { tipo: 'erro_do_provedor' }],
    [429, 'credit_balance_exhausted', { 'X-Should-Retry': 'true' }, { tipo: 'erro_do_provedor' }],
  ] as const;
  for (const [status, code, headers, expected] of cases) {
    let calls = 0;
    const client = new OpenAI({
      apiKey: 'test-key',
      fetch: async () => {
        calls++;
        return Response.json({ error: { code } }, { status, headers });
      },
    });
    const provider = createOpenAIProvider(client, 'gpt-6-luna');
    assert.deepEqual(await provider('Mensagem', signal), expected);
    assert.equal(calls, 1);
  }
});

test('falha de conexão permite retentativa e erro de credencial segue para tratamento manual', async () => {
  const connectionError = new OpenAI({
    apiKey: 'test-key',
    fetch: async () => { throw new TypeError('conexão interrompida'); },
  });
  const unauthorized = new OpenAI({
    apiKey: 'test-key',
    fetch: async () => Response.json({ error: { code: 'invalid_api_key' } }, { status: 401 }),
  });
  assert.deepEqual(await createOpenAIProvider(connectionError, 'gpt-6-luna')('Mensagem', signal), {
    tipo: 'indisponivel',
  });
  assert.deepEqual(await createOpenAIProvider(unauthorized, 'gpt-6-luna')('Mensagem', signal), {
    tipo: 'erro_do_provedor',
  });
});
