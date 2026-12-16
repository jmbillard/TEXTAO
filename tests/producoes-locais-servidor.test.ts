// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { chaveN8n, criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProducoes } from '../servidor/producoes.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProducoesLocais } from '../servidor/producoes-locais.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarDuplicadas } from '../servidor/duplicadas.mjs';
// @ts-expect-error módulo JS sem tipos
import { comTabelas } from '../servidor/tabelas-do-teable.mjs';

/* #355 (a virada de um quarto de volta, parte 2): a pergunta de V2 (naProducao), o "já entrou hoje" do envio
   (jaEntrouHoje) e a aba Duplicadas (producaoDoPeriodo e a releitura antes de apagar) leem primeiro as Produções do
   PROMeiro, pelas mesmas regras; o Teable fica de reserva. Aqui, uma base de exemplo da produção da arte vira as
   Produções pela carga de sempre, e cada pergunta é feita às duas fontes: a resposta antiga (só o Teable) e a nova
   (o PROMeiro, com o Teable fora) têm de bater. Tudo inventado: nenhum Teable nem Trello de verdade. */

const ENV = {
  TRELLO_KEY: 'k',
  TRELLO_TOKEN: 't',
  TRELLO_LISTA: 'listaG5',
  TRELLO_LISTA_SP: 'listaSP',
  TRELLO_PRACAS: 'G5=opG5, SP=opSP, RJ=opRJ',
  TEABLE_URL: 'http://teable-falso',
  TEABLE_TOKEN: 'token-falso',
  TEABLE_ARTE_PRODUCAO: 'tblProducao',
  TEABLE_PG_URL: 'postgres://falso',
  TEABLE_PG_ESQUEMA: 'bseBase',
  ...comTabelas({ ARTE_producao: 'producao' }),
};

const DIA = 86_400_000;
/** Nenhum pedido sai para a rede: o Trello de mentira recusa tudo (o envio que não é duplicado para aí). */
const buscar = async () => {
  throw new Error('sem rede no teste');
};
const ha = (dias: number) => new Date(Date.now() - dias * DIA).toISOString();

type Linha = Record<string, unknown>;
/** Uma linha da produção da arte como o Postgres do Teable devolve (o status e o filme, como o Teable guarda). */
const linha = (id: string, card: string, claquete: string, entrada: string, o: Partial<{ status: string[]; designers: string; arquivado: boolean; entregue: boolean; filme: boolean; artes: string[]; praca: string; key: string }> = {}): Linha => ({
  __id: id,
  // o "__id" AS registro das consultas
  registro: id,
  card_ID: card,
  claquete,
  key: o.key ?? chaveN8n(claquete),
  praca: o.praca ? JSON.stringify([o.praca]) : null,
  status: JSON.stringify(o.status ?? []),
  designers: o.designers ?? '',
  arquivado: !!o.arquivado,
  entregue: !!o.entregue,
  filme: o.filme ? JSON.stringify([{ id: 'recFilme', title: 'UM FILME (2020)' }]) : null,
  data_entrada: entrada,
  data_entrega: null,
  artes: (o.artes ?? []).join(' | '),
  artes_quantidade: (o.artes ?? []).length || null,
  texto: '',
  doc: '',
  redator: null,
  editor: null,
  complexidade: null,
  prioridade: null,
  __last_modified_time: entrada,
});

