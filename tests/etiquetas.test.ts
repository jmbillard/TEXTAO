import { describe, expect, it } from 'vitest';
import { linhaDoTempoDoCard, type EventoDaLinha } from '../src/modelo/linhaDoTempo';
import { ETIQUETAS_DA_EDICAO_INICIAIS, automaticasDaArte, automaticasDaEdicao, escolhasDaArte, etiquetasDaArte, recusaDaListaDaEdicao, tomDaCorDoTrello } from '../src/modelo/etiquetas';

/* As etiquetas do card (#237): as da arte (as do quadro do Trello, com o espelho) e as da edição (do PROMeiro), e as
   automáticas, que aparecem e somem pela regra. */

const arte = (nome: string, feita = false) => ({ nome, feita });

describe('as automáticas da arte', () => {
  it('Alteração enquanto alguma alteração não está pronta', () => {
    expect(automaticasDaArte({ artes: [arte('HOJE', true), arte('ALTERAÇÃO: DIA 13')], etapa: 'produzindo' })).toEqual(['Alteração']);
  });
  it('Em aprovação com todas as artes e alterações marcadas, antes da Entregue', () => {
    expect(automaticasDaArte({ artes: [arte('HOJE', true), arte('ALTERAÇÃO: DIA 13', true)], etapa: 'produzindo' })).toEqual(['Em aprovação']);
    expect(automaticasDaArte({ artes: [arte('HOJE', true)], etapa: 'entregue' })).toEqual([]);
  });
  it('alguma arte desmarcada (ou nenhuma arte): nada', () => {
    expect(automaticasDaArte({ artes: [arte('HOJE', true), arte('AMANHÃ')], etapa: 'produzindo' })).toEqual([]);
    expect(automaticasDaArte({ artes: [], etapa: 'produzindo' })).toEqual([]);
  });
});

describe('as automáticas da edição', () => {
  it('Aguardando arte enquanto alguma arte da Produção não está marcada; com a alteração, Alteração também', () => {
    expect(automaticasDaEdicao({ artes: [arte('HOJE'), arte('ALTERAÇÃO: X')] })).toEqual(['Aguardando arte', 'Alteração']);
    expect(automaticasDaEdicao({ artes: [arte('HOJE', true), arte('ALTERAÇÃO: X', true)] })).toEqual([]);
    expect(automaticasDaEdicao({ artes: [] })).toEqual([]);
  });
});

describe('#391: as automáticas seguem a etapa (#382: Entregue vale como pronto)', () => {
  it('o card entregue sem nada marcado não tem "Alteração" nem "Em aprovação"', () => {
    expect(automaticasDaArte({ artes: [arte('HOJE'), arte('ALTERAÇÃO: DIA 13')], etapa: 'entregue' })).toEqual([]);
    expect(automaticasDaArte({ artes: [arte('HOJE', true), arte('ALTERAÇÃO: DIA 13', true)], etapa: 'entregue' })).toEqual([]);
  });
  it('na edição, a arte entregue não fica "Aguardando arte" nem "Alteração"', () => {
    expect(automaticasDaEdicao({ artes: [arte('HOJE'), arte('ALTERAÇÃO: X')], etapa: 'entregue' })).toEqual([]);
    expect(automaticasDaEdicao({ artes: [arte('HOJE'), arte('ALTERAÇÃO: X')], etapa: 'produzindo' })).toEqual(['Aguardando arte', 'Alteração']);
  });
  it('o card que sai de Entregue volta a contar o que foi marcado', () => {
    expect(automaticasDaArte({ artes: [arte('HOJE', true), arte('ALTERAÇÃO: DIA 13')], etapa: 'produzindo' })).toEqual(['Alteração']);
  });
});

