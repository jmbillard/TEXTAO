// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { GITHUB_FALSO, githubFalso, pomar } from './fixtures/github-falso.mjs';

/* A rota do Andamento (#92), o painel da meta (#242), pela API, com um GitHub de mentira: só administradores; lê a
   lista de issues com o token (só leitura) e guarda a resposta por alguns minutos ("ler de novo" vai ao GitHub); sem
   token, diz o que falta; com o GitHub fora, mostra a última leitura guardada no SQLite (também depois de reiniciar). */

const CHEFE = 'chefe@empresa.com';
const ANA = 'ana@empresa.com';

type Resposta = {
  etapas: { etapa: string; situacao: string }[];
  painel: { atual: number | null; etapas: { ordem: number; pronta: boolean; criterios: { feitos: number; total: number } }[]; criterios: { n: number; feito: boolean; tickets: { numero: number }[] }[]; esperando: { numero: number }[]; emAndamento: { numero: number; situacao: string }[]; semEtapa: { numero: number }[]; fechadosNaSemana: { numero: number }[] } | null;
  lidoEm: string | null;
  falta: string[];
  foraDoAr: { motivo: string; desde: string } | null;
  repo: string;
};

let fechar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await fechar?.();
  fechar = null;
});

async function comServidor({ db = abrirBanco(':memory:'), env = { ...GITHUB_FALSO } as Record<string, string>, github = githubFalso() } = {}) {
  const abrirPg = async () => ({ query: async () => ({ rows: [] }), end: async () => {} });
  const app = criarApp({ db, env: { CADASTRO_ADMINS: CHEFE, ...env }, abrirPg, buscarNoGitHub: github });
  await app.tabelasProntas;
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  fechar = async () => {
    await new Promise<void>((ok) => servidor.close(() => ok()));
    await app.fechar();
  };
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => async (caminho = '/api/andamento-do-projeto') => fetch(base + caminho, { headers: { 'cf-access-authenticated-user-email': email } });
  const ler = async (caminho?: string) => {
    const r = await como(CHEFE)(caminho);
    expect(r.status).toBe(200);
    return (await r.json()) as Resposta;
  };
  return { db, github, ler, ana: como(ANA) };
}