/** A base de exemplo: os casos que a V2, o duplicado do dia e as Duplicadas olham. */
const BASE: Linha[] = [
  // a V2: a mesma claquete duas vezes (a mais nova vence), uma escrita de outro jeito e a de antes dos 3 meses
  linha('recFesta1', 'cardFestaNova', 'Festa na Praça 19/11 SP', ha(10), { status: ['PRODUZINDO'], designers: 'Ana Lima', artes: ['VINHETA', 'GC'] }),
  linha('recFesta0', 'cardFestaVelha', 'Festa na Praça 19/11 SP', ha(40), { arquivado: true }),
  linha('recVelha', 'cardVelho', 'Novela Antiga 01/06', ha(150)),
  linha('recSemCard', '', 'Sem Card 21/11', ha(3)),
  // o código de versão no padrão (#118): a claquete gravada no padrão, a key como chegou
  linha('recPadrao', 'cardPadrao', 'Show da Tarde 4/12 (M)', ha(5), { key: chaveN8n('Show da Tarde 4/12 (MÊS)') }),
  // o duplicado do dia: a que entrou hoje e a de ontem
  linha('recHoje', 'cardHoje', 'Cozinha 20/11', new Date().toISOString(), { artes: ['GC COZINHA'] }),
  linha('recOntem', 'cardOntem', 'Esporte 19/11', ha(1.2)),
  // as Duplicadas: o grupo com arquivado e aberto, a versão (não é duplicada), o filme e o separador (não contam)
  linha('recRio1', 'cardRio1', 'Rio Novela 22/11', ha(6), { arquivado: true, status: ['ENTRADA'] }),
  linha('recRio2', 'cardRio2', 'Rio Novela 22/11', ha(5), { status: ['PRODUZINDO'], designers: 'Bia Souza' }),
  linha('recRioV2', 'cardRioV2', 'Rio Novela 22/11 V2', ha(4)),
  linha('recSP1', 'cardSP1', 'Show 23/11 SP', ha(4), { status: ['FINALIZADO'], designers: 'Caio' }),
  linha('recSP2', 'cardSP2', 'Show 23/11 SP', ha(3), { entregue: true }),
  linha('recSP3', 'cardSP3', 'Show 23/11 SP', ha(2), { status: ['AGUARDANDO MATERIAL'] }),
  linha('recFilme1', 'cardFilme1', 'Supercine 25/11 - Um Filme', ha(3), { filme: true }),
  linha('recFilme2', 'cardFilme2', 'Supercine 25/11 - Um Filme', ha(2), { filme: true }),
  linha('recDia1', 'cardDia1', 'DIA 21', ha(3)),
  linha('recDia2', 'cardDia2', 'DIA 21', ha(2)),
  // fora do período das Duplicadas (30 dias), com par dentro
  linha('recLonge', 'cardLonge', 'Show 23/11 SP', ha(45)),
];

/** O Postgres do Teable de mentira, com os filtros de data que as consultas pedem. */
function teable(linhas: Linha[]) {
  const estado = { fora: false };
  const consultar = async (sql: string, params: unknown[] = []) => {
    if (estado.fora) throw new Error('connect ECONNREFUSED (o Teable de mentira está fora)');
    if (!sql.includes('"producao"')) return [];
    const quando = (l: Linha) => Date.parse(String(l.data_entrada));
    if (sql.includes("AT TIME ZONE 'America/Sao_Paulo')::date >=")) {
      const hoje = new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);
      return linhas.filter((l) => new Date(quando(l) - 3 * 3_600_000).toISOString().slice(0, 10) >= hoje);
    }
    if (sql.includes("interval '3 months'")) {
      const d = new Date();
      d.setUTCMonth(d.getUTCMonth() - 3);
      return linhas.filter((l) => quando(l) >= d.getTime()).sort((a, b) => quando(b) - quando(a));
    }
    if (sql.includes("|| ' days')::interval")) return linhas.filter((l) => quando(l) >= Date.now() - Number(params[0]) * DIA && l.card_ID);
    if (sql.includes('= ANY($1::text[])')) return linhas.filter((l) => (params[0] as string[]).includes(String(l.card_ID))).map((l) => ({ ...l, inteira: { ...l } }));
    // a carga (a produção inteira)
    return linhas;
  };
  return { consultar, estado };
}

async function preparar() {
  const pg = teable(BASE);
  const antigo = criarTrello(ENV, { buscar, consultar: pg.consultar });
  const db = abrirBanco(':memory:');
  const producoes = criarProducoes(db);
  await producoes.carregar(antigo, antigo.config.pracas);
  const local = criarProducoesLocais(db);
  const foraDoAr = teable(BASE);
  foraDoAr.estado.fora = true;
  const novo = criarTrello(ENV, { buscar, consultar: foraDoAr.consultar, local });
  return { antigo, novo, local, db, producoes, pg };
}

