import pg from 'pg';
import { equipes } from './domain.ts';
import type { Equipe, Formulario, Prioridade } from './domain.ts';

export function openDatabase() {
  if (!process.env.DATABASE_URL) throw new Error('Defina DATABASE_URL no arquivo .env.');
  return new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
}

export async function migrate(pool: pg.Pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(435169285260401)');
    await client.query(`
      CREATE TABLE IF NOT EXISTS atendimentos (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        chave_envio uuid NOT NULL UNIQUE,
        nome text NOT NULL,
        email text NOT NULL,
        mensagem text NOT NULL,
        recebido_em timestamptz NOT NULL DEFAULT clock_timestamp(),
        estado text NOT NULL DEFAULT 'pendente'
          CHECK (estado IN ('pendente', 'processando', 'triagem_manual', 'encaminhado')),
        categoria text CHECK (categoria IN (${Object.keys(equipes).map((equipe) => "'" + equipe + "'").join(', ')})),
        prioridade text CHECK (prioridade IN ('alta')),
        assunto text,
        sugestao text,
        resposta_aprovada text,
        aprovada_em timestamptz,
        motivo_triagem text,
        revisao integer NOT NULL DEFAULT 0,
        tentativas integer NOT NULL DEFAULT 0,
        disponivel_em timestamptz NOT NULL DEFAULT clock_timestamp(),
        lease uuid,
        lease_expira_em timestamptz
      );
      CREATE INDEX IF NOT EXISTS atendimentos_recebidos ON atendimentos (recebido_em DESC, id DESC);
      CREATE INDEX IF NOT EXISTS atendimentos_prontos ON atendimentos (disponivel_em)
        WHERE estado = 'pendente';
      CREATE INDEX IF NOT EXISTS atendimentos_em_processamento ON atendimentos (lease_expira_em)
        WHERE estado = 'processando';
      CREATE INDEX IF NOT EXISTS atendimentos_equipe ON atendimentos (categoria, recebido_em DESC, id DESC);
    `);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

interface Protocolo {
  id: string;
  recebidoEm: Date;
}

interface Atendimento extends Protocolo, Formulario {
  estado: string;
  categoria: Equipe | null;
  prioridade: Prioridade;
  assunto: string | null;
  sugestao: string | null;
  respostaAprovada: string | null;
  aprovadaEm: Date | null;
  motivoTriagem: string | null;
  tentativas: number;
  revisao: number;
}

export async function receber(pool: pg.Pool, chave: string, formulario: Formulario):
  Promise<{ criado: boolean; protocolo: Protocolo | undefined }> {
  const { nome, email, mensagem } = formulario;
  const inserted = await pool.query<Protocolo>(`
    INSERT INTO atendimentos (chave_envio, nome, email, mensagem)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (chave_envio) DO NOTHING
    RETURNING id, recebido_em AS "recebidoEm"
  `, [chave, nome, email, mensagem]);
  if (inserted.rows[0]) return { criado: true, protocolo: inserted.rows[0] };

  const existing = await pool.query<Protocolo>(`
    SELECT id, recebido_em AS "recebidoEm" FROM atendimentos
    WHERE chave_envio = $1 AND nome = $2 AND email = $3 AND mensagem = $4
  `, [chave, nome, email, mensagem]);
  return { criado: false, protocolo: existing.rows[0] };
}

const pageSize = 25;

export async function listar(pool: pg.Pool, equipe: Equipe | null, manual: boolean, pagina: number) {
  const result = await pool.query<Atendimento>(`
    SELECT id, nome, email, mensagem, recebido_em AS "recebidoEm", estado, categoria,
           prioridade, assunto, sugestao, resposta_aprovada AS "respostaAprovada",
           aprovada_em AS "aprovadaEm", motivo_triagem AS "motivoTriagem", tentativas, revisao
    FROM atendimentos
    WHERE ($1::text IS NULL OR categoria = $1) AND (NOT $2::boolean OR estado = 'triagem_manual')
    ORDER BY recebido_em DESC, id DESC
    LIMIT $3 OFFSET $4
  `, [equipe, manual, pageSize + 1, (pagina - 1) * pageSize]);
  return { atendimentos: result.rows.slice(0, pageSize), temMais: result.rows.length > pageSize };
}

export async function assumir(pool: pg.Pool, id: string, revisao: number) {
  const result = await pool.query(`
    UPDATE atendimentos
    SET estado = 'triagem_manual', motivo_triagem = 'Triagem assumida pela equipe.',
        lease = NULL, lease_expira_em = NULL, revisao = revisao + 1
    WHERE id = $1 AND revisao = $2 AND estado IN ('pendente', 'processando')
  `, [id, revisao]);
  return result.rowCount === 1;
}

export async function encaminhar(
  pool: pg.Pool, id: string, revisao: number, equipe: Equipe, prioridade: Prioridade, assunto: string,
) {
  const result = await pool.query(`
    UPDATE atendimentos
    SET estado = 'encaminhado', categoria = $3, prioridade = $4, assunto = $5,
        sugestao = CASE WHEN categoria = $3 AND assunto = $5 THEN sugestao END,
        motivo_triagem = NULL, revisao = revisao + 1
    WHERE id = $1 AND revisao = $2 AND estado IN ('triagem_manual', 'encaminhado')
          AND aprovada_em IS NULL
  `, [id, revisao, equipe, prioridade, assunto]);
  return result.rowCount === 1;
}

export async function aprovarResposta(pool: pg.Pool, id: string, revisao: number, resposta: string) {
  const result = await pool.query(`
    UPDATE atendimentos
    SET resposta_aprovada = $3, aprovada_em = clock_timestamp(), revisao = revisao + 1
    WHERE id = $1 AND revisao = $2 AND estado = 'encaminhado' AND aprovada_em IS NULL
  `, [id, revisao, resposta]);
  return result.rowCount === 1;
}
