import { setTimeout as wait } from 'node:timers/promises';
import { migrate, openDatabase } from './database.ts';
import { processarProximo, simular } from './triagem.ts';

const classifier = simular(process.env.TRIAGE_SIMULATION ?? 'normal');
const pool = openDatabase();
pool.on('error', () => console.error('Conexão ociosa com o banco foi interrompida.'));
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => { stopping = true; });
}

try {
  await migrate(pool);
  console.log('Worker de triagem iniciado.');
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
