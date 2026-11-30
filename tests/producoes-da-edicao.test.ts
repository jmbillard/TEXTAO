import { describe, expect, it } from 'vitest';
import { comOCard } from '../src/modelo/producoesPorPraca.ts';
import { PRACAS_DE_FABRICA } from '../src/modelo/pracas.ts';
import type { LinhaDaPauta, ProducaoNaPauta } from '../src/modelo/pauta.ts';
import { COLUNA_DA_EDICAO, EDICAO_DA_COLUNA, contaDasMinhas, dosDiasDaEdicao, estadoDaLinha, semanasDaEdicao, soAsMinhas, telaDaEdicao } from '../src/modelo/producoesDaEdicao.ts';

/* #236: as Produções da edição. A mesma tela das Produções do design, com as claquetes da pauta da praça de quem edita:
   Entrada (na pauta, ninguém pegou), Produzindo (editando) e Entregue (editada, os últimos 3 dias). A regra é pura. */

const HOJE = '2026-11-25';
const producao = (id: string, praca: string, over: Partial<ProducaoNaPauta> = {}): ProducaoNaPauta => ({ id, claquete: id, praca, etapa: 'produzindo', artes: 2, prontas: 1, designers: ['Dora Lima'], alta: false, entradaEm: null, entregaEm: null, ...over });
const linha = (id: string, texto: string, over: Partial<LinhaDaPauta> = {}): LinhaDaPauta => ({
  id, dia: HOJE, editor: 'Eva Manhã', tipo: 'claquete', texto, turno: { inicio: '06:00', fim: '15:00' }, versoes: [], semVersao: texto, chave: texto.toUpperCase(), producoes: [producao(`p-${id}`, 'G5')], ...over,
});
const ler = (linhas: LinhaDaPauta[], opcoes: Partial<Parameters<typeof telaDaEdicao>[1]> = {}) => telaDaEdicao(linhas, { hoje: HOJE, pracas: PRACAS_DE_FABRICA, minhasPracas: null, todas: false, ...opcoes });
const ids = (t: ReturnType<typeof ler>, praca: string, coluna: 'entrada' | 'produzindo' | 'entregue') => t.blocos.find((b) => b.praca === praca)?.colunas[coluna].map((c) => c.id);

describe('o estado da edição nas colunas', () => {
  it('na pauta é a Entrada; editando, Produzindo; editada, Entregue (e a volta)', () => {
    expect(COLUNA_DA_EDICAO).toEqual({ entrada: 'entrada', editando: 'produzindo', editada: 'entregue' });
    expect(EDICAO_DA_COLUNA).toEqual({ entrada: 'entrada', produzindo: 'editando', entregue: 'editada' });
    expect(estadoDaLinha(linha('a', 'A'))).toBe('entrada');
    expect(estadoDaLinha(linha('a', 'A', { editando: true }))).toBe('editando');
    expect(estadoDaLinha(linha('a', 'A', { editada: true }))).toBe('editada');
  });

  it('cada claquete vai para a coluna do estado dela', () => {
    const t = ler([linha('a', 'Show A'), linha('b', 'Show B', { editando: true }), linha('c', 'Show C', { editada: true })]);
    expect(ids(t, 'G5', 'entrada')).toEqual(['a']);
    expect(ids(t, 'G5', 'produzindo')).toEqual(['b']);
    expect(ids(t, 'G5', 'entregue')).toEqual(['c']);
  });
});

