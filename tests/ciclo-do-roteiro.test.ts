import { describe, expect, it } from 'vitest';
import { cicloDoRoteiro, frasesDoCiclo, type FatosDoCiclo } from '../src/modelo/cicloDoRoteiro';

/* O ciclo do roteiro (#102): o estado e os passos com data, do que o PROMeiro já sabe (a chegada à fila, o envio,
   a Produção e a data da claquete). As horas são as de São Paulo, seja qual for o fuso da máquina. */

// São Paulo é UTC-3 o ano todo
const em = (dia: number, h: number, m = 0, mes = 11) => new Date(Date.UTC(2026, mes - 1, dia, h + 3, m)).toISOString();
const HOJE = '2026-11-27';
const fatos = (f: Partial<FatosDoCiclo> = {}): FatosDoCiclo => ({ chegouEm: em(26, 9, 40), enviadoEm: null, producao: null, dataExibicao: '2026-12-03', ...f });
const situacoes = (f: FatosDoCiclo, hoje = HOJE) => Object.fromEntries(cicloDoRoteiro(f, hoje).passos.map((p) => [p.id, p.situacao]));

describe('o ciclo do roteiro', () => {
  it('o roteiro que chegou à fila e não foi enviado está Em revisão, com quando chegou', () => {
    const c = cicloDoRoteiro(fatos(), HOJE);
    expect(c.estado).toBe('revisao');
    expect(c.passos.map((p) => p.nome)).toEqual(['Escrevendo', 'Em aprovação', 'Para corrigir', 'Aprovado', 'Em revisão', 'Produzindo', 'Entregue', 'Exibido']);
    expect(situacoes(fatos())).toEqual({ escrevendo: 'fora', aprovacao: 'fora', corrigir: 'fora', aprovado: 'fora', revisao: 'agora', produzindo: 'depois', entregue: 'depois', exibido: 'depois' });
    expect(frasesDoCiclo(c.passos)).toEqual(['chegou 26/11, 9h40']);
  });

  it('enviado, com a Produção em Entrada ou em Produzindo, está Produzindo, com quando foi para o Trello', () => {
    for (const etapa of ['entrada', 'produzindo'] as const) {
      const f = fatos({ enviadoEm: em(26, 11, 2), producao: { etapa, entradaEm: em(26, 11, 3), entregaEm: null } });
      const c = cicloDoRoteiro(f, HOJE);
      expect(c.estado).toBe('produzindo');
      expect(situacoes(f)).toMatchObject({ revisao: 'feito', produzindo: 'agora', entregue: 'depois' });
      expect(frasesDoCiclo(c.passos)).toEqual(['chegou 26/11, 9h40', 'no Trello 26/11, 11h02']);
    }
  });

  it('enviado e ainda sem Produção (a produção da arte não foi relida) já está Produzindo', () => {
    const c = cicloDoRoteiro(fatos({ enviadoEm: em(26, 11, 2) }), HOJE);
    expect(c.estado).toBe('produzindo');
    expect(frasesDoCiclo(c.passos)).toEqual(['chegou 26/11, 9h40', 'no Trello 26/11, 11h02']);
  });

  it('a Produção Entregue deixa o roteiro Entregue, com quando foi entregue', () => {
    const c = cicloDoRoteiro(fatos({ enviadoEm: em(26, 11, 2), producao: { etapa: 'entregue', entradaEm: em(26, 11, 3), entregaEm: em(27, 16, 20) } }), HOJE);
    expect(c.estado).toBe('entregue');
    expect(frasesDoCiclo(c.passos)).toEqual(['chegou 26/11, 9h40', 'no Trello 26/11, 11h02', 'entregue 27/11, 16h20']);
  });

  it('a Produção arquivada conta como Entregue', () => {
    const c = cicloDoRoteiro(fatos({ enviadoEm: em(26, 11, 2), producao: { etapa: 'arquivada', entradaEm: em(26, 11, 3), entregaEm: em(27, 16, 20) } }), HOJE);
    expect(c.estado).toBe('entregue');
    expect(frasesDoCiclo(c.passos)).toEqual(['chegou 26/11, 9h40', 'no Trello 26/11, 11h02', 'entregue 27/11, 16h20']);
  });

  it('a data da claquete que já passou deixa o roteiro Exibido; no próprio dia, ainda não', () => {
    const entregue = fatos({ enviadoEm: em(26, 11, 2), producao: { etapa: 'entregue', entradaEm: null, entregaEm: em(27, 16, 20) }, dataExibicao: '2026-11-27' });
    expect(cicloDoRoteiro(entregue, '2026-11-27').estado).toBe('entregue');
    const c = cicloDoRoteiro(entregue, '2026-11-28');
    expect(c.estado).toBe('exibido');
    expect(situacoes(entregue, '2026-11-28')).toMatchObject({ entregue: 'feito', exibido: 'agora' });
    expect(frasesDoCiclo(c.passos)).toEqual(['chegou 26/11, 9h40', 'no Trello 26/11, 11h02', 'entregue 27/11, 16h20', 'foi ao ar 27/11']);
  });

  it('a data que passou com o roteiro ainda na revisão também é Exibido: a claquete foi ao ar', () => {
    const c = cicloDoRoteiro(fatos({ dataExibicao: '2026-11-20' }), HOJE);
    expect(c.estado).toBe('exibido');
    expect(frasesDoCiclo(c.passos)).toEqual(['foi ao ar 20/11', 'chegou 26/11, 9h40']);
  });

  it('o roteiro sem data fica no último estado conhecido', () => {
    for (const dataExibicao of ['', null, 'sem data']) {
      expect(cicloDoRoteiro(fatos({ dataExibicao }), '2030-01-01').estado).toBe('revisao');
      expect(cicloDoRoteiro(fatos({ dataExibicao, producao: { etapa: 'entregue', entradaEm: null, entregaEm: null } }), '2030-01-01').estado).toBe('entregue');
    }
  });

  it('a Produção que voltou da entrega para a produção não mostra a entrega antiga', () => {
    const c = cicloDoRoteiro(fatos({ enviadoEm: em(26, 11, 2), producao: { etapa: 'produzindo', entradaEm: null, entregaEm: em(27, 16, 20) } }), HOJE);
    expect(c.estado).toBe('produzindo');
    expect(c.passos.find((p) => p.id === 'entregue')?.quando).toBeNull();
  });

  it('o Roteiro sendo escrito no PROMeiro (#189) está Escrevendo, com quando começou; o resto ainda não', () => {
    const f = fatos({ chegouEm: null, dataExibicao: '', escrito: 'sendo-escrito', escritoEm: em(25, 8, 5) });
    const c = cicloDoRoteiro(f, HOJE);
    expect(c.estado).toBe('escrevendo');
    expect(situacoes(f)).toEqual({ escrevendo: 'agora', aprovacao: 'depois', corrigir: 'depois', aprovado: 'depois', revisao: 'depois', produzindo: 'depois', entregue: 'depois', exibido: 'depois' });
    expect(frasesDoCiclo(c.passos)).toEqual(['começou 25/11, 8h05']);
  });

  it('sendo escrito, nem a data da claquete que passou o tira do Escrevendo: ele ainda não foi a lugar nenhum', () => {
    expect(cicloDoRoteiro(fatos({ escrito: 'sendo-escrito', dataExibicao: '2026-11-01' }), HOJE).estado).toBe('escrevendo');
  });

  it('o Roteiro escrito e já enviado tem o Escrevendo feito e segue o caminho da fila', () => {
    const f = fatos({ escrito: 'enviado', escritoEm: em(25, 8, 5) });
    expect(cicloDoRoteiro(f, HOJE).estado).toBe('revisao');
    expect(situacoes(f)).toMatchObject({ escrevendo: 'feito', revisao: 'agora' });
  });
});

