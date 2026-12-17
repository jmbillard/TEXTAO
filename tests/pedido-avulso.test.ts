import { describe, expect, it } from 'vitest';
import { ROTULO_DA_CLASSIFICACAO, artesDoChecklistDoPedido, artesLimpas, claqueteIgual, claqueteSugerida, fraseDasArtes, oQueFalta, producoesParecidas, rascunhoLimpo, rascunhoVazio, type ProducaoParecida } from '../src/modelo/pedidoAvulso';

/* O Pedido avulso (#211): o rascunho com a claquete sugerida, a sugestão das Produções parecidas (só da mesma praça, dos
   últimos 14 dias ou que ainda vão ao ar, as abertas primeiro, até 6), a claquete igual que trava o "criar card novo" e
   as artes como vão ao checklist (a Alteração com o prefixo). */

const HOJE = '2026-12-05';
const p = (id: string, extra: Partial<ProducaoParecida> = {}): ProducaoParecida => ({ id, claquete: `ALTAS ${id}`, praca: 'RJ', atracao: 'Altas Horas', etapa: 'entrada', entradaEm: '2026-12-04T12:00:00Z', exibe: null, ...extra });

describe('a claquete sugerida', () => {
  it('a key da atração e o dia: "ALTAS 05/12"', () => {
    expect(claqueteSugerida({ nome: 'Altas Horas', chaves: ['ALTAS', 'ALTAS HORAS'] }, '2026-12-05')).toBe('ALTAS 05/12');
  });
  it('sem a key, o nome da atração; sem atração, só o dia', () => {
    expect(claqueteSugerida({ nome: 'Show da Noite', chaves: [] }, '2026-12-05')).toBe('SHOW DA NOITE 05/12');
    expect(claqueteSugerida(null, '2026-12-05')).toBe('05/12');
    expect(claqueteSugerida(null, '')).toBe('');
  });
});

describe('as Produções parecidas', () => {
  it('só da mesma praça e da mesma atração, nunca de outra praça', () => {
    const lista = [p('1'), p('2', { praca: 'SP' }), p('3', { atracao: 'Outra', claquete: 'OUTRA 01/12' })];
    expect(producoesParecidas(lista, { praca: 'RJ', atracao: 'Altas Horas' }, HOJE).map((x) => x.id)).toEqual(['1']);
  });
  it('dos últimos 14 dias e as que ainda vão ao ar', () => {
    const lista = [p('velha', { entradaEm: '2026-11-01T12:00:00Z' }), p('no-limite', { entradaEm: '2026-11-21T12:00:00Z' }), p('vai-ao-ar', { entradaEm: '2026-10-01T12:00:00Z', exibe: '2026-12-10' }), p('foi-ao-ar', { entradaEm: '2026-10-01T12:00:00Z', exibe: '2026-12-01' })];
    expect(producoesParecidas(lista, { praca: 'RJ', atracao: 'Altas Horas' }, HOJE).map((x) => x.id)).toEqual(['no-limite', 'vai-ao-ar']);
  });
  it('primeiro as abertas, depois as entregues, as mais novas antes, até 6', () => {
    const lista = [
      p('e1', { etapa: 'entregue', entradaEm: '2026-12-04T10:00:00Z' }),
      p('a1', { entradaEm: '2026-12-01T10:00:00Z' }),
      p('a2', { etapa: 'produzindo', entradaEm: '2026-12-03T10:00:00Z' }),
      p('e2', { etapa: 'entregue', entradaEm: '2026-12-02T10:00:00Z' }),
      p('a3', { entradaEm: '2026-11-30T10:00:00Z' }),
      p('a4', { entradaEm: '2026-11-29T10:00:00Z' }),
      p('a5', { entradaEm: '2026-11-28T10:00:00Z' }),
      p('arq', { etapa: 'arquivada' }),
    ];
    expect(producoesParecidas(lista, { praca: 'rj', atracao: 'altas horas' }, HOJE).map((x) => x.id)).toEqual(['a2', 'a1', 'a3', 'a4', 'a5', 'e1']);
  });
  it('também acha pelo nome da claquete (cada palavra no começo de uma palavra), sem a atração', () => {
    const lista = [p('1', { atracao: '', claquete: 'ALTAS 05/12 CHROMA' }), p('2', { atracao: '', claquete: 'SALTAS 05/12' }), p('3', { atracao: '', claquete: 'ALTAS 05/12', praca: 'SP' })];
    expect(producoesParecidas(lista, { praca: 'RJ', claquete: 'altas chr' }, HOJE).map((x) => x.id)).toEqual(['1']);
    expect(producoesParecidas(lista, { praca: 'RJ', claquete: 'altas' }, HOJE).map((x) => x.id)).toEqual(['1']);
  });
  it('sem praça, ou sem atração e sem claquete, nenhuma', () => {
    expect(producoesParecidas([p('1')], { praca: '', atracao: 'Altas Horas' }, HOJE)).toEqual([]);
    expect(producoesParecidas([p('1')], { praca: 'RJ' }, HOJE)).toEqual([]);
  });
});

