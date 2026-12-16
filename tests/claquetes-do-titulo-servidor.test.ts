// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarClaquetesDoTitulo } from '../servidor/claquetes-do-titulo.mjs';

/* As claquetes que já existem para o título da folha (#460): os roteiros e as Produções da base do PROMeiro, com o
   roteiro só para quem lê. Claquetes, ids e e-mails inventados; nada sai para a rede. */

const semDescoberta = async () => ({ ok: false, status: 503, json: async () => ({}), text: async () => '' });
let fechar: (() => Promise<void>)[] = [];
afterEach(async () => {
  await Promise.all(fechar.map((f) => f()));
  fechar = [];
});

const dias = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
function roteiro(db: { prepare: (s: string) => { run: (...a: unknown[]) => void } }, id: string, meta: Record<string, string>, criado: string) {
  db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em) VALUES (?, 'ana@exemplo.com', 'Ana', ?, '{}', ?, ?)").run(id, JSON.stringify(meta), criado, criado);
}
function producao(db: { prepare: (s: string) => { run: (...a: unknown[]) => void } }, id: string, claquete: string, criada: string, roteiroId: string | null = null) {
  db.prepare("INSERT INTO producoes (id, claquete, praca, atracao, etapa, criada_em, atualizada_em, roteiro_id) VALUES (?, ?, 'SP', 'Novela do Vento', 'entrada', ?, ?, ?)").run(id, claquete, criada, criada, roteiroId);
}

describe('as claquetes do título (#460)', () => {
  it('lê os roteiros e as Produções da janela, sem repetir o roteiro que virou Produção; o roteiro só para quem lê', async () => {
    // o app cria as tabelas dos roteiros e das Produções
    const db = abrirBanco(':memory:');
    const app = criarApp({ db, env: { ACESSO: 'aberto' }, buscarNoTeable: semDescoberta });
    fechar.push(async () => app.fechar?.());
    roteiro(db, 'r-escrito', { titulo: 'VENTO(CENAS)14/12', programa: 'Novela do Vento', praca: 'G5' }, dias(2));
    roteiro(db, 'r-fila', { claquete: 'VENTO 10/12', titulo: 'outro nome' }, dias(6));
    roteiro(db, 'r-sem-data', { titulo: 'Desafio da Brasa, a final' }, dias(1));
    roteiro(db, 'r-velho', { titulo: 'VENTO(CENAS)1/3' }, dias(300));
    producao(db, 'p-do-roteiro', 'VENTO(CENAS)14/12', dias(2), 'r-escrito');
    producao(db, 'p-solta', 'VENTO(ELENCO)12/12', dias(4));
    const lidas = criarClaquetesDoTitulo(db).ler((id: string) => id === 'r-escrito');
    expect(lidas).toEqual([
      { claquete: 'VENTO(CENAS)14/12', atracao: 'Novela do Vento', em: expect.any(String), praca: 'G5', roteiro: 'r-escrito' },
      { claquete: 'VENTO 10/12', atracao: '', em: expect.any(String), praca: '' },
      { claquete: 'VENTO(ELENCO)12/12', atracao: 'Novela do Vento', em: expect.any(String), praca: 'SP' },
    ]);
  });

  it('a rota responde para quem entrou', async () => {
    const app = criarApp({ db: abrirBanco(':memory:'), env: { ACESSO: 'aberto' }, buscarNoTeable: semDescoberta });
    const servidor = createServer(app);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    fechar.push(async () => {
      await new Promise<void>((ok) => servidor.close(() => ok()));
      await app.fechar?.();
    });
    const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    const r = await fetch(`${base}/api/claquetes-do-titulo`, { headers: { 'cf-access-authenticated-user-email': 'ana@exemplo.com' } });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ claquetes: [] });
  });
});
