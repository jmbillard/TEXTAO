import { describe, expect, it } from 'vitest';
import { ajusteAMao, ehAlta, lerAjuste, nivelDaPrioridade, prioridadeQueVale } from '../src/modelo/prioridade';
import { frasesDaLinhaDoTempo, type EventoDaLinha } from '../src/modelo/linhaDoTempo';

/* A prioridade (#247): com ou sem, sem a MÉDIA. A lista do e-mail dá a prioridade; o ajuste à mão vale mais até a lista
   seguinte mudar aquela claquete. */

describe('a leitura sem MÉDIA', () => {
  it('só a ALTA é prioridade, sem caixa nem acento; a MÉDIA e o resto são "sem prioridade"', () => {
    for (const v of ['ALTA', 'alta', ' Alta ', 'ÁLTA']) expect(ehAlta(v), v).toBe(true);
    for (const v of ['MÉDIA', 'MEDIA', 'média', 'BAIXA', '', null, undefined, 'ALTÍSSIMA']) expect(ehAlta(v), String(v)).toBe(false);
  });

  it('o nível que a tela e a linha do tempo leem: ALTA ou nada (a MÉDIA vira nada)', () => {
    expect(nivelDaPrioridade('alta')).toBe('ALTA');
    expect(nivelDaPrioridade('MÉDIA')).toBeNull();
    expect(nivelDaPrioridade('')).toBeNull();
    expect(nivelDaPrioridade(null)).toBeNull();
  });

  it('na linha do tempo, a MÉDIA que chegou é "sem prioridade", e a ALTA é "prioridade alta"', () => {
    const ev = (depois: string | null, h: number): EventoDaLinha => ({ tipo: 'campo', campo: 'prioridade', antes: null, depois, quem: null, quando: new Date(2026, 10, 26, h).toISOString() });
    const p = { etapa: 'produzindo', entradaEm: null, entregaEm: null, artes: [], artesQuantidade: null, arquivada: false } as const;
    const frases = frasesDaLinhaDoTempo({ ...p, artes: [] }, [ev('ALTA', 12), ev('MÉDIA', 13)]);
    expect(frases.join(' | ')).toMatch(/prioridade alta.*sem prioridade/);
    expect(frases.join(' | ')).not.toMatch(/média/i);
  });
});

describe('o ajuste à mão × a lista do e-mail', () => {
  it('sem ajuste, vale a lista', () => {
    expect(prioridadeQueVale(true, null)).toBe(true);
    expect(prioridadeQueVale(false, undefined)).toBe(false);
  });

  it('o ajuste vale mais enquanto a lista continua como estava quando ele foi feito', () => {
    // a claquete estava na lista e alguém tirou: continua sem enquanto a lista não mudar
    expect(prioridadeQueVale(true, ajusteAMao(false, true))).toBe(false);
    // não estava e alguém pôs: continua com
    expect(prioridadeQueVale(false, ajusteAMao(true, false))).toBe(true);
  });

  it('a lista seguinte que muda aquela claquete vale mais que o ajuste', () => {
    // tirada à mão quando estava na lista; a lista seguinte não a traz mais e depois a traz de novo: vale a lista
    const tirada = ajusteAMao(false, true);
    expect(prioridadeQueVale(false, tirada)).toBe(false);
    // posta à mão quando não estava; a lista seguinte a traz: vale a lista (com); depois a lista a tira: sem
    const posta = ajusteAMao(true, false);
    expect(prioridadeQueVale(true, posta)).toBe(true);
    // a lista seguinte que tira a claquete posta à mão: vale a lista (sem)
    expect(prioridadeQueVale(false, ajusteAMao(true, true))).toBe(false);
  });

  it('o ajuste guardado se lê de volta, e o que não é ajuste fica de fora', () => {
    const a = ajusteAMao(true, false, { em: '2026-11-29T12:00:00.000Z', por: 'ana@empresa.com' });
    expect(lerAjuste(JSON.stringify(a))).toEqual(a);
    for (const t of [null, '', 'lixo', '{}', '{"com":"sim","listaEra":false}', '[1]']) expect(lerAjuste(t), String(t)).toBeNull();
  });
});
