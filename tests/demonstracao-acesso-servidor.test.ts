// @vitest-environment node
/* O acesso da demonstração (#428, spec #421, ADR 0013), pelo servidor inteiro (criarApp), fora do modo de teste, como
   na imagem de produção: com DEMO=1, a pessoa passa pela senha da demonstração (DEMO_SENHA) e escolhe uma das pessoas
   fictícias; a sessão é o cookie de sempre (ADR 0010). Sem DEMO=1, nada disso existe. As variáveis de conector nunca
   chegam ao app da demonstração. Nomes, e-mails e senhas inventados. */
import { createServer, type Server } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarSessoes } from '../servidor/acesso-local.mjs';
// @ts-expect-error módulo JS sem tipos
import { ADMIN_DA_DEMO, ehDemonstracao, envDaDemonstracao, opcoesDaDemo, PESSOAS_DA_DEMO, pessoasParaEscolher } from '../servidor/demonstracao.mjs';
import { arrumarPessoasDaDemo, type PessoaDaDemo } from '../src/dados/demonstracao';

const SENHA = 'senha-inventada-da-demo';
const HELENA = 'helena.sarmento@exemplo.com';

let fechar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await fechar?.();
  fechar = null;
});

async function subir({ env = {}, demo = true }: { env?: Record<string, string>; demo?: boolean } = {}) {
  const db = abrirBanco(':memory:');
  const portainer = demo ? envDaDemonstracao({ DEMO: '1', DEMO_SENHA: SENHA, ...env }) : env;
  const recomecos: string[] = [];
  const app = criarApp({ db, env: portainer, teste: false, ...(demo ? { sessoes: criarSessoes(), demo: opcoesDaDemo(portainer, { recomecar: async () => void recomecos.push('recomeçou') }) } : {}) });
  await app.papeisProntos;
  const servidor: Server = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  fechar = async () => {
    await new Promise<void>((ok) => servidor.close(() => ok()));
    await app.fechar();
  };
  /** Um navegador: guarda o cookie da sessão entre os pedidos. */
  const navegador = () => {
    let cookie = '';
    const pedir = async (caminho: string, init: RequestInit = {}) => {
      const r = await fetch(base + caminho, { ...init, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...init.headers } });
      const novo = r.headers.get('set-cookie');
      if (novo) cookie = novo.split(';')[0];
      return r;
    };
    const post = (caminho: string, corpo: unknown = {}) => pedir(caminho, { method: 'POST', body: JSON.stringify(corpo) });
    return { pedir, post, cookie: () => cookie };
  };
  return { base, navegador, recomecos };
}

describe('as variáveis da demonstração (#428)', () => {
  it('só DEMO=1 liga', () => {
    expect(ehDemonstracao({ DEMO: '1' })).toBe(true);
    for (const v of ['', '0', 'true', 'sim', undefined]) expect(ehDemonstracao({ DEMO: v })).toBe(false);
  });

  it('nenhuma variável de conector chega ao app: nem Trello, nem Teable, nem n8n, nem Redis, nem tokens', () => {
    const env = envDaDemonstracao({
      DEMO: '1',
      DEMO_SENHA: SENHA,
      NODE_ENV: 'production',
      ACCESS_TEAM_DOMAIN: 'equipe.exemplo.com',
      ACCESS_AUD: 'aud-inventado',
      PROMEIRO_URL: 'https://demo.exemplo.com',
      TRELLO_KEY: 'k',
      TRELLO_TOKEN: 't',
      TRELLO_QUADRO: 'q',
      TEABLE_URL: 'http://teable:3000',
      TEABLE_TOKEN: 't',
      TEABLE_PG_URL: 'postgres://x',
      TEABLE_PG_ESQUEMA: 'bseX',
      N8N_FILMES_LER: 'http://n8n/webhook',
      STIRLING_URL: 'http://stirling',
      REDIS_URL: 'redis://redis:6379',
      GITHUB_TOKEN: 'g',
      TEAMS_PAUTA_URL: 'https://teams.exemplo.com',
      POSTER_PUBLICO_TOKEN: 'p',
      PRODUCOES_API_TOKEN: 'p',
      CADASTRO_ADMINS: 'alguem.de.verdade@exemplo.com',
      PERFIL_LOCAL: '1',
      DESENVOLVIMENTO: '1',
      PASTAS_SERVIDOR_VFX: 'servidor-de-verdade',
    });
    expect(Object.keys(env).filter((n) => /^(TRELLO|TEABLE|N8N|STIRLING|REDIS|GITHUB|TEAMS)_|TOKEN|PERFIL_LOCAL|DESENVOLVIMENTO/.test(n))).toEqual([]);
    expect(env).toMatchObject({ DEMO: '1', DEMO_SENHA: SENHA, ACCESS_TEAM_DOMAIN: 'equipe.exemplo.com', ACCESS_AUD: 'aud-inventado', PROMEIRO_URL: 'https://demo.exemplo.com' });
    // o administrador é o da demonstração, e as pastas apontam para servidores inventados
    expect(env.CADASTRO_ADMINS).toBe(ADMIN_DA_DEMO);
    expect(env.PASTAS_SERVIDOR_VFX).not.toBe('servidor-de-verdade');
  });

  it('as pessoas da demonstração: inventadas, com todos os papéis do fluxo', () => {
    const papeis = new Set(PESSOAS_DA_DEMO.map((p: { papel: string }) => p.papel));
    for (const p of ['admin', 'coordenador-de-promo', 'redator', 'designer', 'editor', 'produtor', 'produtor-edicao']) expect(papeis, p).toContain(p);
    for (const p of PESSOAS_DA_DEMO as { email: string; nome: string }[]) {
      expect(p.email).toMatch(/@exemplo\.com$/);
      expect(`${p.nome} ${p.email}`).not.toMatch(/globo/i);
    }
    expect(PESSOAS_DA_DEMO.filter((p: { papel: string }) => p.papel === 'redator').length).toBeGreaterThanOrEqual(2);
  });
});

