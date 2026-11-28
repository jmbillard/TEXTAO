// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';

/* Os pôsteres das prévias postos à mão no PROMeiro: o administrador sobe o pacote (registro do filme → imagem) pela
   Configuração e o PROMeiro guarda a cópia de cada um, com a origem "previa". Sem o Teable (fora do ar aqui): o pôster
   passa a ser servido pela cópia. Registros, e-mails e imagens inventados. */

const CHEFE = 'chefe@empresa.com';
const ANA = 'ana@empresa.com';
const ENV = { CADASTRO_ADMINS: CHEFE, TEABLE_URL: 'http://teable:3000', TEABLE_TOKEN: 'um-token-so', TEABLE_FILMES: 'tblFilmes' };
/** O começo de um JPEG e de um PNG de verdade (a assinatura), com um resto qualquer. */
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('jpeg-inventado')]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('png-inventado')]);
const b64 = (b: Buffer) => b.toString('base64');
/** O Teable fora do ar: nem a descoberta nem o pôster de lá respondem. */
const teableFora = async () => ({ ok: false, status: 503, json: async () => ({}), text: async () => '', headers: new Headers() });

let fechar: (() => Promise<void>)[] = [];
afterEach(async () => {
  await Promise.all(fechar.map((f) => f()));
  fechar = [];
});

async function subir() {
  const db = abrirBanco(':memory:');
  const app = criarApp({ db, env: ENV, buscarNoTeable: teableFora });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  fechar.push(async () => {
    await new Promise<void>((ok) => servidor.close(() => ok()));
    await app.fechar?.();
  });
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => (caminho: string, corpo?: unknown) =>
    fetch(base + caminho, {
      method: corpo === undefined ? 'GET' : 'POST',
      headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' },
      ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
    });
  return { db, chefe: como(CHEFE), ana: como(ANA) };
}

describe('os pôsteres das prévias postos no PROMeiro (POST /api/filmes/posteres)', () => {
  it('o administrador confere, grava e o pôster passa a ser servido pela cópia, com a origem "previa"', async () => {
    const { db, chefe } = await subir();
    expect((await chefe('/api/filmes/poster/recFilmeUm0001')).status).toBe(404);

    const conferido = await (await chefe('/api/filmes/posteres/conferir', { recs: ['recFilmeUm0001', 'recFilmeDois002', 'nao-e-registro'] })).json();
    expect(conferido).toEqual({ jaTem: [], invalidos: ['nao-e-registro'] });

    const r = await chefe('/api/filmes/posteres', {
      posteres: [
        { rec: 'recFilmeUm0001', mime: 'image/jpeg', dados: b64(JPEG) },
        { rec: 'recFilmeDois002', mime: 'image/png', dados: b64(PNG) },
      ],
    });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ gravados: ['recFilmeUm0001', 'recFilmeDois002'], recusados: [] });

    const servido = await chefe('/api/filmes/poster/recFilmeUm0001');
    expect(servido.status).toBe(200);
    expect(servido.headers.get('content-type')).toBe('image/jpeg');
    expect(Buffer.from(await servido.arrayBuffer()).equals(JPEG)).toBe(true);
    expect((await chefe('/api/filmes/poster/recFilmeDois002')).headers.get('content-type')).toBe('image/png');
    expect(db.prepare("SELECT chave, origem FROM anexos WHERE tipo = 'poster' ORDER BY chave").all()).toEqual([
      { chave: 'recFilmeDois002', origem: 'previa' },
      { chave: 'recFilmeUm0001', origem: 'previa' },
    ]);
    expect(await (await chefe('/api/filmes/posteres/conferir', { recs: ['recFilmeUm0001', 'recFilmeTres003'] })).json()).toEqual({ jaTem: ['recFilmeUm0001'], invalidos: [] });
  });

  it('o pôster novo do pacote toma o lugar da cópia que já existia', async () => {
    const { db, chefe } = await subir();
    await chefe('/api/filmes/posteres', { posteres: [{ rec: 'recFilmeUm0001', mime: 'image/jpeg', dados: b64(JPEG) }] });
    const novo = Buffer.concat([JPEG, Buffer.from('-de-outra-previa')]);
    await chefe('/api/filmes/posteres', { posteres: [{ rec: 'recFilmeUm0001', mime: 'image/jpeg', dados: b64(novo) }] });
    expect(Buffer.from(await (await chefe('/api/filmes/poster/recFilmeUm0001')).arrayBuffer()).equals(novo)).toBe(true);
    expect(db.prepare("SELECT COUNT(*) AS n FROM anexos WHERE tipo = 'poster'").get()).toEqual({ n: 1 });
  });

  it('recusa o que não é registro de filme, o que não é imagem e o tipo que não bate com o arquivo, e grava o resto', async () => {
    const { chefe } = await subir();
    const r = await (
      await chefe('/api/filmes/posteres', {
        posteres: [
          { rec: '../recFilme', mime: 'image/jpeg', dados: b64(JPEG) },
          { rec: 'recFilmeUm0001', mime: 'image/jpeg', dados: b64(Buffer.from('<svg/>')) },
          { rec: 'recFilmeDois002', mime: 'text/html', dados: b64(JPEG) },
          { rec: 'recFilmeTres003', mime: 'image/jpeg', dados: '' },
          { rec: 'recFilmeQuatro4', mime: 'image/jpeg', dados: b64(JPEG) },
        ],
      })
    ).json();
    expect(r.gravados).toEqual(['recFilmeQuatro4']);
    expect(r.recusados.map((x: { rec: string }) => x.rec)).toEqual(['../recFilme', 'recFilmeUm0001', 'recFilmeDois002', 'recFilmeTres003']);
    expect(r.recusados.every((x: { motivo: string }) => x.motivo.length > 0)).toBe(true);
  });

  it('o pacote vazio ou mal formado é 400; só administradores', async () => {
    const { chefe, ana } = await subir();
    expect((await chefe('/api/filmes/posteres', { posteres: [] })).status).toBe(400);
    expect((await chefe('/api/filmes/posteres', { outra: 1 })).status).toBe(400);
    expect((await ana('/api/filmes/posteres', { posteres: [{ rec: 'recFilmeUm0001', mime: 'image/jpeg', dados: b64(JPEG) }] })).status).toBe(403);
    expect((await ana('/api/filmes/posteres/conferir', { recs: ['recFilmeUm0001'] })).status).toBe(403);
    expect((await ana('/api/filmes/poster/recFilmeUm0001')).status).toBe(404);
  });
});
