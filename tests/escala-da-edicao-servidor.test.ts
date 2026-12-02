// @vitest-environment node
/* A Escala da edição separada da pauta (#373), pela API. A Pia tem um papel só com a pauta: monta o que cada editor
   edita (as claquetes, as infos, os avisos, o recado), distribui e publica, mas não mexe nas posições (o editor, o
   turno, a ilha e o horário), nas ausências, no Repetir nem nos Turnos da edição: 403. O Edu tem um papel só com a
   Escala da edição: o contrário. Os dois entram no Montar e leem o dia. Os Turnos da arte passam para a escala da arte:
   o Produtor da edição (pauta e Escala da edição) não os salva; o Produtor do design salva. Nada vai ao Teable. Nomes,
   e-mails e claquetes fictícios; 27/11/2026 é uma sexta. */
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
const SABADO = '2026-11-28';
const CHEFE = 'chefe@empresa.com';
const PIA = 'pia.pauta@empresa.com';
const EDU = 'edu.escala@empresa.com';
const BIA = 'bia.coord@empresa.com';
const DUDA = 'duda.design@empresa.com';
const LIA = 'lia.edicao@empresa.com';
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
  if ((init.method ?? 'GET') !== 'GET') throw new Error(`a escala da edição não escreve no Teable: ${init.method} ${url}`);
  const [, tabela] = /\/api\/table\/(\w+)\/record/.exec(new URL(url).pathname)!;
  return { ok: true, status: 200, json: async () => ({ records: CADASTROS[tabela] }), text: async () => '' };
}

const CLAQUETE = 'Noite de Gala 27/11';
type Demanda = { id: string; texto: string };
type Posicao = { id: string; turno: string; editor: string; horario: string; demandas: Demanda[]; avisos?: Demanda[] };
type Dia = { posicoes: Posicao[]; recado: string; estado: string };

