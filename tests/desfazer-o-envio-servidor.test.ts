// @vitest-environment node
/* O Enviar com desfazer (#645), pelo servidor inteiro: o envio espera no banco e só sai depois do prazo; desfeito, nada
   sai (nenhum card, nenhuma Produção). O Trello é de mentira; nomes, e-mails e ids inventados. */
import { createServer, type Server } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';

type Pedido = { roteiro: string; meta: { claquete: string }; doc: unknown; texto: string };
type App = ReturnType<typeof criarApp> & { enviarOSeguradoAgora: (id: string) => Promise<unknown>; fechar: () => Promise<void> };

const DOC = (texto: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: texto }] }] });
const ANA = 'ana.teste@exemplo.com';
const BIA = 'bia.teste@exemplo.com';

let abertos: { app: App; servidor: Server }[] = [];
afterEach(async () => {
  for (const { app, servidor } of abertos) {
    await app.fechar();
    servidor.close();
  }
  abertos = [];
});

function trelloDeMentira({ falha = '', avisos = [] as string[] } = {}) {
  const enviados: Pedido[] = [];
  return {
    ligado: true,
    parar: async () => {},
    enviados,
    enviar: async (r: Pedido) => {
      if (falha) throw new Error(falha);
      enviados.push(structuredClone(r));
      return { card: { id: `cardFalso${enviados.length}`, url: `https://trello.com/c/FALSO${enviados.length}` }, avisos };
    },
  };
}

async function subir(db: DatabaseSync, trello?: ReturnType<typeof trelloDeMentira>, esperaDoEnvio = 60_000) {
  const app = criarApp({ db, env: {}, ...(trello ? { trello } : {}), esperaDoEnvio }) as App;
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  abertos.push({ app, servidor });
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => async (caminho: string, corpo?: unknown, metodo = corpo ? 'POST' : 'GET') => {
    const r = await fetch(base + caminho, { method: metodo, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) });
    return { status: r.status, corpo: await r.json().catch(() => null) };
  };
  const ana = como(ANA);
  const bia = como(BIA);
  const enviar = (quem: typeof ana, id: string, mais = {}) => quem(`/api/roteiros/${id}/trello`, { artes: [], texto: 'o texto', segurar: true, ...mais });
  const desfazer = (quem: typeof ana, id: string) => quem(`/api/roteiros/${id}/trello`, { desfazer: true });
  const naFila = async (id: string) => ((await ana('/api/roteiros')).corpo as { id: string; trello?: { estado: string; por?: string } }[]).find((r) => r.id === id);
  const gravar = (id: string, texto = 'LOC: HOJE') =>
    ana(`/api/roteiros/${id}`, { roteiro: { id, meta: { claquete: `TESTE ${id} 20/12`, titulo: id, programa: '', praca: 'RJ', dataExibicao: '2099-12-20', status: 'rascunho', revisar: [] }, doc: DOC(texto), revisao: 1, criadoEm: '2026-12-01T00:00:00Z', atualizadoEm: '2026-12-01T00:00:00Z', publico: true, compartilhadoCom: [{ email: BIA, editar: true }] }, nArtes: 0 }, 'PUT');
  return { app, servidor, ana, bia, enviar, desfazer, naFila, gravar };
}
const produzidos = (db: DatabaseSync) => (db.prepare('SELECT COUNT(*) AS n FROM producoes').get() as { n: number }).n;
const segurados = (db: DatabaseSync) => (db.prepare('SELECT COUNT(*) AS n FROM envios_segurados').get() as { n: number }).n;

