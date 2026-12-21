import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('../src/dados/comentarios', () => ({ comentar: vi.fn(), responder: vi.fn(), editarMensagem: vi.fn(), apagarMensagem: vi.fn(() => Promise.resolve({})) }));
import { apagarMensagem } from '../src/dados/comentarios';
import { ComentarioNaFolha, type PinoNaFolha } from '../src/ui/folha/ComentarioNaFolha';
import type { Comentario } from '../src/modelo/comentarios';
import { editorDeMentira, naFolha } from './folhaDeTeste';

/* O comentário preso na folha (#610, item 17): o preso a um trecho acha o trecho também quando ele não é filho direto do
   texto (o trecho dentro da célula das Colunas), e apagar a mensagem pelo pino tem o desfazer. Nomes inventados. */

// o jsdom não mede o texto: as linhas da folha ficam vazias
Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;

let raiz: Root | null = null;
afterEach(() => {
  act(() => raiz?.unmount());
  document.body.innerHTML = '';
});

const caixa = (top: number) => ({ top, bottom: top + 20, left: 0, right: 600, width: 600, height: 20, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;

function montar(pinos: PinoNaFolha[], aberto: string | null = null) {
  const artigo = document.body.appendChild(document.createElement('article'));
  artigo.innerHTML = '<div class="texto-escrita"><p>ABRE.</p><div class="linha"><div class="celula"><p>NA CÉLULA.</p></div></div></div>';
  artigo.getBoundingClientRect = () => caixa(0);
  const [p1, p2] = artigo.querySelectorAll('p');
  p1.getBoundingClientRect = () => caixa(40);
  p2.getBoundingClientRect = () => caixa(300);
  let atuais = pinos;
  const mudar = vi.fn((f: (p: PinoNaFolha[]) => PinoNaFolha[]) => (atuais = f(atuais)));
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
  const editor = editorDeMentira(artigo.querySelector('.texto-escrita')!);
  const pagina = () => naFolha({ editor, artigo }, createElement(ComentarioNaFolha, { pinos: atuais, mudar, aberto, abrir: () => {}, pessoas: [] }));
  act(() => raiz!.render(pagina()));
  return { artigo, mudar, atuais: () => atuais, rerender: () => act(() => raiz!.render(pagina())) };
}

describe('o comentário preso na folha', () => {
  it('o preso ao trecho da célula fica na altura dele', () => {
    montar([{ id: 'c1', onde: { trecho: 1, dy: 5, fx: 0.9 }, fio: [] }]);
    const pino = document.querySelector<HTMLElement>('.pino-na-folha')!;
    expect(parseFloat(pino.style.top)).toBe(305);
  });

  it('apagar a mensagem pelo pino oferece o desfazer, que a traz de volta', async () => {
    const c = { id: 'c1', fio: null, autor: { nome: 'Ana', email: 'ana@exemplo.com' }, papel: 'arte', texto: 'olha aqui', criadoEm: '2026-12-20T10:00:00Z', ancora: null, resolvido: null } as unknown as Comentario;
    const pino: PinoNaFolha = { id: 'c1', onde: { trecho: 0, dy: 0, fx: 0.9 }, fio: [c] };
    const t = montar([pino], 'c1');
    const apagar = [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => /apagar/i.test(b.getAttribute('aria-label') ?? b.textContent ?? ''))!;
    expect(apagar).toBeTruthy();
    await act(async () => apagar.click());
    const confirmar = [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => /^apagar$/i.test(b.textContent?.trim() ?? ''));
    if (confirmar) await act(async () => confirmar.click());
    expect(t.atuais()).toEqual([]);
    const desfazer = [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => /desfazer/i.test(b.textContent ?? ''))!;
    expect(desfazer).toBeTruthy();
    await act(async () => desfazer.click());
    expect(apagarMensagem).toHaveBeenLastCalledWith('r1', 'c1', true);
    expect(t.atuais()).toEqual([pino]);
  });

  it('com o pino ligado, o clique no branco embaixo de um trecho da coluna comenta esse trecho, não o da outra coluna', () => {
    const artigo = document.body.appendChild(document.createElement('article'));
    artigo.innerHTML = '<div class="ProseMirror texto-escrita"><p>VÍDEO CURTO.</p><p>ÁUDIO LONGO.</p></div>';
    const [video, audio] = artigo.querySelectorAll('p');
    const em = (left: number, right: number, top: number, bottom: number) => () => ({ left, right, top, bottom, width: right - left, height: bottom - top, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
    video.getBoundingClientRect = em(0, 280, 40, 60);
    audio.getBoundingClientRect = em(320, 600, 40, 200);
    const inicio = new Map<Node, number>([[video, 1], [audio, 20]]);
    const editor = editorDeMentira(artigo.querySelector('.ProseMirror')!, { view: { posAtCoords: () => null, posAtDOM: (n: Node, o: number) => (inicio.get(n) ?? 0) + o } });
    document.elementFromPoint = () => null;
    const pedidos: number[] = [];
    raiz = createRoot(document.body.appendChild(document.createElement('div')));
    act(() => raiz!.render(naFolha({ editor, artigo, pino: { ligado: true, alternar: () => {}, parar: () => {}, noTrecho: (pos) => void pedidos.push(pos) } }, createElement(ComentarioNaFolha, { pinos: [], mudar: () => {}, aberto: null, abrir: () => {}, pessoas: [] }))));
    act(() => void video.dispatchEvent(new MouseEvent('pointerdown', { clientX: 100, clientY: 150, bubbles: true, cancelable: true })));
    Reflect.deleteProperty(document, 'elementFromPoint');
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]).toBeLessThan(20);
  });
});
