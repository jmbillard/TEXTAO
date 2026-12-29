// @vitest-environment node
/* O Enviar com desfazer (#645), pelo servidor inteiro: o envio espera no banco e só sai depois do prazo; desfeito, nada
   sai (nenhum card, nenhuma Produção). O Trello é de mentira; nomes, e-mails e ids inventados. */
import { createServer, type Server } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarEnvioSegurado } from '../servidor/envio-segurado.mjs';

type Pedido = { roteiro: string; meta: { claquete: string }; doc: unknown; texto: string; aoCriarOCard?: (card: { id: string; url: string }) => void };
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

function trelloDeMentira({ falha = '', avisos = [] as string[], demora = undefined as Promise<unknown> | undefined, contaOCard = false } = {}) {
  const enviados: Pedido[] = [];
  return {
    ligado: true,
    parar: async () => {},
    enviados,
    enviar: async (r: Pedido) => {
      if (falha) throw new Error(falha);
      const { aoCriarOCard, ...pedido } = r;
      enviados.push(structuredClone(pedido));
      const card = { id: `cardFalso${enviados.length}`, url: `https://trello.com/c/FALSO${enviados.length}` };
      if (contaOCard) aoCriarOCard?.(card);
      await demora;
      return { card, avisos };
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
  const gravar = (id: string, texto: string | object = 'LOC: HOJE') =>
    ana(`/api/roteiros/${id}`, { roteiro: { id, meta: { claquete: `TESTE ${id} 20/12`, titulo: id, programa: '', praca: 'RJ', dataExibicao: '2099-12-20', status: 'rascunho', revisar: [] }, doc: typeof texto === 'string' ? DOC(texto) : texto, revisao: 1, criadoEm: '2026-12-01T00:00:00Z', atualizadoEm: '2026-12-01T00:00:00Z', publico: true, compartilhadoCom: [{ email: BIA, editar: true }] }, nArtes: 0 }, 'PUT');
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

  it('o segundo pedido de desfazer (a resposta do primeiro se perdeu) responde que desfez', async () => {
    const s = await subir(abrirBanco(':memory:'), trelloDeMentira());
    await s.gravar('rot-um');
    await s.enviar(s.ana, 'rot-um');
    await s.desfazer(s.ana, 'rot-um');
    expect(await s.desfazer(s.ana, 'rot-um')).toMatchObject({ status: 200, corpo: { desfeito: true } });
  });

  it('o desfazer que não vale diz o que houve', async () => {
    const s = await subir(abrirBanco(':memory:'), trelloDeMentira());
    await s.gravar('rot-um');
    await s.enviar(s.ana, 'rot-um');
    expect((await s.desfazer(s.bia, 'rot-um')).corpo.erro).toMatch(/só quem mandou/i);
    await s.bia('/api/roteiros/rot-um/trello', { jaEsta: { card: 'abcdefgh12' } });
    const { status, corpo } = await s.desfazer(s.ana, 'rot-um');
    expect(status).toBe(409);
    expect(corpo.erro).toMatch(/marcou que este roteiro já está no Trello/);
    expect(corpo.erro).not.toMatch(/enviado/);
  });

  it('a versão nova que chega na espera da anterior herda o card dela: um card só', async () => {
    const trello = trelloDeMentira();
    const s = await subir(abrirBanco(':memory:'), trello);
    await s.gravar('rot-v1');
    await s.enviar(s.ana, 'rot-v1');
    await s.gravar('rot-v2');
    expect((await s.ana('/api/roteiros/rot-v2/trello', { herdarDe: 'rot-v1' })).corpo).toEqual({ herdado: true });
    expect((await s.naFila('rot-v2'))?.trello).toMatchObject({ estado: 'herdado' });
    await s.enviar(s.ana, 'rot-v2');
    await s.app.enviarOSeguradoAgora('rot-v2');
    expect(trello.enviados.map((e) => e.roteiro)).toEqual(['rot-v1']);
  });

  it('a versão nova que chega com a anterior no meio do envio espera o card e o herda', async () => {
    let soltar = () => {};
    const trello = trelloDeMentira({ demora: new Promise<void>((ok) => (soltar = ok)) });
    const s = await subir(abrirBanco(':memory:'), trello);
    await s.gravar('rot-v1');
    await s.enviar(s.ana, 'rot-v1');
    const indo = s.app.enviarOSeguradoAgora('rot-v1');
    await s.gravar('rot-v2');
    const herdar = s.ana('/api/roteiros/rot-v2/trello', { herdarDe: 'rot-v1' });
    await new Promise((ok) => setTimeout(ok, 50));
    soltar();
    await Promise.all([indo, herdar]);
    expect((await s.naFila('rot-v2'))?.trello).toMatchObject({ estado: 'herdado' });
  });

  it('o relógio que voltou na subida não prende o envio: espera no máximo o prazo', async () => {
    const db = abrirBanco(':memory:');
    const trello = trelloDeMentira();
    const antes = await subir(db, trello);
    await antes.gravar('rot-um');
    await antes.enviar(antes.ana, 'rot-um');
    await antes.app.fechar();
    db.prepare('UPDATE envios_segurados SET vence_em = ?').run(new Date(Date.now() + 3 * 3_600_000).toISOString());
    await subir(db, trello, 40);
    await expect.poll(() => trello.enviados.length, { timeout: 5000 }).toBe(1);
  });

  it('o banco ocupado na hora do prazo: tenta de novo, e o envio sai uma vez', async () => {
    const db = abrirBanco(':memory:');
    await (await subir(db)).gravar('rot-um');
    let ocupado = false;
    const comTrava = {
      exec: (sql: string) => db.exec(sql),
      prepare: (sql: string) => {
        const c = db.prepare(sql);
        const vale = (f: (...a: string[]) => unknown) => (...a: string[]) => {
          if (ocupado) throw new Error('database is locked');
          return f(...a);
        };
        return { get: vale((...a) => c.get(...a)), all: vale((...a) => c.all(...a)), run: vale((...a) => c.run(...a)) };
      },
    };
    const agendados: (() => void)[] = [];
    const mandar = vi.fn(async () => ({ status: 200, corpo: { estado: 'enviado' } }));
    const envio = criarEnvioSegurado({ db: comTrava, mandar, agendar: (f: () => void) => (agendados.push(f), () => {}) });
    envio.segurar('rot-um', { email: ANA, nome: 'Ana' }, { meta: '{}', doc: '{}', corpo: {} });
    ocupado = true;
    agendados[0]();
    expect(mandar).not.toHaveBeenCalled();
    ocupado = false;
    expect(envio.de('rot-um')).not.toBeNull();
    agendados[1]();
    agendados[1]();
    expect(mandar).toHaveBeenCalledTimes(1);
  });

  it('o roteiro mexido na espera: o envio leva o que a pessoa mandou, e a mudança desce para o card, como depois do envio', async () => {
    const db = abrirBanco(':memory:');
    const s = await subir(db);
    const comArte = (t: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: t, marks: [{ type: 'arte', attrs: { id: 'arte-1', subtipo: 'selo', sugerido: false } }] }] }] });
    const artes = () => (db.prepare("SELECT artes, artes_renomeadas FROM producoes WHERE roteiro_id = 'rot-um'").get());
    await s.gravar('rot-um', comArte('SELO DE ESTREIA'));
    await s.enviar(s.ana, 'rot-um');
    await s.gravar('rot-um', comArte('SELO DE REPRISE'));
    await s.app.enviarOSeguradoAgora('rot-um');
    await expect.poll(artes, { timeout: 3000 }).toMatchObject({ artes: '["SELO DE ESTREIA"]', artes_renomeadas: '{"SELO DE ESTREIA":"SELO DE REPRISE"}' });
  });
});

