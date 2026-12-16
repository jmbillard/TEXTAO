// @vitest-environment node
/* O cartão do plantão da arte no Teams (#389), no servidor, com o relógio controlado e o Teams falso: o plantão fica
   confirmado pela escrita da API da escala (#385) ou pelo "Confirmar plantão" da tela; na véspera, às 14h (a hora muda
   na Configuração › Teams), o card sai com o supervisor e os horários; sem confirmação, não sai e o Sistema avisa; a
   mudança depois do envio gera o "Plantão atualizado". Cada envio (ou falha) vai ao Histórico. Nada vai ao Teams de
   verdade: o endereço é fictício, e os nomes e e-mails são inventados. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';

const ENV = { TEABLE_URL: 'http://teable:3000', TEABLE_TOKEN: 'um-token-so', CADASTRO_ADMINS: 'chefe@empresa.com' };
const ESCRITA = 'token-de-escrita-da-escala';
const CHEFE = 'chefe@empresa.com';
const PRI = 'pri.produtora@empresa.com';
const ANA = 'ana.lima@empresa.com';
const BIA = 'bia.souza@empresa.com';
const DO_PLANTAO = 'https://teams.falso.exemplo/fluxo/plantao?sig=ASSINATURAXPLANTAO';
const sp = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`);

/** O Teams falso: guarda os cards que chegaram e responde 202 (ou o status pedido). */
function teamsFalso() {
  const cards: { url: string; card: { body: unknown[]; actions?: unknown[] } }[] = [];
  let resposta = 202;
  const buscar = async (url: string, init: RequestInit = {}) => {
    cards.push({ url, card: JSON.parse(JSON.parse(String(init.body)).card) });
    return { ok: resposta < 300, status: resposta, text: async () => '' };
  };
  return { cards, buscar, responder: (r: number) => (resposta = r) };
}
/** Os textos do card, na ordem. */
const textos = (c: unknown): string[] => (Array.isArray(c) ? c.flatMap(textos) : c && typeof c === 'object' ? [...('text' in c ? [String((c as { text: unknown }).text)] : []), ...Object.entries(c).filter(([k]) => k !== 'text').flatMap(([, v]) => textos(v))] : []);