/** O que a pergunta de V2 mostra e decide (o texto, o redator e o editor são os do Roteiro ligado: veja o relatório). */
const daV2 = (p: Record<string, unknown> | null) => p && { card: p.card, url: p.url, registro: p.registro, claquete: p.claquete, entrada: p.entrada, status: p.status, artes: p.artes, listaDeArtes: p.listaDeArtes };

describe('a pergunta de V2 e o "já entrou hoje" pelas Produções do PROMeiro (#355)', () => {
  const PERGUNTAS = ['Festa na Praça 19/11 SP', 'Festa_Na_Praca_19_11_SP', 'FESTA NA PRACA 19/11 SP', 'Novela Antiga 01/06', 'Sem Card 21/11', 'Show da Tarde 4/12 (MÊS)', 'Show da Tarde 4/12 (M)', 'Show da Tarde 4/12 Mês', 'Cozinha 20/11', 'Rio Novela 22/11', 'Rio Novela 22/11 V2', 'Nunca Entrou 01/12', 'DIA 21'];

  it('a V2: o Teable (antigo) e o PROMeiro com o Teable fora (novo) dão a mesma resposta em cada caso', async () => {
    const { antigo, novo } = await preparar();
    // a rota (/api/producao) responde null quando a reserva também falha: o que o PROMeiro não tem e o Teable fora
    for (const claquete of PERGUNTAS) expect(daV2(await novo.naProducao(claquete).catch(() => null)), claquete).toEqual(daV2(await antigo.naProducao(claquete)));
    // e os casos dizem o que se espera: a mais nova vence, os 3 meses, a linha sem card
    expect(await novo.naProducao('Festa_Na_Praca_19_11_SP')).toMatchObject({ card: 'cardFestaNova', registro: 'recFesta1', status: ['PRODUZINDO'], artes: 2, listaDeArtes: ['VINHETA', 'GC'] });
    await expect(novo.naProducao('Novela Antiga 01/06')).rejects.toThrow(/fora/);
    expect(await novo.naProducao('Sem Card 21/11')).toBeNull();
    expect(await novo.naProducao('Show da Tarde 4/12 (MÊS)')).toMatchObject({ card: 'cardPadrao', claquete: 'Show da Tarde 4/12 (M)' });
  });

  it('o duplicado do dia: as duas fontes concordam, e com o Teable fora a checagem continua', async () => {
    const { antigo, novo } = await preparar();
    // pelo envio (o mesmo caminho do jaEntrouHoje): a claquete de hoje volta "duplicado" sem criar card
    const respostas = async (t: { enviar: (r: unknown) => Promise<{ duplicado?: boolean }> }, claquete: string) =>
      t.enviar({ meta: { claquete, praca: 'G5' }, artes: [] }).then(
        (r) => !!r.duplicado,
        () => false,
      );
    for (const claquete of ['Cozinha 20/11', 'COZINHA 20-11', 'Esporte 19/11', 'Festa na Praça 19/11 SP']) {
      expect(await respostas(novo, claquete), claquete).toBe(await respostas(antigo, claquete));
    }
    expect(await respostas(novo, 'Cozinha 20/11')).toBe(true);
  });

  it('a Produção que não existe no PROMeiro cai no Teable (a reserva)', async () => {
    const pg = teable([...BASE, linha('recSoTeable', 'cardSoTeable', 'Upload Antigo 30/11', new Date().toISOString())]);
    const db = abrirBanco(':memory:');
    const producoes = criarProducoes(db);
    await producoes.carregar(criarTrello(ENV, { buscar, consultar: teable(BASE).consultar }), criarTrello(ENV, { buscar }).config.pracas);
    const novo = criarTrello(ENV, { buscar, consultar: pg.consultar, local: criarProducoesLocais(db) });
    expect(await novo.naProducao('Upload Antigo 30/11')).toMatchObject({ card: 'cardSoTeable' });
    expect((await novo.enviar({ meta: { claquete: 'Upload Antigo 30/11', praca: 'G5' }, artes: [] }).catch(() => ({}))).duplicado).toBe(true);
  });

  it('a Produção apagada com o card no Trello não conta; a apagada só no PROMeiro conta (a linha fica no Teable)', async () => {
    const { novo, db, producoes } = await preparar();
    const [festa] = producoes.buscar({ card: 'cardFestaNova' });
    producoes.apagar(festa.id, { quem: { email: 'a@b.c', nome: 'A' }, trello: false });
    expect(await novo.naProducao('Festa na Praça 19/11 SP')).toMatchObject({ card: 'cardFestaNova' });
    db.prepare('UPDATE producoes SET apagada = ? WHERE id = ?').run(JSON.stringify({ em: ha(0), trello: 'feito' }), festa.id);
    expect(await novo.naProducao('Festa na Praça 19/11 SP')).toMatchObject({ card: 'cardFestaVelha' });
  });
});