describe('o servidor cai no meio do envio (#645)', () => {
  const noMeio = async (contaOCard: boolean) => {
    const db = abrirBanco(':memory:');
    let soltar = () => {};
    const antes = await subir(db, trelloDeMentira({ demora: new Promise<void>((ok) => (soltar = ok)), contaOCard }));
    await antes.gravar('rot-um');
    await antes.enviar(antes.ana, 'rot-um');
    void antes.app.enviarOSeguradoAgora('rot-um');
    await expect.poll(() => db.prepare("SELECT estado, card_id FROM envios WHERE roteiro_id = 'rot-um'").get()).toEqual({ estado: 'enviando', card_id: contaOCard ? 'cardFalso1' : null });
    const trello = trelloDeMentira();
    // outra subida, com o banco como a queda o deixou
    const depois = await subir(db, trello);
    return { depois, trello, soltar };
  };

  it('sem saber do card, vira erro que manda conferir no Trello, e dá para mandar de novo', async () => {
    const { depois, trello, soltar } = await noMeio(false);
    expect((await depois.ana('/api/roteiros/rot-um/trello')).corpo).toMatchObject({ estado: 'erro', erro: expect.stringMatching(/confira no Trello antes de mandar de novo/) });
    expect((await depois.enviar(depois.ana, 'rot-um')).status).toBe(200);
    await depois.app.enviarOSeguradoAgora('rot-um');
    expect(trello.enviados).toHaveLength(1);
    soltar();
  });

  it('com o card já criado, o roteiro fica com ele, com o aviso, e o Enviar pede para completá-lo', async () => {
    const { depois, trello, soltar } = await noMeio(true);
    const { corpo } = await depois.ana('/api/roteiros/rot-um/trello');
    expect(corpo).toMatchObject({ estado: 'herdado', url: 'https://trello.com/c/FALSO1', volta: { avisos: [expect.stringMatching(/confira o card/)] } });
    expect((await depois.enviar(depois.ana, 'rot-um')).status).toBe(200);
    await depois.app.enviarOSeguradoAgora('rot-um');
    expect(trello.enviados).toMatchObject([{ completar: { id: 'cardFalso1' } }]);
    soltar();
  });

  it('desligar espera o envio em curso', async () => {
    const db = abrirBanco(':memory:');
    let soltar = () => {};
    const s = await subir(db, trelloDeMentira({ demora: new Promise<void>((ok) => (soltar = ok)) }));
    await s.gravar('rot-um');
    await s.enviar(s.ana, 'rot-um');
    void s.app.enviarOSeguradoAgora('rot-um');
    setTimeout(soltar, 80);
    await s.app.fechar();
    expect(db.prepare("SELECT estado FROM envios WHERE roteiro_id = 'rot-um'").get()).toMatchObject({ estado: 'enviado' });
  });
});
