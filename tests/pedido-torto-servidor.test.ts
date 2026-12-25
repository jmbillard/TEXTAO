// @vitest-environment node
/* O pedido torto não derruba o servidor: sobe o de verdade (servidor/index.mjs), manda pela conexão crua o endereço que
   o navegador arrumaria, e confere que ele continua atendendo. */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { connect, type AddressInfo, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';

const RAIZ = join(__dirname, '..');
const dados = mkdtempSync(join(tmpdir(), 'promeiro-torto-'));
let processo: ChildProcess;
let porta = 0;
const portaLivre = () =>
  new Promise<number>((ok) => {
    const s = createServer().listen(0, () => {
      const { port } = s.address() as AddressInfo;
      s.close(() => ok(port));
    });
  });
const responde = () => fetch(`http://127.0.0.1:${porta}/api/eu`).then(() => true, () => false);

beforeAll(async () => {
  porta = await portaLivre();
  processo = spawn(process.execPath, ['--no-warnings', join(RAIZ, 'servidor/index.mjs')], { env: { PATH: process.env.PATH, PORT: String(porta), DADOS: dados, DESENVOLVIMENTO: '1' }, stdio: 'ignore' });
  for (let i = 0; i < 300 && !(await responde()); i++) await new Promise((r) => setTimeout(r, 100));
}, 40_000);
afterAll(async () => {
  const saiu = processo.exitCode !== null || processo.signalCode !== null || new Promise((ok) => processo.once('exit', ok));
  processo.kill('SIGTERM');
  await saiu;
  rmSync(dados, { recursive: true, force: true });
});

const UPGRADE = 'Connection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n';
/** A primeira linha da resposta ao pedido cru; vazia se a conexão caiu sem resposta. */
const cru = (linha: string, cabecalhos = 'Connection: close\r\n') =>
  new Promise<string>((ok) => {
    let veio = '';
    const s = connect(porta, '127.0.0.1', () => s.write(`${linha} HTTP/1.1\r\nHost: x\r\n${cabecalhos}\r\n`));
    s.on('data', (p) => (veio += p)).on('error', () => {}).on('close', () => ok(veio.split('\r\n')[0]));
  });

it.each([
  ['GET //', undefined],
  ['POST //', undefined],
  ['GET http://[', undefined],
  ['GET //', UPGRADE],
])('%s (%#): 400, e o servidor continua atendendo', async (linha, cabecalhos) => {
  expect(await cru(linha, cabecalhos)).toBe('HTTP/1.1 400 Bad Request');
  expect(await responde()).toBe(true);
  expect(processo.exitCode).toBeNull();
});

it('a conexão ao vivo que cai antes de o login ser conferido não vira erro solto', async () => {
  const app = criarApp({ db: abrirBanco(':memory:'), env: { ACESSO: 'privado' } });
  const servidor: Server = createServer(app);
  const visto = new Promise<{ tratados: number }>((ok) =>
    servidor.on('upgrade', (req, socket: Socket, head) => {
      void app.upgrade(req, socket, head);
      ok({ tratados: socket.listenerCount('error') });
      socket.destroy();
    }),
  );
  await new Promise<void>((ok) => servidor.listen(0, ok));
  const s = connect((servidor.address() as AddressInfo).port, '127.0.0.1', () => s.write(`GET /api/eventos HTTP/1.1\r\nHost: x\r\n${UPGRADE}\r\n`));
  s.on('error', () => {});
  expect((await visto).tratados).toBeGreaterThan(0);
  s.destroy();
  servidor.close();
});
