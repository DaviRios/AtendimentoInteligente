import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { parseFormulario } from '../src/domain.ts';
import { validarClassificacao } from '../src/triagem.ts';

test('o formulário valida nome, e-mail e mensagem e ignora um horário forjado', () => {
  const input = {
    nome: ' Pessoa Cliente ',
    email: 'cliente@example.test',
    mensagem: ' Uma mensagem ',
    recebidoEm: '2000-01-01T00:00:00Z',
  };
  assert.deepEqual(parseFormulario(input), {
    nome: 'Pessoa Cliente',
    email: 'cliente@example.test',
    mensagem: 'Uma mensagem',
  });
  assert.equal(parseFormulario({ ...input, email: 'inválido' }), undefined);
  assert.equal(parseFormulario({ ...input, mensagem: '   ' }), undefined);
});

test('apenas categorias e prioridades do contrato podem gerar encaminhamento', () => {
  const valid = {
    categoria: 'financeiro', prioridade: 'alta', assunto: 'cobrança duplicada',
    sugestaoResposta: 'Vamos verificar os lançamentos.',
  };
  assert.deepEqual(validarClassificacao(JSON.stringify(valid)), valid);
  assert.equal(validarClassificacao(JSON.stringify({ ...valid, categoria: 'desconhecida' })), undefined);
  assert.equal(validarClassificacao(JSON.stringify({ ...valid, prioridade: 'urgente' })), undefined);
  assert.equal(validarClassificacao(JSON.stringify({ ...valid, categoria: 'feedback', assunto: 'feedback' })), undefined);
  assert.equal(validarClassificacao(JSON.stringify({ ...valid, assunto: 'pedido de estorno' })), undefined);
  assert.equal(validarClassificacao(JSON.stringify({ ...valid, prioridade: null })), undefined);
  assert.equal(validarClassificacao(JSON.stringify({ ...valid, sugestaoResposta: '' })), undefined);
  assert.equal(validarClassificacao('{"categoria":'), undefined);
});