describe('a rota do Andamento', () => {
  it('só administradores: quem não é recebe 403 e o GitHub nem é lido', async () => {
    const { ana, github } = await comServidor();
    const r = await ana();
    expect(r.status).toBe(403);
    expect(github.estado.pedidos).toEqual([]);
  });

  it('com o token: o painel da meta lido da lista de issues (abertas e fechadas); o token e os corpos não voltam', async () => {
    const { ler, github } = await comServidor();
    const r = await ler();
    expect(r.falta).toEqual([]);
    expect(r.foraDoAr).toBeNull();
    expect(Date.parse(r.lidoEm!)).not.toBeNaN();
    expect(r.repo).toBe('exemplo/pomar');
    expect(r.etapas.map((e) => e.etapa)[0]).toBe('Espelho');
    const p = r.painel!;
    expect(p.atual).toBe(1);
    expect(p.etapas[0]).toMatchObject({ pronta: false, criterios: { feitos: 1, total: 3 } });
    expect(p.criterios.map((c) => [c.n, c.feito, c.tickets.map((t) => t.numero)])).toEqual([
      [1, true, [301, 311]],
      [2, false, [303, 302, 305]],
      [3, false, [303, 304]],
    ]);
    expect(p.esperando.map((t) => t.numero)).toEqual([243, 306, 307, 311]);
    expect(p.emAndamento.map((t) => t.numero)).toEqual([301, 303, 302, 311]);
    expect(p.semEtapa.map((t) => t.numero)).toEqual([307, 308]);
    expect(p.fechadosNaSemana.map((t) => t.numero)).toEqual([309, 304]);
    expect(github.estado.pedidos.every((x: string) => x.startsWith('/repos/exemplo/pomar/issues?state=all'))).toBe(true);
    expect(JSON.stringify(r)).not.toContain(GITHUB_FALSO.GITHUB_TOKEN);
    expect(JSON.stringify(r)).not.toContain('toda fruta colhida vai para a cesta.\\n');
  });

  it('lê todas as páginas da lista de issues', async () => {
    const dados = pomar();
    for (let n = 1000; n < 1150; n++) dados.issues.set(n, { number: n, title: `Pomar: a muda ${n}`, state: 'open', html_url: `https://github.com/exemplo/pomar/issues/${n}`, closed_at: null, labels: [{ name: 'etapa:espelho' }], body: '' });
    const { ler, github } = await comServidor({ github: githubFalso(dados) });
    const r = await ler();
    expect(github.estado.pedidos.length).toBe(2);
    expect(r.painel!.emAndamento.length).toBe(154);
  });

  it('guarda a resposta por alguns minutos; "ler de novo" vai ao GitHub', async () => {
    const { ler, github } = await comServidor();
    const primeira = await ler();
    const pedidos = github.estado.pedidos.length;
    expect(pedidos).toBeGreaterThan(0);
    const segunda = await ler();
    expect(github.estado.pedidos.length).toBe(pedidos);
    expect(segunda.lidoEm).toBe(primeira.lidoEm);
    await new Promise((ok) => setTimeout(ok, 5));
    const deNovo = await ler('/api/andamento-do-projeto?deNovo=1');
    expect(github.estado.pedidos.length).toBe(pedidos * 2);
    expect(Date.parse(deNovo.lidoEm!)).toBeGreaterThan(Date.parse(primeira.lidoEm!));
  });

  it('sem token: diz o que falta e não vai ao GitHub', async () => {
    const { ler, github } = await comServidor({ env: { GITHUB_REPO: 'exemplo/pomar' } });
    const r = await ler();
    expect(r.falta).toEqual(['GITHUB_TOKEN']);
    expect(r.painel).toBeNull();
    expect(github.estado.pedidos).toEqual([]);
    const sem = await comServidor({ env: {} });
    expect((await sem.ler()).falta).toEqual(['GITHUB_TOKEN', 'GITHUB_REPO']);
  });

  it('com o GitHub fora: a última leitura guardada no SQLite, com desde quando, também depois de reiniciar', async () => {
    const primeiro = await comServidor();
    const boa = await primeiro.ler();
    await fechar?.();
    fechar = null;

    const github = githubFalso();
    github.estado.fora = true;
    const { ler } = await comServidor({ db: primeiro.db, github });
    const r = await ler();
    expect(r.foraDoAr).toMatchObject({ motivo: expect.stringContaining('503') });
    expect(Date.parse(r.foraDoAr!.desde)).not.toBeNaN();
    expect(r.lidoEm).toBe(boa.lidoEm);
    expect(r.painel).toEqual(boa.painel);

    // voltou: "ler de novo" lê de novo e o aviso some
    github.estado.fora = false;
    const volta = await ler('/api/andamento-do-projeto?deNovo=1');
    expect(volta.foraDoAr).toBeNull();
    expect(Date.parse(volta.lidoEm!)).toBeGreaterThan(Date.parse(boa.lidoEm!));
  });

  it('com o GitHub fora, a página aberta de novo logo depois não espera por ele outra vez ("ler de novo" tenta)', async () => {
    const github = githubFalso();
    github.estado.fora = true;
    const { ler } = await comServidor({ github });
    const primeira = await ler();
    expect(primeira.foraDoAr).not.toBeNull();
    const pedidos = github.estado.pedidos.length;
    const segunda = await ler();
    expect(segunda.foraDoAr).toEqual(primeira.foraDoAr);
    expect(github.estado.pedidos.length).toBe(pedidos);
    await ler('/api/andamento-do-projeto?deNovo=1');
    expect(github.estado.pedidos.length).toBeGreaterThan(pedidos);
  });

  it('sem token, a última leitura guardada continua aparecendo', async () => {
    const primeiro = await comServidor();
    const boa = await primeiro.ler();
    await fechar?.();
    fechar = null;
    const { ler } = await comServidor({ db: primeiro.db, env: { GITHUB_REPO: 'exemplo/pomar' } });
    const r = await ler();
    expect(r.falta).toEqual(['GITHUB_TOKEN']);
    expect(r.painel).toEqual(boa.painel);
    expect(r.lidoEm).toBe(boa.lidoEm);
  });

  it('o token recusado (401) é dito, sem o token na mensagem', async () => {
    const { ler } = await comServidor({ env: { ...GITHUB_FALSO, GITHUB_TOKEN: 'outro-token' } });
    const r = await ler();
    expect(r.foraDoAr?.motivo).toMatch(/401|token/i);
    expect(JSON.stringify(r)).not.toContain('outro-token');
  });

  it('a leitura guardada de outro repositório não vale', async () => {
    const primeiro = await comServidor();
    await primeiro.ler();
    await fechar?.();
    fechar = null;
    const github = githubFalso(pomar('exemplo/outro'), { repo: 'exemplo/outro' });
    github.estado.fora = true;
    const { ler } = await comServidor({ db: primeiro.db, env: { ...GITHUB_FALSO, GITHUB_REPO: 'exemplo/outro' }, github });
    const r = await ler();
    expect(r.painel).toBeNull();
    expect(r.foraDoAr).not.toBeNull();
  });
});
