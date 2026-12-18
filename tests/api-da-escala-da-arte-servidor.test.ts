// @vitest-environment node
/* A API da escala da arte (#385): GET /api/publico/escala-da-arte, fora do login, para o produtor do design ler a escala
   de um período (os padrões com a marca "bate ponto", as exceções e a supervisão do plantão), e a escrita das exceções
   e da supervisão, com um token próprio (ESCALA_DA_ARTE_API_TOKEN), separado do de leitura das Produções. A escrita
   segue as mesmas regras da tela (as mesmas funções) e cada uma vai ao histórico com a origem "API". Nada vai ao Teable
   nem ao Trello. E-mails e tokens inventados. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer, request, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { FICAM_NO_PORTAINER } from '../servidor/configuracao-portainer.mjs';
// @ts-expect-error módulo JS sem tipos
import { ORIGEM_DA_API, caminhoDaApiDaEscala } from '../servidor/api-da-escala-da-arte.mjs';

const ENV = { TEABLE_URL: 'http://teable:3000', TEABLE_TOKEN: 'um-token-so', CADASTRO_ADMINS: 'chefe@empresa.com' };
const LEITURA = 'token-de-leitura-das-producoes';
const ESCRITA = 'token-de-escrita-da-escala';
const CHEFE = 'chefe@empresa.com';
const PRI = 'pri.produtora@empresa.com';
const ANA = 'ana.lima@empresa.com';
const RUI = 'rui.editor@empresa.com';
const LIA = 'lia.estagio@empresa.com';
/** Quarta, 2/12/2026, 14h em São Paulo. */
const AGORA = new Date('2026-12-02T17:00:00.000Z');
const ROTA = '/api/publico/escala-da-arte';

type Pedir = (caminho: string, init?: RequestInit & { token?: string | null }) => Promise<Response>;

