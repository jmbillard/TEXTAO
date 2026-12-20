import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useComecoDeFora } from '../src/ui/ComecarDeFora';
import { EVENTO_DO_MATERIAL_SOLTO, type MaterialSolto } from '../src/modelo/arquivoAdicionado';

/* Soltar vários vídeos de uma vez na tela (#610, item 12): cada um vai para os Arquivos, como no "Abrir o vídeo" da
   Decupagem; antes, só o primeiro. Nomes inventados. */

let raiz: Root | null = null;
afterEach(() => act(() => raiz?.unmount()));

function Tela({ falhou }: { falhou: (m: string) => void }) {
  useComecoDeFora({ receber: () => undefined, falhou, soltar: true });
  return null;
}

const soltar = (files: File[]) => {
  const e = new Event('drop', { bubbles: true, cancelable: true });
  Object.defineProperty(e, 'dataTransfer', { value: { types: ['Files'], files, items: files.map((f) => ({ type: f.type })) } });
  window.dispatchEvent(e);
};

describe('soltar vários arquivos', () => {
  it('cada vídeo solto vai para os Arquivos', () => {
    const falhou = vi.fn();
    raiz = createRoot(document.body.appendChild(document.createElement('div')));
    act(() => raiz!.render(createElement(Tela, { falhou })));
    const pedidos: string[] = [];
    const pegar = (e: Event) => {
      const p = (e as CustomEvent<MaterialSolto>).detail;
      pedidos.push(p.arquivo.name);
      p.aceito = true;
    };
    window.addEventListener(EVENTO_DO_MATERIAL_SOLTO, pegar);
    soltar([new File(['a'], 'CAM_A.mp4', { type: 'video/mp4' }), new File(['b'], 'CAM_B.mp4', { type: 'video/mp4' })]);
    window.removeEventListener(EVENTO_DO_MATERIAL_SOLTO, pegar);
    expect(pedidos).toEqual(['CAM_A.mp4', 'CAM_B.mp4']);
    expect(falhou).not.toHaveBeenCalled();
  });
});
