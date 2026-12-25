import { describe, expect, it } from 'vitest';
import { ATRASO_DA_CASCATA_MS, MAX_NA_CASCATA, criarPassadas } from '../src/ui/passadaDoGrifo';

/* O grifo da prioridade animado (#247): ao abrir a tela, as claquetes grifadas passam o marca-texto uma vez, em
   cascata curta; a mesma claquete que aparece de novo (a tela relida, outra visão) não passa de novo; ligar à mão
   sempre passa, sem esperar a cascata. */

describe('a passada do grifo', () => {
  it('as que aparecem juntas passam em cascata curta, com o atraso limitado', () => {
    const p = criarPassadas();
    const atrasos = Array.from({ length: 12 }, (_, i) => p.aoAparecer(`c${i}`, 1000 + i));
    expect(atrasos.every((a) => a.anima)).toBe(true);
    expect(atrasos.slice(0, 3).map((a) => a.atrasoMs)).toEqual([0, ATRASO_DA_CASCATA_MS, 2 * ATRASO_DA_CASCATA_MS]);
    expect(Math.max(...atrasos.map((a) => a.atrasoMs))).toBe(MAX_NA_CASCATA * ATRASO_DA_CASCATA_MS);
  });

  it('a cascata recomeça depois de uma pausa', () => {
    const p = criarPassadas();
    p.aoAparecer('a', 0);
    p.aoAparecer('b', 10);
    expect(p.aoAparecer('c', 5000).atrasoMs).toBe(0);
  });

  it('a mesma claquete não passa de novo quando aparece outra vez (sem repetir a cada nova renderização)', () => {
    const p = criarPassadas();
    expect(p.aoAparecer('a', 0).anima).toBe(true);
    expect(p.aoAparecer('a', 5000)).toEqual({ anima: false, atrasoMs: 0 });
  });

  it('a montagem dupla do modo estrito (o mesmo instante) conta como uma: anima, com o mesmo atraso', () => {
    const p = criarPassadas();
    p.aoAparecer('x', 0);
    const primeira = p.aoAparecer('a', 1);
    expect(p.aoAparecer('a', 2)).toEqual(primeira);
  });

  it('a que já estava na tela, escondida na coluna recolhida, não passa quando a coluna abre; ligar à mão passa', () => {
    const p = criarPassadas();
    p.chegouEscondida('a', 1);
    expect(p.aoAparecer('a', 2)).toEqual({ anima: false, atrasoMs: 0 });
    expect(p.aoLigar('a', 5000).anima).toBe(true);
  });

  it('ligar à mão sempre passa, já, e a claquete conta como vista', () => {
    const p = criarPassadas();
    p.aoAparecer('a', 0);
    expect(p.aoLigar('a', 5000)).toEqual({ anima: true, atrasoMs: 0 });
    expect(p.aoAparecer('a', 9000).anima).toBe(false);
  });
});
