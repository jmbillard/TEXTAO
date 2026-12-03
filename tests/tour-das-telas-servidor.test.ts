// @vitest-environment node
/* O tour de cada tela (#434) no servidor: o que cada pessoa já viu fica guardado por pessoa e por tela, ao lado do tour
   da revisão (que continua como está); na demonstração, ninguém viu nenhum na partida e o recomeçar zera. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { ADMIN_DA_DEMO, MARCA_DA_DEMO } from '../servidor/demonstracao.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarInstanciaDaDemo, pedirAoApp } from '../servidor/demonstracao-instancia.mjs';
import { TIPOS_DO_TRECHO } from '../src/modelo/trecho';

let servidor: Server;
let base = '';
const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
  fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
const viu = (quem: ReturnType<typeof como>, corpo: object) => quem('/api/eu/tour', { method: 'POST', body: JSON.stringify(corpo) });

beforeAll(async () => {
  const app = criarApp({ db: abrirBanco(':memory:'), env: { ACESSO: 'privado' } });
  servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  base = `http://localhost:${(servidor.address() as { port: number }).port}`;
});
afterAll(() => servidor.close());

describe('o tour de cada tela, por pessoa (#434)', () => {
  it('ninguém viu nenhum; a tela vista fica guardada só para quem viu, sem repetir', async () => {
    const dani = como('dani.telas@empresa.com');
    const edu = como('edu.telas@empresa.com');
    expect((await (await dani('/api/eu')).json()).toursDasTelas).toEqual([]);
    const r = await viu(dani, { tela: 'hoje' });
    expect(r.status).toBe(200);
    expect((await r.json()).toursDasTelas).toEqual(['hoje']);
    await viu(dani, { tela: 'producoes' });
    await viu(dani, { tela: 'hoje' });
    expect((await (await dani('/api/eu')).json()).toursDasTelas).toEqual(['hoje', 'producoes']);
    expect((await (await edu('/api/eu')).json()).toursDasTelas).toEqual([]);
  });

  it('várias telas de uma vez', async () => {
    const lia = como('lia.telas@empresa.com');
    expect((await (await viu(lia, { telas: ['pauta', 'montar'] })).json()).toursDasTelas).toEqual(['pauta', 'montar']);
  });

  it('a tela vista não mexe no tour da revisão, e o tour da revisão não mexe nas telas', async () => {
    const caio = como('caio.telas@empresa.com');
    await viu(caio, { tela: 'fila' });
    expect((await (await caio('/api/eu')).json()).tour).toEqual({ revisao: null });
    await viu(caio, { tour: 'revisao' });
    const eu = await (await caio('/api/eu')).json();
    expect(eu.tour.revisao).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(eu.toursDasTelas).toEqual(['fila']);
  });

  it('recusa o nome que não é de tela', async () => {
    const rui = como('rui.telas@empresa.com');
    for (const corpo of [{ tela: '' }, { tela: 'Hoje; DROP' }, { tela: 'x'.repeat(60) }, { telas: ['hoje', 7] }, { telas: [] }]) expect((await viu(rui, corpo)).status, JSON.stringify(corpo)).toBe(400);
    expect((await (await rui('/api/eu')).json()).toursDasTelas).toEqual([]);
  });
});

describe('o tour das telas na demonstração (#434)', () => {
  type Instancia = Awaited<ReturnType<typeof criarInstanciaDaDemo>>;
  let inst: Instancia;
  const HELENA = 'helena.sarmento@exemplo.com';
  const pessoa = (email: string) => {
    const id = inst.sessoes.abrir(email, MARCA_DA_DEMO);
    return async (caminho: string, metodo = 'GET', corpo?: unknown) => pedirAoApp(inst.app(), { metodo, caminho, corpo, cookie: `promeiro_sessao=${id}` }) as Promise<{ status: number; corpo: any }>;
  };
  beforeAll(async () => {
    inst = await criarInstanciaDaDemo({ pasta: '', env: { DEMO: '1', DEMO_SENHA: 'senha-inventada-da-demo' }, abrirBanco, criarApp, memoria: true, log: () => {} });
  }, 60_000);
  afterAll(() => inst.fechar());

  it('na partida, cada pessoa já viu o convite do tour da revisão e nenhum tour de tela', async () => {
    const eu = (await pessoa(HELENA)('/api/eu')).corpo;
    expect(eu.tour.revisao).toBeTruthy();
    expect(eu.toursDasTelas).toEqual([]);
  });

  it('o recomeçar zera os tours vistos', async () => {
    const helena = pessoa(HELENA);
    await helena('/api/eu/tour', 'POST', { telas: ['hoje', 'escrita'] });
    expect((await helena('/api/eu')).corpo.toursDasTelas).toEqual(['hoje', 'escrita']);
    expect((await pessoa(ADMIN_DA_DEMO)('/api/demo/recomecar', 'POST', {})).status).toBe(202);
    await new Promise((ok) => setTimeout(ok, 30));
    await inst.pronta();
    expect((await pessoa(HELENA)('/api/eu')).corpo.toursDasTelas).toEqual([]);
  }, 60_000);

  it('os roteiros de partida só têm trechos de tipos que a folha de escrita conhece (a folha abre)', async () => {
    const tipos = new Set<string>();
    for (const l of inst.db().prepare("SELECT doc FROM roteiros WHERE id LIKE 'demo-%'").all() as { doc: string }[])
      for (const p of JSON.parse(l.doc).content ?? []) if (p.attrs?.tipo) tipos.add(p.attrs.tipo);
    expect(tipos.size).toBeGreaterThan(1);
    expect([...tipos].filter((t) => !(TIPOS_DO_TRECHO as readonly string[]).includes(t))).toEqual([]);
  });
});