describe('o Enviar com desfazer (#645)', () => {
  it('segura o envio, mostra "enviando" para todos e só cria o card depois do prazo, uma vez', async () => {
    const db = abrirBanco(':memory:');
    const trello = trelloDeMentira();
    const s = await subir(db, trello);
    await s.gravar('rot-um');
    expect(await s.enviar(s.ana, 'rot-um')).toMatchObject({ status: 200, corpo: { estado: 'enviando' } });
    expect(trello.enviados).toHaveLength(0);
    expect((await s.naFila('rot-um'))?.trello).toMatchObject({ estado: 'enviando' });
    expect((await s.bia('/api/roteiros/rot-um/trello')).corpo).toMatchObject({ estado: 'enviando' });

    await s.app.enviarOSeguradoAgora('rot-um');
    await s.app.enviarOSeguradoAgora('rot-um');
    expect(trello.enviados.map((e) => e.roteiro)).toEqual(['rot-um']);
    expect((await s.ana('/api/roteiros/rot-um/trello')).corpo).toMatchObject({ estado: 'enviado', volta: { estado: 'enviado' } });
    // já foi: o Desfazer diz a verdade
    expect(await s.desfazer(s.ana, 'rot-um')).toMatchObject({ status: 409, corpo: { erro: expect.stringMatching(/já foi enviado/) } });
  });

  it('o prazo passa sozinho e o envio sai', async () => {
    const trello = trelloDeMentira();
    const s = await subir(abrirBanco(':memory:'), trello, 40);
    await s.gravar('rot-um');
    await s.enviar(s.ana, 'rot-um');
    await expect.poll(() => trello.enviados.length, { timeout: 5000 }).toBe(1);
  });

  it('desfeito, nada saiu, e o roteiro volta à Fila como estava; mandar de novo cria um card só', async () => {
    const db = abrirBanco(':memory:');
    const trello = trelloDeMentira();
    const s = await subir(db, trello);
    await s.gravar('rot-um');
    await s.enviar(s.ana, 'rot-um');
    expect(await s.desfazer(s.ana, 'rot-um')).toMatchObject({ status: 200, corpo: { desfeito: true } });
    await s.app.enviarOSeguradoAgora('rot-um');
    expect(trello.enviados).toHaveLength(0);
    expect(produzidos(db)).toBe(0);
    expect((await s.naFila('rot-um'))?.trello).toBeUndefined();
    await s.enviar(s.ana, 'rot-um');
    await s.app.enviarOSeguradoAgora('rot-um');
    expect(trello.enviados).toHaveLength(1);
  });

  it('sem o Trello, a Produção também só nasce depois do prazo', async () => {
    const db = abrirBanco(':memory:');
    const s = await subir(db);
    await s.gravar('rot-um');
    await s.enviar(s.ana, 'rot-um');
    expect(produzidos(db)).toBe(0);
    await s.desfazer(s.ana, 'rot-um');
    expect(produzidos(db)).toBe(0);
    await s.enviar(s.ana, 'rot-um');
    await s.app.enviarOSeguradoAgora('rot-um');
    expect(produzidos(db)).toBe(1);
    expect((await s.ana('/api/roteiros/rot-um/trello')).corpo).toMatchObject({ estado: 'enviado', volta: { nasceu: true } });
  });

  it('vai o texto da hora em que a pessoa mandou', async () => {
    const trello = trelloDeMentira();
    const s = await subir(abrirBanco(':memory:'), trello);
    await s.gravar('rot-um', 'LOC: O QUE ELA VIU');
    await s.enviar(s.ana, 'rot-um');
    await s.gravar('rot-um', 'LOC: MEXIDO DEPOIS');
    await s.app.enviarOSeguradoAgora('rot-um');
    expect(JSON.stringify(trello.enviados[0].doc)).toContain('O QUE ELA VIU');
  });

  it('duas pessoas: a segunda não manda o mesmo roteiro nem desfaz o envio da primeira', async () => {
    const trello = trelloDeMentira();
    const s = await subir(abrirBanco(':memory:'), trello);
    await s.gravar('rot-um');
    await s.enviar(s.ana, 'rot-um');
    expect(await s.enviar(s.bia, 'rot-um')).toMatchObject({ status: 409, corpo: { erro: expect.stringMatching(/já está sendo enviado/) } });
    expect((await s.enviar(s.bia, 'rot-um', { segurar: false })).status).toBe(409);
    expect((await s.desfazer(s.bia, 'rot-um')).status).toBe(409);
    // o mesmo pedido de quem mandou (a rede caiu na resposta) não começa outra espera
    expect(await s.enviar(s.ana, 'rot-um')).toMatchObject({ status: 200, corpo: { estado: 'enviando' } });
    await s.app.enviarOSeguradoAgora('rot-um');
    expect(trello.enviados).toHaveLength(1);
  });

  it('dois envios seguidos: desfazer um não mexe no outro', async () => {
    const trello = trelloDeMentira();
    const s = await subir(abrirBanco(':memory:'), trello);
    for (const id of ['rot-um', 'rot-dois']) {
      await s.gravar(id);
      await s.enviar(s.ana, id);
    }
    await s.desfazer(s.ana, 'rot-um');
    for (const id of ['rot-um', 'rot-dois']) await s.app.enviarOSeguradoAgora(id);
    expect(trello.enviados.map((e) => e.roteiro)).toEqual(['rot-dois']);
  });

  it('o servidor cai na espera: na subida, o que passou do prazo sai, uma vez', async () => {
    const db = abrirBanco(':memory:');
    const trello = trelloDeMentira();
    const antes = await subir(db, trello);
    await antes.gravar('rot-um');
    await antes.enviar(antes.ana, 'rot-um');
    await antes.app.fechar();
    expect(segurados(db)).toBe(1);
    db.prepare("UPDATE envios_segurados SET vence_em = '2026-01-01T00:00:00.000Z'").run();
    const depois = await subir(db, trello);
    await expect.poll(() => trello.enviados.length, { timeout: 5000 }).toBe(1);
    expect(segurados(db)).toBe(0);
    await expect.poll(async () => (await depois.ana('/api/roteiros/rot-um/trello')).corpo.estado, { timeout: 5000 }).toBe('enviado');
  });

  it('o roteiro apagado na espera não vira card', async () => {
    const db = abrirBanco(':memory:');
    const trello = trelloDeMentira();
    const s = await subir(db, trello);
    await s.gravar('rot-um');
    await s.enviar(s.ana, 'rot-um');
    expect((await s.ana('/api/roteiros/rot-um', undefined, 'DELETE')).status).toBeLessThan(300);
    await s.app.enviarOSeguradoAgora('rot-um');
    expect(trello.enviados).toHaveLength(0);
    expect(segurados(db)).toBe(0);
  });

  it('o reenvio (a versão que herdou o card): o card só muda depois do prazo, e nenhum outro nasce', async () => {
    const db = abrirBanco(':memory:');
    const trello = trelloDeMentira();
    const s = await subir(db, trello);
    await s.gravar('rot-um');
    await s.enviar(s.ana, 'rot-um', { segurar: false });
    await s.gravar('rot-v2');
    await s.ana('/api/roteiros/rot-v2/trello', { herdarDe: 'rot-um' });
    const estado = () => (db.prepare("SELECT estado, card_id FROM envios WHERE roteiro_id = 'rot-v2'").get() as { estado: string; card_id: string });
    await s.enviar(s.ana, 'rot-v2');
    expect(estado()).toMatchObject({ estado: 'herdado', card_id: 'cardFalso1' });
    await s.desfazer(s.ana, 'rot-v2');
    expect((await s.naFila('rot-v2'))?.trello).toMatchObject({ estado: 'herdado' });
    await s.enviar(s.ana, 'rot-v2');
    await s.app.enviarOSeguradoAgora('rot-v2');
    expect(estado()).toMatchObject({ estado: 'enviado', card_id: 'cardFalso1' });
    expect(trello.enviados).toHaveLength(1);
  });

  it('o Trello que recusa: o roteiro fica na Fila com o erro, e dá para tentar de novo', async () => {
    const s = await subir(abrirBanco(':memory:'), trelloDeMentira({ falha: 'a lista de entrada não respondeu' }));
    await s.gravar('rot-um');
    await s.enviar(s.ana, 'rot-um');
    await s.app.enviarOSeguradoAgora('rot-um');
    expect((await s.ana('/api/roteiros/rot-um/trello')).corpo).toMatchObject({ estado: 'erro', erro: 'a lista de entrada não respondeu' });
    expect((await s.enviar(s.ana, 'rot-um')).status).toBe(200);
  });
});
