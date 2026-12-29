// @vitest-environment node
/* O Produtor só mexe nas claquetes da praça dele (#212), pela API: a Pri é Produtora do SP e a Bia, de todas. A praça
   da claquete é a das Produções que casam com ela: a Pri escolhe, move, devolve, tira e escreve a info só nas do SP (a
   de duas praças é dela também); a do RJ e a sem praça são recusadas, e o dia não muda. A distribuição automática da
   Pri só leva as dela; as outras ficam na lista. Ela continua publicando o dia, mexendo na escala da posição que tem
   claquete de outra praça. Nomes, e-mails e claquetes fictícios; 27/11/2026 é uma sexta. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
import { porProducoes } from './fixtures/producoes-falsas';

const SEXTA = '2026-11-27';
const CHEFE = 'chefe@empresa.com';
const BIA = 'bia.coord@empresa.com';
const PRI = 'pri.sp@empresa.com';
const ENV = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
const ENV_CADASTROS = { ...ENV, TEABLE_REDATORES: 'tblRed', TEABLE_KEY_REDATORES: 'tblKeyRed', TEABLE_EDITORES: 'tblEdi', TEABLE_KEY_EDITORES: 'tblKeyEdi' };
const CADASTROS: Record<string, { id: string; fields: Record<string, unknown> }[]> = {
  tblRed: [],
  tblKeyRed: [],
  tblEdi: [
    { id: 'recE1', fields: { editor: 'Rui Teixeira' } },
    { id: 'recE2', fields: { editor: 'Elis Furtado' } },
  ],
  tblKeyEdi: [],
};
async function buscarOsCadastros(url: string, init: RequestInit = {}) {
  if ((init.method ?? 'GET') !== 'GET') throw new Error(`montar a pauta não escreve no Teable: ${init.method} ${url}`);
  const [, tabela] = /\/api\/table\/(\w+)\/record/.exec(new URL(url).pathname)!;
  return { ok: true, status: 200, json: async () => ({ records: CADASTROS[tabela] }), text: async () => '' };
}

type Demanda = { id: string; texto: string };
type Posicao = { id: string; turno: string; editor: string; horario: string; demandas: Demanda[]; avisos?: Demanda[] };
type Dia = { posicoes: Posicao[]; paraDistribuir: Demanda[]; pracasDasClaquetes?: Record<string, string[]>; distribuidas?: { id: string; texto: string }[]; estado: string };

const RJ = 'Noite de Gala 27/11';
const SP = 'Mundo Animal 30/11 SP';
const DUAS = 'Terra Viva 29/11';
const SEM = 'Corujão 28/11';

describe('o Produtor só mexe nas claquetes da praça dele (#212)', () => {
  let servidor: Server;
  let base = '';
  let app: { fechar: () => Promise<void>; tabelasProntas: Promise<void> };
  const como = (email: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const chefe = como(CHEFE);
  const bia = como(BIA);
  const pri = como(PRI);
  const post = (quem: ReturnType<typeof como>, acao: string, corpo: unknown = {}) => quem(`/api/montar-pauta/${acao}?dia=${SEXTA}`, { method: 'POST', body: JSON.stringify(corpo) });
  const ler = async (quem = bia): Promise<Dia> => (await quem(`/api/montar-pauta?dia=${SEXTA}`)).json();
  const gravar = (quem: ReturnType<typeof como>, posicoes: Posicao[]) => quem(`/api/montar-pauta?dia=${SEXTA}`, { method: 'PUT', body: JSON.stringify({ posicoes }) });
  const daClaquete = (d: Dia, texto: string) => d.posicoes.flatMap((p) => p.demandas).find((x) => x.texto === texto)!;
  /** O dia como a Bia o deixa no começo de cada teste: o Rui com a do RJ (e a info dela) e a do SP; a lista vazia. */
  const comecar = async () => {
    const r = await gravar(bia, [
      {
        id: 'pos-1',
        turno: 'manha',
        editor: 'Rui Teixeira',
        horario: '6h às 15h',
        demandas: [
          { id: 'd-rj', texto: RJ },
          { id: 'd-rj-info', texto: 'OBS: com o áudio novo' },
          { id: 'd-sp', texto: SP },
        ],
      },
      { id: 'pos-2', turno: 'tarde', editor: 'Elis Furtado', horario: '14h às 22h', demandas: [] },
    ]);
    expect(r.status).toBe(200);
    for (const d of (await ler()).paraDistribuir) await bia(`/api/montar-pauta/para-distribuir/tirar?dia=${SEXTA}`, { method: 'POST', body: JSON.stringify({ id: d.id }) });
  };

  beforeAll(async () => {
    const teable = teableFalso({ EDICAO_producao: 'pauta_pg' }, { registros: { EDICAO_producao: [] } });
    const db = abrirBanco(':memory:');
    app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: criarCadastros(ENV_CADASTROS, { buscar: buscarOsCadastros }) });
    await app.tabelasProntas;
    porProducoes(db, [RJ], { perto: SEXTA, praca: 'RJ' });
    porProducoes(db, [SP], { perto: SEXTA, praca: 'SP' });
    porProducoes(db, [DUAS], { perto: SEXTA, praca: 'SP' });
    porProducoes(db, [DUAS], { perto: SEXTA, praca: 'RJ' });
    porProducoes(db, [SEM], { perto: SEXTA });
    servidor = createServer(app as never);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    const pessoas = (corpo: unknown) => chefe('/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify(corpo) });
    expect((await pessoas({ acao: 'adicionar', email: BIA, nome: 'Bia Coord', papel: 'produtor-edicao' })).status).toBe(200);
    expect((await pessoas({ acao: 'adicionar', email: PRI, nome: 'Pri Produtora', papel: 'produtor-edicao', pracas: ['SP'] })).status).toBe(200);
    expect(await (await pri('/api/eu')).json()).toMatchObject({ papel: { id: 'produtor-edicao' }, minhasPracas: ['SP'] });
  });
  afterAll(async () => {
    await app.fechar();
    servidor.close();
  });

  it('escolher: só as claquetes da praça dela (também a que o RJ também tem); a do RJ e a sem praça são recusadas', async () => {
    await comecar();
    // vê todas as claquetes das Produções, com as praças de cada uma: ver nunca se limita
    const lista = await (await pri(`/api/montar-pauta/claquetes?dia=${SEXTA}`)).json();
    expect(lista.claquetes.map((c: { claquete: string; pracas: string[] }) => [c.claquete, c.pracas])).toEqual(expect.arrayContaining([[`${DUAS} SP`, ['SP']], [`RIO ${DUAS}`, ['RJ']], [SEM, []]]));
    const rj = await post(pri, 'escolher', { claquete: 'Noite de Gala 27/11 (DP)' });
    expect(rj.status).toBe(403);
    expect((await rj.json()).erro).toBe('A claquete Noite de Gala 27/11 (DP) é do Rio: só para quem é de SP.');
    const sem = await post(pri, 'escolher', { claquete: SEM, posicao: 'pos-2' });
    expect(sem.status).toBe(403);
    expect((await sem.json()).erro).toBe(`A claquete ${SEM} não tem praça: só para quem é de todas as praças.`);
    expect((await ler()).posicoes[1].demandas).toEqual([]);
    // a do SP sai do dia, para poder ser escolhida de novo (a que já está no dia não entra outra vez)
    expect((await post(bia, 'devolver', { demanda: 'd-sp' })).status).toBe(200);
    expect((await post(bia, 'para-distribuir/tirar', { id: 'd-sp' })).status).toBe(200);
    expect((await post(pri, 'escolher', { claquete: `${DUAS} SP`, posicao: 'pos-2' })).status).toBe(200);
    expect((await post(pri, 'escolher', { claquete: 'Mundo Animal 30/11 SP (P)' })).status).toBe(200);
    // e a Bia, de todas as praças, põe a sem praça
    expect((await post(bia, 'escolher', { claquete: SEM })).status).toBe(200);
    expect((await ler()).paraDistribuir.map((d) => d.texto)).toEqual(['Mundo Animal 30/11 SP (P)', SEM]);
  });

  it('mover, devolver e levar: a do RJ e a sem praça não saem do lugar; a do SP vai', async () => {
    await comecar();
    expect((await post(bia, 'escolher', { claquete: SEM })).status).toBe(200);
    const semNaLista = (await ler()).paraDistribuir[0].id;
    const mover = await post(pri, 'mover', { demanda: 'd-rj', posicao: 'pos-2' });
    expect(mover.status).toBe(403);
    expect((await mover.json()).erro).toMatch(/^A claquete RIO Noite de Gala 27\/11 é do Rio: só para quem é de SP\.$/);
    expect((await post(pri, 'devolver', { demanda: 'd-rj' })).status).toBe(403);
    expect((await post(pri, 'levar', { id: semNaLista, posicao: 'pos-2' })).status).toBe(403);
    expect((await post(pri, 'para-distribuir/tirar', { id: semNaLista })).status).toBe(403);
    // soltar a do SP entre a do RJ e a info dela levaria a info para a do SP: também é mexer na do RJ
    expect((await post(pri, 'mover', { demanda: 'd-sp', posicao: 'pos-1', antesDe: 'd-rj-info' })).status).toBe(403);
    let d = await ler();
    expect(d.posicoes[0].demandas.map((x) => x.id)).toEqual(['d-rj', 'd-rj-info', 'd-sp']);
    expect(d.paraDistribuir.map((x) => x.texto)).toEqual([SEM]);
    // a do SP vai para a Elis e volta para a lista
    expect((await post(pri, 'mover', { demanda: 'd-sp', posicao: 'pos-2' })).status).toBe(200);
    expect((await post(pri, 'devolver', { demanda: 'd-sp' })).status).toBe(200);
    d = await ler();
    expect(d.posicoes.map((p) => p.demandas.map((x) => x.id))).toEqual([['d-rj', 'd-rj-info'], []]);
    expect(d.paraDistribuir.map((x) => x.texto)).toEqual([SEM, SP]);
  });

  it('o rascunho inteiro (PUT): tirar, mover e escrever a info da do RJ são recusados; a escala da posição, não', async () => {
    await comecar();
    const dia = await ler();
    const [p1, p2] = dia.posicoes;
    const comDemandas = (p: Posicao, demandas: Demanda[]) => ({ ...p, demandas });
    const semARJ = await gravar(pri, [comDemandas(p1, p1.demandas.filter((x) => !x.id.startsWith('d-rj'))), p2]);
    expect(semARJ.status).toBe(403);
    expect((await semARJ.json()).erro).toBe('A claquete RIO Noite de Gala 27/11 é do Rio: só para quem é de SP.');
    const infoMudada = p1.demandas.map((x) => (x.id === 'd-rj-info' ? { ...x, texto: 'OBS: outra coisa' } : x));
    expect((await gravar(pri, [comDemandas(p1, infoMudada), p2])).status).toBe(403);
    expect((await gravar(pri, [comDemandas(p1, [...p1.demandas.slice(0, 1), ...p1.demandas.slice(2)]), comDemandas(p2, p1.demandas.slice(1, 2))])).status).toBe(403);
    // tirar a posição inteira levaria a do RJ junto
    expect((await gravar(pri, [p2])).status).toBe(403);
    expect((await ler()).posicoes).toEqual(dia.posicoes);
    // a info da do SP e o horário da posição que tem a do RJ são dela
    const r = await gravar(pri, [{ ...comDemandas(p1, [...p1.demandas, { id: 'd-sp-info', texto: 'OBS: versão curta' }]), horario: '7h às 15h' }, p2]);
    expect(r.status).toBe(200);
    const depois: Dia = await r.json();
    expect(depois.posicoes[0]).toMatchObject({ horario: '7h às 15h' });
    expect(depois.posicoes[0].demandas.map((x) => x.id)).toEqual(['d-rj', 'd-rj-info', 'd-sp', 'd-sp-info']);
    // quem tem todas as praças mexe em tudo
    expect((await gravar(bia, [comDemandas(p1, p1.demandas.filter((x) => !x.id.startsWith('d-rj'))), p2])).status).toBe(200);
  });

  it('as praças de cada claquete vão para a tela de quem não tem todas', async () => {
    await comecar();
    expect((await ler(bia)).pracasDasClaquetes).toBeUndefined();
    expect((await ler(pri)).pracasDasClaquetes).toEqual({ [`RIO ${RJ}`]: ['RJ'], [SP]: ['SP'] });
    const daRJ = daClaquete(await ler(pri), `RIO ${RJ}`);
    expect(daRJ.id).toBe('d-rj');
  });

  it('distribuir: a Pri só leva as dela; as outras ficam na lista; com nenhuma dela, recusa', async () => {
    await comecar();
    expect((await post(bia, 'escolher', { claquete: SEM })).status).toBe(200);
    const so = await post(pri, 'distribuir');
    expect(so.status).toBe(403);
    expect((await so.json()).erro).toMatch(/Nenhuma claquete de "Para distribuir" é da sua praça/);
    expect((await post(pri, 'escolher', { claquete: `${DUAS} SP` })).status).toBe(200);
    const r = await post(pri, 'distribuir');
    expect(r.status).toBe(200);
    const d: Dia = await r.json();
    expect(d.distribuidas?.map((x) => x.texto)).toEqual([`${DUAS} SP`]);
    expect(d.paraDistribuir.map((x) => x.texto)).toEqual([SEM]);
    // desfazer a dela, sim; a do RJ (que não veio da distribuição dela), não
    expect((await post(pri, 'desfazer-distribuicao', { itens: [{ id: 'd-rj', deQuem: '' }] })).status).toBe(403);
    expect((await post(pri, 'desfazer-distribuicao', { itens: d.distribuidas!.map((x) => ({ id: x.id, deQuem: '' })) })).status).toBe(200);
  });

  it('publicar: quem tem a pauta em alguma praça publica o dia, com as claquetes de todas', async () => {
    await comecar();
    const r = await post(pri, 'publicar');
    expect(r.status).toBe(200);
    expect(((await r.json()) as Dia).estado).toBe('publicado');
  });
});
