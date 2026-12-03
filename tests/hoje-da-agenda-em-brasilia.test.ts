/* #437: o "hoje" da Agenda (e da fila) segue o relógio de Brasília, como as Produções: quem abre em outro fuso vê o
   mesmo dia aberto. O dia vem de `diaDeBrasilia`, uma data com o dia de São Paulo nos campos locais, que é o que as
   contas de dia da fila leem. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { diaDeBrasilia } from '../src/modelo/prazo';
import { agruparPorDia, eixoDaSemana, isoLocal, montarSemana } from '../src/ui/fila';
import type { Resumo } from '../src/dados/armazenamento';

/** 22h30 de 2/12 em Brasília: em UTC (e em Lisboa, em Tóquio) já é 3/12. */
const DE_NOITE = new Date('2026-12-03T01:30:00Z');
/** 0h30 de 3/12 em Brasília: em Los Angeles ainda é 2/12. */
const DE_MADRUGADA = new Date('2026-12-03T03:30:00Z');

describe('o hoje da Agenda no relógio de Brasília (#437)', () => {
  it('o dia de Brasília vem nos campos locais, em qualquer fuso', () => {
    expect(isoLocal(diaDeBrasilia(DE_NOITE))).toBe('2026-12-02');
    expect(isoLocal(diaDeBrasilia(DE_MADRUGADA))).toBe('2026-12-03');
  });

  it('a semana da Agenda marca como hoje o dia de Brasília', () => {
    const s = montarSemana([], {}, diaDeBrasilia(DE_NOITE));
    expect(s.dias.find((d) => d.marca === 'hoje')?.iso).toBe('2026-12-02');
    expect(s.dias[0].iso).toBe('2026-12-01');
    expect(eixoDaSemana(diaDeBrasilia(DE_NOITE)).dia(0)).toBe('2026-12-02');
  });

  it('a fila separa o que já foi ao ar pelo dia de Brasília', () => {
    const r = (id: string, dataExibicao: string) => ({ id, meta: { dataExibicao } }) as unknown as Resumo;
    const { proximos, exibidos } = agruparPorDia([r('a', '2026-12-02'), r('b', '2026-12-01')], diaDeBrasilia(DE_NOITE));
    expect(proximos.map((g) => g.chave)).toEqual(['2026-12-02']);
    expect(proximos[0].titulo).toMatch(/hoje/i);
    expect(exibidos.map((g) => g.chave)).toEqual(['2026-12-01']);
  });

  it('a Agenda e a fila não leem mais a data do aparelho', () => {
    const tela = readFileSync('src/ui/Biblioteca.tsx', 'utf8');
    expect(tela).toContain('const agora = diaDeBrasilia();');
    expect(tela).not.toMatch(/const agora = new Date\(\);/);
    expect(readFileSync('src/ui/fila.ts', 'utf8')).not.toMatch(/agora = new Date\(\)/);
  });
});