describe('as etiquetas da arte no card', () => {
  it('as do Trello (o status), mais as postas, menos as tiradas, e as automáticas no fim, sem repetir', () => {
    expect(etiquetasDaArte({ status: ['AGUARDANDO MATERIAL', 'PRODUZINDO'], postas: ['Caiu'], tiradas: [], automaticas: ['Alteração'] })).toEqual([
      { nome: 'Aguardando material', automatica: false },
      { nome: 'Caiu', automatica: false },
      { nome: 'Alteração', automatica: true },
    ]);
    expect(etiquetasDaArte({ status: ['AGUARDANDO MATERIAL'], postas: [], tiradas: ['Aguardando material'], automaticas: [] })).toEqual([]);
    // a automática não repete a que já veio do Trello (ela manda)
    expect(etiquetasDaArte({ status: ['EM APROVACAO'], postas: [], tiradas: [], automaticas: ['Em aprovação'] })).toEqual([{ nome: 'Em aprovação', automatica: true }]);
  });
  it('as escolhas: as do quadro, sem o IGNORAR, sem as da etapa e sem as automáticas', () => {
    const quadro = [{ id: 'l1', nome: 'IGNORAR' }, { id: 'l2', nome: 'PRODUZINDO' }, { id: 'l3', nome: 'Aguardando material', cor: 'yellow' }, { id: 'l4', nome: 'Em aprovação' }, { id: 'l5', nome: 'ALTERACAO' }, { id: 'l6', nome: '' }];
    expect(escolhasDaArte(quadro).map((e) => e.nome)).toEqual(['Aguardando material']);
  });
  it('#366: FILMES, como FILME, não é escolha (é a marca do card de filme)', () => {
    const quadro = [{ id: 'l1', nome: 'FILME' }, { id: 'l2', nome: 'FILMES' }, { id: 'l3', nome: 'Filmes' }, { id: 'l4', nome: 'Aguardando material' }];
    expect(escolhasDaArte(quadro).map((e) => e.nome)).toEqual(['Aguardando material']);
  });
  it('a cor do Trello vira um tom da paleta do app', () => {
    expect(tomDaCorDoTrello('yellow')).toBe(4);
    expect(tomDaCorDoTrello('blue')).toBe(1);
    expect(tomDaCorDoTrello(undefined)).toBe(null);
  });
});

describe('a lista das etiquetas da edição', () => {
  it('nasce com as quatro, duas delas automáticas', () => {
    expect(ETIQUETAS_DA_EDICAO_INICIAIS.map((e) => [e.nome, !!e.automatica])).toEqual([
      ['Aguardando arte', true],
      ['Aguardando locução', false],
      ['Em aprovação', false],
      ['Alteração', true],
    ]);
  });
  it('a Configuração recusa o nome vazio, o repetido e a cor fora da paleta, e não tira as automáticas', () => {
    const ok = ETIQUETAS_DA_EDICAO_INICIAIS.map((e) => ({ ...e }));
    expect(recusaDaListaDaEdicao(ok)).toBe('');
    expect(recusaDaListaDaEdicao([...ok, { id: 'x', nome: ' ', cor: 0 }])).not.toBe('');
    expect(recusaDaListaDaEdicao([...ok, { id: 'x', nome: 'aguardando LOCUÇÃO', cor: 0 }])).not.toBe('');
    expect(recusaDaListaDaEdicao([...ok, { id: 'x', nome: 'Revisar', cor: 10 }])).not.toBe('');
    expect(recusaDaListaDaEdicao([...ok, { id: 'y', nome: 'Revisar', cor: 9 }])).toBe('');
    expect(recusaDaListaDaEdicao(ok.filter((e) => e.id !== 'alteracao'))).not.toBe('');
  });
});

describe('as etiquetas na linha do tempo', () => {
  const ev = (tipo: EventoDaLinha['tipo'], quando: string, extra: Partial<EventoDaLinha> = {}): EventoDaLinha => ({ tipo, antes: null, depois: null, quem: null, quando, ...extra });
  it('a automática como evento do sistema; a posta e a tirada, com quem', () => {
    const itens = linhaDoTempoDoCard([
      ev('etiqueta', '2026-11-28T16:00:00Z', { campo: 'Em aprovação', depois: 'automatica' }),
      ev('etiqueta', '2026-11-28T17:00:00Z', { campo: 'Em aprovação', antes: 'automatica' }),
      ev('etiqueta', '2026-11-28T18:00:00Z', { campo: 'Aguardando material', depois: 'posta', quem: 'Caio Lemos' }),
      ev('etiqueta-da-edicao', '2026-11-28T19:00:00Z', { campo: 'Aguardando locução', depois: '2026-11-28', quem: 'Bruno Valença' }),
    ]);
    expect(itens.map((i) => i.texto)).toEqual([
      'Bruno Valença pôs a etiqueta da edição Aguardando locução (a da Pauta de sáb 28/11)',
      'Caio Lemos pôs a etiqueta Aguardando material',
      'a etiqueta Em aprovação saiu (automática)',
      'a etiqueta Em aprovação entrou (automática)',
    ]);
  });
});
