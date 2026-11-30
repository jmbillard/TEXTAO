import { describe, expect, it } from 'vitest';
import { datasDoResumo, faltaParaOPrazo, instanteEscrito, papelNoPlural, pessoaPeloNome, quemRevisou } from '../src/modelo/cardResumido';

/* O card resumido da Agenda da fila (#241): o card universal reduzido, com as pessoas em três seções, as datas no
   cabeçalho e a rubrica de quem revisou. */
describe('o card resumido da Agenda (#241)', () => {
  it('o rótulo de cada seção das pessoas: o plural só com mais de uma', () => {
    expect(papelNoPlural('redator', 1)).toBe('Redator');
    expect(papelNoPlural('redator', 2)).toBe('Redatores');
    expect(papelNoPlural('editor', 0)).toBe('Editor');
    expect(papelNoPlural('editor', 3)).toBe('Editores');
    expect(papelNoPlural('designer', 1)).toBe('Designer');
    expect(papelNoPlural('designer', 2)).toBe('Designers');
  });

  it('o instante como o cabeçalho escreve, em São Paulo: "ter 24/11 · 9h40"', () => {
    expect(instanteEscrito('2026-11-24T12:40:00.000Z')).toBe('ter 24/11 · 9h40');
    // a hora cheia sem os minutos, e a noite que em UTC já é o dia seguinte
    expect(instanteEscrito('2026-11-27T01:00:00.000Z')).toBe('qui 26/11 · 22h');
    expect(instanteEscrito('')).toBe('');
    expect(instanteEscrito('nada')).toBe('');
  });

  describe('quantos dias faltam para o prazo', () => {
    // domingo, 29/11, 10h de São Paulo
    const agora = Date.parse('2026-11-29T13:00:00.000Z');
    it('os dias do calendário, com o plural', () => {
      expect(faltaParaOPrazo('2026-12-01T18:00:00.000Z', agora)).toEqual({ texto: 'faltam 2 dias', atrasou: false });
      expect(faltaParaOPrazo('2026-11-30T18:00:00.000Z', agora)).toEqual({ texto: 'falta 1 dia', atrasou: false });
      // o prazo de amanhã cedo ainda é amanhã (o dia de São Paulo, não 24 horas)
      expect(faltaParaOPrazo('2026-11-30T11:00:00.000Z', agora)).toEqual({ texto: 'falta 1 dia', atrasou: false });
    });
    it('à noite, quando em UTC já é o dia seguinte, conta pelo dia de São Paulo (#267)', () => {
      // domingo, 29/11, 22h20 de São Paulo (segunda, 30/11, 1h20 em UTC): o prazo de terça, 1/12, 12h, faltam 2 dias
      const noite = Date.parse('2026-11-30T01:20:00.000Z');
      expect(faltaParaOPrazo('2026-12-01T15:00:00.000Z', noite)).toEqual({ texto: 'faltam 2 dias', atrasou: false });
      expect(faltaParaOPrazo('2026-11-30T15:00:00.000Z', noite)).toEqual({ texto: 'falta 1 dia', atrasou: false });
    });
    it('"hoje" no dia do prazo, até a hora dele; depois, "atrasou"', () => {
      expect(faltaParaOPrazo('2026-11-29T21:00:00.000Z', agora)).toEqual({ texto: 'hoje', atrasou: false });
      expect(faltaParaOPrazo('2026-11-29T12:00:00.000Z', agora)).toEqual({ texto: 'atrasou', atrasou: true });
      expect(faltaParaOPrazo('2026-11-27T18:00:00.000Z', agora)).toEqual({ texto: 'atrasou', atrasou: true });
    });
  });

  describe('as datas do cabeçalho', () => {
    const agora = Date.parse('2026-11-29T13:00:00.000Z');
    it('o entregue: quando entrou e quando foi entregue', () => {
      expect(datasDoResumo({ entrada: '2026-11-24T12:40:00.000Z', entrega: '2026-11-26T21:12:00.000Z', prazo: '2026-11-27T18:00:00.000Z' }, agora)).toEqual({
        entrou: 'ter 24/11 · 9h40',
        entregue: 'qui 26/11 · 18h12',
        prazo: null,
      });
    });
    it('o não entregue: some o "entregue"; com prazo, o prazo e quantos dias faltam', () => {
      expect(datasDoResumo({ entrada: '2026-11-27T19:20:00.000Z', entrega: null, prazo: '2026-12-01T18:00:00.000Z' }, agora)).toEqual({
        entrou: 'sex 27/11 · 16h20',
        entregue: '',
        prazo: { quando: 'ter 1/12 · 15h', falta: 'faltam 2 dias', atrasou: false },
      });
      expect(datasDoResumo({ entrada: '', entrega: null, prazo: '2026-11-28T18:00:00.000Z' }, agora).prazo).toEqual({ quando: 'sáb 28/11 · 15h', falta: 'atrasou', atrasou: true });
    });
    it('sem prazo e sem entrega, só o "entrou"', () => {
      expect(datasDoResumo({ entrada: '2026-11-27T19:20:00.000Z', entrega: null, prazo: null }, agora)).toEqual({ entrou: 'sex 27/11 · 16h20', entregue: '', prazo: null });
    });
  });

  it('quem revisou: a rubrica, ou "você" quando foi a própria pessoa', () => {
    expect(quemRevisou({ nome: 'Jean Bastos', email: 'jean@exemplo.com' }, 'outra@exemplo.com')).toBe('Jean B.');
    expect(quemRevisou({ nome: 'Jean Bastos', email: 'Jean@Exemplo.com' }, 'jean@exemplo.com')).toBe('você');
    expect(quemRevisou(null, 'jean@exemplo.com')).toBe('');
    expect(quemRevisou({ nome: 'Jean Bastos', email: '' }, '')).toBe('Jean B.');
  });

  it('a pessoa do card pelo nome: o e-mail e o papel que o PROMeiro sabe (o mesmo nome em dois papéis, o do papel pedido)', () => {
    const pessoas = [
      { nome: 'Ana Souza', email: 'ana@exemplo.com', papel: 'Redator' },
      { nome: 'Ana Souza', email: 'ana.editora@exemplo.com', papel: 'Editor' },
      { nome: 'Bruno Sá', email: 'bruno@exemplo.com', papel: 'Designer' },
    ];
    expect(pessoaPeloNome(pessoas, 'ana souza', 'Editor')).toEqual({ nome: 'Ana Souza', email: 'ana.editora@exemplo.com', papel: 'Editor' });
    expect(pessoaPeloNome(pessoas, 'Bruno Sa', 'Redator')).toEqual({ nome: 'Bruno Sá', email: 'bruno@exemplo.com', papel: 'Designer' });
    expect(pessoaPeloNome(pessoas, 'Caio Reis', 'Redator')).toEqual({ nome: 'Caio Reis', email: '', papel: 'Redator' });
  });
});
