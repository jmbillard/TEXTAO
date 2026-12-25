// @vitest-environment node
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createServer, get, type IncomingMessage, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliCompressSync, brotliDecompressSync, gunzipSync, gzipSync } from 'node:zlib';
import { afterAll, beforeAll, expect, it } from 'vitest';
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
  const dist = mkdtempSync(join(tmpdir(), 'promeiro-dist-'));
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
