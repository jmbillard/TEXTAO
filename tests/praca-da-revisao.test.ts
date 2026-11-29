import { describe, expect, it } from 'vitest';
import { pracaNaRevisao } from '../src/modelo/pracaDaRevisao';

/* A praça na revisão (#240): a escolha só fica liberada para o roteiro que veio do upload ou do colar do Word. O que chega
   pela redação (o Roteiro escrito no PROMeiro, com a praça) já traz a praça, e ela fica travada. */

describe('pracaNaRevisao', () => {
  it('o roteiro do upload escolhe a praça', () => {
    expect(pracaNaRevisao({ original: { nome: 'roteiro.docx' }, meta: { praca: 'RJ' } })).toEqual({ travada: false });
  });

  it('o roteiro colado do Word (sem arquivo, sem a redação) escolhe a praça', () => {
    expect(pracaNaRevisao({ meta: { praca: '' } })).toEqual({ travada: false });
    expect(pracaNaRevisao({ meta: { praca: 'SP' } })).toEqual({ travada: false });
  });

  it('o roteiro que chega pela redação, com a praça, fica travado e diz por quê', () => {
    const r = pracaNaRevisao({ escritoDe: 'escrito1', meta: { praca: 'RJ' } });
    expect(r.travada).toBe(true);
    expect(r.motivo).toMatch(/redação/);
  });

  it('o da redação que chegou sem a praça ainda escolhe (o fluxo não veio completo)', () => {
    expect(pracaNaRevisao({ escritoDe: 'escrito1', meta: { praca: '' } })).toEqual({ travada: false });
    expect(pracaNaRevisao({ escritoDe: 'escrito1', meta: {} })).toEqual({ travada: false });
  });
});
