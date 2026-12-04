import type pg from 'pg';
import { assuntoCobrancaDuplicada, isEquipe, isPrioridade, isRecord, text } from './domain.ts';
import type { Equipe, Prioridade } from './domain.ts';

type ProviderReply =
  | { tipo: 'saida'; json: string }
  | { tipo: 'indisponivel'; tentarAposSegundos?: number }
  | { tipo: 'revisar' }
  | { tipo: 'erro_do_provedor' };
export type Provider = (mensagem: string, signal: AbortSignal) => Promise<ProviderReply>;

interface Classificacao {
  categoria: Equipe;
  prioridade: Prioridade;
  assunto: string;
  sugestaoResposta: string;
}

export function validarClassificacao(json: string): Classificacao | undefined {
  if (json.length > 12_000) return;
  let result: unknown;
  try {
    result = JSON.parse(json);
  } catch {
    return;
  }
  if (!isRecord(result) || Object.keys(result).length !== 4 ||
    !isEquipe(result.categoria) || !isPrioridade(result.prioridade)) return;
  const assunto = text(result.assunto, 160);
  const sugestaoResposta = text(result.sugestaoResposta, 2000);
  if (!assunto || !sugestaoResposta) return;
  const duplicatedCharge = assunto.toLocaleLowerCase('pt-BR') === assuntoCobrancaDuplicada;
  if (duplicatedCharge && result.categoria !== 'financeiro') return;
  if (duplicatedCharge !== (result.prioridade === 'alta')) return;
  return { categoria: result.categoria, prioridade: result.prioridade, assunto, sugestaoResposta };
}

export function simular(mode: string): Provider {
  if (mode === 'indisponivel') return async () => ({ tipo: 'indisponivel' });
  if (mode === 'invalida') return async () => ({ tipo: 'saida', json: '{ "categoria": ' });
  if (mode !== 'normal') throw new Error('TRIAGE_SIMULATION inválida.');

  const examples = new Map<string, Classificacao>([
    ['fui cobrado 2x', {
      categoria: 'financeiro',
      prioridade: 'alta',
      assunto: assuntoCobrancaDuplicada,
      sugestaoResposta: 'Obrigado por avisar. Vamos verificar os lançamentos e retornar com uma atualização.',
    }],
    ['quero deixar um feedback', {
      categoria: 'feedback',
      prioridade: null,
      assunto: 'feedback',
      sugestaoResposta: 'Obrigado por compartilhar seu feedback. A equipe vai ler sua mensagem com atenção.',
    }],
  ]);
  return async (message) => {
    const phrase = message.toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ').replace(/[.!?]+$/, '').trim();
    const match = examples.get(phrase);
    return match ? { tipo: 'saida', json: JSON.stringify(match) } : { tipo: 'revisar' };
  };
}

const maxAttempts = 3;
const timeoutMs = 10_000;

async function callProvider(provedor: Provider, mensagem: string): Promise<ProviderReply> {
  const controller = new AbortController();
  const timeout = Promise.withResolvers<ProviderReply>();
  const timer = setTimeout(() => {
    timeout.resolve({ tipo: 'indisponivel' });
    controller.abort();
  }, timeoutMs);
  try {
    return await Promise.race([timeout.promise, provedor(mensagem, controller.signal)]);
  } catch {
    return { tipo: 'erro_do_provedor' };
  } finally {
    clearTimeout(timer);
  }
}

interface Trabalho {
  id: string;
  mensagem: string;
  tentativas: number;
  lease: string;
}

export async function processarProximo(pool: pg.Pool, provedor: Provider) {
  const { rows } = await pool.query<Trabalho>(`
    WITH expirados AS (
      UPDATE atendimentos
      SET estado = 'triagem_manual', motivo_triagem = 'A triagem automática esgotou as tentativas.',
          lease = NULL, lease_expira_em = NULL, revisao = revisao + 1
      WHERE estado = 'processando' AND lease_expira_em <= statement_timestamp() AND tentativas >= $1
    ),
    candidato AS (
      SELECT id FROM atendimentos
      WHERE tentativas < $1 AND (
        (estado = 'pendente' AND disponivel_em <= statement_timestamp()) OR
        (estado = 'processando' AND lease_expira_em <= statement_timestamp())
      )
      ORDER BY disponivel_em, recebido_em, id
      LIMIT 1 FOR UPDATE SKIP LOCKED
    )
    UPDATE atendimentos AS a
    SET estado = 'processando', tentativas = tentativas + 1, lease = gen_random_uuid(),
        lease_expira_em = statement_timestamp() + interval '60 seconds', revisao = revisao + 1
    FROM candidato
    WHERE a.id = candidato.id
    RETURNING a.id, a.mensagem, a.tentativas, a.lease
  `, [maxAttempts]);
  const job = rows[0];
  if (!job) return false;

  const output = await callProvider(provedor, job.mensagem);
  const classification = output.tipo === 'saida' ? validarClassificacao(output.json) : undefined;
  const delays = [5, 15];
  const delay = output.tipo === 'indisponivel' && job.tentativas < maxAttempts
    ? Math.max(delays[job.tentativas - 1], output.tentarAposSegundos ?? 0) : null;
  const reasons = {
    saida: 'A classificação automática veio fora do contrato.',
    indisponivel: delay !== null
      ? 'A IA está indisponível. Uma nova tentativa foi agendada.'
      : 'A IA continuou indisponível após as tentativas.',
    revisar: 'A mensagem precisa que a equipe identifique o assunto.',
    erro_do_provedor: 'O provedor encontrou um erro durante a triagem.',
  };
  const state = classification ? 'encaminhado' : delay !== null ? 'pendente' : 'triagem_manual';
  await pool.query(`
    UPDATE atendimentos
    SET estado = $3, categoria = $4, prioridade = $5, assunto = $6, sugestao = $7,
        motivo_triagem = $8, disponivel_em = statement_timestamp() + make_interval(secs => $9),
        lease = NULL, lease_expira_em = NULL, revisao = revisao + 1
    WHERE id = $1 AND lease = $2 AND estado = 'processando'
  `, [
    job.id, job.lease, state, classification?.categoria, classification?.prioridade,
    classification?.assunto, classification?.sugestaoResposta,
    classification ? null : reasons[output.tipo], delay ?? 0,
  ]);
  return true;
}
