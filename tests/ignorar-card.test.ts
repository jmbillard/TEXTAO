// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { eSeparadorDeDia, eSeparadorDeSessao, ignorarCard, ignorarExibicao } from '../src/modelo/ignorarCard';
import { duplicadasDaProducao, type LinhaDaProducao } from '../src/modelo/duplicadas';
import { eventosDoAviso, type ListasDoQuadro } from '../src/modelo/avisoDoTrello';
import { estadoDosFilmes, filmesDaConfiguracao, ligarOsFilmesPeloNome, semIgnorarNosFilmes } from '../src/modelo/ligarOsFilmes';
import type { QuadroLido } from '../src/modelo/ligarPeloNome';
import { pracasDaConfiguracao } from '../src/modelo/pracas';
// @ts-expect-error módulo JS sem tipos
import { filmesRecentes } from '../servidor/filmes-recentes.mjs';
// @ts-expect-error módulo JS sem tipos
import { migracaoDoIgnorar, secaoDosFilmes } from '../servidor/configuracao-filmes.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { comTabelas } from '../servidor/tabelas-do-teable.mjs';

/* #214: os cards que só separam no quadro (a etiqueta IGNORAR, os "DIA N" da lista de entrega) não entram em lugar
   nenhum. Uma regra só (ignorarCard) e cada leitor passando por ela. Tudo fictício. */

describe('ignorarCard: a regra', () => {
  it('a etiqueta IGNORAR, sem diferenciar caixa nem acento, do Trello ({ name }), do Teable ({ title }), texto ou JSON', () => {
    expect(ignorarCard({ name: 'SESSÃO DA TARDE', labels: [{ name: 'IGNORAR' }] })).toBe(true);
    expect(ignorarCard({ labels: [{ name: 'ignorar ' }] })).toBe(true);
    expect(ignorarCard({ labels: ['Ignorár'] })).toBe(true);
    expect(ignorarCard({ labels: [{ title: 'IGNORAR' }] })).toBe(true);
    expect(ignorarCard({ labels: '["CANCELADO","IGNORAR"]' })).toBe(true);
    expect(ignorarCard({ etiquetas: ['IGNORAR'] })).toBe(true);
  });

  it('as outras etiquetas não ignoram', () => {
    expect(ignorarCard({ name: 'O Retorno', labels: [{ name: 'FILME' }, { name: 'IGNORAR TALVEZ' }, { name: 'CANCELADO' }] })).toBe(false);
    expect(ignorarCard({ name: 'O Retorno', labels: null })).toBe(false);
    expect(ignorarCard(null)).toBe(false);
  });

  it('o separador de dia: o nome inteiro, com espaço ou traço sobrando', () => {
    for (const nome of ['DIA 1', 'DIA 12', 'Dia 3', '  dia 4  ', 'DIA 1 -', '— DIA 2 —', 'DIA5', '- Día 7 -']) {
      expect(eSeparadorDeDia(nome), nome).toBe(true);
      expect(ignorarCard({ name: nome }), nome).toBe(true);
      expect(ignorarCard({ claquete: nome }), nome).toBe(true);
    }
  });

  it('o card de verdade com "dia" no título não é separador', () => {
    for (const nome of ['Dia das Mães 10/5', 'DIA 12/05', 'Bom Dia 3', 'DIA 1 SP', 'Dia D', 'DIA', 'Meu dia 2', 'DIA 1 2']) {
      expect(eSeparadorDeDia(nome), nome).toBe(false);
      expect(ignorarCard({ name: nome }), nome).toBe(false);
    }
  });

  it('a exibição do Teable: as etiquetas do card e o nome dele (a exibição)', () => {
    expect(ignorarExibicao({ labels: ['IGNORAR'], exibicao: 'Supercine 06/12' })).toBe(true);
    expect(ignorarExibicao({ labels: null, exibicao: 'DIA 3' })).toBe(true);
    expect(ignorarExibicao({ labels: ['CANCELADO'], exibicao: 'Supercine 06/12' })).toBe(false);
  });

  it('#232: o separador de sessão (o nome da sessão sozinho, sem a data) também é ignorado', () => {
    expect(eSeparadorDeSessao('SUPERCINE')).toBe(true);
    expect(eSeparadorDeSessao('— Tela Quente —')).toBe(true);
    expect(eSeparadorDeSessao('Sessão da Tarde')).toBe(true);
    expect(eSeparadorDeSessao('SUPERCINE 05/12 - DESPEDIDA EM GRANDE ESTILO (2017)')).toBe(false);
    expect(eSeparadorDeSessao('Tela Quente 6-12 - Duna')).toBe(false);
    expect(eSeparadorDeSessao('')).toBe(false);
    expect(ignorarExibicao({ labels: null, exibicao: 'CORUJÃO' })).toBe(true);
    expect(ignorarExibicao({ labels: null, exibicao: 'CORUJÃO 07/12 - O FILME' })).toBe(false);
  });
});