describe('quais claquetes entram', () => {
  it('só as claquetes com Produção: a tarefa, o aviso e a claquete sem Produção ficam de fora', () => {
    const t = ler([linha('a', 'Show A'), linha('t', 'Gravar off', { tipo: 'tarefa', producoes: undefined }), linha('v', 'recado', { tipo: 'aviso', producoes: undefined }), linha('s', 'Sem card', { producoes: [] })]);
    expect(t.blocos.flatMap((b) => [...b.colunas.entrada, ...b.colunas.produzindo, ...b.colunas.entregue]).map((c) => c.id)).toEqual(['a']);
  });

  it('a Entrada é de hoje em diante; o Entregue, dos últimos 7 dias (#284); o editando fica até ser entregue', () => {
    const t = ler([
      linha('ontem', 'Show 1', { dia: '2026-11-24' }),
      linha('amanha', 'Show 2', { dia: '2026-11-26' }),
      linha('ed-antes', 'Show 3', { dia: '2026-11-18', editada: true }),
      linha('ed-ok', 'Show 4', { dia: '2026-11-19', editada: true }),
      linha('editando', 'Show 5', { dia: '2026-11-21', editando: true }),
    ]);
    expect(ids(t, 'G5', 'entrada')).toEqual(['amanha']);
    expect(ids(t, 'G5', 'entregue')).toEqual(['ed-ok']);
    expect(ids(t, 'G5', 'produzindo')).toEqual(['editando']);
    expect(t.entregueDias).toBe(7);
  });

  it('cada editor vê só a sua praça (a da Produção da claquete), de todos os editores dela', () => {
    const linhas = [
      linha('g5', 'Show G5'),
      linha('sp', 'Show SP', { editor: 'Bruno Regis', producoes: [producao('p-sp', 'SP')] }),
      linha('rj', 'RIO Show', { editor: 'Caio Brandão', producoes: [producao('p-rj', 'RJ')] }),
    ];
    const t = ler(linhas, { minhasPracas: ['SP'] });
    expect(t.blocos.map((b) => b.praca)).toEqual(['SP']);
    expect(ids(t, 'SP', 'entrada')).toEqual(['sp']);
  });

  it('o Produtor da edição (e quem é de todas as praças) vê todas, agrupadas por praça na ordem da Configuração', () => {
    const linhas = [linha('sp', 'Show SP', { producoes: [producao('p-sp', 'SP')] }), linha('g5', 'Show G5'), linha('rj', 'RIO Show', { producoes: [producao('p-rj', 'RJ')] })];
    for (const t of [ler(linhas, { todas: true, minhasPracas: ['SP'] }), ler(linhas, { minhasPracas: null })]) {
      expect(t.blocos.map((b) => b.praca)).toEqual(['G5', 'RJ', 'SP', 'INTER']);
      expect(ids(t, 'RJ', 'entrada')).toEqual(['rj']);
    }
  });

  it('com uma Produção por praça, vale a da praça escrita no fim da claquete', () => {
    const t = ler([linha('a', 'Show da Tarde 26/11 SP', { producoes: [producao('p-g5', 'G5'), producao('p-sp', 'SP')] })]);
    const card = t.blocos.find((b) => b.praca === 'SP')!.colunas.entrada[0];
    expect(card.producao).toBe('p-sp');
    expect(t.blocos.find((b) => b.praca === 'G5')!.colunas.entrada).toEqual([]);
  });

  it('os blocos das praças sem opção no Trello (#282) só com card: nada de Filmes; o dos VTs só quando há VT', () => {
    expect(ler([linha('a', 'Show A')]).blocos.map((b) => b.praca)).not.toContain('FILMES');
    expect(ler([linha('a', 'Show A')]).blocos.map((b) => b.praca)).not.toContain('VTS');
    const comVT = ler([linha('vt', 'VT Upfront 2027')]);
    expect(ids(comVT, 'VTS', 'entrada')).toEqual(['vt']);
    // o VT de quem é só do SP: o bloco dos VTs com o VT dele
    const doSP = ler([linha('vt', 'VT Upfront 2027 SP', { producoes: [producao('p-vt', 'SP')] })], { minhasPracas: ['SP'] });
    expect(doSP.blocos.map((b) => b.praca)).toEqual(['VTS', 'SP']);
  });
});

describe('o card da claquete', () => {
  it('a claquete, a atração, o editor, as artes e os designers da Produção; o dia da pauta na ordem e no Entregue', () => {
    const t = ler([linha('a', 'Show A', { editada: true, producoes: [producao('p-a', 'G5', { atracao: 'Show', alta: true, campanhas: [{ id: 'c1', nome: 'Verão' }] })] })]);
    const c = t.blocos[0].colunas.entregue[0];
    expect(c).toMatchObject({ id: 'a', producao: 'p-a', claquete: 'Show A', atracao: 'Show', praca: 'G5', etapa: 'entregue', editor: 'Eva Manhã', designers: ['Dora Lima'], artes: { aProduzir: 2, entregues: 1 }, alta: true, prazo: null, exibe: HOJE, entregaEm: HOJE, semCard: false, campanhas: [{ id: 'c1', nome: 'Verão' }] });
  });

  it('a mesma claquete em dois dias são dois cards (a posição da pauta)', () => {
    const t = ler([linha('a1', 'Show A'), linha('a2', 'Show A', { dia: '2026-11-26' })]);
    expect(ids(t, 'G5', 'entrada')).toEqual(['a1', 'a2']);
  });

  it('o card mudado de coluna vai para a coluna nova (o comOCard das Produções)', () => {
    const t = ler([linha('a', 'Show A')]);
    const c = t.blocos[0].colunas.entrada[0];
    const depois = comOCard(t, { ...c, etapa: 'produzindo' }, PRACAS_DE_FABRICA);
    expect(ids(depois, 'G5', 'entrada')).toEqual([]);
    expect(ids(depois, 'G5', 'produzindo')).toEqual(['a']);
  });
});

describe('meus cards', () => {
  it('as claquetes do próprio editor na pauta, sem caixa nem acento', () => {
    const t = ler([linha('a', 'Show A', { editor: 'eva manha' }), linha('b', 'Show B', { editor: 'Bruno Regis' })]);
    expect(contaDasMinhas(t, 'Eva Manhã')).toBe(1);
    expect(ids(soAsMinhas(t, 'Eva Manhã'), 'G5', 'entrada')).toEqual(['a']);
    // sem o editor ligado, o filtro não filtra
    expect(ids(soAsMinhas(t, null), 'G5', 'entrada')).toEqual(['a', 'b']);
    expect(contaDasMinhas(t, null)).toBe(0);
  });
});

describe('os dias lidos', () => {
  it('do primeiro dia do Entregue até uma semana adiante, e as segundas-feiras dessas semanas', () => {
    expect(dosDiasDaEdicao(HOJE)).toEqual({ de: '2026-11-19', ate: '2026-12-01' });
    // quarta, 25/11: o Entregue de 7 dias (#284) começa na quinta, 19/11: a semana de 16/11, a de 23/11 e a de 30/11
    expect(semanasDaEdicao(HOJE)).toEqual(['2026-11-16', '2026-11-23', '2026-11-30']);
    // segunda, 30/11: o Entregue começa na terça, 24/11, da semana de antes
    expect(semanasDaEdicao('2026-11-30')).toEqual(['2026-11-23', '2026-11-30']);
  });
});
