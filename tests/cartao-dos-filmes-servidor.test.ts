// @vitest-environment node
/* O cartão da prévia de filmes pelo PROMeiro (#396), no servidor: a prévia nova que chega por e-mail (o gatilho de hoje
   do n8n: POST /api/publico/filmes/previa com `existente: false`) manda o cartão ao Teams pelo endereço do cartão dos
   filmes da Configuração › Teams. A repetida não manda nada; sem endereço, nada; o Teams que recusa não muda a resposta
   ao n8n e não vaza o endereço. O Teams é falso, os PDFs são de mentira e os endereços, fictícios. */
import { createServer, type Server } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarFilmes } from '../servidor/filmes.mjs';

const TOKEN = 'token-da-previa-ficticio';
const CHEFE = 'chefe@empresa.com';
const DOS_FILMES = 'https://teams.falso.exemplo/fluxo/filmes?sig=ASSINATURAXFILMES';
const ENV = { ACESSO: 'privado', CADASTRO_ADMINS: CHEFE, N8N_FILMES_LER: 'http://n8n:5678/webhook/ler-pagina', FILMES_INTERVALO_MS: '0', FILMES_PREVIA_TOKEN: TOKEN, PROMEIRO_URL: 'https://promeiro.exemplo.com/' };
const textos = (c: unknown): string[] => (Array.isArray(c) ? c.flatMap(textos) : c && typeof c === 'object' ? [...('text' in c ? [String((c as { text: unknown }).text)] : []), ...Object.entries(c).filter(([k]) => k !== 'text').flatMap(([, v]) => textos(v))] : []);

describe('o cartão da prévia de filmes pelo PROMeiro (#396)', () => {
  const pedidos: { url: string; card: { body: unknown[]; actions?: unknown[] } }[] = [];
  let resposta = 202;
  const buscarNoTeams = async (url: string, init: RequestInit = {}) => {
    pedidos.push({ url, card: JSON.parse(JSON.parse(String(init.body)).card) });
    return { ok: resposta < 300, status: resposta, text: async () => '' };
  };
  const log: string[] = [];
  const pasta = mkdtempSync(join(tmpdir(), 'cartao-dos-filmes-'));
  let servidor: Server;
  let base = '';
  let app: { fechar: () => Promise<void>; cartaoDosFilmesEmDia: () => Promise<unknown> };
  const chefe = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json', ...init.headers } });
  const mandar = async (texto: string, nome: string) => {
    const form = new FormData();
    form.append('pdf', new Blob([`%PDF-1.7\n${texto}\n%%EOF`], { type: 'application/pdf' }), nome);
    form.append('chegou_em', '2026-11-27T09:12:00-03:00');
    const r = await fetch(`${base}/api/publico/filmes/previa`, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body: form });
    await app.cartaoDosFilmesEmDia();
    return { status: r.status, corpo: await r.json() };
  };

  beforeAll(async () => {
    for (const m of ['log', 'warn'] as const) vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void log.push(a.map(String).join(' ')));
    const db = abrirBanco(':memory:');
    const filmes = criarFilmes(ENV, { db, pasta, buscar: () => new Promise(() => {}) });
    app = criarApp({ db, env: ENV, filmes, buscarNoTeams, agendar: () => ({ unref() {} }) });
    servidor = createServer(app as never);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  });
  afterAll(async () => {
    await app.fechar();
    servidor.close();
    rmSync(pasta, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it('sem o endereço do cartão dos filmes, a prévia é guardada e nada vai ao Teams (o n8n continua avisando)', async () => {
    const r = await mandar('novembro', 'PRÉVIA NOVEMBRO 2026.pdf');
    expect(r).toMatchObject({ status: 200, corpo: { existente: false } });
    expect(pedidos).toHaveLength(0);
  });

  it('a prévia nova manda o cartão pelo endereço da Configuração › Teams, com o template do n8n', async () => {
    expect((await chefe('/api/configuracao/teams', { method: 'PUT', body: JSON.stringify({ cartao: 'filmes', endereco: DOS_FILMES }) })).status).toBe(200);
    const r = await mandar('dezembro', 'PRÉVIA DEZEMBRO 2026.pdf');
    expect(r.corpo).toMatchObject({ existente: false, correcao: false });
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0].url).toBe(DOS_FILMES);
    expect(textos(pedidos[0].card).slice(0, 4)).toEqual(['🎬', 'Prévia de filmes', 'chegou por e-mail em 27/11 às 09:12', 'Chegou a prévia de Dezembro 2026 · está na aba Filmes do PROMeiro']);
    expect(pedidos[0].card.actions).toEqual([{ type: 'Action.OpenUrl', title: 'Abrir a aba Filmes', url: 'https://promeiro.exemplo.com/#/filmes' }]);
  });

  it('a mesma prévia de novo (repetida) não manda nada; a corrigida manda o cartão da correção', async () => {
    expect((await mandar('dezembro', 'PRÉVIA DEZEMBRO 2026.pdf')).corpo.existente).toBe(true);
    expect(pedidos).toHaveLength(1);
    const r = await mandar('dezembro corrigida', 'PRÉVIA DEZEMBRO 2026 (1).pdf');
    expect(r.corpo).toMatchObject({ existente: false, correcao: true });
    expect(pedidos).toHaveLength(2);
    expect(textos(pedidos[1].card)[1]).toBe('Prévia de filmes · correção');
  });

  it('o Teams que recusa: a resposta ao n8n é a mesma, o Histórico registra, e o endereço não vaza', async () => {
    resposta = 500;
    const r = await mandar('janeiro', 'PRÉVIA JANEIRO 2027.pdf');
    resposta = 202;
    expect(r).toMatchObject({ status: 200, corpo: { existente: false } });
    expect(pedidos).toHaveLength(3);
    const historico = (await (await chefe('/api/configuracao/historico')).json()).entradas as { quem: string; linhas: { oque: string; depois: string }[] }[];
    expect(historico.filter((e) => e.linhas[0].oque === 'Teams: Cartão dos filmes' && e.quem === 'Sistema').map((e) => e.linhas[0].depois).slice(0, 2)).toEqual([
      'prévia de Janeiro 2027: não foi ao Teams (o Teams respondeu 500)',
      'prévia de Dezembro 2026 (correção): enviado',
    ]);
    expect(JSON.stringify(historico)).not.toContain('teams.falso.exemplo');
    expect(log.join('\n')).not.toContain('teams.falso.exemplo');
  });
});
