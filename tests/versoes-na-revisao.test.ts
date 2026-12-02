import { describe, expect, it } from 'vitest';
import { versoesNaRevisao } from '../src/modelo/cadeado';

/* #377: as versões do texto na linha do tempo da revisão. No modo privado (ACESSO=privado) quem revisa (pode editar o
   roteiro) passa a vê-las; o restaurar continua de quem podia restaurar (o dono, ou todos no modo aberto). */

describe('versoesNaRevisao (#377)', () => {
  const base = { comServidor: true, sou: false, aberto: false, podeEditar: false };
  it('no modo privado, quem revisa vê as versões, sem o restaurar', () => {
    expect(versoesNaRevisao({ ...base, podeEditar: true })).toEqual({ ve: true, restaura: false });
  });
  it('quem só lê, no privado, não vê', () => {
    expect(versoesNaRevisao(base)).toEqual({ ve: false, restaura: false });
  });
  it('o dono e o modo aberto veem e restauram', () => {
    expect(versoesNaRevisao({ ...base, sou: true })).toEqual({ ve: true, restaura: true });
    expect(versoesNaRevisao({ ...base, aberto: true })).toEqual({ ve: true, restaura: true });
  });
  it('sem servidor, nada', () => {
    expect(versoesNaRevisao({ ...base, comServidor: false, sou: true })).toEqual({ ve: false, restaura: false });
  });
});
