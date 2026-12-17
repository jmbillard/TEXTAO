import { describe, expect, it } from 'vitest';
import { PREFIXO_DA_ALTERACAO, comOPrefixo, ehAlteracao, itensDaLinhaDoTempo, semOPrefixo, separarAsAlteracoes } from '../src/modelo/alteracoes';
import { linhaDoTempoDoCard, type EventoDaLinha } from '../src/modelo/linhaDoTempo';

/* As alterações (#234): uma lista própria no card, separada das artes do pedido. No checklist do Trello, a alteração
   é um item com "ALTERAÇÃO: " na frente; ao ler de volta, o prefixo a põe de novo na lista das alterações. */

describe('o prefixo da alteração', () => {
  it('a alteração vai ao checklist com "ALTERAÇÃO: " na frente, sem repetir, e o texto na caixa em que foi escrito (#605)', () => {
    expect(PREFIXO_DA_ALTERACAO).toBe('ALTERAÇÃO: ');
    expect(comOPrefixo('sorteio dia 13')).toBe('ALTERAÇÃO: sorteio dia 13');
    expect(comOPrefixo('Trocar o selo da Globo')).toBe('ALTERAÇÃO: Trocar o selo da Globo');
    expect(comOPrefixo('ALTERAÇÃO: SORTEIO')).toBe('ALTERAÇÃO: SORTEIO');
    expect(comOPrefixo('alteração: sorteio')).toBe('ALTERAÇÃO: sorteio');
  });
  it('a leitura de volta reconhece o prefixo como o Trello o deixar (sem acento, minúsculas, sem espaço)', () => {
    for (const n of ['ALTERAÇÃO: SORTEIO', 'alteração: sorteio', 'ALTERACAO:SORTEIO', '  Alteracao :  sorteio']) {
      expect(ehAlteracao(n), n).toBe(true);
      expect(semOPrefixo(n).toUpperCase(), n).toBe('SORTEIO');
    }
    expect(ehAlteracao('SORTEIO DIA 13')).toBe(false);
    expect(ehAlteracao('ALTERAÇÕES DO ELENCO')).toBe(false);
    expect(semOPrefixo('HOJE')).toBe('HOJE');
  });
  it('separa as artes do pedido das alterações, na ordem', () => {
    const artes = [{ nome: 'HOJE' }, { nome: 'ALTERAÇÃO: DIA 13' }, { nome: 'AMANHÃ' }, { nome: 'alteracao: selo' }, {}];
    const s = separarAsAlteracoes(artes);
    expect(s.artes.map((a) => a.nome)).toEqual(['HOJE', 'AMANHÃ', undefined]);
    expect(s.alteracoes.map((a) => a.nome)).toEqual(['ALTERAÇÃO: DIA 13', 'alteracao: selo']);
  });
});

describe('a alteração na linha do tempo', () => {
  const ev = (tipo: EventoDaLinha['tipo'], quando: string, extra: Partial<EventoDaLinha> = {}): EventoDaLinha => ({ tipo, antes: null, depois: null, quem: null, quando, ...extra });
  it('incluída e marcada, sem o prefixo', () => {
    const itens = linhaDoTempoDoCard([
      ev('arte-incluida', '2026-11-28T16:00:00Z', { depois: 'ALTERAÇÃO: DIA 13', quem: 'Bruno Valença' }),
      ev('arte-marcada', '2026-11-28T17:00:00Z', { depois: 'ALTERAÇÃO: DIA 13', quem: 'Caio Lemos' }),
      ev('arte-incluida', '2026-11-28T18:00:00Z', { depois: 'VINHETA', quem: 'Caio Lemos' }),
    ]);
    expect(itens.map((i) => i.texto)).toEqual(['Caio Lemos incluiu VINHETA', 'Caio Lemos marcou a alteração DIA 13', 'Bruno Valença incluiu a alteração DIA 13']);
  });
  it('os itens de uma vez: as alterações à parte das artes', () => {
    expect(itensDaLinhaDoTempo(['ALTERAÇÃO: A', 'ALTERAÇÃO: B'])).toBe('a alteração A, B');
    expect(itensDaLinhaDoTempo(['HOJE', 'ALTERAÇÃO: B'])).toBe('HOJE e a alteração B');
    expect(itensDaLinhaDoTempo(['HOJE (RDP)', 'HOJE (CRT)'])).toBe('HOJE (RDP), HOJE (CRT)');
  });
});

