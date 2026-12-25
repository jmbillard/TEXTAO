// @vitest-environment node
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createServer, get, request, type IncomingMessage, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliCompressSync, brotliDecompressSync, gunzipSync, gzipSync } from 'node:zlib';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';

let servidor: Server;
let site = '';
const pedir = (url: string, aceita?: string) =>
  new Promise<{ r: IncomingMessage; corpo: Buffer }>((ok) =>
    get(url, { headers: aceita ? { 'accept-encoding': aceita } : {} }, (r) => {
      const partes: Buffer[] = [];
      r.on('data', (p) => partes.push(p)).on('end', () => ok({ r, corpo: Buffer.concat(partes) }));
    }),
  );
beforeAll(async () => {
  const dist = join(mkdtempSync(join(tmpdir(), 'promeiro-dist-')), 'dist');
  mkdirSync(join(dist, 'assets'), { recursive: true });
  mkdirSync(`${dist}-vizinha`);
  writeFileSync(join(`${dist}-vizinha`, 'x.js'), 'let fora;');
  writeFileSync(join(dist, 'assets', 'tela-1.js'), 'let tela;');
  writeFileSync(join(dist, 'index.html'), '<p>sem cópia</p>');
  writeFileSync(join(dist, 'a.js'), 'let a = 1;');
  writeFileSync(join(dist, 'a.js.br'), brotliCompressSync('let a = 1;'));
  writeFileSync(join(dist, 'a.js.gz'), gzipSync('let a = 1;'));
  writeFileSync(join(dist, 'b.js'), 'let b = 2;');
  servidor = createServer(criarApp({ db: abrirBanco(':memory:'), env: { ACESSO: 'privado' }, estaticos: dist }));
  await new Promise<void>((ok) => servidor.listen(0, ok));
  site = `http://localhost:${(servidor.address() as { port: number }).port}`;
});
afterAll(() => servidor.close());

it('o arquivo sai pela cópia comprimida da build; sem a cópia, como está', async () => {
  const br = await pedir(`${site}/a.js`, 'br');
  expect([br.r.headers['content-type'], br.r.headers['content-encoding']]).toEqual(['text/javascript', 'br']);
  expect(brotliDecompressSync(br.corpo).toString()).toBe('let a = 1;');
  const gz = await pedir(`${site}/a.js`, 'gzip');
  expect([gz.r.headers['content-encoding'], gunzipSync(gz.corpo).toString()]).toEqual(['gzip', 'let a = 1;']);
  const semAceitar = await pedir(`${site}/a.js`);
  expect([semAceitar.r.headers['content-encoding'], semAceitar.corpo.toString()]).toEqual([undefined, 'let a = 1;']);
  expect((await pedir(`${site}/b.js`, 'br')).corpo.toString()).toBe('let b = 2;');
  expect((await pedir(`${site}/`, 'br')).corpo.toString()).toBe('<p>sem cópia</p>');
});

/** O caminho cru, sem o navegador arrumar os `..`. */
const cru = (caminho: string, method = 'GET') =>
  new Promise<{ status: number; guardar?: string; corpo: string }>((ok) => {
    const u = new URL(site);
    const req = request({ host: u.hostname, port: u.port, path: caminho, method, headers: { 'accept-encoding': 'br, gzip' } }, (r) => {
      let corpo = '';
      r.on('data', (p) => (corpo += p)).on('end', () => ok({ status: r.statusCode!, guardar: r.headers['cache-control'], corpo }));
    });
    req.end();
  });

it('o arquivo de /assets/ que existe fica no navegador; o que não existe é 404, que ninguém guarda', async () => {
  expect(await cru('/assets/tela-1.js')).toEqual({ status: 200, guardar: 'public, max-age=31536000, immutable', corpo: 'let tela;' });
  for (const caminho of ['/assets/tela-0.js', '/assets/tela-1.js.br', '/assets/', '/assets', '/assets/..%2fnada.js', '/assets/%2e%2e%2fnada.js', '/x/..%2fassets/tela-0.js', '/assets/tela%00.js'])
    expect([caminho, await cru(caminho)]).toEqual([caminho, expect.objectContaining({ status: 404, guardar: 'no-store' })]);
  expect(await cru('/assets/tela-0.js', 'HEAD')).toEqual({ status: 404, guardar: 'no-store', corpo: '' });
});

it('o caminho mal escrito é 404, sem erro no servidor', async () => {
  const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(await cru('/assets/%E0%A4%A.js')).toMatchObject({ status: 404, guardar: 'no-store' });
  expect(erro).not.toHaveBeenCalled();
  erro.mockRestore();
});

it('o endereço de tela que não existe segue abrindo a página, conferida a cada visita, venha por onde vier', async () => {
  for (const caminho of ['/qualquer', '/ocr/nada.wasm', '/assets/..%2findex.html', '/..%2fdist-vizinha/x.js']) expect([caminho, await cru(caminho)]).toEqual([caminho, { status: 200, guardar: 'no-cache', corpo: '<p>sem cópia</p>' }]);
});