describe('a Escala da edição separada da pauta (#373)', () => {
  let servidor: Server;
  let base = '';
  let app: { fechar: () => Promise<void>; tabelasProntas: Promise<void> };
  const como = (email: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const chefe = como(CHEFE);
  const pia = como(PIA);
  const edu = como(EDU);
  const bia = como(BIA);
  const duda = como(DUDA);
  const lia = como(LIA);
  const ler = async (quem = chefe, dia = SEXTA): Promise<Dia> => (await quem(`/api/montar-pauta?dia=${dia}`)).json();
  const gravar = (quem: ReturnType<typeof como>, posicoes: Posicao[], recado?: string, dia = SEXTA) => quem(`/api/montar-pauta?dia=${dia}`, { method: 'PUT', body: JSON.stringify({ posicoes, ...(recado === undefined ? {} : { recado }) }) });
  const post = (quem: ReturnType<typeof como>, acao: string, corpo: unknown = {}, dia = SEXTA) => quem(`/api/montar-pauta/${acao}?dia=${dia}`, { method: 'POST', body: JSON.stringify(corpo) });
  const RUI: Posicao = { id: 'pos-1', turno: 'manha', editor: 'Rui Teixeira', horario: '6h às 15h', demandas: [{ id: 'd-1', texto: CLAQUETE }], avisos: [] };
  const ELIS: Posicao = { id: 'pos-2', turno: 'tarde', editor: 'Elis Furtado', horario: '14h às 22h', demandas: [], avisos: [] };
  /** O dia como o administrador o deixa no começo de cada teste. */
  const comecar = async () => expect((await gravar(chefe, [RUI, ELIS], 'recado de antes')).status).toBe(200);

  beforeAll(async () => {
    const teable = teableFalso({ EDICAO_producao: 'pauta_pg' }, { registros: { EDICAO_producao: [] } });
    const db = abrirBanco(':memory:');
    app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: criarCadastros(ENV_CADASTROS, { buscar: buscarOsCadastros }) });
    await app.tabelasProntas;
    porProducoes(db, [CLAQUETE, 'Mundo Animal 30/11'], { perto: SEXTA });
    servidor = createServer(app as never);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    const papeis = (corpo: unknown) => chefe('/api/configuracao/papeis', { method: 'POST', body: JSON.stringify(corpo) });
    expect((await papeis({ acao: 'criar', nome: 'Só pauta', permissoes: ['ver', 'pauta'] })).status).toBe(200);
    expect((await papeis({ acao: 'criar', nome: 'Só escala', permissoes: ['ver', 'escala-edicao'] })).status).toBe(200);
    const pessoas = (corpo: unknown) => chefe('/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify(corpo) });
    expect((await pessoas({ acao: 'adicionar', email: PIA, nome: 'Pia Pauta', papel: 'so-pauta' })).status).toBe(200);
    expect((await pessoas({ acao: 'adicionar', email: EDU, nome: 'Edu Escala', papel: 'so-escala' })).status).toBe(200);
    expect((await pessoas({ acao: 'adicionar', email: BIA, nome: 'Bia Coord', papel: 'produtor-edicao' })).status).toBe(200);
    expect((await pessoas({ acao: 'adicionar', email: DUDA, nome: 'Duda Design', papel: 'produtor' })).status).toBe(200);
    expect((await pessoas({ acao: 'adicionar', email: LIA, nome: 'Lia Edição', papel: 'editor' })).status).toBe(200);
    expect(await (await pia('/api/eu')).json()).toMatchObject({ permissoes: ['ver', 'pauta'] });
  });
  afterAll(async () => {
    await app.fechar();
    servidor.close();
  });

  it('as duas entram no Montar e leem o dia, as ausências e a foto da planilha; quem não tem nenhuma, não', async () => {
    await comecar();
    for (const quem of [pia, edu]) {
      expect((await quem(`/api/montar-pauta?dia=${SEXTA}`)).status).toBe(200);
      expect((await quem(`/api/montar-pauta/ausencias?dia=${SEXTA}`)).status).toBe(200);
      expect((await quem(`/api/montar-pauta/foto?dia=${SEXTA}`)).status).toBe(200);
    }
    expect((await lia(`/api/montar-pauta?dia=${SEXTA}`)).status).toBe(403);
    expect((await lia(`/api/montar-pauta/ausencias?dia=${SEXTA}`)).status).toBe(403);
  });

  it('só com a pauta: mexe nas claquetes, nos avisos e no recado, distribui e publica', async () => {
    await comecar();
    const comAviso = [{ ...RUI, demandas: [...RUI.demandas, { id: 'd-info', texto: 'OBS: com o áudio novo' }], avisos: [{ id: 'a-1', texto: 'chega cedo' }] }, ELIS];
    expect((await gravar(pia, comAviso, 'recado da Pia')).status).toBe(200);
    const d = await ler();
    expect(d.recado).toBe('recado da Pia');
    expect(d.posicoes[0].avisos).toEqual([{ id: 'a-1', texto: 'chega cedo' }]);
    expect((await post(pia, 'escolher', { claquete: 'Mundo Animal 30/11', posicao: 'pos-2', id: 'd-2' })).status).toBe(200);
    expect((await post(pia, 'mover', { demanda: 'd-2', posicao: 'pos-1' })).status).toBe(200);
    expect((await post(pia, 'publicar')).status).toBe(200);
    expect((await ler()).estado).toBe('publicado');
    expect((await post(pia, 'desfazer')).status).toBe(200);
  });

  it('só com a pauta: as posições, as ausências e o Repetir dão 403, e o dia não muda', async () => {
    await comecar();
    for (const mudanca of [{ editor: 'Elis Furtado' }, { horario: '7h às 16h' }, { turno: 'noite' }]) {
      const r = await gravar(pia, [{ ...RUI, ...mudanca }, ELIS]);
      expect(r.status, JSON.stringify(mudanca)).toBe(403);
      expect((await r.json()).erro).toMatch(/Escala da edição/);
    }
    // a posição nova e a que sai também são escala
    expect((await gravar(pia, [RUI, ELIS, { id: 'pos-3', turno: 'noite', editor: '', horario: '20h às 2h', demandas: [] }])).status).toBe(403);
    expect((await gravar(pia, [RUI])).status).toBe(403);
    expect((await post(pia, 'escalar', { editor: 'Elis Furtado', turno: 'noite', id: 'pos-9' })).status).toBe(403);
    expect((await post(pia, 'repetir', { de: 'ontem' }, SABADO)).status).toBe(403);
    expect((await post(pia, 'ausencias', { editor: 'Elis Furtado', tipo: 'folga', de: SEXTA, ate: SEXTA, observacao: '' })).status).toBe(403);
    expect((await post(pia, 'tirar', { editor: 'Elis Furtado' })).status).toBe(403);
    const d = await ler();
    expect(d.posicoes.map((p) => [p.id, p.editor, p.turno, p.horario])).toEqual([
      ['pos-1', 'Rui Teixeira', 'manha', '6h às 15h'],
      ['pos-2', 'Elis Furtado', 'tarde', '14h às 22h'],
    ]);
    expect((await (await pia(`/api/montar-pauta/ausencias?dia=${SEXTA}`)).json()).fora).toEqual([]);
  });

  it('só com a Escala da edição: mexe nas posições, nas ausências e no Repetir', async () => {
    await comecar();
    const r = await gravar(edu, [{ ...RUI, horario: '7h às 16h' }, { ...ELIS, editor: '' }, { id: 'pos-3', turno: 'noite', editor: 'Elis Furtado', horario: '20h às 2h', demandas: [], avisos: [] }]);
    expect(r.status).toBe(200);
    expect((await ler()).posicoes.map((p) => [p.id, p.editor, p.horario])).toEqual([
      ['pos-1', 'Rui Teixeira', '7h às 16h'],
      ['pos-2', '', '14h às 22h'],
      ['pos-3', 'Elis Furtado', '20h às 2h'],
    ]);
    expect((await post(edu, 'escalar', { editor: 'Elis Furtado', posicao: 'pos-2' })).status).toBe(200);
    expect((await post(edu, 'repetir', { de: 'ontem' }, SABADO)).status).toBe(200);
    expect((await ler(chefe, SABADO)).posicoes.length).toBeGreaterThan(0);
    const marcada = await post(edu, 'ausencias', { editor: 'Rui Teixeira', tipo: 'folga', de: SABADO, ate: SABADO, observacao: '' });
    expect(marcada.status).toBe(200);
    const { marcada: a } = await marcada.json();
    expect((await post(edu, 'ausencias/apagar', { id: a.id })).status).toBe(200);
  });

  it('só com a Escala da edição: as claquetes, os avisos, o recado, distribuir e publicar dão 403', async () => {
    await comecar();
    const r = await gravar(edu, [{ ...RUI, demandas: [] }, ELIS]);
    expect(r.status).toBe(403);
    expect((await r.json()).erro).toMatch(/monta a pauta/);
    // tirar a posição com claquete leva a claquete junto
    expect((await gravar(edu, [ELIS])).status).toBe(403);
    expect((await gravar(edu, [{ ...RUI, avisos: [{ id: 'a-9', texto: 'oi' }] }, ELIS])).status).toBe(403);
    expect((await gravar(edu, [RUI, ELIS], 'recado do Edu')).status).toBe(403);
    for (const [acao, corpo] of [['escolher', { claquete: 'Mundo Animal 30/11' }], ['mover', { demanda: 'd-1', posicao: 'pos-2' }], ['devolver', { demanda: 'd-1' }], ['distribuir', {}], ['publicar', {}], ['conferida', { chave: 'x', certo: true }]] as const) {
      expect((await post(edu, acao, corpo)).status, acao).toBe(403);
    }
    expect((await (await edu(`/api/montar-pauta/claquetes?dia=${SEXTA}`)).status)).toBe(403);
    const d = await ler();
    expect(d.posicoes[0].demandas.map((x) => x.texto)).toEqual([CLAQUETE]);
    expect(d.recado).toBe('recado de antes');
    expect(d.estado).toBe('rascunho');
  });

  it('a Configuração: os Turnos da edição são da Escala da edição, os da arte da escala da arte, o cartão do Teams da pauta', async () => {
    const turnos = (await (await chefe('/api/configuracao')).json()).turnos.salvo;
    const daArte = (await (await chefe('/api/configuracao')).json()).turnosDaArte.salvo;
    const conferir = (quem: ReturnType<typeof como>, corpo: unknown) => quem('/api/configuracao/conferir', { method: 'POST', body: JSON.stringify(corpo) });
    // todos os quatro leem as seções (a Configuração parcial)
    for (const quem of [pia, edu, bia, duda]) expect((await quem('/api/configuracao')).status).toBe(200);
    expect((await conferir(pia, { turnos })).status).toBe(403);
    expect((await conferir(edu, { turnos })).status).toBe(200);
    expect((await conferir(edu, { teams: [] })).status).toBe(403);
    expect((await conferir(pia, { teams: [] })).status).toBe(200);
    // os Turnos da arte: a pauta sozinha (nem com a Escala da edição) não salva; a escala da arte salva
    expect((await conferir(pia, { turnosDaArte: daArte })).status).toBe(403);
    expect((await bia('/api/configuracao/salvar', { method: 'POST', body: JSON.stringify({ turnosDaArte: daArte }) })).status).toBe(403);
    const salvo = await duda('/api/configuracao/salvar', { method: 'POST', body: JSON.stringify({ turnosDaArte: daArte }) });
    expect(salvo.status).toBe(200);
    expect((await salvo.json()).parcial).toBe(true);
    expect((await lia('/api/configuracao')).status).toBe(403);
  });

  it('os turnos só para ler (#380): o Produtor da edição lê os Turnos da arte, o do design lê os da edição, e o servidor recusa a gravação', async () => {
    const turnos = (await (await chefe('/api/configuracao')).json()).turnos.salvo;
    const daArte = (await (await chefe('/api/configuracao')).json()).turnosDaArte.salvo;
    for (const quem of [bia, duda, edu, pia]) {
      const lido = await (await quem('/api/configuracao')).json();
      expect(lido.turnos.salvo).toEqual(turnos);
      expect(lido.turnosDaArte.salvo).toEqual(daArte);
    }
    for (const acao of ['conferir', 'salvar']) {
      const daBia = await bia(`/api/configuracao/${acao}`, { method: 'POST', body: JSON.stringify({ turnosDaArte: daArte }) });
      expect(daBia.status, acao).toBe(403);
      const daDuda = await duda(`/api/configuracao/${acao}`, { method: 'POST', body: JSON.stringify({ turnos }) });
      expect(daDuda.status, acao).toBe(403);
    }
    expect((await edu('/api/configuracao/salvar', { method: 'POST', body: JSON.stringify({ turnosDaArte: daArte }) })).status).toBe(403);
  });

  it('o motivo da ausência (#380): quem tem só a Escala da edição o vê na Pauta e na escala da equipe; o editor, não', async () => {
    await comecar();
    const marcada = await chefe(`/api/montar-pauta/ausencias?dia=${SEXTA}`, { method: 'POST', body: JSON.stringify({ editor: 'Elis Furtado', tipo: 'dm', de: SEXTA, ate: SEXTA, observacao: 'consulta' }) });
    expect(marcada.status).toBe(200);
    const { marcada: a } = await marcada.json();
    try {
      const fora = async (quem: ReturnType<typeof como>) => (await (await quem(`/api/pauta/dia?dia=${SEXTA}`)).json()).fora;
      const comMotivo = [{ dia: SEXTA, editor: 'Elis Furtado', motivo: 'DM', observacao: 'consulta' }];
      expect(await fora(edu)).toEqual(comMotivo);
      expect(await fora(pia)).toEqual(comMotivo);
      expect(await fora(lia)).toEqual([{ dia: SEXTA, editor: 'Elis Furtado' }]);
      // a escala da equipe (a Minha escala no Hoje): o dia da Elis com o motivo, ou só "ausente"
      const daElis = async (quem: ReturnType<typeof como>) => {
        const e = await (await quem(`/api/inicio/escala?equipe=edicao&semana=${SEXTA}`)).json();
        const linha = e.linhas.find((l: { nome: string }) => l.nome === 'Elis Furtado');
        return linha.dias.find((d: { dia: string }) => d.dia === SEXTA);
      };
      expect(await daElis(edu)).toMatchObject({ estado: 'ausente', motivo: 'DM' });
      expect(await daElis(lia)).toMatchObject({ estado: 'ausente', motivo: 'ausente' });
    } finally {
      expect((await chefe(`/api/montar-pauta/ausencias/apagar?dia=${SEXTA}`, { method: 'POST', body: JSON.stringify({ id: a.id }) })).status).toBe(200);
    }
  });

  it('o bloco Ausências no Hoje (#380): quem tem só a Escala da edição recebe as que chegaram, sem Hoje na edição nem Amanhã; o editor, nada', async () => {
    // uma ausência que ainda vale, marcada por outra pessoa (o chefe)
    const dia = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    const marcada = await chefe(`/api/montar-pauta/ausencias?dia=${dia}`, { method: 'POST', body: JSON.stringify({ editor: 'Rui Teixeira', tipo: 'dm', de: dia, ate: dia, observacao: '' }) });
    expect(marcada.status).toBe(200);
    const { marcada: a } = await marcada.json();
    try {
      const h = await (await edu('/api/inicio')).json();
      expect(h.ausencias.map((x: { editor: string; tipo: string; de: string }) => [x.editor, x.tipo, x.de])).toEqual([['Rui Teixeira', 'dm', dia]]);
      expect(h).not.toHaveProperty('edicao');
      expect(h).not.toHaveProperty('amanha');
      expect((await (await pia('/api/inicio')).json()).ausencias).toHaveLength(1);
      expect(await (await lia('/api/inicio')).json()).not.toHaveProperty('ausencias');
    } finally {
      expect((await chefe(`/api/montar-pauta/ausencias/apagar?dia=${dia}`, { method: 'POST', body: JSON.stringify({ id: a.id }) })).status).toBe(200);
    }
  });
});
