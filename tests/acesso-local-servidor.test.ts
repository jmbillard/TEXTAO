// @vitest-environment node
import { createServer } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { confereSenha, criarLimite, criarSessoes, hashDaSenha } from '../servidor/acesso-local.mjs';

/* O acesso pela rede local (#213): só o Administrador entra, com e-mail e senha. O servidor de produção (sem o modo de
   teste) não aceita o cabeçalho do Access sem o JWT; a senha é definida na Configuração por quem entrou pelo Access (o
   servidor do modo de teste, que confia no cabeçalho, faz esse papel). Os dois servidores usam o mesmo banco. E-mails
   inventados. */

const CHEFE = 'chefe@empresa.com';
const DESIGNER = 'designer@empresa.com';
const SENHA = 'uma senha bem comprida';

function subir(teste: boolean, db: unknown) {
  const app = criarApp({ db, env: { CADASTRO_ADMINS: CHEFE }, teste });
  const s = createServer(app);
  s.on('upgrade', app.upgrade);
  return new Promise<{ base: string; fechar: () => Promise<void> }>((ok) =>
    s.listen(0, () => {
      const porta = (s.address() as { port: number }).port;
      ok({ base: `http://localhost:${porta}`, fechar: async () => (await app.fechar(), await new Promise<void>((f) => s.close(() => f()))) });
    }),
  );
}

let db: unknown;
let pelaRede: { base: string; fechar: () => Promise<void> };
let peloAccess: { base: string; fechar: () => Promise<void> };
beforeAll(async () => {
  db = abrirBanco(':memory:');
  pelaRede = await subir(false, db);
  peloAccess = await subir(true, db);
});
afterAll(async () => {
  await pelaRede.fechar();
  await peloAccess.fechar();
});

