import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MaterialDoRoteiro } from '../src/ui/MaterialDoRoteiro';
import { arquivosDosTextos } from '../src/modelo/materialDoRoteiro';
import { chaveDoTamanho } from '../src/modelo/arquivoAdicionado';

/* O adicionar arquivo dos Arquivos da escrita (19/12/2026): o arquivo escolhido dá o nome e o tamanho, o campo pede o
   caminho na rede com a pasta proposta, e o Incluir manda o caminho e o tamanho; o subtítulo soma os tamanhos. */

let raiz: Root;
let caixa: HTMLDivElement;
const incluir = vi.fn();
const tirar = vi.fn();
const arquivos = arquivosDosTextos(['MATERIAL: \\\\srv-mc\\PROMO\\NOVELA\\CENA_01.mov']);
const montar = (tamanhos?: Record<string, number>) =>
  act(() => raiz.render(createElement(MaterialDoRoteiro, { arquivos, recolhida: false, alternar: () => {}, ir: () => {}, avisar: () => {}, tamanhos, adicionar: { pasta: '\\\\srv-mc\\PROMO\\NOVELA', incluir }, tirar })));
const umArquivo = (nome: string, bytes: number) => new File([new Uint8Array(bytes)], nome, { type: 'video/quicktime' });
const escrever = (el: HTMLInputElement, valor: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, valor);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
const escolher = (f: File) =>
  act(() => {
    const input = caixa.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, 'files', { value: [f], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
const campo = () => caixa.querySelector<HTMLInputElement>('.material-adicionar-campo input')!;
const enviar = () => act(() => caixa.querySelector<HTMLButtonElement>('.material-adicionar-campo button[type="submit"]')!.click());

beforeEach(() => {
  incluir.mockClear();
  tirar.mockClear();
  caixa = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
});

describe('o adicionar arquivo', () => {
  it('lê o nome e o tamanho do arquivo escolhido e propõe o caminho com a pasta do roteiro', () => {
    montar();
    expect(caixa.textContent).toContain('Adicionar arquivo');
    escolher(umArquivo('CENA_02.mov', 2_400_000));
    expect(caixa.querySelector('.material-adicionar-arquivo')!.textContent).toBe('CENA_02.mov2,4 MB');
    expect(campo().value).toBe('\\\\srv-mc\\PROMO\\NOVELA\\CENA_02.mov');
    enviar();
    expect(incluir).toHaveBeenCalledWith('\\\\srv-mc\\PROMO\\NOVELA\\CENA_02.mov', 2_400_000);
    expect(caixa.querySelector('.material-adicionar-campo')).toBeNull();
  });

  it('não inclui o caminho que o texto não lê como arquivo, e diz por quê', () => {
    montar();
    escolher(umArquivo('CENA_03.mov', 10));
    escrever(campo(), 'M:\\PROMO\\CENA_03.mov');
    enviar();
    expect(incluir).not.toHaveBeenCalled();
    expect(caixa.querySelector('[role="alert"]')!.textContent).toContain('não vira arquivo no texto');
    expect(campo().getAttribute('aria-invalid')).toBe('true');
    escrever(campo(), '/Volumes/PROMO_MC/CENA_03.mov');
    enviar();
    expect(incluir).toHaveBeenCalledWith('/Volumes/PROMO_MC/CENA_03.mov', 10);
  });

  it('o Cancelar e o Esc voltam ao botão sem incluir', () => {
    montar();
    escolher(umArquivo('CENA_04.mov', 10));
    act(() => campo().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(caixa.querySelector('.material-adicionar-campo')).toBeNull();
    expect(incluir).not.toHaveBeenCalled();
  });

  it('recebe o arquivo largado em cima da lista', () => {
    montar();
    const corpo = caixa.querySelector('.material-corpo')!;
    const f = umArquivo('CENA_05.mxf', 5_000);
    const soltar = (tipo: string) => {
      const e = new Event(tipo, { bubbles: true, cancelable: true });
      Object.defineProperty(e, 'dataTransfer', { value: { types: ['Files'], files: [f], dropEffect: 'none' } });
      act(() => corpo.dispatchEvent(e));
      return e;
    };
    expect(soltar('dragover').defaultPrevented).toBe(true);
    expect(corpo.hasAttribute('data-sobre')).toBe(true);
    soltar('drop');
    expect(corpo.hasAttribute('data-sobre')).toBe(false);
    expect(campo().value).toBe('\\\\srv-mc\\PROMO\\NOVELA\\CENA_05.mxf');
  });

  it('mostra o tamanho guardado no arquivo e o total no subtítulo', () => {
    montar({ [chaveDoTamanho('\\\\srv-mc\\PROMO\\NOVELA\\CENA_01.mov')]: 8_200_000_000 });
    expect(caixa.querySelector('.material-tamanho')!.textContent).toBe('8,2 GB');
    expect(caixa.textContent).toContain('8,2 GB de material');
  });

  it('o tirar de cada arquivo manda aquele arquivo', () => {
    montar();
    const b = caixa.querySelector<HTMLButtonElement>('.material-tirar')!;
    expect(b.getAttribute('aria-label')).toBe('Tirar CENA_01.mov da lista');
    act(() => b.click());
    expect(tirar).toHaveBeenCalledWith(expect.objectContaining({ nome: 'CENA_01.mov', ini: 10, fim: 10 + '\\\\srv-mc\\PROMO\\NOVELA\\CENA_01.mov'.length }));
  });
});