describe('o ciclo com a aprovação do roteiro (#425)', () => {
  const escrito = (aprovacao: FatosDoCiclo['aprovacao'], f: Partial<FatosDoCiclo> = {}) => fatos({ chegouEm: null, escrito: 'sendo-escrito', escritoEm: em(25, 8, 5), aprovacao, ...f });
  const ap = (estado: 'em-aprovacao' | 'para-corrigir' | 'aprovado', o: { mandouEm?: string; reprovouEm?: string | null; aprovouEm?: string | null } = {}) => ({ estado, desde: em(26, 10), mandouEm: o.mandouEm ?? em(26, 10), reprovouEm: o.reprovouEm ?? null, aprovouEm: o.aprovouEm ?? null });

  it('mandado, está Em aprovação, com quando foi mandado', () => {
    const c = cicloDoRoteiro(escrito(ap('em-aprovacao')), HOJE);
    expect(c.estado).toBe('aprovacao');
    expect(situacoes(escrito(ap('em-aprovacao')))).toMatchObject({ escrevendo: 'feito', aprovacao: 'agora', corrigir: 'depois', aprovado: 'depois' });
    expect(frasesDoCiclo(c.passos)).toContain('mandou para aprovar 26/11, 10h');
    // voltou e foi mandado de novo: a correção, mais antiga, vem antes
    expect(frasesDoCiclo([
      { id: 'aprovacao', nome: '', situacao: 'feito', quando: '2026-12-23T14:30:00-03:00' },
      { id: 'corrigir', nome: '', situacao: 'feito', quando: '2026-12-23T09:50:00-03:00' },
    ])).toEqual(['para corrigir 23/12, 9h50', 'mandou para aprovar 23/12, 14h30']);
  });

  it('a entrega depois do dia da exibição vem depois do "foi ao ar"', () => {
    expect(frasesDoCiclo([
      { id: 'entregue', nome: '', situacao: 'feito', quando: '2027-01-02T10:00:00-03:00' },
      { id: 'exibido', nome: '', situacao: 'agora', quando: '2026-12-30' },
    ])).toEqual(['foi ao ar 30/12', 'entregue 2/1, 10h']);
  });

  it('reprovado, está Para corrigir; aprovado de primeira pula o Para corrigir', () => {
    expect(cicloDoRoteiro(escrito(ap('para-corrigir', { reprovouEm: em(26, 11) })), HOJE).estado).toBe('corrigir');
    const f = escrito(ap('aprovado', { aprovouEm: em(26, 12) }));
    expect(cicloDoRoteiro(f, HOJE).estado).toBe('aprovado');
    expect(situacoes(f)).toMatchObject({ aprovacao: 'feito', corrigir: 'pulou', aprovado: 'agora', revisao: 'depois' });
    expect(situacoes(escrito(ap('aprovado', { reprovouEm: em(26, 11), aprovouEm: em(26, 12) })))).toMatchObject({ corrigir: 'feito' });
  });

  it('depois do Enviar, o aprovado segue o ciclo da fila; o texto mudado volta para Em aprovação', () => {
    const enviado = { escrito: 'enviado' as const, chegouEm: em(26, 13), enviadoEm: em(26, 14) };
    expect(cicloDoRoteiro(escrito(ap('aprovado', { aprovouEm: em(26, 12) }), enviado), HOJE).estado).toBe('produzindo');
    expect(cicloDoRoteiro(escrito(ap('em-aprovacao'), enviado), HOJE).estado).toBe('aprovacao');
  });

  it('o escrito enviado antes da aprovação existir teve a aprovação fora do PROMeiro', () => {
    expect(situacoes(fatos({ escrito: 'enviado', enviadoEm: em(26, 14) }))).toMatchObject({ escrevendo: 'feito', aprovacao: 'fora', corrigir: 'fora', aprovado: 'fora' });
  });
});