describe('o cartão do plantão da arte no Teams (#389)', () => {
  const teams = teamsFalso();
  const db = abrirBanco(':memory:');
  let agora = sp('2026-12-02', '10:00');
  let servidor: Server;
  let base = '';
  let app: { fechar: () => Promise<void>; conferirOPlantao: () => Promise<unknown> };
  const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
    fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const pri = como(PRI);
  const chefe = como(CHEFE);
  const ana = como(ANA);
  const api = (caminho: string, corpo: object) => fetch(`${base}/api/publico/escala-da-arte${caminho}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${ESCRITA}` }, body: JSON.stringify(corpo) });
  const post = (quem: ReturnType<typeof como>, caminho: string, corpo: object) => quem(caminho, { method: 'POST', body: JSON.stringify(corpo) });
  /** Anda o relógio até a hora e confere (o agendador do servidor, de 30 em 30 segundos). */
  const as = async (dia: string, hora: string) => {
    agora = sp(dia, hora);
    await app.conferirOPlantao();
  };
  const cartaoDoPlantao = async () => (await (await pri('/api/configuracao/teams')).json()).cartoes.find((c: { cartao: string }) => c.cartao === 'plantao');
  const historico = (): { por: string; depois: string }[] => db.prepare('SELECT por, linhas FROM configuracao_historico ORDER BY id').all().filter((l: { por: string }) => l.por === 'Sistema').map((l: { por: string; linhas: string }) => ({ por: l.por, depois: JSON.parse(l.linhas)[0].depois }));

  beforeAll(async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const buscar = async () => ({ ok: true, status: 200, json: async () => ({ records: [] }), text: async () => '' });
    app = criarApp({ db, env: { ESCALA_DA_ARTE_API_TOKEN: ESCRITA, PROMEIRO_URL: 'https://promeiro.exemplo.com/' }, relogio: () => agora, buscarNoTeams: teams.buscar, agendar: () => ({ unref() {} }), cadastros: criarCadastros(ENV, { buscar }) });
    servidor = createServer(app as never);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    for (const e of [PRI, ANA, BIA]) await como(e)('/api/eu');
    const papel = (email: string, p: string) => post(chefe, '/api/configuracao/pessoas', { acao: 'papel', email, papel: p });
    expect((await papel(PRI, 'produtor')).status).toBe(200);
    expect((await papel(ANA, 'designer')).status).toBe(200);
    expect((await papel(BIA, 'designer')).status).toBe(200);
    // a Ana supervisiona todos os fins de semana; o endereço do cartão do plantão, pela tela
    expect((await pri('/api/escala-da-arte/supervisao', { method: 'PUT', body: JSON.stringify({ ordem: [ANA], inicio: '2026-11-01' }) })).status).toBe(200);
    expect((await pri('/api/configuracao/teams', { method: 'PUT', body: JSON.stringify({ cartao: 'plantao', endereco: DO_PLANTAO }) })).status).toBe(200);
    // o plantão de 5 e 6/12: a Ana no Plantão 8h do sábado, a Bia das 12h às 21h, à mão, no domingo
    expect((await post(pri, '/api/escala-da-arte/excecoes', { email: ANA, tipo: 'plantao', de: '2026-12-05', turno: 'plantao-8h' })).status).toBe(201);
    expect((await post(pri, '/api/escala-da-arte/excecoes', { email: BIA, tipo: 'plantao', de: '2026-12-06', horario: '12h às 21h' })).status).toBe(201);
  });
  afterAll(async () => {
    await app.fechar();
    servidor.close();
    vi.restoreAllMocks();
  });

  it('a hora de fábrica é 14h da véspera; só quem tem a escala da arte (ou o administrador) muda', async () => {
    expect(await cartaoDoPlantao()).toMatchObject({ hora: '14:00', ultimo: null, aviso: null });
    const recusa = await ana('/api/configuracao/teams', { method: 'PUT', body: JSON.stringify({ cartao: 'plantao', hora: '15:00' }) });
    expect(recusa.status).toBe(403);
    expect((await pri('/api/configuracao/teams', { method: 'PUT', body: JSON.stringify({ cartao: 'plantao', hora: 'cedo' }) })).status).toBe(400);
    // a hora é só do cartão do plantão
    expect((await chefe('/api/configuracao/teams', { method: 'PUT', body: JSON.stringify({ cartao: 'pauta', hora: '15:00' }) })).status).toBe(400);
  });

  it('sem confirmação, às 14h da véspera o card não sai e o Sistema avisa (uma vez)', async () => {
    await as('2026-12-04', '13:59');
    expect(teams.cards).toHaveLength(0);
    await as('2026-12-04', '14:00');
    await as('2026-12-04', '14:01');
    expect(teams.cards).toHaveLength(0);
    expect((await cartaoDoPlantao()).aviso).toBe('o card do plantão de 5 e 6/12 não saiu: falta confirmar o plantão');
    expect(historico()).toEqual([{ por: 'Sistema', depois: 'plantão de 5 e 6/12: não saiu, falta confirmar o plantão' }]);
  });

  it('o "Confirmar plantão" da tela: só quem tem a escala da arte; a semana mostra quem confirmou; o card sai ainda na janela', async () => {
    expect((await post(ana, '/api/escala-da-arte/supervisao/confirmacoes', { dia: '2026-12-06' })).status).toBe(403);
    // um dia sem plantão (a sexta comum) não se confirma
    expect((await post(pri, '/api/escala-da-arte/supervisao/confirmacoes', { dia: '2026-12-04' })).status).toBe(400);
    const r = await post(pri, '/api/escala-da-arte/supervisao/confirmacoes', { dia: '2026-12-06' });
    expect(r.status).toBe(201);
    expect((await r.json()).confirmacao).toMatchObject({ chave: '2026-12-05', por: PRI });
    const semana = await (await ana('/api/escala-da-arte?semana=2026-12-01')).json();
    expect(semana.supervisao.confirmacoes).toEqual([expect.objectContaining({ chave: '2026-12-05', por: PRI, quem: expect.any(String) })]);
    await as('2026-12-04', '14:05');
    expect(teams.cards).toHaveLength(1);
    expect(teams.cards[0].url).toBe(DO_PLANTAO);
    expect(textos(teams.cards[0].card)).toEqual(['🗓️', 'PLANTÃO - 5 E 6/12', `Supervisão: ${semana.pessoas.find((p: { email: string }) => p.email === ANA).nome}`, 'SÁBADO 5/12', expect.stringMatching(/^De 8h às 17h – /), 'DOMINGO 6/12', expect.stringMatching(/^De 12h às 21h – /)]);
    expect(teams.cards[0].card).toMatchObject({ actions: [{ type: 'Action.OpenUrl', title: 'Abrir a sua semana', url: 'https://promeiro.exemplo.com/#/semana' }] });
    // uma vez só: a hora seguinte da janela não manda de novo
    await as('2026-12-04', '14:20');
    expect(teams.cards).toHaveLength(1);
    const c = await cartaoDoPlantao();
    expect(c.aviso).toBeNull();
    expect(c.ultimo).toMatchObject({ plantao: '2026-12-05', quando: '5 e 6/12', tipo: 'plantao', estado: 'enviado' });
    expect(historico().at(-1)).toEqual({ por: 'Sistema', depois: 'plantão de 5 e 6/12: enviado' });
  });

  it('a mudança depois do envio gera o "Plantão atualizado" com o que mudou, quando a escala para de mudar', async () => {
    agora = sp('2026-12-04', '16:00');
    expect((await post(pri, '/api/escala-da-arte/excecoes', { email: BIA, tipo: 'plantao', de: '2026-12-06', turno: 'plantao-8h' })).status).toBe(201);
    await as('2026-12-04', '16:00');
    await as('2026-12-04', '16:01');
    expect(teams.cards).toHaveLength(1);
    await as('2026-12-04', '16:03');
    expect(teams.cards).toHaveLength(2);
    const t = textos(teams.cards[1].card);
    expect(t[1]).toBe('PLANTÃO ATUALIZADO - 5 E 6/12');
    expect(t).toContain('O que mudou');
    expect(t.find((x) => x.startsWith('Domingo 6/12:'))).toMatch(/De 12h às 21h → De 8h às 17h$/);
    // nada mudou de novo: nada sai
    await as('2026-12-04', '16:30');
    expect(teams.cards).toHaveLength(2);
    expect(historico().at(-1)).toEqual({ por: 'Sistema', depois: 'plantão atualizado de 5 e 6/12: enviado' });
  });

  it('a escrita pela API confirma o plantão; a hora mudada vale; o Teams que recusa é tentado de novo e o Sistema avisa', async () => {
    agora = sp('2026-12-07', '10:00');
    const r = await api('/excecoes', { email: ANA, tipo: 'plantao', de: '2026-12-13', turno: 'plantao-12h' });
    expect(r.status).toBe(201);
    const semana = await (await ana('/api/escala-da-arte?semana=2026-12-07')).json();
    expect(semana.supervisao.confirmacoes).toEqual([expect.objectContaining({ chave: '2026-12-12', por: 'API', quem: 'API' })]);
    expect((await pri('/api/configuracao/teams', { method: 'PUT', body: JSON.stringify({ cartao: 'plantao', hora: '15h30' }) })).status).toBe(200);
    expect((await cartaoDoPlantao()).hora).toBe('15:30');
    await as('2026-12-11', '14:00');
    expect(teams.cards).toHaveLength(2);
    teams.responder(500);
    await as('2026-12-11', '15:30');
    expect(teams.cards).toHaveLength(3);
    expect((await cartaoDoPlantao()).aviso).toBe('o card do plantão de 12 e 13/12 não foi ao Teams (o Teams respondeu 500)');
    teams.responder(202);
    await as('2026-12-11', '15:31');
    expect(teams.cards).toHaveLength(4);
    expect((await cartaoDoPlantao()).aviso).toBeNull();
    expect(textos(teams.cards[3].card)).toContain('DOMINGO 13/12');
    expect(historico().slice(-2).map((h) => h.depois)).toEqual(['plantão de 12 e 13/12: não foi ao Teams (o Teams respondeu 500)', 'plantão de 12 e 13/12: enviado']);
  });

  it('pela API, a troca da supervisão num dia de semana (o feriado) confirma o feriado; a folga não confirma nada', async () => {
    expect((await api('/excecoes', { email: BIA, tipo: 'folga', de: '2026-12-26' })).status).toBe(201);
    expect((await api('/supervisao/trocas', { dia: '2026-12-25', email: ANA })).status).toBe(201);
    const semana = await (await ana('/api/escala-da-arte?semana=2026-12-21')).json();
    expect(semana.supervisao.confirmacoes.map((c: { chave: string }) => c.chave)).toEqual(['2026-12-25']);
  });

  it('o desfazer do "Confirmar plantão" tira a confirmação', async () => {
    expect((await post(pri, '/api/escala-da-arte/supervisao/confirmacoes', { dia: '2026-12-19' })).status).toBe(201);
    expect((await pri('/api/escala-da-arte/supervisao/confirmacoes/2026-12-19', { method: 'DELETE' })).status).toBe(200);
    const semana = await (await ana('/api/escala-da-arte?semana=2026-12-14')).json();
    expect(semana.supervisao.confirmacoes).toEqual([]);
    expect((await pri('/api/escala-da-arte/supervisao/confirmacoes/2026-12-19', { method: 'DELETE' })).status).toBe(404);
  });
});
