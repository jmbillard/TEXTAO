/* A grade dos pontos da folha (#460): a linha de base da primeira linha e a medida no pixel do aparelho. */
import { describe, expect, it } from 'vitest';
import { linhaDeBase, noPixel } from '../src/modelo/gradeDosPontos';
import { mexeNaGrade } from '../src/ui/gradeDosPontos';

describe('a grade dos pontos', () => {
  it('a fonte no meio da entrelinha: a base fica a uma subida do alto dela', () => {
    expect(linhaDeBase({ entrelinha: 30, subida: 16, descida: 4 })).toBe(21);
    expect(linhaDeBase({ entrelinha: 30, subida: 30, descida: 0 })).toBe(30);
  });

  it('a medida cai num pixel do aparelho, sem alternar entre os vizinhos', () => {
    expect(noPixel(10.3, 1)).toBe(10);
    expect(noPixel(10.3, 2)).toBe(10.5);
    expect(noPixel(10.74, 2)).toBe(10.5);
  });
});

describe('quando a grade é medida de novo (#460)', () => {
  /** As mudanças que o MutationObserver da folha vê depois de `mudar`, com o filtro da grade. */
  async function vistas(mudar: (folha: HTMLElement) => void) {
    const folha = document.createElement('div');
    folha.innerHTML = '<div class="ProseMirror texto-escrita"><p data-tipo="locucao"><span class="arte">NESTE</span> SÁBADO</p></div>';
    document.body.append(folha);
    const vistas: boolean[] = [];
    const mo = new MutationObserver((ms) => vistas.push(...ms.map(mexeNaGrade)));
    mo.observe(folha, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-tipo', 'data-visao', 'class'] });
    mudar(folha);
    await Promise.resolve();
    mo.disconnect();
    folha.remove();
    return vistas;
  }

  it('a tecla dentro do trecho (as decorações refeitas) não mede', async () => {
    expect(
      await vistas((f) => {
        const p = f.querySelector('p')!;
        p.querySelector('span')!.className = 'arte acesa';
        p.append(Object.assign(document.createElement('span'), { className: 'palpite-de-arte', textContent: 'X' }));
      }),
    ).toEqual([false, false]);
  });

  it('o trecho que entra, o tipo que muda e a visão medem', async () => {
    expect(
      await vistas((f) => {
        f.querySelector('.ProseMirror')!.append(document.createElement('p'));
        f.querySelector('p')!.dataset.tipo = 'edicao';
        f.dataset.visao = 'colunas';
      }),
    ).toEqual([true, true, true]);
  });
});
