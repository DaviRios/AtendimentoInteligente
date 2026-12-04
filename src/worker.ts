import { setTimeout as wait } from 'node:timers/promises';
import OpenAI from 'openai';
import { migrate, openDatabase } from './database.ts';
import { createOpenAIProvider } from './openai.ts';
import { processarProximo, simular } from './triagem.ts';

const providerName = process.env.TRIAGE_PROVIDER ?? 'simulator';
if (providerName !== 'simulator' && providerName !== 'openai') throw new Error('TRIAGE_PROVIDER inválido.');
const apiKey = process.env.OPENAI_API_KEY?.trim();
if (providerName === 'openai' && !apiKey) throw new Error('Defina OPENAI_API_KEY para usar a OpenAI.');
const classifier = providerName === 'openai'
  ? createOpenAIProvider(new OpenAI({ apiKey, logLevel: 'off' }), process.env.OPENAI_MODEL?.trim() || 'gpt-6-luna')
  : simular(process.env.TRIAGE_SIMULATION ?? 'normal');
const pool = openDatabase();
pool.on('error', () => console.error('Conexão ociosa com o banco foi interrompida.'));
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => { stopping = true; });
}

try {
  await migrate(pool);
  console.log(`Worker de triagem iniciado (${providerName}).`);
  while (!stopping) {
    try {
      const processed = await processarProximo(pool, classifier);
      if (!processed && !stopping) await wait(1000);
    } catch {
      console.error('Falha ao processar a fila. Tentando novamente.');
      if (!stopping) await wait(3000);
    }
  }
} finally {
  await pool.end();
}
