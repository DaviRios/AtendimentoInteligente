export const equipes = {
  financeiro: 'Financeiro',
  suporte: 'Suporte',
  vendas: 'Vendas',
  deposito: 'Depósito',
  secretaria_reuniao: 'Secretaria de reunião',
  feedback: 'Setor de feedback',
};

export type Equipe = keyof typeof equipes;
export type Prioridade = 'alta' | null;

export const assuntoCobrancaDuplicada = 'cobrança duplicada';

export function isPrioridade(value: unknown): value is Prioridade {
  return value === 'alta' || value === null;
}

export function isEquipe(value: unknown): value is Equipe {
  return typeof value === 'string' && Object.hasOwn(equipes, value);
}

export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function text(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string' || value.includes('\u0000')) return;
  const trimmed = value.trim();
  if (trimmed.length > 0 && trimmed.length <= max) return trimmed;
}

export interface Formulario {
  nome: string;
  email: string;
  mensagem: string;
}

export function parseFormulario(body: unknown): Formulario | undefined {
  if (!isRecord(body)) return;
  const nome = text(body.nome, 120);
  const email = text(body.email, 254);
  const mensagem = text(body.mensagem, 5000);
  if (!nome || !email || !mensagem || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) return;
  return { nome, email, mensagem };
}
