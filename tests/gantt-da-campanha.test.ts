import { describe, expect, it } from 'vitest';
import { atrasadasDaCampanha, barraDaPeca, cargaPorDia, diasDaLinhaDoTempo, ganttDe, gruposDoGantt, numerosDaCampanha, recusaDoGantt, type PecaDaCampanha } from '../src/modelo/ganttDaCampanha';

/* O Gantt das peças da campanha (#256): a barra de cada peça (cheia até hoje, o tracejado até o prazo, o trecho
   vermelho do atraso), as atrasadas do topo (só as abertas com o prazo vencido), os números, os agrupamentos (por
   praça, por atração e por pessoa, com designer, redator e editor), a carga do dia e a escolha lembrada. Claquetes e
   nomes inventados. */

const HOJE = '2026-11-29';
const AGORA = Date.parse('2026-11-29T14:00:00-03:00');
const as = (dia: string, hora = '18:00') => new Date(`${dia}T${hora}:00-03:00`).toISOString();
const peca = (id: string, mais: Partial<PecaDaCampanha> = {}): PecaDaCampanha => ({ id, claquete: id.toUpperCase(), atracao: 'Show Fictício', praca: 'G5', etapa: 'produzindo', designers: [], prazo: null, exibe: null, entradaEm: as('2026-11-24', '10:00'), ...mais });

describe('a barra da peça (#256)', () => {
  const INICIO = '2026-11-23';
  it('a aberta: cheia até hoje e o tracejado de hoje até o prazo', () => {
    const b = barraDaPeca(peca('a', { prazo: as('2026-12-03') }), INICIO, HOJE);
    expect(b).toMatchObject({ ent: 1, ate: 6, aberta: true, atraso: null, resto: [6, 10], prazo: 10 });
  });
  it('a aberta atrasada: cheia até o prazo e o vermelho do dia seguinte até hoje, sem tracejado', () => {
    const b = barraDaPeca(peca('a', { prazo: as('2026-11-27') }), INICIO, HOJE);
    expect(b).toMatchObject({ ent: 1, ate: 6, aberta: true, atraso: [5, 6], resto: null, prazo: 4 });
  });
  it('a entregue com atraso mantém o trecho vermelho depois do prazo, até a entrega', () => {
    const b = barraDaPeca(peca('a', { etapa: 'entregue', prazo: as('2026-11-25'), entregaEm: as('2026-11-27', '11:00') }), INICIO, HOJE);
    expect(b).toMatchObject({ ate: 4, aberta: false, atraso: [3, 4], resto: null });
  });
  it('a entregue no prazo: sem vermelho e sem tracejado', () => {
    const b = barraDaPeca(peca('a', { etapa: 'entregue', prazo: as('2026-11-28'), entregaEm: as('2026-11-26') }), INICIO, HOJE);
    expect(b).toMatchObject({ ate: 3, atraso: null, resto: null });
  });
  it('a exibição no dia dela; sem entrada, a peça começa hoje', () => {
    const b = barraDaPeca(peca('a', { entradaEm: null, exibe: '2026-12-01' }), INICIO, HOJE);
    expect(b).toMatchObject({ ent: 6, ate: 6, exibe: 8, prazo: null });
  });
});

describe('as atrasadas do topo (#256)', () => {
  it('contam só as abertas com o prazo vencido: a entregue com atraso, a sem prazo e a arquivada ficam de fora', () => {
    const pecas = [
      peca('vencida', { prazo: as('2026-11-27') }),
      peca('vencida-hoje', { prazo: as('2026-11-29', '12:00') }),
      peca('vence-hoje-mais-tarde', { prazo: as('2026-11-29', '18:00') }),
      peca('entregue-atrasada', { etapa: 'entregue', prazo: as('2026-11-25'), entregaEm: as('2026-11-27') }),
      peca('sem-prazo'),
      peca('arquivada', { prazo: as('2026-11-20'), arquivada: true }),
      peca('entrada-vencida', { etapa: 'entrada', prazo: as('2026-11-28') }),
    ];
    expect(atrasadasDaCampanha(pecas, AGORA).map((p) => p.id)).toEqual(['vencida', 'entrada-vencida', 'vencida-hoje']);
    expect(numerosDaCampanha(pecas, HOJE, AGORA).atrasadas).toHaveLength(3);
  });
});

describe('os números do topo (#256)', () => {
  it('o período, as peças por praça, as entregues e a próxima exibição', () => {
    const pecas = [
      peca('a', { praca: 'G5', exibe: '2026-11-25', etapa: 'entregue', entregaEm: as('2026-11-25') }),
      peca('b', { praca: 'SP', exibe: '2026-11-30', prazo: as('2026-11-28') }),
      peca('c', { praca: 'G5', exibe: '2026-12-14' }),
      peca('d', { praca: 'G5', exibe: '2026-11-30' }),
    ];
    const n = numerosDaCampanha(pecas, HOJE, AGORA);
    expect(n.periodo).toEqual({ de: '2026-11-24', ate: '2026-12-14', dias: 21, faltam: 15 });
    expect(n.pecas).toBe(4);
    expect(n.porPraca).toEqual([{ praca: 'G5', n: 3 }, { praca: 'SP', n: 1 }]);
    expect(n.entregues).toBe(1);
    expect(n.proxima?.dia).toBe('2026-11-30');
    expect(n.proxima?.pecas.map((p) => p.id)).toEqual(['b', 'd']);
  });
  it('sem peças, sem período nem próxima exibição', () => {
    expect(numerosDaCampanha([], HOJE, AGORA)).toMatchObject({ periodo: null, pecas: 0, proxima: null, atrasadas: [] });
  });
});

