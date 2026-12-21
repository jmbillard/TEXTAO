import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { DecupagemDoZero } from '../src/ui/folha/DecupagemDoZero';
import { metaVazia, type Meta, type TrechoDaDecupagem } from '../src/modelo/tipos';
import type { FolhaAberta } from '../src/ui/folha/folhaAberta';
import { mudarOsTrechos, type MudancaNosTrechos } from '../src/modelo/trechosDaDecupagem';
import { editorDeMentira, naFolha } from './folhaDeTeste';

/* Os trechos da Decupagem vão na meta do roteiro, pelo `ContextoDaFolha` (#617): o trecho marcado antes de a sala chegar
   grava quando ela chega, junto com os que já estavam guardados, e quem só lê não marca. A edição pela Pauta (#621) não
   escreve na folha, mas marca pelo gravar dos trechos. Nomes e caminhos inventados. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;
afterEach(() => {
  act(() => raiz?.unmount());
  raiz = null;
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

const CAMINHO = '\\\\srv\\bruto\\cena.mp4';
const comOVideo = (decupagem?: TrechoDaDecupagem[]): Meta => ({ ...metaVazia(), arquivos: { cena: { nome: 'cena.mp4', tamanho: 1, caminho: CAMINHO, registradoEm: 1 } }, decupagem });
const guardado: TrechoDaDecupagem = { id: 'g1', arquivo: 'cena.mp4', caminho: CAMINHO, ini: 20, fim: 30, usar: false, nota: 'da outra pessoa' };

function montar(folha: Partial<FolhaAberta>) {
  URL.createObjectURL = () => 'blob:cena';
  URL.revokeObjectURL = () => {};
  const artigo = document.body.appendChild(document.createElement('article'));
  const editor = editorDeMentira(document.body.appendChild(document.createElement('div')), { getJSON: () => ({ type: 'doc', content: [] }) });
  raiz = createRoot(artigo);
  const pagina = (mais: Partial<FolhaAberta>) => naFolha({ editor, artigo, workspace: 'decupagem', ...folha, ...mais }, createElement(DecupagemDoZero));
  act(() => raiz!.render(pagina({})));
  // o vídeo arrastado para a tela: o player abre com ele
  const solto = new Event('drop');
  Object.defineProperty(solto, 'dataTransfer', { value: { files: [new File(['x'], 'cena.mp4', { type: 'video/mp4' })] } });
  act(() => void window.dispatchEvent(solto));
  return { artigo, trocar: (mais: Partial<FolhaAberta>) => act(() => raiz!.render(pagina(mais))) };
}
const tecla = (artigo: HTMLElement, key: string, shiftKey = false) =>
  act(() => void artigo.querySelector('.decup')!.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true })));
/** I no começo, 5 segundos adiante, O e 1: aproveita o pedaço de 0 a 5 s. */
function marcarUmTrecho(artigo: HTMLElement) {
  vi.spyOn(artigo.querySelector('video')!, 'pause').mockImplementation(() => {});
  tecla(artigo, 'i');
  tecla(artigo, 'L', true);
  tecla(artigo, 'o');
  tecla(artigo, '1');
}

/** O gravar dos trechos como a folha faz: cada mudança passa pela lista guardada de agora. */
function gravando(guardados: TrechoDaDecupagem[]) {
  const g = {
    lista: guardados,
    mudancas: [] as MudancaNosTrechos[],
    mudarTrechos: vi.fn((m: MudancaNosTrechos) => {
      g.mudancas.push(m);
      g.lista = mudarOsTrechos(g.lista, m);
    }),
  };
  return g;
}
const clicarNoTrecho = (artigo: HTMLElement, rotulo: RegExp) => act(() => void [...artigo.querySelectorAll<HTMLButtonElement>('.decup-trecho button')].find((b) => rotulo.test(`${b.title} ${b.getAttribute('aria-label') ?? ''}`))!.click());

describe('os trechos da Decupagem na meta do roteiro', () => {
  it('o trecho marcado antes de a sala chegar grava quando ela chega, sem perder os guardados', () => {
    const { artigo, trocar } = montar({ escreve: true, meta: comOVideo(), mudarTrechos: undefined });
    marcarUmTrecho(artigo);
    expect(artigo.querySelectorAll('.decup-trecho')).toHaveLength(1);
    const sala = gravando([guardado]);
    trocar({ meta: comOVideo([guardado]), mudarTrechos: sala.mudarTrechos });
    expect(sala.mudarTrechos).toHaveBeenCalledTimes(1);
    expect(sala.lista.map((t) => [t.ini, t.fim, t.usar])).toEqual([
      [0, 5, true],
      [20, 30, false],
    ]);
  });

  it('com a sala aberta, o trecho marcado grava na hora', () => {
    const sala = gravando([guardado]);
    const { artigo } = montar({ escreve: true, meta: comOVideo([guardado]), mudarTrechos: sala.mudarTrechos });
    marcarUmTrecho(artigo);
    expect(sala.mudancas).toEqual([{ marcar: expect.objectContaining({ ini: 0, fim: 5, usar: true }) }]);
    expect(sala.lista.map((t) => [t.ini, t.fim])).toEqual([
      [0, 5],
      [20, 30],
    ]);
  });

  it('quem só lê não marca: nem o Aproveitar, nem as teclas', () => {
    const { artigo } = montar({ escreve: false, meta: comOVideo([guardado]), mudarTrechos: undefined });
    expect([...artigo.querySelectorAll('button')].some((b) => /Aproveitar|Descartar/.test(b.textContent ?? ''))).toBe(false);
    expect(artigo.querySelector<HTMLButtonElement>('.decup-trecho .decup-estado')!.disabled).toBe(true);
    marcarUmTrecho(artigo);
    expect(artigo.querySelectorAll('.decup-trecho')).toHaveLength(1);
  });

  it('#621: a edição pela Pauta (a folha que não escreve) marca, aproveita, descarta e apaga pelo gravar dos trechos', () => {
    const pauta = gravando([guardado]);
    const { artigo, trocar } = montar({ escreve: false, meta: comOVideo([guardado]), mudarTrechos: pauta.mudarTrechos });
    const redesenhar = () => trocar({ meta: comOVideo(pauta.lista) });
    expect([...artigo.querySelectorAll('button')].some((b) => /Aproveitar/.test(b.textContent ?? ''))).toBe(true);
    marcarUmTrecho(artigo);
    redesenhar();
    expect(artigo.querySelectorAll('.decup-trecho')).toHaveLength(2);
    // o guardado (descartado) passa a aproveitado, e o marcado aqui sai
    clicarNoTrecho(artigo, /aproveitar/);
    const marcado = pauta.lista.find((t) => t.id !== guardado.id)!;
    clicarNoTrecho(artigo, /Apagar o trecho 1/);
    redesenhar();
    expect(pauta.mudancas).toEqual([{ marcar: marcado }, { mudar: 'g1', usar: true }, { apagar: marcado.id }]);
    expect(pauta.lista).toEqual([{ ...guardado, usar: true }]);
  });
});
