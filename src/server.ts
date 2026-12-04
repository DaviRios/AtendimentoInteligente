import { createApp } from './app.ts';
import { migrate, openDatabase } from './database.ts';

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT inválida.');
const pool = openDatabase();
pool.on('error', () => console.error('Conexão ociosa com o banco foi interrompida.'));
const app = createApp(pool, process.env.PANEL_PASSWORD ?? '');
await migrate(pool);
const server = app.listen(port, '127.0.0.1', () => {
  console.log(`Formulário: http://localhost:${port}/`);
  console.log(`Painel: http://localhost:${port}/painel`);
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => void pool.end()));
}