describe('a aba Duplicadas pelas Produções do PROMeiro (#355)', () => {
  const semData = (r: Record<string, unknown>) => ({ ...r, lidoEm: null });

  it('a lista e o caso aberto: o Teable (antigo) e o PROMeiro com o Teable fora (novo) dão os mesmos casos', async () => {
    const { antigo, novo, local } = await preparar();
    const velha = criarDuplicadas({ trello: antigo, acervo: null });
    const nova = criarDuplicadas({ trello: novo, acervo: null, local });
    for (const dias of [7, 30]) {
      const [a, b] = [await velha.listar({ dias }), await nova.listar({ dias })];
      expect(semData(b), `${dias} dias`).toEqual(semData(a));
      for (const caso of a.casos) {
        const [da, db] = [await velha.detalhe(caso.id, { dias }), await nova.detalhe(caso.id, { dias })];
        // a Produção do card (o Apagar da lixeira) só o PROMeiro tem
        const sem = (d: { cards: Record<string, unknown>[] }) => ({ ...d, lidoEm: null, cards: d.cards.map((c) => ({ ...c, modificadoEm: null, producao: null })) });
        expect(sem(db), caso.id).toEqual(sem(da));
      }
    }
    const lista = await nova.listar({ dias: 30 });
    expect(lista.casos.map((c: { claquete: string; cards: number }) => [c.claquete, c.cards]).sort()).toEqual([
      ['Rio Novela 22/11', 2],
      ['Show 23/11 SP', 3],
    ]);
  });

  it('a releitura antes de apagar vem do PROMeiro: com o Teable fora, o apagar chega ao Trello (e a cópia fica sem a linha inteira)', async () => {
    const { novo, local } = await preparar();
    const apagados: string[] = [];
    const trello = { ...novo, ligado: true, apagarCard: async (c: string) => void apagados.push(c), comentar: async () => 'comentario1', apagarComentario: async () => {} };
    const anotados: Record<string, unknown>[] = [];
    const registro = { apagados: () => new Set(), ignorados: () => new Map(), continuaIgnorado: () => false, anotar: (x: Record<string, unknown>) => (anotados.push(x), { id: 1 }), concluir: () => {} };
    const nova = criarDuplicadas({ trello, acervo: null, local, registro, soOlhar: false, promeiro: { doCard: () => ({ roteiros: [], anexos: [], producoes: [] }), reapontar: () => {}, devolver: () => {} } });
    const { casos } = await nova.listar({ dias: 30 });
    const caso = casos.find((c: { claquete: string }) => c.claquete === 'Rio Novela 22/11');
    const aberto = await nova.detalhe(caso.id, { dias: 30 });
    const vistos = Object.fromEntries(aberto.cards.map((c: { id: string }) => [c.id, c]));
    const r = await nova.apagar(caso.id, { dias: 30, sai: 'cardRio1', fica: 'cardRio2', codigo: 'rio1', vistos, por: { email: 'a@b.c', nome: 'A' } });
    expect(r, JSON.stringify(r)).toMatchObject({ ok: true });
    expect(apagados).toEqual(['cardRio1']);
    expect(anotados[0]).toMatchObject({ copia: { registro: 'recRio1', producaoDaArte: null } });
  });
});