describe('ignorarCard nos leitores do modelo', () => {
  it('Duplicadas: o "DIA N" repetido não vira caso', () => {
    let n = 0;
    const linha = (claquete: string): LinhaDaProducao => ({
      registro: `rec${++n}`,
      card: `card${n}`,
      claquete,
      praca: 'SP',
      entrada: new Date(Date.UTC(2026, 10, 20, 12, n)).toISOString(),
      arquivado: false,
      filme: false,
      status: [],
      designers: [],
      entregue: false,
    });
    const desde = Date.UTC(2026, 10, 1);
    expect(duplicadasDaProducao([linha('DIA 3'), linha('DIA 3'), linha('— DIA 3 —')], { desde })).toEqual([]);
    expect(duplicadasDaProducao([linha('Dia das Mães 10/5'), linha('Dia das Mães 10/5')], { desde })).toHaveLength(1);
  });

  it('Aviso do Trello: o card IGNORAR e o "DIA N" não dão evento', () => {
    const l: ListasDoQuadro = { quadro: 'quadroFalso', entradas: ['lEntrada'], saidas: [] };
    const acao = (card: Record<string, unknown>) => ({ id: 'a1', type: 'createCard', date: '2026-11-26T12:00:00.000Z', data: { board: { id: 'quadroFalso' }, list: { id: 'lEntrada' }, card } });
    expect(eventosDoAviso(acao({ id: 'c1', name: 'DIA 4' }), l)).toEqual([]);
    expect(eventosDoAviso(acao({ id: 'c1', name: 'CINEMA', labels: [{ name: 'IGNORAR' }] }), l)).toEqual([]);
    expect(eventosDoAviso(acao({ id: 'c1', name: 'Dia das Mães 10/5' }), l)).toHaveLength(1);
  });

  it('Filmes: a sessão ligada à IGNORAR fica vazia, sem o à mão, e não é achada pelo nome', () => {
    const quadro: QuadroLido = {
      listas: [],
      campos: [],
      etiquetas: [
        { id: 'eIgn', nome: 'IGNORAR' },
        { id: 'eSuper', nome: 'SUPERCINE' },
        { id: 'eIgn2', nome: 'Ignorar' },
      ],
    } as unknown as QuadroLido;
    const pracas = pracasDaConfiguracao({});
    const env = { TRELLO_FILMES_ETIQUETAS_SESSAO: 'Supercine=eIgn,Cinema=eIgn2,Ignorar=eIgn', LIGADO_A_MAO: JSON.stringify(['filmes.sessao.SUPERCINE', 'filmes.sessao.CINEMA', 'G5.entrada']) };
    const c = filmesDaConfiguracao(env, { pracas, sessoes: ['Supercine', 'Cinema', 'Ignorar'] });
    const limpo = semIgnorarNosFilmes(c, quadro);
    expect(limpo.sessoes.map((s) => s.etiqueta)).toEqual(['', '', '']);
    expect(limpo.aMao).toEqual([]);
    const ligado = ligarOsFilmesPeloNome(limpo, quadro, { primeiraVez: false });
    // a sessão chamada "Ignorar" não liga na etiqueta IGNORAR
    expect(ligado.sessoes.map((s) => s.etiqueta)).toEqual(['eSuper', '', '']);
    expect(estadoDosFilmes(ligado, quadro, pracas).excecoes.some((e) => e.como === 'mao')).toBe(false);
    // sem IGNORAR, nada muda
    const sem = filmesDaConfiguracao({ TRELLO_FILMES_ETIQUETAS_SESSAO: 'Supercine=eSuper' }, { pracas, sessoes: ['Supercine'] });
    expect(semIgnorarNosFilmes(sem, quadro)).toBe(sem);
  });
});