describe('a claquete igual', () => {
  const lista = [p('aberta', { claquete: 'ALTAS 05/12' }), p('entregue', { claquete: 'ALTAS 06/12', etapa: 'entregue' }), p('sp', { claquete: 'ALTAS 07/12', praca: 'SP' })];
  it('a Produção aberta com a mesma claquete na mesma praça trava o criar (sem caixa e sem acento)', () => {
    expect(claqueteIgual(lista, 'altas 05/12', 'RJ')?.id).toBe('aberta');
  });
  it('a entregue, a de outra praça e a claquete mudada ("ALTAS 05/12 CHROMA") não travam', () => {
    expect(claqueteIgual(lista, 'ALTAS 06/12', 'RJ')).toBeNull();
    expect(claqueteIgual(lista, 'ALTAS 07/12', 'RJ')).toBeNull();
    expect(claqueteIgual(lista, 'ALTAS 05/12 CHROMA', 'RJ')).toBeNull();
  });
});

describe('o rascunho', () => {
  it('pede a claquete, a praça, ao menos uma arte e a classificação', () => {
    expect(oQueFalta({ claquete: '', praca: '', artes: [], classificacao: '' })).toEqual(['a claquete', 'a praça', 'ao menos uma arte', 'se é Arte nova ou Alteração']);
    expect(oQueFalta({ claquete: 'ALTAS 05/12', praca: 'RJ', artes: ['  '], classificacao: 'nova' })).toEqual(['ao menos uma arte']);
    expect(oQueFalta({ claquete: 'ALTAS 05/12', praca: 'RJ', artes: ['chroma'], classificacao: 'alteracao' })).toEqual([]);
  });
  it('as artes limpas: sem repetir e sem o prefixo; a Arte nova em maiúsculas, a Alteração como foi escrita (#605)', () => {
    expect(artesLimpas(['chroma  1', 'CHROMA 1', 'alteração: selo', '', 3])).toEqual(['CHROMA 1', 'SELO']);
    expect(artesLimpas(['trocar  o Selo', 'TROCAR O SELO', 'alteração: sorteio dia 12'], 'alteracao')).toEqual(['trocar o Selo', 'sorteio dia 12']);
    expect(artesLimpas([`  ${'a'.repeat(130)}`], 'alteracao')).toEqual(['a'.repeat(100)]);
  });
  it('no checklist, a Alteração com "ALTERAÇÃO: " e o texto como foi escrito, e a Nova pelo nome', () => {
    expect(artesDoChecklistDoPedido(['chroma 1', 'selo'], 'alteracao')).toEqual(['ALTERAÇÃO: chroma 1', 'ALTERAÇÃO: selo']);
    expect(artesDoChecklistDoPedido(['chroma 1'], 'nova')).toEqual(['CHROMA 1']);
  });
  it('a frase das artes', () => {
    expect(fraseDasArtes(1, 'alteracao')).toBe('1 alteração');
    expect(fraseDasArtes(2, 'nova')).toBe('2 artes novas');
  });
});

describe('o rascunho guardado (#289)', () => {
  it('a classificação se chama "Arte nova" ou "Alteração"', () => {
    expect(ROTULO_DA_CLASSIFICACAO).toEqual({ nova: 'Arte nova', alteracao: 'Alteração' });
  });
  it('o rascunho sem nada escrito pela pessoa não se guarda; a claquete sugerida sozinha não conta', () => {
    const base = rascunhoLimpo({ praca: 'SP', classificacao: 'alteracao', aberto: true });
    expect(rascunhoVazio(base)).toBe(true);
    expect(rascunhoVazio({ ...base, claquete: 'SUGERIDA 05/12' })).toBe(true);
    expect(rascunhoVazio({ ...base, claquete: 'MINHA', claqueteAMao: true })).toBe(false);
    expect(rascunhoVazio({ ...base, artes: ['VINHETA'] })).toBe(false);
    expect(rascunhoVazio({ ...base, atracao: 'Domingo Show' })).toBe(false);
    expect(rascunhoVazio(base, 1)).toBe(false);
  });
  it('#605: a alteração guardada fica como foi escrita; a guardada antes em maiúsculas volta igual', () => {
    expect(rascunhoLimpo({ classificacao: 'alteracao', artes: ['trocar o Selo'] }).artes).toEqual(['trocar o Selo']);
    expect(rascunhoLimpo({ classificacao: 'alteracao', artes: ['TROCAR O SELO'] }).artes).toEqual(['TROCAR O SELO']);
    expect(rascunhoLimpo({ classificacao: 'nova', artes: ['vinheta'] }).artes).toEqual(['VINHETA']);
  });
});
