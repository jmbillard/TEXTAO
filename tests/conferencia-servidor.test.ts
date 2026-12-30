// @vitest-environment node
import { createServer } from 'node:http';
import { expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';

/* A conferência do ambiente (/api/conferencia) lista as tabelas do banco, as contagens e as últimas claquetes: é só do
   administrador (#648). E-mails inventados. */
it('a conferência do ambiente é só do administrador', async () => {
  const CHEFE = 'chefe@exemplo.com';
  const LUNA = 'luna@exemplo.com';
  const app = criarApp({ db: abrirBanco(':memory:'), env: { CADASTRO_ADMINS: CHEFE }, agendar: () => ({ unref() {} }) });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const pedir = (email: string, caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' } });
  try {
    expect((await pedir(CHEFE, '/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'papel', email: LUNA, papel: 'designer' }) })).status).toBe(200);
    expect((await pedir(LUNA, '/api/roteiros')).status).toBe(200);
    const r = await pedir(LUNA, '/api/conferencia');
    expect(r.status).toBe(403);
    expect(await r.json()).toEqual({ erro: 'Só administradores veem a conferência do ambiente.' });
    const doChefe = await pedir(CHEFE, '/api/conferencia');
    expect(doChefe.status).toBe(200);
    expect((await doChefe.json()).itens.length).toBeGreaterThan(0);
  } finally {
    await new Promise<void>((ok) => servidor.close(() => ok()));
    await app.fechar();
  }
});
