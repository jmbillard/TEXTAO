// @vitest-environment node
/* Montar a pauta escolhendo claquetes (#199, ADR 0008), pela API: a coordenação vê as claquetes das Produções perto do
   dia (sem as arquivadas, sem as que já estão no dia, as praças juntas, dizendo as que têm card no Trello) e o que o
   Teable tem no dia e não casa com uma Produção ("de fora": as tarefas e as claquetes sem Produção, com as infos
   delas). Escolher põe a claquete em "Para distribuir" ou direto numa posição, e recusa a que não casa: não há linha
   livre. O colar da planilha pergunta quais casam. Quem não é da coordenação não vê nada. Nomes, e-mails e claquetes
   fictícios; 27/11/2026 é uma sexta. */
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
function linha(id: string, claquete: string, quem: string, dia: string) {
  const sp = (h: string) => new Date(`${dia}T${h}:00-03:00`).toISOString();
  return { id, fields: { claquete, key: claquete.toUpperCase(), editor: { id: `rec${quem.replace(/\W/g, '')}`, title: quem }, data: sp('00:00'), expediente_inicio: sp('06:00'), expediente_fim: sp('15:00'), anotacao: null, alterado_em: '2026-11-26T12:00:00.000Z' } };
}
// o que o n8n gravou na sexta: uma claquete que casa, uma sem Produção (com a info dela), uma tarefa e a info da posição
const PAUTA_DO_TEABLE = [
  linha('recT1', 'Noite de Gala 27/11 Dp', 'Rui Teixeira', SEXTA),
  linha('recT2', 'Vale a Pena Rever 30/11', 'Rui Teixeira', SEXTA),
  linha('recT3', 'TRANSFORMAR DA A B', 'Rui Teixeira', SEXTA),
  linha('recT4', 'COMUNICAÇÃO', 'Elis Furtado', SEXTA),
];

type Escolha = { claquete: string; chave: string; pracas: string[]; etapa: string; producoes: string[] };
type DeFora = { id: string; editor: string; tipo: string; texto: string; infos: string[] };
type Lista = { dia: string; claquetes: Escolha[]; deFora: DeFora[] | null; erroDeFora?: string; paraDistribuir: Record<string, { etapa: string; pracas: string[] }> };
type Dia = { posicoes: { id: string; demandas: { id: string; texto: string }[] }[]; paraDistribuir: { id: string; texto: string }[] };