describe('a linha do tempo (#256)', () => {
  it('fecha em semanas inteiras: da segunda da entrada mais velha ao domingo do dia mais longe', () => {
    const r = diasDaLinhaDoTempo([peca('a', { entradaEm: as('2026-11-25'), exibe: '2026-12-09' })], HOJE);
    expect(r).toEqual({ inicio: '2026-11-23', n: 21 });
  });
});

describe('os agrupamentos (#256)', () => {
  const pecas = [
    peca('a', { praca: 'SP', atracao: 'Novela Fictícia', designers: ['Lia Furtado', 'Caio Lemos'], redator: 'Rita Lemos', entradaEm: as('2026-11-25') }),
    peca('b', { praca: 'G5', atracao: '', designers: ['Caio Lemos'], editor: 'Bruno Valença', entradaEm: as('2026-11-24') }),
    peca('c', { praca: 'G5', atracao: 'Novela Fictícia', designers: [], entradaEm: as('2026-11-23') }),
  ];
  it('por praça e por atração: um grupo por valor, sem atração por último, as peças pela entrada', () => {
    expect(gruposDoGantt(pecas, 'praca', HOJE).map((g) => [g.nome, g.pecas.map((p) => p.id)])).toEqual([
      ['G5', ['c', 'b']],
      ['SP', ['a']],
    ]);
    expect(gruposDoGantt(pecas, 'atracao', HOJE).map((g) => [g.nome, g.pecas.map((p) => p.id)])).toEqual([
      ['Novela Fictícia', ['c', 'a']],
      ['Sem atração', ['b']],
    ]);
  });
  it('por pessoa: designer, redator e editor (o da Pauta também); a peça de várias pessoas aparece em cada raia', () => {
    const editores = (id: string) => (id === 'c' ? ['Paula Gaspar', 'Bruno Valença'] : []);
    const g = gruposDoGantt(pecas, 'pessoa', HOJE, editores).map((x) => [x.papel, x.nome, x.pecas.map((p) => p.id)]);
    expect(g).toEqual([
      ['designer', 'Caio Lemos', ['b', 'a']],
      ['designer', 'Lia Furtado', ['a']],
      ['redator', 'Rita Lemos', ['a']],
      ['editor', 'Bruno Valença', ['c', 'b']],
      ['editor', 'Paula Gaspar', ['c']],
    ]);
  });
});

describe('a carga do dia (#256)', () => {
  it('quantas peças a pessoa tem em andamento em cada dia: a entregue até a entrega, a aberta até o prazo ou hoje', () => {
    const INICIO = '2026-11-23';
    const pecas = [
      peca('entregue', { etapa: 'entregue', entradaEm: as('2026-11-23'), entregaEm: as('2026-11-25') }),
      peca('aberta', { entradaEm: as('2026-11-24'), prazo: as('2026-12-01') }),
      peca('sem-prazo', { entradaEm: as('2026-11-27') }),
    ];
    expect(cargaPorDia(pecas, INICIO, 10, HOJE)).toEqual([1, 2, 2, 1, 2, 2, 2, 1, 1, 0]);
  });
});

describe('a escolha lembrada (#256)', () => {
  it('vale a escala e o agrupamento; sem escolha ou torta, o dia por praça', () => {
    expect(ganttDe({ 'campanha.gantt': { escala: 'semana', agrupamento: 'pessoa' } })).toEqual({ escala: 'semana', agrupamento: 'pessoa' });
    expect(ganttDe({ 'campanha.gantt': { escala: 'mes', agrupamento: 'pessoa' } })).toEqual({ escala: 'dia', agrupamento: 'praca' });
    expect(ganttDe(undefined)).toEqual({ escala: 'dia', agrupamento: 'praca' });
    expect(recusaDoGantt({ escala: 'dia', agrupamento: 'atracao' })).toBe('');
    expect(recusaDoGantt({ escala: 'dia' })).not.toBe('');
  });
});

describe('o filme sem sessão no Gantt por atração', () => {
  it('vai para o "Sem atração"', () => {
    const grupos = gruposDoGantt([peca('filme', { atracao: 'O Farol', atracaoDoFilme: true }), peca('sem', { atracao: '' })], 'atracao', HOJE);
    expect(grupos.map((g) => [g.nome, g.pecas.map((p) => p.id).sort()])).toEqual([['Sem atração', ['filme', 'sem']]]);
  });
});