describe('a conta das artes (#248, #569): um número só, a mesma escrita em toda tela', () => {
  it('"N de M", com as do pedido e as alterações juntas', async () => {
    const { contaDasProntas, contaDasArtes } = await import('../src/modelo/alteracoes');
    expect(contaDasProntas([{ feita: true }, { feita: true }, { feita: false }, { feita: true }])).toMatchObject({ prontas: 3, total: 4, texto: '3 de 4' });
    expect(contaDasProntas([{ feita: false }])).toMatchObject({ prontas: 0, total: 1, texto: '0 de 1' });
    expect(contaDasProntas([])).toMatchObject({ prontas: 0, total: 0, texto: 'nenhuma arte' });
    expect(contaDasArtes(3, 5)).toMatchObject({ prontas: 3, total: 5, texto: '3 de 5' });
    // a marcada a mais no checklist não passa do total
    expect(contaDasArtes(7, 5).texto).toBe('5 de 5');
  });
  it('com a palavra, o singular e o plural concordam com o total', async () => {
    const { contaDasArtes } = await import('../src/modelo/alteracoes');
    expect(contaDasArtes(0, 1, 'produzindo', { palavra: true }).texto).toBe('0 de 1 arte');
    expect(contaDasArtes(1, 1, null, { palavra: true }).texto).toBe('1 de 1 arte');
    expect(contaDasArtes(2, 5, 'entrada', { palavra: true }).texto).toBe('2 de 5 artes');
    expect(contaDasArtes(0, 0, 'entrada', { palavra: true }).texto).toBe('nenhuma arte');
  });
  it('o número e a palavra em separado, para a tela que os desenha diferente (a Fila)', async () => {
    const { contaDasArtes } = await import('../src/modelo/alteracoes');
    expect(contaDasArtes(1, 4, 'produzindo')).toMatchObject({ numero: '1 de 4', palavra: 'artes' });
    expect(contaDasArtes(0, 1)).toMatchObject({ numero: '0 de 1', palavra: 'arte' });
    expect(contaDasArtes(0, 4, 'entregue')).toMatchObject({ numero: '4', palavra: 'artes', texto: '' });
  });
  it('#382: só em produção; o card entregue não conta (Entregue vale como pronto), e o que volta conta de novo', async () => {
    const { contaDasProntas, contaDasArtes, contaAsProntas } = await import('../src/modelo/alteracoes');
    const nenhuma = [{ feita: false }, { feita: false }, { feita: false }];
    expect(contaDasProntas(nenhuma, 'entregue')).toMatchObject({ prontas: 3, total: 3, texto: '' });
    expect(contaDasProntas(nenhuma, 'produzindo')).toMatchObject({ prontas: 0, total: 3, texto: '0 de 3' });
    expect(contaDasProntas(nenhuma, 'entrada').texto).toBe('0 de 3');
    // com a palavra, o entregue diz só quantas são
    expect(contaDasArtes(0, 3, 'entregue', { palavra: true }).texto).toBe('3 artes');
    expect(contaDasArtes(1, 1, 'entregue', { palavra: true }).texto).toBe('1 arte');
    expect(contaAsProntas('entregue')).toBe(false);
    expect(contaAsProntas('produzindo')).toBe(true);
    expect(contaAsProntas(null)).toBe(true);
  });
  it('#395: Arquivada vale como pronto, como a Entregue', async () => {
    const { contaDasProntas, contaAsProntas } = await import('../src/modelo/alteracoes');
    expect(contaAsProntas('arquivada')).toBe(false);
    expect(contaDasProntas([{ feita: false }, { feita: true }], 'arquivada')).toMatchObject({ prontas: 2, total: 2, texto: '' });
  });
});

describe('#566: a caixinha do Entregar diz o que faltava', () => {
  const arte = (nome: string, feita: boolean) => ({ nome, feita });
  it('conta as artes e as alterações sem marcar, cada uma na lista dela', async () => {
    const { oQueFaltava } = await import('../src/modelo/alteracoes');
    expect(oQueFaltava([arte('HOJE', false), arte('AMANHÃ', false), arte('SÁBADO', true), arte('ALTERAÇÃO: SORTEIO', false), arte('ALTERAÇÃO: LOGO', true)])).toEqual({ artes: 2, alteracoes: 1 });
    expect(oQueFaltava([arte('HOJE', true), arte('ALTERAÇÃO: LOGO', true)])).toEqual({ artes: 0, alteracoes: 0 });
    expect(oQueFaltava([])).toEqual({ artes: 0, alteracoes: 0 });
  });
  it('o texto concorda no singular e no plural; com tudo marcado, nada', async () => {
    const { textoDoQueFaltava } = await import('../src/modelo/alteracoes');
    expect(textoDoQueFaltava({ artes: 2, alteracoes: 1 })).toBe('2 artes e 1 alteração sem marcar');
    expect(textoDoQueFaltava({ artes: 1, alteracoes: 0 })).toBe('1 arte sem marcar');
    expect(textoDoQueFaltava({ artes: 0, alteracoes: 3 })).toBe('3 alterações sem marcar');
    expect(textoDoQueFaltava({ artes: 0, alteracoes: 0 })).toBe('');
  });
});