describe('quem você vai ser: a Helena no alto e as outras por equipe (#576)', () => {
  const pessoas = pessoasParaEscolher() as PessoaDaDemo[];

  it('o servidor manda a equipe de cada pessoa, e só a Helena traz a frase do começo sugerido', () => {
    expect(pessoas.filter((p) => p.comeco).map((p) => p.email)).toEqual([HELENA]);
    expect(pessoas.find((p) => p.email === HELENA)?.comeco).toMatch(/aprova/);
    for (const p of pessoas) expect(p.equipe, p.nome).toBeTruthy();
  });

  it('a lista sai com a Helena sozinha no alto e as outras doze nas equipes, na ordem do cadastro', () => {
    const { comeco, equipes } = arrumarPessoasDaDemo(pessoas);
    expect(comeco?.email).toBe(HELENA);
    expect(equipes.map((e) => e.nome)).toEqual(['Redação', 'Arte', 'Edição', 'Administração']);
    expect(equipes.map((e) => e.pessoas.map((p) => p.nome.split(' ')[0]))).toEqual([['Caio', 'Marina', 'Joana'], ['Nara', 'Téo', 'Lia', 'Davi'], ['Paula', 'Rui', 'Elis', 'Igor'], ['Bento']]);
  });

  it('sem a frase do começo (um servidor antigo), todas ficam nas equipes; sem equipe, num grupo só', () => {
    const semComeco = pessoas.map(({ comeco: _, ...p }) => p);
    expect(arrumarPessoasDaDemo(semComeco).comeco).toBeNull();
    expect(arrumarPessoasDaDemo(semComeco).equipes.flatMap((e) => e.pessoas)).toHaveLength(13);
    const semEquipe = semComeco.map(({ equipe: _, ...p }) => p);
    expect(arrumarPessoasDaDemo(semEquipe).equipes).toEqual([{ nome: '', pessoas: semEquipe }]);
  });
});

describe('sem DEMO=1, a entrada da demonstração não existe (#428)', () => {
  it('as rotas respondem 404 e o /api/eu não fala dela, mesmo com a DEMO_SENHA no ambiente', async () => {
    const s = await subir({ demo: false, env: { DEMO_SENHA: SENHA } });
    const n = s.navegador();
    expect((await n.post('/api/demo/entrar', { senha: SENHA, pessoa: HELENA })).status).toBe(404);
    expect((await n.post('/api/demo/recomecar')).status).not.toBe(200);
    const eu = await (await n.pedir('/api/eu')).json();
    expect(eu.email).toBeNull();
    expect(eu.demo).toBeUndefined();
    expect(n.cookie()).toBe('');
  });
});

