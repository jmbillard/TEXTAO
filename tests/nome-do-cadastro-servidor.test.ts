// @vitest-environment node
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';

let servidor: Server;
let base = '';
const db = abrirBanco(':memory:');
const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
  fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });

beforeAll(async () => {
  const app = criarApp({ db, env: { ACESSO: 'privado' } });
  servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  base = `http://localhost:${(servidor.address() as { port: number }).port}`;
});
afterAll(() => servidor.close());

const nomeGuardado = (email: string) => (db.prepare('SELECT nome FROM usuarios WHERE email = ?').get(email) as { nome: string }).nome;

describe('o nome do cadastro vale mais que o do login (#467)', () => {
  it('quem está cadastrada como "Fulana Tal" entra com o login "Fulana Tal Empresa" e continua "Fulana Tal"', async () => {
    const email = 'fulana.tal.empresa@empresa.com';
    await como(email)('/api/eu');
    expect(nomeGuardado(email)).toBe('Fulana Tal Empresa'); // sem cadastro, vale o do login
    db.prepare("UPDATE usuarios SET nome = 'Fulana Tal' WHERE email = ?").run(email); // o cadastro (Pessoas e papéis)
    await como(email)('/api/eu');
    await como(email)('/api/eu/cor', { method: 'PUT', body: JSON.stringify({ cor: '#aa0000' }) });
    expect(nomeGuardado(email)).toBe('Fulana Tal');
    const colega = await (await como('beto.prado@empresa.com')('/api/usuarios')).json();
    expect(colega.find((u: { email: string }) => u.email === email)?.nome).toBe('Fulana Tal');
  });
});
