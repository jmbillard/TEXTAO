// @vitest-environment node
/* As miniaturas dos Arquivos da escrita (21/12/2026): a lista de roteiros não leva a miniatura de cada arquivo (só o
   diálogo do arquivo mostra, e ele lê o roteiro aberto), e a miniatura fica no banco do PROMeiro, pela chave do conteúdo,
   servida pelo endereço dos anexos. Pelo servidor inteiro (criarApp), com o servidor aberto. Nomes inventados. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
import { darPapel } from './fixtures/papeis';
// @ts-expect-error módulo JS sem tipos
import { MARCA_DA_DEMO } from '../servidor/demonstracao.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarInstanciaDaDemo } from '../servidor/demonstracao-instancia.mjs';

/** Um JPEG pequeno (só os bytes do começo contam para a conferência do tipo). */
const jpeg = (marca: number, tamanho = 2000) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(tamanho, marca), Buffer.from([0xff, 0xd9])]);
const png = () => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(500, 7)]);
const MINIATURA_ANTIGA = `data:image/jpeg;base64,${'A'.repeat(20_000)}`;

describe('as miniaturas dos Arquivos da escrita', () => {
  let servidor: Server;
  let base = '';
  const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
    fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const marina = como('marina.teles@empresa.com');
  const julio = como('julio.pires@empresa.com');
  const lia = como('lia.nunes@empresa.com');
  /** A miniatura sobe para um roteiro (o cabeçalho x-roteiro): só quem pode editar aquele roteiro a envia. */
  const subir = (quem: typeof marina, dados: Buffer, tipo = 'image/jpeg', roteiro: string | null = 'escrito-mini-1') =>
    quem('/api/miniaturas', { method: 'POST', headers: { 'content-type': tipo, ...(roteiro ? { 'x-roteiro': roteiro } : {}) }, body: new Uint8Array(dados) });

  beforeAll(async () => {
    const db = abrirBanco(':memory:');
    const app = criarApp({ db, env: {} });
    servidor = createServer(app);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    darPapel(db, 'marina.teles@empresa.com', 'redator', 'Marina Teles');
    darPapel(db, 'julio.pires@empresa.com', 'designer', 'Júlio Pires');
    darPapel(db, 'lia.nunes@empresa.com', 'redator', 'Lia Nunes');
    darPapel(db, 'caio.reis@empresa.com', 'redator', 'Caio Reis');
  });
  afterAll(() => servidor.close());

  it('a lista de roteiros não leva a miniatura dos arquivos; o roteiro aberto leva', async () => {
    expect((await marina('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: 'escrito-mini-1', titulo: 'Com arquivo' }) })).status).toBe(201);
    const r = await (await marina('/api/roteiros/escrito-mini-1')).json();
    const arquivos = { 'cena_01.mov': { nome: 'CENA_01.mov', tamanho: 8_200_000, tipo: 'video/quicktime', miniatura: MINIATURA_ANTIGA, caminho: '/rede/CENA_01.mov' } };
    expect((await marina('/api/roteiros/escrito-mini-1', { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, meta: { ...r.meta, arquivos } }, nArtes: 0 }) })).status).toBe(200);

    const resposta = await marina('/api/roteiros-escritos');
    const lista = (await resposta.json()) as { roteiros: { id: string; meta: { arquivos?: Record<string, Record<string, unknown>> } }[] };
    const naLista = lista.roteiros.find((x) => x.id === 'escrito-mini-1')!;
    expect(naLista.meta.arquivos?.['cena_01.mov']).toEqual({ nome: 'CENA_01.mov', tamanho: 8_200_000, tipo: 'video/quicktime', caminho: '/rede/CENA_01.mov' });
    expect(JSON.stringify(lista)).not.toContain('data:image');

    const aberto = await (await marina('/api/roteiros/escrito-mini-1')).json();
    expect(aberto.meta.arquivos['cena_01.mov'].miniatura).toBe(MINIATURA_ANTIGA);
  });

  it('a miniatura sobe e volta a referência pelo conteúdo: a mesma imagem, a mesma referência; outra, outra', async () => {
    const r = await subir(marina, jpeg(1));
    expect(r.status).toBe(201);
    const { miniatura } = (await r.json()) as { miniatura: string };
    expect(miniatura).toMatch(/^\/api\/anexos\/[0-9a-f-]{36}\/miniatura\.jpg$/);
    expect(((await (await subir(marina, jpeg(1))).json()) as { miniatura: string }).miniatura).toBe(miniatura);
    expect(((await (await subir(marina, jpeg(2))).json()) as { miniatura: string }).miniatura).not.toBe(miniatura);
    expect(((await (await subir(marina, png(), 'image/png')).json()) as { miniatura: string }).miniatura).toMatch(/\/miniatura\.png$/);

    // quem está logado lê, com o tipo certo e guardada de vez (o conteúdo não muda)
    const lida = await julio(miniatura);
    expect(lida.status).toBe(200);
    expect(lida.headers.get('content-type')).toBe('image/jpeg');
    expect(lida.headers.get('cache-control')).toMatch(/immutable/);
    expect(Buffer.from(await lida.arrayBuffer()).equals(jpeg(1))).toBe(true);
  });

  it('só quem pode editar aquele roteiro envia a miniatura dele', async () => {
    // quem só lê (o designer), o redator de outro roteiro, o roteiro que não existe e o pedido sem roteiro
    expect((await subir(julio, jpeg(4))).status).toBe(403);
    expect((await subir(lia, jpeg(4))).status).toBe(403);
    expect((await subir(marina, jpeg(4), 'image/jpeg', 'nao-existe-123')).status).toBe(404);
    expect((await subir(marina, jpeg(4), 'image/jpeg', null)).status).toBe(400);
    expect((await subir(marina, jpeg(4), 'image/jpeg', 'x')).status).toBe(400);
    expect((await subir(marina, jpeg(4))).status).toBe(201);
  });

  it('o limite de pedidos por pessoa: passados os do minuto, 429 com o tempo de espera', async () => {
    const caio = como('caio.reis@empresa.com');
    expect((await caio('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: 'escrito-mini-2', titulo: 'Do Caio' }) })).status).toBe(201);
    const respostas = [];
    for (let i = 0; i < 70; i++) respostas.push(await subir(caio, jpeg(10, 100 + i), 'image/jpeg', 'escrito-mini-2'));
    const estados = respostas.map((r) => r.status);
    expect(estados.slice(0, 3)).toEqual([201, 201, 201]);
    const recusada = respostas.find((r) => r.status === 429)!;
    expect(recusada).toBeDefined();
    expect(Number(recusada.headers.get('retry-after'))).toBeGreaterThan(0);
    // o limite é de cada pessoa: a Marina segue
    expect((await subir(marina, jpeg(5))).status).toBe(201);
  });

  it('recusa o que não é JPEG nem PNG e o que passa do tamanho de uma miniatura', async () => {
    expect((await subir(marina, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/jpeg')).status).toBe(400);
    expect((await subir(marina, Buffer.alloc(0))).status).toBe(400);
    expect((await subir(marina, jpeg(3, 300_000))).status).toBe(413);
  });
});

describe('as miniaturas na demonstração (DEMO=1)', () => {
  it('sobem e voltam pelo banco da demonstração, como fora dela', async () => {
    const inst = await criarInstanciaDaDemo({ pasta: '', env: { DEMO: '1', DEMO_SENHA: 'senha-inventada' }, abrirBanco, criarApp, memoria: true, log: () => {} });
    const servidor = createServer((req, res) => inst.app()(req, res));
    try {
      await new Promise<void>((ok) => servidor.listen(0, ok));
      const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
      const cookie = `promeiro_sessao=${inst.sessoes.abrir('marina.lobo@exemplo.com', MARCA_DA_DEMO)}`;
      const criado = await fetch(`${base}/api/roteiros-escritos`, { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ id: 'escrito-demo-01', titulo: 'Da demonstração' }) });
      expect(criado.status).toBe(201);
      const r = await fetch(`${base}/api/miniaturas`, { method: 'POST', headers: { cookie, 'content-type': 'image/jpeg', 'x-roteiro': 'escrito-demo-01' }, body: new Uint8Array(jpeg(9)) });
      expect(r.status).toBe(201);
      const { miniatura } = (await r.json()) as { miniatura: string };
      const lida = await fetch(base + miniatura, { headers: { cookie } });
      expect(lida.status).toBe(200);
      expect(Buffer.from(await lida.arrayBuffer()).equals(jpeg(9))).toBe(true);
      expect(inst.db().prepare("SELECT COUNT(*) AS n FROM anexos WHERE tipo = 'miniatura'").get().n).toBe(1);
      // sem a sessão da demonstração, nada
      expect((await fetch(base + miniatura)).status).not.toBe(200);
    } finally {
      servidor.close();
      await inst.fechar();
    }
  }, 60_000);
});