const comoAccess = (email: string) => (caminho: string, init: RequestInit = {}) =>
  fetch(peloAccess.base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
const naRede = (caminho: string, init: RequestInit = {}, ip = '') =>
  fetch(pelaRede.base + caminho, { ...init, headers: { 'content-type': 'application/json', ...(ip ? { 'x-forwarded-for': ip } : {}), ...init.headers } });
const entrar = (email: string, senha: string) => naRede('/api/entrar', { method: 'POST', body: JSON.stringify({ email, senha }) });
const cookieDe = (r: Response) => (r.headers.get('set-cookie') ?? '').split(';')[0];

describe('as peças do acesso local', () => {
  it('a senha vira um hash scrypt com sal próprio, e só a certa confere', async () => {
    const a = await hashDaSenha(SENHA);
    const b = await hashDaSenha(SENHA);
    expect(a).toMatch(/^scrypt\$32768\$8\$1\$/);
    expect(a).not.toBe(b);
    expect(a).not.toContain(SENHA);
    expect(await confereSenha(SENHA, a)).toBe(true);
    expect(await confereSenha('outra senha qualquer', a)).toBe(false);
    expect(await confereSenha(SENHA, null)).toBe(false);
  });

  it('a sessão vence sem uso e se renova a cada uso', () => {
    let t = 0;
    const s = criarSessoes({ prazo: 1000, agora: () => t });
    const id = s.abrir(CHEFE);
    expect(id).toMatch(/^[A-Za-z0-9_-]{43}$/);
    t = 900;
    expect(s.ler(id)?.email).toBe(CHEFE);
    t = 1800;
    expect(s.ler(id)?.email).toBe(CHEFE);
    t = 2900;
    expect(s.ler(id)).toBeNull();
  });

  it('o limite deixa três erradas e depois dobra a espera; acertar zera', () => {
    let t = 0;
    const l = criarLimite({ agora: () => t });
    const k = ['ip:1', 'email:x'];
    for (let i = 0; i < 3; i++) l.errou(k);
    expect(l.falta(k)).toBe(1000);
    l.errou(k);
    expect(l.falta(k)).toBe(2000);
    l.errou(['ip:1']);
    expect(l.falta(['ip:1'])).toBe(4000);
    expect(l.falta(['email:x'])).toBe(2000);
    t = 5000;
    expect(l.falta(k)).toBe(0);
    l.acertou(k);
    l.errou(k);
    expect(l.falta(k)).toBe(0);
  });
});

describe('pela rede local', () => {
  it('o cabeçalho do Access forjado, sem o JWT, não identifica ninguém (nem pelo WebSocket)', async () => {
    const r = await naRede('/api/roteiros', { headers: { 'cf-access-authenticated-user-email': CHEFE } });
    expect(r.status).toBe(401);
    const eu = await (await naRede('/api/eu', { headers: { 'cf-access-authenticated-user-email': CHEFE } })).json();
    expect(eu).toMatchObject({ email: null, entrar: true, perfilLocal: false });
    const ws = new WebSocket(pelaRede.base.replace('http', 'ws') + '/api/eventos', { headers: { 'cf-access-authenticated-user-email': CHEFE, origin: pelaRede.base } });
    const codigo = await new Promise((ok) => ws.on('unexpected-response', (_q, res) => ok(res.statusCode)));
    expect(codigo).toBe(401);
  });

  it('o perfil local (PERFIL_LOCAL=1) não vale fora do modo de teste', async () => {
    const db2 = abrirBanco(':memory:');
    const app = criarApp({ db: db2, env: { PERFIL_LOCAL: '1' }, teste: false });
    const s = createServer(app);
    await new Promise<void>((ok) => s.listen(0, ok));
    const base = `http://localhost:${(s.address() as { port: number }).port}`;
    const eu = await (await fetch(`${base}/api/eu`, { headers: { 'x-perfil-email': 'ana@empresa.com' } })).json();
    expect(eu).toMatchObject({ email: null, perfilLocal: false });
    await app.fechar();
    await new Promise<void>((f) => s.close(() => f()));
  });

  it('o admin define a senha pela Configuração (entrou pelo Access); quem não é admin não tem senha', async () => {
    const chefe = comoAccess(CHEFE);
    expect(await (await chefe('/api/configuracao/senha')).json()).toMatchObject({ tem: false });
    expect((await chefe('/api/configuracao/senha', { method: 'PUT', body: JSON.stringify({ nova: 'curta' }) })).status).toBe(400);
    expect((await chefe('/api/configuracao/senha', { method: 'PUT', body: JSON.stringify({ nova: SENHA }) })).status).toBe(200);
    expect(await (await chefe('/api/configuracao/senha')).json()).toMatchObject({ tem: true });
    expect((await comoAccess(DESIGNER)('/api/configuracao/senha', { method: 'PUT', body: JSON.stringify({ nova: SENHA }) })).status).toBe(403);
  });

  it('a senha errada e o e-mail que não existe recebem a mesma resposta; a certa dá o cookie da sessão', async () => {
    const errada = await entrar(CHEFE, 'não é essa a senha');
    const ninguem = await entrar('ninguem@empresa.com', SENHA);
    expect(errada.status).toBe(401);
    expect(ninguem.status).toBe(401);
    expect(await errada.json()).toEqual(await ninguem.json());
    expect(errada.headers.get('set-cookie')).toBeNull();

    const certa = await entrar(CHEFE, SENHA);
    expect(certa.status).toBe(200);
    const cookie = certa.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(/^promeiro_sessao=[A-Za-z0-9_-]{43}; /);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain(`Max-Age=${12 * 60 * 60}`);
    expect(cookie).not.toContain('Secure');
    // por https (o proxy diz), o cookie leva o Secure
    const https = await naRede('/api/entrar', { method: 'POST', headers: { 'x-forwarded-proto': 'https' }, body: JSON.stringify({ email: CHEFE, senha: SENHA }) });
    expect(https.headers.get('set-cookie')).toContain('Secure');

    const eu = await (await naRede('/api/eu', { headers: { cookie: cookieDe(certa) } })).json();
    expect(eu).toMatchObject({ email: CHEFE, origem: 'senha', admin: true });
    expect((await naRede('/api/roteiros', { headers: { cookie: cookieDe(certa) } })).status).toBe(200);
  });

  it('a sessão local entra no WebSocket (a fila ao vivo e a sala do roteiro)', async () => {
    const cookie = cookieDe(await entrar(CHEFE, SENHA));
    const url = pelaRede.base.replace('http', 'ws');
    for (const caminho of ['/api/eventos', '/api/colab/roteiro-do-teste']) {
      const ws = new WebSocket(url + caminho, { headers: { cookie, origin: pelaRede.base } });
      const r = await new Promise((ok) => {
        ws.on('open', () => ok('aberto'));
        ws.on('unexpected-response', (_q, res) => ok(res.statusCode));
      });
      // a sala de um roteiro que não existe responde 404, mas passou do login (sem ele, 401)
      expect(r === 'aberto' || r === 404).toBe(true);
      if (r === 'aberto') ws.close();
    }
  });

  it('sair encerra a sessão', async () => {
    const cookie = cookieDe(await entrar(CHEFE, SENHA));
    const saiu = await naRede('/api/sair', { method: 'POST', headers: { cookie } });
    expect(saiu.headers.get('set-cookie')).toMatch(/^promeiro_sessao=; .*Max-Age=0/);
    expect((await naRede('/api/roteiros', { headers: { cookie } })).status).toBe(401);
  });

  it('quem não é Administrador não entra: vê a tela de entrar e espera, e a sessão de quem perdeu o papel fecha', async () => {
    const chefe = comoAccess(CHEFE);
    // a Bia é administradora, define a senha e entra pela rede
    const BIA = 'bia@empresa.com';
    await comoAccess(BIA)('/api/eu');
    await chefe('/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'papel', email: BIA, papel: 'admin' }) });
    expect((await comoAccess(BIA)('/api/configuracao/senha', { method: 'PUT', body: JSON.stringify({ nova: SENHA }) })).status).toBe(200);
    const cookie = cookieDe(await entrar(BIA, SENHA));
    expect((await (await naRede('/api/eu', { headers: { cookie } })).json()).email).toBe(BIA);
    // vira Designer: a sessão fecha e o /api/eu volta à tela de entrar; a senha certa não entra mais
    await chefe('/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'papel', email: BIA, papel: 'designer' }) });
    expect(await (await naRede('/api/eu', { headers: { cookie } })).json()).toMatchObject({ email: null, entrar: true });
    const r = await entrar(BIA, SENHA);
    expect(r.status).toBe(401);
    expect(r.headers.get('set-cookie')).toBeNull();
  });

  it('trocar a senha pede a atual; apagar tira o acesso local', async () => {
    const chefe = comoAccess(CHEFE);
    const NOVA = 'outra senha bem comprida';
    expect((await chefe('/api/configuracao/senha', { method: 'PUT', body: JSON.stringify({ nova: NOVA }) })).status).toBe(403);
    expect((await chefe('/api/configuracao/senha', { method: 'PUT', body: JSON.stringify({ atual: 'errada', nova: NOVA }) })).status).toBe(403);
    const antiga = cookieDe(await entrar(CHEFE, SENHA));
    expect((await chefe('/api/configuracao/senha', { method: 'PUT', body: JSON.stringify({ atual: SENHA, nova: NOVA }) })).status).toBe(200);
    // a sessão aberta com a senha de antes saiu
    expect((await naRede('/api/roteiros', { headers: { cookie: antiga } })).status).toBe(401);
    expect((await entrar(CHEFE, SENHA)).status).toBe(401);
    expect((await entrar(CHEFE, NOVA)).status).toBe(200);
    expect((await chefe('/api/configuracao/senha', { method: 'DELETE' })).status).toBe(200);
    expect((await entrar(CHEFE, NOVA)).status).toBe(401);
    // volta a senha, para o teste do limite
    await chefe('/api/configuracao/senha', { method: 'PUT', body: JSON.stringify({ nova: SENHA }) });
  });

  it('o limite: depois de três erradas, espera crescente, e a mensagem não diz se o e-mail existe', async () => {
    const ALVO = 'alvo@empresa.com';
    // acertar zera o IP (as erradas dos testes de cima)
    expect((await entrar(CHEFE, SENHA)).status).toBe(200);
    for (let i = 0; i < 3; i++) expect((await entrar(ALVO, `errada ${i}`)).status).toBe(401);
    const barrado = await entrar(ALVO, 'mais uma');
    expect(barrado.status).toBe(429);
    expect(Number(barrado.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
    expect((await barrado.json()).erro).toMatch(/Muitas tentativas/);
    // o mesmo IP fica barrado também com outro e-mail, até a senha certa
    expect((await entrar(CHEFE, SENHA)).status).toBe(429);
  });
});
