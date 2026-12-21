import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { DecupagemDoZero } from '../src/ui/folha/DecupagemDoZero';
import { metaVazia } from '../src/modelo/tipos';
import { editorDeMentira, naFolha } from './folhaDeTeste';

/* As teclas do player da Decupagem (#610): o Shift com o J e o L anda de 5 em 5 segundos, como diz a lista de atalhos.
   Nome e caminho inventados. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;
afterEach(() => {
  act(() => raiz?.unmount());
  raiz = null;
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

const montar = () => {
  URL.createObjectURL = () => 'blob:cena';
  URL.revokeObjectURL = () => {};
  const artigo = document.createElement('article');
  document.body.append(artigo);
  raiz = createRoot(artigo);
  const editor = editorDeMentira(document.body.appendChild(document.createElement('div')), { getJSON: () => ({ type: 'doc', content: [] }) });
  const meta = { ...metaVazia(), arquivos: { cena: { nome: 'cena.mp4', tamanho: 1, caminho: '\\\\srv\\bruto\\cena.mp4' } } };
  act(() => raiz!.render(naFolha({ editor, artigo, workspace: 'decupagem', meta }, createElement(DecupagemDoZero))));
  // o vídeo que o navegador abre: o soltar na tela guarda o arquivo pelo nome
  const solto = new Event('drop');
  Object.defineProperty(solto, 'dataTransfer', { value: { files: [new File(['x'], 'cena.mp4', { type: 'video/mp4' })] } });
  act(() => void window.dispatchEvent(solto));
  return artigo;
};
const tecla = (artigo: HTMLElement, key: string, shiftKey: boolean) =>
  act(() => void artigo.querySelector('.decup')!.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true })));

describe('as teclas do player da Decupagem', () => {
  it('Shift+L avança 5 segundos; Shift+J volta 5', () => {
    const artigo = montar();
    const video = artigo.querySelector('video')!;
    vi.spyOn(video, 'pause').mockImplementation(() => {});
    tecla(artigo, 'L', true);
    tecla(artigo, 'L', true);
    expect(video.currentTime).toBe(10);
    tecla(artigo, 'J', true);
    expect(video.currentTime).toBe(5);
  });
});