describe('ignorarCard nos leitores do servidor', () => {
  const QUADRO = { listas: [], campos: [], etiquetas: [{ id: 'eIgn', nome: 'IGNORAR' }, { id: 'eSuper', nome: 'SUPERCINE' }, { id: 'eFilme', nome: 'FILME' }] };
  const pracas = pracasDaConfiguracao({});

  it('a migração da Configuração: limpa a IGNORAR, guarda o à mão das outras seções, e não roda de novo', () => {
    const env = {
      TRELLO_FILMES_ETIQUETAS: 'eFilme',
      TRELLO_FILMES_ETIQUETAS_SESSAO: 'Supercine=eIgn,Corujão=eIgn',
      LIGADO_A_MAO: JSON.stringify(['G5.entrada', 'card.prioridade.ALTA', 'filmes.sessao.SUPERCINE', 'filmes.sessao.CORUJAO']),
    };
    const m = migracaoDoIgnorar(env, QUADRO, { pracas, sessoes: ['Supercine', 'Corujão'], primeiraVez: false });
    expect(m).toEqual({ TRELLO_FILMES_ETIQUETAS: 'eFilme', TRELLO_FILMES_ETIQUETAS_SESSAO: '', LIGADO_A_MAO: JSON.stringify(['G5.entrada', 'card.prioridade.ALTA']) });
    expect(migracaoDoIgnorar({ ...env, ...m }, QUADRO, { pracas, sessoes: ['Supercine', 'Corujão'], primeiraVez: false })).toBeNull();
    expect(migracaoDoIgnorar(env, null, { pracas, sessoes: [], primeiraVez: false })).toBeNull();
  });

  it('a seção Filmes nunca mostra a IGNORAR ligada à mão (o caso da captura)', () => {
    const env = { TRELLO_FILMES_ETIQUETAS_SESSAO: 'Supercine=eIgn,Cinema=eIgn' };
    const s = secaoDosFilmes(env, QUADRO, { primeiraVez: true, pracas, sessoes: ['Supercine', 'Cinema'] });
    expect(s.proposta.aMao).toEqual([]);
    expect(s.proposta.sessoes).toEqual([
      { nome: 'Supercine', etiqueta: 'eSuper' },
      { nome: 'Cinema', etiqueta: '' },
    ]);
    expect(JSON.stringify(s.estado)).not.toContain('IGNORAR');
  });

  it('o Padeiro (filmes recentes): a exibição de card IGNORAR ou "DIA N" não entra', () => {
    const exibicao = (id: string, extra: Record<string, unknown>) => ({ __id: id, filme: [{ id: 'recF', title: 'O Retorno (2021)' }], data_de_exibicao: '2026-11-28T23:00:00.000Z', sessao: [{ title: 'Supercine' }], ...extra });
    const filmes = [{ __id: 'recF', titulo: 'O Retorno', ano_de_producao: 2021, nome_da_pasta: 'O RETORNO (2021)' }];
    expect(filmesRecentes({ exibicoes: [exibicao('e1', { labels: ['IGNORAR'] }), exibicao('e2', { exibicao: 'DIA 2' })], filmes, hoje: '2026-11-28' })).toEqual([]);
    expect(filmesRecentes({ exibicoes: [exibicao('e3', { exibicao: 'Supercine 28/11' })], filmes, hoje: '2026-11-28' })).toHaveLength(1);
  });

  describe('a produção da arte (Produções, releitura, Duplicadas, andamento) e as exibições, lidas do Postgres', () => {
    const PRODUCAO = [
      { __id: 'r1', card_ID: 'c1', claquete: 'DIA 3', data_entrada: '2026-11-27T12:00:00Z' },
      { __id: 'r2', card_ID: 'c2', claquete: 'Dia das Mães 10/5', data_entrada: '2026-11-27T12:00:00Z' },
      { __id: 'r3', card_ID: 'c3', claquete: '— DIA 4 —', data_entrada: '2026-11-27T12:00:00Z' },
    ];
    const EXIBICOES = [
      { __id: 'e1', card_ID: 'c10', card: 'c10', exibicao: 'Supercine 28/11', labels: ['IGNORAR'], filme: [{ id: 'recF', title: 'O Retorno (2021)' }], sessao: [{ title: 'Supercine' }], data_de_exibicao: '2026-11-28T23:00:00Z', data: '2026-11-28' },
      { __id: 'e2', card_ID: 'c11', card: 'c11', exibicao: 'DIA 2', labels: null, filme: [{ id: 'recF', title: 'O Retorno (2021)' }], sessao: [{ title: 'Supercine' }], data_de_exibicao: '2026-11-28T23:00:00Z', data: '2026-11-28' },
      { __id: 'e3', card_ID: 'c12', card: 'c12', exibicao: 'Supercine 29/11', labels: null, filme: [{ id: 'recF', title: 'O Retorno (2021)' }], sessao: [{ title: 'Supercine' }], data_de_exibicao: '2026-11-29T23:00:00Z', data: '2026-11-29' },
    ];
    const trello = () =>
      criarTrello(
        { TEABLE_PG_URL: 'postgres://teste', TEABLE_PG_ESQUEMA: 'bse_teste', ...comTabelas({ ARTE_producao: 'producao_teste', exibicoes: 'exibicoes_teste', filmes: 'filmes_teste' }) },
        {
          consultar: async (sql: string) => {
            if (sql.includes('producao_teste')) return PRODUCAO;
            if (sql.includes('exibicoes_teste')) return EXIBICOES;
            if (sql.includes('filmes_teste')) return [{ __id: 'recF', titulo: 'O Retorno' }];
            return [];
          },
          buscar: async () => ({ ok: false, status: 404, json: async () => ({}), text: async () => '' }),
        },
      );

    it('Produções, releitura, Duplicadas e o card aberto: só a linha de verdade', async () => {
      const t = trello();
      if (!t.temProducao) return expect.fail('a produção da arte não foi configurada no teste');
      const claquetes = (ls: { claquete: string }[] | null) => (ls ?? []).map((l) => l.claquete);
      expect(claquetes(await t.producaoInteira())).toEqual(['Dia das Mães 10/5']);
      expect(claquetes(await t.producaoAlteradaDesde('2026-11-01T00:00:00Z'))).toEqual(['Dia das Mães 10/5']);
      expect(claquetes(await t.producaoDoPeriodo(30))).toEqual(['Dia das Mães 10/5']);
      expect(claquetes(await t.producaoDosCards(['c1', 'c2', 'c3']))).toEqual(['Dia das Mães 10/5']);
      expect(claquetes(await t.claquetesRecentes(30))).toEqual(['Dia das Mães 10/5']);
    });

    it('Filmes (a fila, a agenda e o Padeiro, a carga das Produções): só a exibição de verdade', async () => {
      const t = trello();
      expect((await t.filmesProximos(14)).map((f: { card: string }) => f.card)).toEqual(['c12']);
      expect((await t.linhasDosFilmesRecentes('2026-11-01', '2026-12-31')).exibicoes.map((e: { __id: string }) => e.__id)).toEqual(['e3']);
      expect([...(await t.exibicoesDosCards()).keys()]).toEqual(['c12']);
    });
  });
});