describe('a API da escala da arte (#385)', () => {
  const servidores: Server[] = [];
  /** O relógio anda um minuto a cada pedido à API (o limite por minuto não atrapalha); `parado` o deixa em AGORA. */
  const subir = async (env: Record<string, string>, { parado = false } = {}) => {
    const buscar = async () => ({ ok: true, status: 200, json: async () => ({ records: [] }), text: async () => '' });
    const db = abrirBanco(':memory:');
    let minutos = 0;
    const app = criarApp({ db, env, relogio: () => new Date(AGORA.getTime() + minutos * 60_000), cadastros: criarCadastros(ENV, { buscar }) });
    const s = createServer(app);
    servidores.push(s);
    await new Promise<void>((ok) => s.listen(0, ok));
    const base = `http://localhost:${(s.address() as { port: number }).port}`;
    const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
      fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
    const api: Pedir = (caminho, { token = ESCRITA, ...init } = {}) =>
      (parado || (minutos += 1), fetch(base + ROTA + caminho, { ...init, headers: { 'content-type': 'application/json', ...(token === null ? {} : { authorization: `Bearer ${token}` }), ...init.headers } }));
    return { base, db, como, api };
  };
  afterAll(() => servidores.forEach((s) => s.close()));

  let tela: Awaited<ReturnType<typeof subir>>;
  let pri: ReturnType<Awaited<ReturnType<typeof subir>>['como']>;
  let chefe: typeof pri;
  const corpo = (x: object) => ({ method: 'POST', body: JSON.stringify(x) });
  beforeAll(async () => {
    tela = await subir({ PRODUCOES_API_TOKEN: LEITURA, ESCALA_DA_ARTE_API_TOKEN: ESCRITA });
    chefe = tela.como(CHEFE);
    pri = tela.como(PRI);
    for (const e of [PRI, ANA, RUI, LIA]) await tela.como(e)('/api/eu');
    const papel = (email: string, p: string) => chefe('/api/configuracao/pessoas', corpo({ acao: 'papel', email, papel: p }));
    const papeis = (x: object) => chefe('/api/configuracao/papeis', corpo(x));
    await papeis({ acao: 'criar', nome: 'Estagiário', permissoes: ['ver'] });
    await papeis({ acao: 'base', papel: 'estagiario', base: 'designer' });
    await papeis({ acao: 'ponto', papel: 'estagiario', liga: false });
    expect((await papel(PRI, 'produtor')).status).toBe(200);
    expect((await papel(ANA, 'designer')).status).toBe(200);
    expect((await papel(RUI, 'editor')).status).toBe(200);
    expect((await papel(LIA, 'estagiario')).status).toBe(200);
    expect((await pri('/api/escala-da-arte/padrao', { method: 'PUT', body: JSON.stringify({ email: ANA, turno: 'noite', dias: [1, 2, 3, 4, 5] }) })).status).toBe(200);
    expect((await pri('/api/escala-da-arte/padrao', { method: 'PUT', body: JSON.stringify({ email: LIA, dias: [1, 3, 5] }) })).status).toBe(200);
  });

  it('o caminho: só os da API, exatamente assim', () => {
    expect(caminhoDaApiDaEscala('/api/publico/escala-da-arte')).toEqual({ oque: 'escala' });
    expect(caminhoDaApiDaEscala('/api/publico/escala-da-arte/excecoes')).toEqual({ oque: 'excecoes', id: null });
    expect(caminhoDaApiDaEscala('/api/publico/escala-da-arte/excecoes/abc-1')).toEqual({ oque: 'excecoes', id: 'abc-1' });
    expect(caminhoDaApiDaEscala('/api/publico/escala-da-arte/supervisao')).toEqual({ oque: 'supervisao' });
    expect(caminhoDaApiDaEscala('/api/publico/escala-da-arte/supervisao/trocas')).toEqual({ oque: 'trocas', id: null });
    expect(caminhoDaApiDaEscala('/api/publico/escala-da-arte/supervisao/trocas/t1')).toEqual({ oque: 'trocas', id: 't1' });
    for (const torto of ['/api/publico/escala-da-arte/', '/api/publico/escala-da-arte/excecoes/a/voltar', '/api/publico/escala-da-arte/padrao', '/api/publico//escala-da-arte', '/API/publico/escala-da-arte'])
      expect(caminhoDaApiDaEscala(torto), torto).toBeNull();
  });

  it('o token: o de leitura (das Produções) e o de escrita leem; só o de escrita escreve; o errado e nenhum, 401', async () => {
    const { api } = tela;
    expect((await api('', { token: LEITURA })).status).toBe(200);
    expect((await api('', { token: ESCRITA })).status).toBe(200);
    expect((await api('', { token: null })).status).toBe(401);
    expect((await api('', { token: 'token-errado' })).status).toBe(401);
    expect((await api('', { token: `${ESCRITA.slice(0, -1)}X` })).status).toBe(401);
    const folga = { email: ANA, tipo: 'folga', de: '2026-12-03' };
    // o token de leitura não escreve
    const leitura = await api('/excecoes', { ...corpo(folga), token: LEITURA });
    expect(leitura.status).toBe(401);
    expect((await leitura.json()).erro).toMatch(/escrita/);
    expect((await api('/excecoes', { ...corpo(folga), token: null })).status).toBe(401);
    expect((await api('/excecoes', { ...corpo(folga), token: 'token-errado' })).status).toBe(401);
    expect((await api('/supervisao', { method: 'PUT', body: JSON.stringify({ ordem: [ANA] }), token: LEITURA })).status).toBe(401);
    expect((await api('/supervisao/trocas/x', { method: 'DELETE', token: LEITURA })).status).toBe(401);
    // nada foi gravado
    expect((await (await api('?de=2026-11-30&ate=2026-12-06')).json()).excecoes).toEqual([]);
  });

  it('sem o token no Portainer: a parte dele fica desligada (404)', async () => {
    const soLeitura = await subir({ PRODUCOES_API_TOKEN: LEITURA });
    expect((await soLeitura.api('', { token: LEITURA })).status).toBe(200);
    expect((await soLeitura.api('/excecoes', { ...corpo({ email: ANA, tipo: 'folga', de: '2026-12-03' }), token: LEITURA })).status).toBe(404);
    const soEscrita = await subir({ ESCALA_DA_ARTE_API_TOKEN: ESCRITA });
    expect((await soEscrita.api('', { token: ESCRITA })).status).toBe(200);
    expect((await soEscrita.api('', { token: LEITURA })).status).toBe(401);
    const nenhum = await subir({ PRODUCOES_API_TOKEN: '  ', ESCALA_DA_ARTE_API_TOKEN: '  ' });
    expect((await nenhum.api('', { token: '  ' })).status).toBe(404);
    expect((await nenhum.api('/excecoes', { ...corpo({}), token: '  ' })).status).toBe(404);
  });

  it('passados os pedidos do minuto, 429 com o Retry-After (à parte da API das Produções)', async () => {
    const parada = await subir({ PRODUCOES_API_TOKEN: LEITURA, ESCALA_DA_ARTE_API_TOKEN: ESCRITA }, { parado: true });
    for (let i = 0; i < 30; i += 1) expect((await parada.api('')).status).toBe(200);
    const r = await parada.api('');
    expect(r.status).toBe(429);
    expect(r.headers.get('retry-after')).toBe('60');
    // as Produções contam à parte
    expect((await fetch(`${parada.base}/api/publico/producoes`, { headers: { authorization: `Bearer ${LEITURA}` } })).status).toBe(200);
  });

  it('o caminho torto é 404 e não chega às rotas com login, nem com o token e o cabeçalho do Access', async () => {
    const cru = (caminho: string, metodo = 'GET') =>
      new Promise<number>((ok, falhou) => {
        const r = request(tela.base + '/', { path: caminho, method: metodo, headers: { authorization: `Bearer ${ESCRITA}`, 'cf-access-authenticated-user-email': CHEFE } }, (resposta) => (resposta.resume(), ok(resposta.statusCode ?? 0)));
        r.on('error', falhou);
        r.end();
      });
    for (const caminho of ['/api/publico/escala-da-arte/%2e%2e/%2e%2e/eu', '/api/publico//escala-da-arte', '/API/publico/escala-da-arte', '/api/publico/escala-da-arte/', '/api/publico/escala-da-arte/padrao', '/api/publico/escala-da-arte/%2e%2e/%2e%2e/escala-da-arte/padrao'])
      expect(await cru(caminho), caminho).toBe(404);
    // o padrão não muda pela API; o desfazer da tela também não é dela
    expect(await cru('/api/publico/escala-da-arte/padrao', 'PUT')).toBe(404);
    expect(await cru('/api/publico/escala-da-arte/excecoes/x/voltar', 'POST')).toBe(404);
    // o método que não é do caminho
    expect(await cru('/api/publico/escala-da-arte', 'POST')).toBe(405);
    expect(await cru('/api/publico/escala-da-arte/supervisao', 'POST')).toBe(405);
  });

  it('a leitura: os padrões (com o bate ponto), as exceções e a supervisão do período', async () => {
    const { api } = tela;
    // uma exceção pela tela, para ler pela API
    expect((await pri('/api/escala-da-arte/excecoes', corpo({ email: ANA, tipo: 'plantao', de: '2026-12-05', turno: 'plantao-12h' }))).status).toBe(201);
    expect((await pri('/api/escala-da-arte/supervisao', { method: 'PUT', body: JSON.stringify({ ordem: [PRI, ANA], inicio: '2026-12-05' }) })).status).toBe(200);
    expect((await pri('/api/escala-da-arte/supervisao/trocas', corpo({ dia: '2026-12-08', email: PRI }))).status).toBe(201);
    const r = await api('?de=2026-12-01&ate=2026-12-13', { token: LEITURA });
    expect(r.status).toBe(200);
    const escala = await r.json();
    expect(escala.periodo).toEqual({ de: '2026-12-01', ate: '2026-12-13' });
    expect(escala.gerado_em).toMatch(/^2026-12-0\dT\d\d:\d\d:00-03:00$/);
    expect(escala.pessoas.map((p: { email: string; bate_ponto: boolean }) => [p.email, p.bate_ponto]).sort()).toEqual([
      [ANA, true],
      [LIA, false],
      // #394: o Produtor do design não bate ponto (a migração única)
      [PRI, false],
    ]);
    expect(escala.turnos.map((t: { id: string }) => t.id)).toEqual(['manha', 'noite']);
    expect(escala.turnos_de_plantao.map((t: { id: string }) => t.id)).toEqual(['plantao-8h', 'plantao-10h', 'plantao-12h']);
    expect(escala.padroes).toEqual([
      { email: ANA, turno: 'noite', dias: [1, 2, 3, 4, 5], bate_ponto: true },
      { email: LIA, turno: null, dias: [1, 3, 5], bate_ponto: false },
    ]);
    expect(escala.excecoes).toEqual([expect.objectContaining({ email: ANA, tipo: 'plantao', de: '2026-12-05', ate: '2026-12-05', turno: 'plantao-12h', horario: '12h às 21h', observacao: '' })]);
    expect(escala.excecoes[0].id).toEqual(expect.any(String));
    expect(escala.supervisao.rodizio).toEqual({ ordem: [PRI, ANA], inicio: '2026-12-05' });
    expect(escala.supervisao.trocas).toEqual([{ id: expect.any(String), dia: '2026-12-08', email: PRI }]);
    // quem supervisiona cada fim de semana e feriado do período
    expect(escala.supervisao.dias).toEqual([
      { dia: '2026-12-05', email: PRI, motivo: 'rodizio' },
      { dia: '2026-12-06', email: PRI, motivo: 'rodizio' },
      { dia: '2026-12-08', email: PRI, motivo: 'troca' },
      { dia: '2026-12-12', email: ANA, motivo: 'rodizio' },
      { dia: '2026-12-13', email: ANA, motivo: 'rodizio' },
    ]);
    // o período: como o da API das Produções (sem datas, a semana de hoje; até 31 dias)
    expect((await (await api('')).json()).periodo).toEqual({ de: '2026-11-30', ate: '2026-12-06' });
    expect((await api('?de=2026-12-01')).status).toBe(400);
    expect((await api('?de=2026-12-01&ate=2027-02-01')).status).toBe(400);
    // limpa para os próximos
    for (const x of escala.excecoes) await pri(`/api/escala-da-arte/excecoes/${x.id}`, { method: 'DELETE' });
    for (const t of escala.supervisao.trocas) await pri(`/api/escala-da-arte/supervisao/trocas/${t.id}`, { method: 'DELETE' });
  });

  it('a escrita das exceções: as mesmas regras da tela, a mesma resposta, e o histórico com a origem "API"', async () => {
    const { api, db } = tela;
    // os mesmos pedidos errados, a mesma recusa da tela
    const errados = [
      { email: ANA, tipo: 'dm', de: '2026-12-01' },
      { email: RUI, tipo: 'folga', de: '2026-12-01' },
      { email: ANA, tipo: 'troca', de: '2026-12-01', turno: 'tarde' },
      { email: ANA, tipo: 'plantao', de: '2026-12-06', horario: 'cedo' },
      { email: LIA, tipo: 'troca', de: '2026-12-01', turno: 'noite' },
      { email: ANA, tipo: 'ferias', de: '2026-12-10', ate: '2026-12-01' },
    ];
    for (const x of errados) {
      const [pelaTela, pelaApi] = [await pri('/api/escala-da-arte/excecoes', corpo(x)), await api('/excecoes', corpo(x))];
      expect(pelaApi.status, JSON.stringify(x)).toBe(pelaTela.status);
      expect(await pelaApi.json(), JSON.stringify(x)).toEqual(await pelaTela.json());
    }
    // criar: a troca e, no mesmo dia, a folga, que troca a de antes (como na tela)
    const troca = await api('/excecoes', corpo({ email: ANA, tipo: 'troca', de: '2026-12-01', turno: 'manha' }));
    expect(troca.status).toBe(201);
    const t = (await troca.json()).excecao;
    const folga = await api('/excecoes', corpo({ email: ANA.toUpperCase(), tipo: 'folga', de: '2026-12-01', observacao: 'consulta' }));
    expect(folga.status).toBe(201);
    const f = await folga.json();
    expect(f.excecao).toMatchObject({ email: ANA, tipo: 'folga', de: '2026-12-01', ate: '2026-12-01', turno: null, observacao: 'consulta' });
    expect(f.substituidas).toEqual([t.id]);
    // a origem fica na exceção (quem marcou) e no histórico da Configuração, com o quando
    expect(db.prepare('SELECT por FROM arte_excecoes WHERE id = ?').get(f.excecao.id).por).toBe(ORIGEM_DA_API);
    const historico = async () => (await (await chefe('/api/configuracao/historico')).json()).entradas as { quem: string; por: string; em: string; linhas: { oque: string; antes: string; depois: string }[] }[];
    const ultima = (await historico())[0];
    expect(ultima).toMatchObject({ por: 'API', quem: 'API', linhas: [{ oque: 'Escala do design · Ana Lima', antes: '—', depois: 'folga 1/12' }] });
    expect(ultima.em).toEqual(expect.any(String));
    // mudar: a exceção vira outra (com o mesmo pedido da tela); a de antes sai
    const naoExiste = await api('/excecoes/nao-existe', { method: 'PUT', body: JSON.stringify({ tipo: 'folga', de: '2026-12-02' }) });
    expect(naoExiste.status).toBe(404);
    const recusada = await api(`/excecoes/${f.excecao.id}`, { method: 'PUT', body: JSON.stringify({ tipo: 'troca', de: '2026-12-02', turno: 'tarde' }) });
    expect(recusada.status).toBe(400);
    expect((await recusada.json()).erro).toBe('Esse turno não é um dos turnos da arte.');
    const mudou = await api(`/excecoes/${f.excecao.id}`, { method: 'PUT', body: JSON.stringify({ tipo: 'plantao', de: '2026-12-05', horario: '9 as 18' }) });
    expect(mudou.status).toBe(200);
    const m = await mudou.json();
    expect(m.excecao).toMatchObject({ email: ANA, tipo: 'plantao', de: '2026-12-05', turno: null, horario: '9h às 18h' });
    expect(m.excecao.id).not.toBe(f.excecao.id);
    expect(m.antes).toMatchObject({ id: f.excecao.id, tipo: 'folga' });
    // #389: o plantão marcado pela API confirma o plantão do fim de semana (a linha logo depois da mudança)
    expect((await historico())[1]).toMatchObject({ quem: 'API', linhas: [{ oque: 'Escala do design · Ana Lima', antes: 'folga 1/12', depois: 'plantão (9h às 18h) 5/12' }] });
    expect((await historico())[0]).toMatchObject({ quem: 'API', linhas: [{ oque: 'Escala do design · Supervisão do plantão', antes: '—', depois: 'plantão de 5 e 6/12 confirmado' }] });
    const semana = async () => (await (await api('?de=2026-11-30&ate=2026-12-06')).json()).excecoes as { id: string; tipo: string }[];
    expect((await semana()).map((x) => x.tipo)).toEqual(['plantao']);
    // a apagada não se muda
    expect((await api(`/excecoes/${f.excecao.id}`, { method: 'PUT', body: JSON.stringify({ tipo: 'folga', de: '2026-12-02' }) })).status).toBe(404);
    // apagar
    expect((await api(`/excecoes/${m.excecao.id}`, { method: 'DELETE' })).status).toBe(200);
    expect(await semana()).toEqual([]);
    expect((await historico())[0]).toMatchObject({ quem: 'API', linhas: [{ antes: 'plantão (9h às 18h) 5/12', depois: '—' }] });
    expect((await api('/excecoes/nao-existe', { method: 'DELETE' })).status).toBe(404);
    expect((await api('/excecoes', { method: 'GET' })).status).toBe(405);
  });

  it('a escrita da supervisão: o rodízio (a ordem e o início) e as exceções por fim de semana ou feriado, como na tela', async () => {
    const { api, db } = tela;
    const sup = (x: object) => api('/supervisao', { method: 'PUT', body: JSON.stringify(x) });
    // só quem é da arte, como na tela
    for (const x of [{ ordem: [RUI], inicio: '2026-12-05' }, { ordem: [ANA], inicio: 'sábado' }]) {
      const [pelaTela, pelaApi] = [await pri('/api/escala-da-arte/supervisao', { method: 'PUT', body: JSON.stringify(x) }), await sup(x)];
      expect(pelaApi.status).toBe(400);
      expect(await pelaApi.json()).toEqual(await pelaTela.json());
    }
    const r = await sup({ ordem: [ANA, PRI], inicio: '2026-12-12' });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ rodizio: { ordem: [ANA, PRI], inicio: '2026-12-12' }, antes: { ordem: [PRI, ANA], inicio: '2026-12-05' } });
    const historico = async () => (await (await chefe('/api/configuracao/historico')).json()).entradas[0];
    expect(await historico()).toMatchObject({ quem: 'API', linhas: [{ oque: 'Escala do design · Supervisão do plantão', antes: 'Pri Produtora, Ana Lima, a partir de 5/12', depois: 'Ana Lima, Pri Produtora, a partir de 12/12' }] });
    // as exceções: só quem está marcado; o domingo vira o sábado; o feriado
    const trocar = (x: object) => api('/supervisao/trocas', corpo(x));
    expect((await trocar({ dia: '2026-12-13', email: RUI })).status).toBe(400);
    const t = await trocar({ dia: '2026-12-13', email: PRI });
    expect(t.status).toBe(201);
    const { troca } = await t.json();
    expect(troca).toMatchObject({ dia: '2026-12-12', email: PRI });
    expect(db.prepare('SELECT por FROM arte_supervisao_trocas WHERE id = ?').get(troca.id).por).toBe('API');
    // #389: a troca pela API confirma o plantão daquele fim de semana (a linha logo depois da troca)
    const [confirmou, trocou] = (await (await chefe('/api/configuracao/historico')).json()).entradas;
    expect(trocou).toMatchObject({ quem: 'API', linhas: [{ antes: '—', depois: 'Pri Produtora em 12/12' }] });
    expect(confirmou).toMatchObject({ quem: 'API', linhas: [{ antes: '—', depois: 'plantão de 12 e 13/12 confirmado' }] });
    expect((await trocar({ dia: '2026-12-25', email: ANA })).status).toBe(201);
    const lida = (await (await api('?de=2026-12-07&ate=2026-12-27')).json()).supervisao;
    expect(lida.dias.filter((d: { motivo: string }) => d.motivo === 'troca')).toEqual([
      { dia: '2026-12-12', email: PRI, motivo: 'troca' },
      { dia: '2026-12-13', email: PRI, motivo: 'troca' },
      { dia: '2026-12-25', email: ANA, motivo: 'troca' },
    ]);
    // tirar a exceção: o rodízio volta
    expect((await api(`/supervisao/trocas/${troca.id}`, { method: 'DELETE' })).status).toBe(200);
    expect(await historico()).toMatchObject({ quem: 'API', linhas: [{ antes: 'Pri Produtora em 12/12', depois: '—' }] });
    expect((await api(`/supervisao/trocas/${troca.id}/voltar`, { method: 'POST' })).status).toBe(404);
    expect((await api('/supervisao/trocas/nao-existe', { method: 'DELETE' })).status).toBe(404);
    const depois = (await (await api('?de=2026-12-12&ate=2026-12-13')).json()).supervisao.dias;
    expect(depois).toEqual([
      { dia: '2026-12-12', email: ANA, motivo: 'rodizio' },
      { dia: '2026-12-13', email: ANA, motivo: 'rodizio' },
    ]);
  });

  it('o ESCALA_DA_ARTE_API_TOKEN é um segredo (fica no Portainer) e o compose o passa', () => {
    expect(FICAM_NO_PORTAINER.has('ESCALA_DA_ARTE_API_TOKEN')).toBe(true);
    const raiz = join(__dirname, '..');
    expect(readFileSync(join(raiz, 'docker-compose.yml'), 'utf8')).toMatch(/- ESCALA_DA_ARTE_API_TOKEN=\$\{ESCALA_DA_ARTE_API_TOKEN:-\}/);
    expect(readFileSync(join(raiz, 'stack.env.exemplo'), 'utf8')).toMatch(/^ESCALA_DA_ARTE_API_TOKEN=$/m);
    const readme = readFileSync(join(raiz, 'README.md'), 'utf8');
    expect(readme).toMatch(/## A API da escala da arte/);
    expect(readme).toMatch(/ESCALA_DA_ARTE_API_TOKEN/);
  });
});
