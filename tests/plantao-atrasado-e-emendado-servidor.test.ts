// @vitest-environment node
/* O cartão do plantão (#396), no servidor, com o relógio controlado e o Teams falso:
   - a confirmação que chega depois da janela da véspera: o card sai na hora em que confirmam, desde que antes de o
     plantão começar (o primeiro dia); confirmado já no primeiro dia, não sai mais;
   - os dias de plantão seguidos (o Natal, na sexta, colado no fim de semana) vão num card só, na véspera do primeiro
     dia, e só com todas as partes confirmadas.
   Nada vai ao Teams de verdade: o endereço é fictício, e os nomes e e-mails são inventados. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';

const ENV = { TEABLE_URL: 'http://teable:3000', TEABLE_TOKEN: 'um-token-so', CADASTRO_ADMINS: 'chefe@empresa.com' };
const CHEFE = 'chefe@empresa.com';
const PRI = 'pri.produtora@empresa.com';
const ANA = 'ana.lima@empresa.com';
const BIA = 'bia.souza@empresa.com';
const DO_PLANTAO = 'https://teams.falso.exemplo/fluxo/plantao?sig=ASSINATURAXPLANTAO';
const sp = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`);

function teamsFalso() {
  const cards: { url: string; card: { body: unknown[] } }[] = [];
  const buscar = async (url: string, init: RequestInit = {}) => {
    cards.push({ url, card: JSON.parse(JSON.parse(String(init.body)).card) });
    return { ok: true, status: 202, text: async () => '' };
  };
  return { cards, buscar };
}
const textos = (c: unknown): string[] => (Array.isArray(c) ? c.flatMap(textos) : c && typeof c === 'object' ? [...('text' in c ? [String((c as { text: unknown }).text)] : []), ...Object.entries(c).filter(([k]) => k !== 'text').flatMap(([, v]) => textos(v))] : []);

describe('o cartão do plantão atrasado e emendado (#396)', () => {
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
  const post = (quem: ReturnType<typeof como>, caminho: string, corpo: object) => quem(caminho, { method: 'POST', body: JSON.stringify(corpo) });
  const confirmar = (dia: string) => post(pri, '/api/escala-da-arte/supervisao/confirmacoes', { dia });
  const as = async (dia: string, hora: string) => {
    agora = sp(dia, hora);
    await app.conferirOPlantao();
  };
  const cartaoDoPlantao = async () => (await (await pri('/api/configuracao/teams')).json()).cartoes.find((c: { cartao: string }) => c.cartao === 'plantao');
  const historico = (): string[] => db.prepare('SELECT por, linhas FROM configuracao_historico ORDER BY id').all().filter((l: { por: string }) => l.por === 'Sistema').map((l: { linhas: string }) => JSON.parse(l.linhas)[0].depois);

  beforeAll(async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const buscar = async () => ({ ok: true, status: 200, json: async () => ({ records: [] }), text: async () => '' });
    app = criarApp({ db, env: { PROMEIRO_URL: 'https://promeiro.exemplo.com/' }, relogio: () => agora, buscarNoTeams: teams.buscar, agendar: () => ({ unref() {} }), cadastros: criarCadastros(ENV, { buscar }) });
    servidor = createServer(app as never);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    for (const e of [PRI, ANA, BIA]) await como(e)('/api/eu');
    const papel = (email: string, p: string) => post(chefe, '/api/configuracao/pessoas', { acao: 'papel', email, papel: p });
    expect((await papel(PRI, 'produtor')).status).toBe(200);
    expect((await papel(ANA, 'designer')).status).toBe(200);
    expect((await papel(BIA, 'designer')).status).toBe(200);
    // a Ana e a Bia no rodízio dos fins de semana (o de 26 e 27/12 é da Ana); a Bia, também no Natal (sexta 25/12)
    expect((await pri('/api/escala-da-arte/supervisao', { method: 'PUT', body: JSON.stringify({ ordem: [ANA, BIA], inicio: '2026-11-01' }) })).status).toBe(200);
    expect((await post(pri, '/api/escala-da-arte/supervisao/trocas', { dia: '2026-12-25', email: BIA })).status).toBe(201);
    expect((await pri('/api/configuracao/teams', { method: 'PUT', body: JSON.stringify({ cartao: 'plantao', endereco: DO_PLANTAO }) })).status).toBe(200);
    for (const [email, de] of [[ANA, '2026-12-05'], [BIA, '2026-12-12'], [BIA, '2026-12-25'], [ANA, '2026-12-26'], [BIA, '2026-12-27']])
      expect((await post(pri, '/api/escala-da-arte/excecoes', { email, tipo: 'plantao', de, turno: 'plantao-8h' })).status).toBe(201);
  });
  afterAll(async () => {
    await app.fechar();
    servidor.close();
    vi.restoreAllMocks();
  });

  it('confirmado depois da janela, ainda na véspera: o card sai na hora em que confirmam', async () => {
    await as('2026-12-04', '14:00');
    expect(teams.cards).toHaveLength(0);
    expect((await cartaoDoPlantao()).aviso).toBe('o card do plantão de 5 e 6/12 não saiu: falta confirmar o plantão');
    // a janela (meia hora) passou: sem confirmação, nada
    await as('2026-12-04', '18:00');
    expect(teams.cards).toHaveLength(0);
    agora = sp('2026-12-04', '21:40');
    expect((await confirmar('2026-12-05')).status).toBe(201);
    await as('2026-12-04', '21:40');
    expect(teams.cards).toHaveLength(1);
    expect(textos(teams.cards[0].card)[1]).toBe('PLANTÃO - 5 E 6/12');
    const c = await cartaoDoPlantao();
    expect(c.aviso).toBeNull();
    expect(c.ultimo).toMatchObject({ plantao: '2026-12-05', tipo: 'plantao', estado: 'enviado' });
    // uma vez só
    await as('2026-12-04', '23:00');
    expect(teams.cards).toHaveLength(1);
    expect(historico().slice(-1)).toEqual(['plantão de 5 e 6/12: enviado']);
  });

  it('confirmado só no primeiro dia do plantão: o card não sai mais', async () => {
    await as('2026-12-11', '14:00');
    expect(teams.cards).toHaveLength(1);
    agora = sp('2026-12-12', '07:00');
    expect((await confirmar('2026-12-12')).status).toBe(201);
    await as('2026-12-12', '07:00');
    await as('2026-12-12', '09:00');
    expect(teams.cards).toHaveLength(1);
  });

  it('o Natal colado no fim de semana: um card só, na véspera do Natal, depois de confirmadas as duas partes', async () => {
    agora = sp('2026-12-23', '10:00');
    expect((await confirmar('2026-12-25')).status).toBe(201);
    // só o Natal confirmado: o card de 25 a 27/12 ainda não sai
    await as('2026-12-24', '14:00');
    expect(teams.cards).toHaveLength(1);
    expect((await cartaoDoPlantao()).aviso).toBe('o card do plantão de 25 a 27/12 não saiu: falta confirmar o plantão');
    agora = sp('2026-12-24', '14:10');
    expect((await confirmar('2026-12-26')).status).toBe(201);
    await as('2026-12-24', '14:10');
    expect(teams.cards).toHaveLength(2);
    const t = textos(teams.cards[1].card);
    expect(t.slice(0, 3)).toEqual(['🗓️', 'PLANTÃO - 25 A 27/12', expect.stringMatching(/^Supervisão: .+ \(25\/12\) · .+ \(26 e 27\/12\)$/)]);
    expect(t.filter((x) => /^(SEXTA|SÁBADO|DOMINGO) /.test(x))).toEqual(['SEXTA 25/12', 'SÁBADO 26/12', 'DOMINGO 27/12']);
    // a véspera do fim de semana (sexta, o Natal) não manda outro card
    await as('2026-12-25', '14:00');
    expect(teams.cards).toHaveLength(2);
    expect((await cartaoDoPlantao()).ultimo).toMatchObject({ plantao: '2026-12-25', quando: '25 a 27/12', estado: 'enviado' });
  });

  it('a mudança no fim de semana do plantão emendado gera o "Plantão atualizado" do plantão inteiro', async () => {
    agora = sp('2026-12-25', '16:00');
    expect((await post(pri, '/api/escala-da-arte/excecoes', { email: BIA, tipo: 'plantao', de: '2026-12-27', turno: 'plantao-12h' })).status).toBe(201);
    await as('2026-12-25', '16:00');
    await as('2026-12-25', '16:03');
    expect(teams.cards).toHaveLength(3);
    const t = textos(teams.cards[2].card);
    expect(t[1]).toBe('PLANTÃO ATUALIZADO - 25 A 27/12');
    expect(t.find((x) => x.startsWith('Domingo 27/12:'))).toMatch(/De 8h às 17h → De 12h às 21h$/);
  });
});