describe('montar a pauta escolhendo claquetes (#199)', () => {
  let servidor: Server;
  let base = '';
  let teable: ReturnType<typeof teableFalso>;
  let db: unknown;
  let app: { fechar: () => Promise<void>; tabelasProntas: Promise<void> };
  const como = (email: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const chefe = como(CHEFE);
  const bia = como(BIA);
  const lia = como('lia.edicao@empresa.com');
  const lista = async (dia = SEXTA): Promise<Lista> => (await bia(`/api/montar-pauta/claquetes?dia=${dia}`)).json();
  const escolher = (corpo: unknown) => bia(`/api/montar-pauta/escolher?dia=${SEXTA}`, { method: 'POST', body: JSON.stringify(corpo) });

  beforeAll(async () => {
    teable = teableFalso({ EDICAO_producao: 'pauta_pg' }, { registros: { EDICAO_producao: PAUTA_DO_TEABLE } });
    db = abrirBanco(':memory:');
    app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: criarCadastros(ENV_CADASTROS, { buscar: buscarOsCadastros }) });
    await app.tabelasProntas;
    porProducoes(db, ['Noite de Gala 27/11', 'Corujão 28/11'], { perto: SEXTA });
    // a Mundo Animal em duas praças, uma com card no Trello; a Festa Velha arquivada; a do ano passado fora da janela
    porProducoes(db, ['Mundo Animal 30/11 SP'], { perto: '2026-11-26', praca: 'SP', card: 'card-falso-1' });
    porProducoes(db, ['Mundo Animal 30/11'], { perto: '2026-11-25', praca: 'G5' });
    porProducoes(db, ['Festa Velha 29/11'], { perto: SEXTA, etapa: 'arquivada' });
    porProducoes(db, ['Corujão 28/11'], { perto: '2025-11-27' });
    servidor = createServer(app as never);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    await chefe('/api/cadastros/coordenacao', { method: 'POST', body: JSON.stringify({ email: BIA }) });
    const rascunho = [{ id: 'pos-1', turno: 'manha', editor: 'Rui Teixeira', horario: '6h às 15h', demandas: [{ id: 'd-1', texto: 'Corujão 28/11 (A)' }] }];
    expect((await bia(`/api/montar-pauta?dia=${SEXTA}`, { method: 'PUT', body: JSON.stringify({ posicoes: rascunho }) })).status).toBe(200);
  });
  afterAll(async () => {
    await app.fechar();
    servidor.close();
  });

  it('as claquetes das Produções perto do dia: cada praça é uma, sem as arquivadas, sem as que já estão no dia', async () => {
    const l = await lista();
    expect(l.dia).toBe(SEXTA);
    // a Corujão já está no rascunho; a Festa Velha está arquivada
    expect(l.claquetes.map((c) => c.claquete)).toEqual(['Noite de Gala 27/11', 'Mundo Animal 30/11 SP', 'Mundo Animal 30/11']);
    expect(l.claquetes.slice(1).map((c) => [c.pracas, c.producoes.length])).toEqual([[['SP'], 1], [['G5'], 1]]);
  });

  it('"de fora": o que o Teable tem no dia e não casa (a tarefa e a claquete sem Produção, com a info dela)', async () => {
    const l = await lista();
    expect(l.deFora?.map((d) => [d.id, d.tipo, d.editor, d.texto, d.infos])).toEqual([
      ['recT2', 'claquete', 'Rui Teixeira', 'Vale a Pena Rever 30/11', ['TRANSFORMAR DA A B']],
      ['recT4', 'tarefa', 'Elis Furtado', 'COMUNICAÇÃO', []],
    ]);
  });

  it('com o Postgres fora do ar, as claquetes vêm e o "de fora" diz por quê', async () => {
    teable.estado.fora = true;
    try {
      const l = await lista('2027-02-10');
      expect(l.deFora).toBeNull();
      expect(l.erroDeFora).toMatch(/não respondeu|cópia/);
    } finally {
      teable.estado.fora = false;
    }
  });

  it('escolher põe a claquete em "Para distribuir" e a tira da lista', async () => {
    const r = await escolher({ claquete: 'Noite de Gala 27/11' });
    expect(r.status).toBe(200);
    const d: Dia = await r.json();
    expect(d.paraDistribuir.map((x) => x.texto)).toEqual(['Noite de Gala 27/11']);
    const l = await lista();
    expect(l.claquetes.map((c) => c.claquete)).toEqual(['Mundo Animal 30/11 SP', 'Mundo Animal 30/11']);
    // a que saiu da lista continua com a etapa e as praças, pelo id do item
    expect(l.paraDistribuir).toEqual({ [d.paraDistribuir[0].id]: { etapa: 'entrada', pracas: [] } });
  });

  it('escolher com a posição põe direto nela (antes de uma demanda, ou no fim), com o id que a tela mostrou', async () => {
    const r = await escolher({ claquete: 'Mundo Animal 30/11 SP', posicao: 'pos-1', antesDe: 'd-1', id: 'd-da-tela' });
    expect(r.status).toBe(200);
    const d: Dia = await r.json();
    expect(d.posicoes[0].demandas.map((x) => [x.id, x.texto])).toEqual([
      ['d-da-tela', 'Mundo Animal 30/11 SP'],
      ['d-1', 'Corujão 28/11 (A)'],
    ]);
    // a do G5 é outro card: continua na lista
    expect((await lista()).claquetes.map((c) => c.claquete)).toEqual(['Mundo Animal 30/11']);
  });

  it('não há linha livre: a claquete que não casa e a tarefa são recusadas, e nada muda', async () => {
    const antes: Dia = await (await bia(`/api/montar-pauta?dia=${SEXTA}`)).json();
    for (const claquete of ['Vale a Pena Rever 30/11', 'COMUNICAÇÃO', 'Corujão de Sábado 5/12']) {
      const r = await escolher({ claquete });
      expect(r.status, claquete).toBe(422);
      expect(((await r.json()) as { erro: string }).erro).toMatch(/não casa/);
    }
    expect((await escolher({ claquete: '' })).status).toBe(400);
    expect((await escolher({ claquete: 'Corujão 28/11', posicao: 'pos-que-nao-existe' })).status).toBe(400);
    const depois: Dia = await (await bia(`/api/montar-pauta?dia=${SEXTA}`)).json();
    expect(depois.posicoes).toEqual(antes.posicoes);
    expect(depois.paraDistribuir).toEqual(antes.paraDistribuir);
  });

  it('o colar da planilha pergunta quais casam: a mesma chave da Pauta (sem a versão, sem a praça)', async () => {
    const r = await bia(`/api/montar-pauta/casam?dia=${SEXTA}`, { method: 'POST', body: JSON.stringify({ textos: ['Noite de Gala 27/11 (DP)', 'Mundo Animal 30/11', 'Vale a Pena Rever 30/11', 'COMUNICAÇÃO', 'TRANSFORMAR DA A B'] }) });
    expect(r.status).toBe(200);
    expect((await r.json()).casam).toEqual([true, true, false, false, false]);
    expect((await bia(`/api/montar-pauta/casam?dia=${SEXTA}`, { method: 'POST', body: JSON.stringify({ textos: 'x' }) })).status).toBe(400);
  });

  describe('a claquete que já está no dia não entra de novo', () => {
    const dia = async (d = SEXTA): Promise<Dia> => (await bia(`/api/montar-pauta?dia=${d}`)).json();
    const textos = (d: Dia) => [...d.posicoes.flatMap((p) => p.demandas.map((x) => x.texto)), ...d.paraDistribuir.map((x) => x.texto)];

    it('em "Para distribuir" ou numa posição, sem o código das versões; responde com o dia como está', async () => {
      const antes = await dia();
      for (const corpo of [
        { claquete: 'Noite de Gala 27/11' },
        { claquete: 'Mundo Animal 30/11 SP (AH)' },
        { claquete: 'Mundo Animal 30/11 SP', id: 'd-outro' },
        { claquete: 'Corujão 28/11', posicao: 'pos-1' },
      ]) {
        const r = await escolher(corpo);
        expect(r.status, corpo.claquete).toBe(200);
        const d: Dia = await r.json();
        expect([d.posicoes, d.paraDistribuir], corpo.claquete).toEqual([antes.posicoes, antes.paraDistribuir]);
      }
    });

    it('diz com quem ela está, ou que está sem editor', async () => {
      expect((await (await escolher({ claquete: 'Mundo Animal 30/11 SP' })).json()).jaNoDia).toEqual({ editor: 'Rui Teixeira' });
      expect((await (await escolher({ claquete: 'Noite de Gala 27/11' })).json()).jaNoDia).toEqual({ editor: '' });
    });

    it('a que está em "Para distribuir", escolhida para uma posição, vai para ela, sem gravar outra', async () => {
      const outro = '2026-11-30';
      const em = (corpo: unknown) => bia(`/api/montar-pauta/escolher?dia=${outro}`, { method: 'POST', body: JSON.stringify(corpo) });
      const posicoes = [{ id: 'pos-30', turno: 'manha', editor: 'Rui Teixeira', horario: '6h às 15h', demandas: [] }];
      expect((await bia(`/api/montar-pauta?dia=${outro}`, { method: 'PUT', body: JSON.stringify({ posicoes }) })).status).toBe(200);
      expect((await em({ claquete: 'Noite de Gala 27/11' })).status).toBe(200);
      const d = await (await em({ claquete: 'Noite de Gala 27/11', posicao: 'pos-30' })).json();
      // o pedido foi atendido: sem aviso
      expect([d.posicoes[0].demandas.map((x: { texto: string }) => x.texto), d.paraDistribuir, d.jaNoDia]).toEqual([['Noite de Gala 27/11'], [], undefined]);
    });

    it('o "para escalar" leva a de "Para distribuir" para o editor, e o desfazer a devolve para lá', async () => {
      const outro = '2026-12-01';
      const NOME = 'Noite de Gala 27/11';
      const montar = async () => (await (await bia(`/api/montar-pauta?dia=${outro}`)).json()) as Omit<Dia, 'paraDistribuir'> & { versao: number; paraDistribuir: { texto: string; deQuem: string }[] };
      const com = (d: Pick<Dia, 'posicoes'>) => d.posicoes.flatMap((p) => p.demandas.map(() => p.id));
      const lista = (d: Awaited<ReturnType<typeof montar>>) => d.paraDistribuir.map((x) => [x.texto, x.deQuem]);
      const posicoes = ['Rui Teixeira', 'Elis Furtado'].map((editor, i) => ({ id: `pos-${i}-01`, turno: 'manha', editor, horario: '6h às 15h', demandas: [] }));
      expect((await bia(`/api/montar-pauta?dia=${outro}`, { method: 'PUT', body: JSON.stringify({ posicoes }) })).status).toBe(200);
      // estava com a Elis e voltou para "Para distribuir": guarda de quem era
      const posta = await (await bia(`/api/montar-pauta/escolher?dia=${outro}`, { method: 'POST', body: JSON.stringify({ claquete: NOME, posicao: 'pos-1-01' }) })).json();
      expect((await bia(`/api/montar-pauta/devolver?dia=${outro}`, { method: 'POST', body: JSON.stringify({ demanda: posta.posicoes[1].demandas[0].id }) })).status).toBe(200);
      const antes = await montar();
      expect([com(antes), lista(antes)]).toEqual([[], [[NOME, 'Elis Furtado']]]);

      const r = await (await bia('/api/pauta/escalar', { method: 'POST', body: JSON.stringify({ claquete: NOME, dia: outro, editor: 'Rui Teixeira' }) })).json();
      expect([r.demanda?.texto, r.daLista, r.jaNoDia]).toEqual([NOME, { deQuem: 'Elis Furtado' }, undefined]);
      const levada = await montar();
      expect([com(levada), lista(levada)]).toEqual([['pos-0-01'], []]);
      // quem está no Montar fica sabendo
      expect(levada.versao).toBeGreaterThan(antes.versao);

      expect((await bia('/api/pauta/escalar/desfazer', { method: 'POST', body: JSON.stringify({ dia: outro, demanda: r.demanda.id, daLista: r.daLista }) })).status).toBe(200);
      const desfeita = await montar();
      expect([com(desfeita), lista(desfeita)]).toEqual([[], [[NOME, 'Elis Furtado']]]);
    });

    it('duas pessoas escolhendo a mesma ao mesmo tempo: entra uma vez', async () => {
      const outro = '2026-11-28';
      const pedir = () => bia(`/api/montar-pauta/escolher?dia=${outro}`, { method: 'POST', body: JSON.stringify({ claquete: 'Noite de Gala 27/11' }) });
      expect((await Promise.all([pedir(), pedir()])).map((r) => r.status)).toEqual([200, 200]);
      expect(textos(await dia(outro))).toEqual(['Noite de Gala 27/11']);
    });

    it('o "para escalar" da Pauta também não grava outra, e não oferece desfazer o que não fez', async () => {
      const antes = await dia();
      const r = await bia('/api/pauta/escalar', { method: 'POST', body: JSON.stringify({ claquete: 'Mundo Animal 30/11 SP', dia: SEXTA, editor: 'Rui Teixeira' }) });
      expect(r.status).toBe(200);
      expect(await r.json()).toMatchObject({ ok: true, demanda: null, jaNoDia: { editor: 'Rui Teixeira' } });
      expect(textos(await dia())).toEqual(textos(antes));
    });

    it.each([['N', '(N)'], ['Dp', '(DP)'], ['Manut', '(MNT)'], ['MNT', '(MNT)']])('a primeira e a "%s" cabem no dia, em qualquer ordem; cada uma, uma vez só', async (fim, gravado) => {
      const NOME = `Baile ${fim} 1/12`;
      porProducoes(db, [NOME, `${NOME} ${fim}`], { perto: SEXTA });
      for (const [d, ordem] of [['2026-12-01', [NOME, `${NOME} ${fim}`]], ['2026-12-02', [`${NOME} ${fim}`, NOME]]] as const) {
        const por = async (claquete: string) => (await bia(`/api/montar-pauta/escolher?dia=${d}`, { method: 'POST', body: JSON.stringify({ claquete }) })).json();
        expect((await lista(d)).claquetes.map((c) => c.claquete)).toEqual(expect.arrayContaining([...ordem]));
        await por(ordem[0]);
        expect((await lista(d)).claquetes.map((c) => c.claquete).filter((c) => c.startsWith(NOME))).toEqual([ordem[1]]);
        expect((await por(ordem[1])).jaNoDia).toBeUndefined();
        for (const claquete of ordem) expect((await por(claquete)).jaNoDia, claquete).toEqual({ editor: '' });
        expect(textos(await dia(d)).filter((t) => t.startsWith(NOME)).sort()).toEqual([NOME, `${NOME} ${gravado}`]);
      }
    });

    it.each(['Roda 1/12 MNT SP', 'Roda 1/12 MNT V2', 'Roda 1/12 MNT (AH)', 'Roda 1/12 MNT B', 'Roda 1/12 MNT - 2', 'Top 10 MNT 1/12'])('"%s" entra no dia com a primeira, que segue na lista', async (nome) => {
      const d = '2026-12-03';
      const PRIMEIRA = nome.startsWith('Top') ? 'Top 10 1/12' : 'Roda 1/12';
      const ids = porProducoes(db, [PRIMEIRA, nome], { perto: SEXTA });
      try {
        const r = await bia(`/api/montar-pauta/escolher?dia=${d}`, { method: 'POST', body: JSON.stringify({ claquete: nome }) });
        expect(r.status).toBe(200);
        const naLista = (await lista(d)).claquetes.map((c) => c.claquete);
        expect(naLista).toContain(PRIMEIRA);
        expect(naLista).not.toContain(nome);
      } finally {
        for (const id of ids) (db as { prepare(sql: string): { run(id: string): void } }).prepare('DELETE FROM producoes WHERE id = ?').run(id);
        await bia(`/api/montar-pauta?dia=${d}`, { method: 'PUT', body: JSON.stringify({ posicoes: [] }) });
      }
    });

    it('pôr a mesma em dois editores pela grade continua valendo, e o que já está duplicado fica', async () => {
      const outro = '2026-11-29';
      const posicoes = ['Rui Teixeira', 'Elis Furtado'].map((editor, i) => ({ id: `pos-${i}-29`, turno: 'manha', editor, horario: '6h às 15h', demandas: [{ id: `d-${i}-29`, texto: 'Noite de Gala 27/11' }] }));
      expect((await bia(`/api/montar-pauta?dia=${outro}`, { method: 'PUT', body: JSON.stringify({ posicoes }) })).status).toBe(200);
      const r = await bia(`/api/montar-pauta/escolher?dia=${outro}`, { method: 'POST', body: JSON.stringify({ claquete: 'Noite de Gala 27/11' }) });
      expect(r.status).toBe(200);
      expect(textos(await dia(outro))).toEqual(['Noite de Gala 27/11', 'Noite de Gala 27/11']);
    });
  });

  it('a Produção mais nova arquivada: a claquete do dia sai da lista, e a de outra data fica', async () => {
    const outra = '2026-12-02';
    porProducoes(db, ['Sessão Pipoca 2/12'], { perto: '2026-11-28' });
    porProducoes(db, ['Sessão Pipoca 2/12'], { perto: '2026-11-30', etapa: 'arquivada' });
    porProducoes(db, ['Sessão Pipoca 9/12'], { perto: '2026-11-28' });
    const nomes = async () => (await lista(outra)).claquetes.map((c) => c.claquete).filter((c) => c.startsWith('Sessão'));
    expect((await nomes()).sort()).toEqual(['Sessão Pipoca 2/12', 'Sessão Pipoca 9/12']);
    expect((await bia(`/api/montar-pauta/escolher?dia=${outra}`, { method: 'POST', body: JSON.stringify({ claquete: 'Sessão Pipoca 2/12' }) })).status).toBe(200);
    expect(await nomes()).toEqual(['Sessão Pipoca 9/12']);
  });

  it('o "para escalar" também não mostra a que já tem dia só pela Produção arquivada', async () => {
    const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const nome = `Tela Quente ${Number(hoje.slice(8))}/${Number(hoje.slice(5, 7))}`;
    const antes = (n: number) => new Date(Date.parse(`${hoje}T12:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
    porProducoes(db, [nome], { perto: hoje });
    porProducoes(db, [nome], { perto: antes(-1), etapa: 'arquivada' });
    const paraEscalar = async () => ((await (await bia('/api/pauta/para-escalar')).json()).claquetes as Escolha[]).map((c) => c.claquete).filter((c) => c === nome);
    expect(await paraEscalar()).toEqual([nome]);
    expect((await bia(`/api/montar-pauta/escolher?dia=${hoje}`, { method: 'POST', body: JSON.stringify({ claquete: nome }) })).status).toBe(200);
    expect(await paraEscalar()).toEqual([]);
  });

  it('o "para escalar" guarda a primeira de uma praça quando só a "N", de outra, tem dia', async () => {
    const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const nome = `Arena Azul ${Number(hoje.slice(8))}/${Number(hoje.slice(5, 7))}`;
    porProducoes(db, [nome], { perto: hoje, praca: 'SP' });
    porProducoes(db, [`${nome} N`], { perto: hoje, praca: 'RJ' });
    expect((await bia(`/api/montar-pauta/escolher?dia=${hoje}`, { method: 'POST', body: JSON.stringify({ claquete: `${nome} N` }) })).status).toBe(200);
    const paraEscalar = ((await (await bia('/api/pauta/para-escalar')).json()).claquetes as Escolha[]).map((c) => c.claquete).filter((c) => c.startsWith(nome));
    expect(paraEscalar).toEqual([`${nome} SP`]);
  });

  it('as Produções do dia que vão à tela dizem qual está arquivada', async () => {
    porProducoes(db, ['Quintal 1/12'], { perto: SEXTA });
    porProducoes(db, ['Quintal 1/12 N'], { perto: SEXTA, etapa: 'arquivada' });
    const { producoesDoDia } = (await lista()) as unknown as { producoesDoDia: { claquete: string; etapa?: string }[] };
    expect(producoesDoDia.filter((p) => p.claquete.startsWith('Quintal')).map((p) => [p.claquete, p.etapa]).sort()).toEqual([['Quintal 1/12 N', 'arquivada'], ['Quintal 1/12', undefined]]);
  });

  it('só a coordenação', async () => {
    expect((await lia(`/api/montar-pauta/claquetes?dia=${SEXTA}`)).status).toBe(403);
    expect((await lia(`/api/montar-pauta/casam?dia=${SEXTA}`, { method: 'POST', body: JSON.stringify({ textos: [] }) })).status).toBe(403);
    expect((await lia(`/api/montar-pauta/escolher?dia=${SEXTA}`, { method: 'POST', body: JSON.stringify({ claquete: 'Corujão 28/11' }) })).status).toBe(403);
    expect((await bia(`/api/montar-pauta/claquetes?dia=${SEXTA}`, { method: 'POST' })).status).toBe(405);
  });
});