describe('com DEMO=1: a senha da demonstração e a pessoa escolhida (#428)', () => {
  it('sem sessão, o /api/eu pede a entrada da demonstração e não mostra as pessoas', async () => {
    const s = await subir();
    const eu = await (await s.navegador().pedir('/api/eu')).json();
    expect(eu).toMatchObject({ email: null, demo: { passou: false, pessoas: [] } });
    expect(eu.entrar).toBeFalsy();
  });

  it('a senha errada não passa; a certa abre a lista das pessoas; a escolhida entra com o papel dela', async () => {
    const s = await subir();
    const n = s.navegador();
    expect((await n.post('/api/demo/entrar', { senha: 'outra-senha-qualquer', pessoa: HELENA })).status).toBe(401);
    expect((await n.post('/api/demo/entrar', { pessoa: HELENA })).status).toBe(401);
    expect(n.cookie()).toBe('');
    const passou = await n.post('/api/demo/entrar', { senha: SENHA });
    expect(passou.status).toBe(200);
    expect(passou.headers.get('set-cookie')).toMatch(/HttpOnly; SameSite=Strict; Path=\//);
    const { pessoas } = await passou.json();
    expect(pessoas.map((p: { email: string }) => p.email)).toContain(HELENA);
    expect(pessoas.find((p: { email: string }) => p.email === HELENA)).toMatchObject({ nome: 'Helena Sarmento', papel: 'Coordenador de promo' });
    // passou pela senha, mas ainda não é ninguém
    expect(await (await n.pedir('/api/eu')).json()).toMatchObject({ email: null, demo: { passou: true } });
    expect((await n.pedir('/api/roteiros')).status).toBe(401);
    // escolhe a Helena, sem a senha de novo
    expect((await n.post('/api/demo/entrar', { pessoa: HELENA })).status).toBe(200);
    const eu = await (await n.pedir('/api/eu')).json();
    expect(eu).toMatchObject({ email: HELENA, nome: 'Helena Sarmento', origem: 'demo', papel: { id: 'coordenador-de-promo' } });
    expect(eu.permissoes).toContain('aprovar-roteiro');
    expect(eu.demo.pessoas.length).toBe(PESSOAS_DA_DEMO.length);
    // troca de pessoa na mesma sessão
    expect((await n.post('/api/demo/entrar', { pessoa: ADMIN_DA_DEMO })).status).toBe(200);
    expect(await (await n.pedir('/api/eu')).json()).toMatchObject({ email: ADMIN_DA_DEMO, papel: { id: 'admin' } });
    // sair fecha a sessão
    expect((await n.post('/api/demo/sair')).status).toBe(200);
    expect(await (await n.pedir('/api/eu')).json()).toMatchObject({ email: null, demo: { passou: false } });
  });

  it('só as pessoas da demonstração entram: um e-mail de fora é recusado', async () => {
    const s = await subir();
    const n = s.navegador();
    expect((await n.post('/api/demo/entrar', { senha: SENHA, pessoa: 'alguem.de.verdade@exemplo.com' })).status).toBe(400);
    expect(await (await n.pedir('/api/eu')).json()).toMatchObject({ email: null });
  });

  it('nada do modo de teste vale: nem o cabeçalho do Access, nem o perfil local, nem a senha da rede local', async () => {
    const s = await subir({ env: { PERFIL_LOCAL: '1', DESENVOLVIMENTO: '1' } });
    const n = s.navegador();
    expect((await (await n.pedir('/api/eu', { headers: { 'cf-access-authenticated-user-email': ADMIN_DA_DEMO } })).json()).email).toBeNull();
    expect((await (await n.pedir('/api/eu', { headers: { 'x-perfil-email': ADMIN_DA_DEMO } })).json()).email).toBeNull();
    expect((await n.post('/api/entrar', { email: ADMIN_DA_DEMO, senha: SENHA })).status).toBe(404);
  });

  it('muitas senhas erradas: o limite de tentativas segura, como no acesso local', async () => {
    const s = await subir();
    const n = s.navegador();
    for (let i = 0; i < 3; i++) expect((await n.post('/api/demo/entrar', { senha: `errada-${i}-de-proposito` })).status).toBe(401);
    const r = await n.post('/api/demo/entrar', { senha: SENHA });
    expect(r.status).toBe(429);
    expect(r.headers.get('retry-after')).toBeTruthy();
  });

  it('sem a DEMO_SENHA (ou com ela curta), ninguém entra pela senha', async () => {
    for (const senha of ['', 'curta']) {
      await fechar?.();
      const s = await subir({ env: { DEMO_SENHA: senha } });
      const n = s.navegador();
      const recusada = await n.post('/api/demo/entrar', { senha, pessoa: HELENA });
      expect(recusada.status).toBe(401);
      // quem está na porta não lê nome de variável (#643)
      expect((await recusada.json()).erro).toBe('A demonstração está sem a senha: ninguém entra por aqui.');
      expect(await (await n.pedir('/api/eu')).json()).toMatchObject({ email: null, demo: { passou: false, semSenha: true } });
    }
  });

  it('o recomeçar é só do Administrador de verdade', async () => {
    const s = await subir();
    const helena = s.navegador();
    await helena.post('/api/demo/entrar', { senha: SENHA, pessoa: HELENA });
    expect((await helena.post('/api/demo/recomecar')).status).toBe(403);
    const admin = s.navegador();
    await admin.post('/api/demo/entrar', { senha: SENHA, pessoa: ADMIN_DA_DEMO });
    expect((await admin.post('/api/demo/recomecar')).status).toBe(202);
    await new Promise((ok) => setTimeout(ok, 50));
    expect(s.recomecos).toEqual(['recomeçou']);
    expect(s.recomecos).toHaveLength(1);
  });
});
