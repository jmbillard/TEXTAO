import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MaterialDoRoteiro } from '../src/ui/MaterialDoRoteiro';
import { arquivosDosTextos } from '../src/modelo/materialDoRoteiro';
import { chaveDoTamanho } from '../src/modelo/arquivoAdicionado';
import type { DadosDoArquivo } from '../src/modelo/tipos';
import { subirMiniatura } from '../src/dados/armazenamento';

vi.mock('../src/dados/armazenamento', async (original) => ({ ...(await original<object>()), subirMiniatura: vi.fn() }));
const subir = vi.mocked(subirMiniatura);
const REFERENCIA = '/api/anexos/0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d/miniatura.jpg';

/* O arquivo dos Arquivos da escrita (19/12/2026): o arquivo escolhido abre o diálogo com a miniatura (ou a moldura de
   vídeo vazia), os dados que o navegador lê e o caminho na rede com a pasta proposta; o lápis do item reabre o diálogo
   para editar; a lixeira tira; o subtítulo soma os tamanhos. */

let raiz: Root;
let caixa: HTMLDivElement;
const gravar = vi.fn();
const editar = vi.fn();
const tirar = vi.fn();
const avisar = vi.fn();
const arquivos = arquivosDosTextos(['MATERIAL: \\\\srv-ficticio\\PROMO\\NOVELA\\CENA_01.mov']);
const montar = (dados?: Record<string, DadosDoArquivo>) =>
  act(() => raiz.render(createElement(MaterialDoRoteiro, { arquivos, recolhida: false, alternar: () => {}, ir: () => {}, avisar, dados, roteiro: 'escrito-ficticio-01', adicionar: { pasta: '\\\\srv-ficticio\\PROMO\\NOVELA', gravar }, editar, tirar })));
// o diálogo só lê o tamanho: o arquivo vai vazio, com o `size` declarado (2,4 GB de bytes de verdade passavam do prazo do teste)
const umArquivo = (nome: string, bytes: number, tipo = 'video/quicktime') => Object.defineProperty(new File([], nome, { type: tipo, lastModified: new Date(2026, 11, 18, 15).getTime() }), 'size', { value: bytes });
const janela = () => document.querySelector<HTMLElement>('.dialogo-do-arquivo');
const campo = () => janela()!.querySelector<HTMLElement>('.dialogo-do-arquivo-caminho [contenteditable], .dialogo-do-arquivo-caminho textarea, .dialogo-do-arquivo-caminho input')!;
const valorDoCampo = () => {
  const c = campo();
  return c instanceof HTMLInputElement || c instanceof HTMLTextAreaElement ? c.value : (c.textContent ?? '');
};
const escrever = (valor: string) =>
  act(() => {
    const c = campo();
    if (c instanceof HTMLTextAreaElement) Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(c, valor);
    else if (c instanceof HTMLInputElement) Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(c, valor);
    else c.textContent = valor;
    c.dispatchEvent(new Event('input', { bubbles: true }));
  });
const escolher = (f: File) =>
  act(() => {
    const input = caixa.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, 'files', { value: [f], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
const botao = (texto: string) => [...janela()!.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent ?? '').trim() === texto)!;
const dados = () => Object.fromEntries([...janela()!.querySelectorAll('dl > div')].map((d) => [d.querySelector('dt')!.textContent, d.querySelector('dd')!.textContent]));

beforeEach(() => {
  // o CampoDeCaminho em linhas mede a largura
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  gravar.mockClear();
  editar.mockClear();
  tirar.mockClear();
  avisar.mockClear();
  subir.mockReset();
  subir.mockResolvedValue(REFERENCIA);
  caixa = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
});

describe('o diálogo do arquivo', () => {
  it('o .mxf abre com a moldura de vídeo vazia, os dados que dá para ler e o caminho proposto', () => {
    montar();
    escolher(umArquivo('CAM_B_02.mxf', 2_400_000_000, ''));
    expect(janela()!.getAttribute('role')).toBe('dialog');
    expect(janela()!.querySelector('.arquivo-miniatura')!.hasAttribute('data-vazia')).toBe(true);
    expect(janela()!.querySelector('.arquivo-miniatura video, .arquivo-miniatura img')).toBeNull();
    expect(janela()!.querySelector('.dialogo-do-arquivo-nome')!.textContent).toBe('CAM_B_02.mxf');
    expect(dados()).toEqual({ Tamanho: '2,4 GB', Tipo: 'MXF', 'Modificado em': '18/12/2026' });
    // a pasta no campo; o nome do arquivo, fraquinho, no fim (Jean, 19/12)
    expect(valorDoCampo()).toBe('\\\\srv-ficticio\\PROMO\\NOVELA\\');
    expect(janela()!.querySelector('.campo-caminho-sufixo')!.textContent).toBe('CAM_B_02.mxf');
    act(() => botao('Gravar').click());
    expect(gravar).toHaveBeenCalledWith('\\\\srv-ficticio\\PROMO\\NOVELA\\CAM_B_02.mxf', expect.objectContaining({ nome: 'CAM_B_02.mxf', tamanho: 2_400_000_000 }));
    expect(janela()).toBeNull();
  });

  it('aceita o caminho como o redator escreve; a pasta deste computador ganha só um aviso', () => {
    montar();
    escolher(umArquivo('CENA_03.mov', 10));
    expect(janela()!.querySelector('[role="status"]')).toBeNull();
    escrever('/Users/fulano/Downloads');
    expect(janela()!.querySelector('[role="status"]')!.textContent).toContain('deste computador');
    expect(janela()!.querySelector('.campo-caminho-sufixo')!.textContent).toBe('/CENA_03.mov');
    act(() => botao('Gravar').click());
    expect(gravar).toHaveBeenCalledWith('/Users/fulano/Downloads/CENA_03.mov', expect.objectContaining({ tamanho: 10 }));
  });

  it('o caminho colado com o nome do arquivo não dobra o nome', () => {
    montar();
    escolher(umArquivo('CENA_05.mov', 10));
    escrever('\\\\srv-ficticio\\PROMO\\NOVELA\\CENA_05.mov');
    expect(janela()!.querySelector('.campo-caminho-sufixo')).toBeNull();
    act(() => botao('Gravar').click());
    expect(gravar).toHaveBeenCalledWith('\\\\srv-ficticio\\PROMO\\NOVELA\\CENA_05.mov', expect.objectContaining({ tamanho: 10 }));
  });

  it('o Cancelar e o Esc fecham sem gravar', () => {
    montar();
    escolher(umArquivo('CENA_04.mov', 10));
    act(() => botao('Cancelar').click());
    expect(janela()).toBeNull();
    escolher(umArquivo('CENA_04.mov', 10));
    act(() => document.querySelector('.janela-veu')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(janela()).toBeNull();
    expect(gravar).not.toHaveBeenCalled();
  });

  it('o arquivo largado em cima da lista abre o diálogo', () => {
    montar();
    const corpo = caixa.querySelector('.material-corpo')!;
    const f = umArquivo('CENA_05.mp4', 5_000, 'video/mp4');
    for (const tipo of ['dragover', 'drop']) {
      const e = new Event(tipo, { bubbles: true, cancelable: true });
      Object.defineProperty(e, 'dataTransfer', { value: { types: ['Files'], files: [f], dropEffect: 'none' } });
      act(() => corpo.dispatchEvent(e));
    }
    expect(janela()!.querySelector('.dialogo-do-arquivo-nome')!.textContent).toBe('CENA_05.mp4');
  });

  it('o lápis reabre com os dados guardados e a miniatura; o Gravar manda o caminho novo', async () => {
    const chave = chaveDoTamanho('\\\\srv-ficticio\\PROMO\\NOVELA\\CENA_01.mov');
    montar({ [chave]: { nome: 'CENA_01.mov', tamanho: 8_200_000_000, tipo: 'video/quicktime', duracao: 42, largura: 1920, altura: 1080, miniatura: 'data:image/jpeg;base64,AAAA' } });
    expect(caixa.querySelector('.material-tamanho')!.textContent).toBe('8,2 GB');
    expect(caixa.textContent).toContain('8,2 GB de material');
    act(() => caixa.querySelector<HTMLButtonElement>('.material-editar')!.click());
    expect(janela()!.querySelector('h2')!.textContent).toBe('O arquivo');
    expect(janela()!.querySelector('.arquivo-miniatura img')!.getAttribute('src')).toBe('data:image/jpeg;base64,AAAA');
    expect(dados()).toMatchObject({ Tamanho: '8,2 GB', Duração: '0:42', Resolução: '1920 × 1080' });
    escrever('\\\\srv-ficticio\\PROMO\\OUTRA\\CENA_01.mov');
    await act(async () => botao('Gravar').click());
    // P39 (20/12/2026): com as citações do mesmo caminho (a lista mostra uma linha por caminho)
    expect(editar).toHaveBeenCalledWith(expect.objectContaining({ nome: 'CENA_01.mov' }), '\\\\srv-ficticio\\PROMO\\OUTRA\\CENA_01.mov', expect.objectContaining({ tamanho: 8_200_000_000 }), [expect.objectContaining({ nome: 'CENA_01.mov' })]);
  });

  it('a miniatura antiga sobe ao gravar e a meta fica com a referência; a guardada abre pela referência', async () => {
    const chave = chaveDoTamanho('\\\\srv-ficticio\\PROMO\\NOVELA\\CENA_01.mov');
    montar({ [chave]: { nome: 'CENA_01.mov', tamanho: 10, miniatura: 'data:image/jpeg;base64,AAAA' } });
    act(() => caixa.querySelector<HTMLButtonElement>('.material-editar')!.click());
    await act(async () => botao('Gravar').click());
    expect(subir).toHaveBeenCalledWith('data:image/jpeg;base64,AAAA', 'escrito-ficticio-01');
    expect(editar.mock.calls[0][2]).toEqual({ nome: 'CENA_01.mov', tamanho: 10, miniatura: REFERENCIA });
    expect(avisar).not.toHaveBeenCalled();

    montar({ [chave]: { nome: 'CENA_01.mov', tamanho: 10, miniatura: REFERENCIA } });
    act(() => caixa.querySelector<HTMLButtonElement>('.material-editar')!.click());
    expect(janela()!.querySelector('.arquivo-miniatura img')!.getAttribute('src')).toBe(REFERENCIA);
    subir.mockClear();
    await act(async () => botao('Gravar').click());
    expect(subir).not.toHaveBeenCalled();
    expect(editar.mock.calls[1][2]).toEqual({ nome: 'CENA_01.mov', tamanho: 10, miniatura: REFERENCIA });
  });

  it('enquanto a miniatura sobe, o Gravar mostra que está gravando e não grava duas vezes', async () => {
    let soltar: (ref: string) => void = () => {};
    subir.mockImplementation(() => new Promise((ok) => (soltar = ok)));
    const chave = chaveDoTamanho('\\\\srv-ficticio\\PROMO\\NOVELA\\CENA_01.mov');
    montar({ [chave]: { nome: 'CENA_01.mov', tamanho: 10, miniatura: 'data:image/jpeg;base64,AAAA' } });
    act(() => caixa.querySelector<HTMLButtonElement>('.material-editar')!.click());
    await act(async () => botao('Gravar').click());
    const ocupado = botao('Gravando…');
    expect(ocupado.disabled).toBe(true);
    expect(ocupado.getAttribute('aria-busy')).toBe('true');
    await act(async () => janela()!.querySelector('form')!.requestSubmit());
    expect(subir).toHaveBeenCalledTimes(1);
    await act(async () => soltar(REFERENCIA));
    expect(editar).toHaveBeenCalledTimes(1);
  });

  it('a subida que falha avisa e grava o arquivo com a miniatura como veio (a migração sobe depois)', async () => {
    subir.mockRejectedValue(new Error('O servidor não respondeu (502).'));
    const chave = chaveDoTamanho('\\\\srv-ficticio\\PROMO\\NOVELA\\CENA_01.mov');
    montar({ [chave]: { nome: 'CENA_01.mov', tamanho: 10, miniatura: 'data:image/jpeg;base64,AAAA' } });
    act(() => caixa.querySelector<HTMLButtonElement>('.material-editar')!.click());
    await act(async () => botao('Gravar').click());
    expect(avisar).toHaveBeenCalledWith(expect.stringMatching(/miniatura.*depois/));
    expect(editar.mock.calls[0][2]).toEqual({ nome: 'CENA_01.mov', tamanho: 10, miniatura: 'data:image/jpeg;base64,AAAA' });
    expect(janela()).toBeNull();
  });

  it('a lixeira de cada arquivo manda aquele arquivo', () => {
    montar();
    const b = caixa.querySelector<HTMLButtonElement>('.material-tirar')!;
    expect(b.getAttribute('aria-label')).toBe('Tirar CENA_01.mov da lista');
    act(() => b.click());
    expect(tirar).toHaveBeenCalledWith(expect.objectContaining({ nome: 'CENA_01.mov' }), [expect.objectContaining({ nome: 'CENA_01.mov' })]);
  });

  it('P38: vários arquivos de uma vez abrem um diálogo depois do outro', () => {
    montar();
    act(() => {
      const input = caixa.querySelector<HTMLInputElement>('input[type="file"]')!;
      Object.defineProperty(input, 'files', { value: [umArquivo('A.mov', 10), umArquivo('B.mov', 20)], configurable: true });
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    // o botão da lista escolhe um; o largar em cima da lista leva os dois
    act(() => raiz.render(createElement(MaterialDoRoteiro, { arquivos, recolhida: false, alternar: () => {}, ir: () => {}, avisar: () => {}, adicionar: { pasta: '', gravar }, editar, tirar })));
    const nome = () => janela()?.querySelector('.dialogo-do-arquivo-nome')?.textContent;
    expect(nome()).toBe('A.mov');
    act(() => botao('Cancelar').click());
    act(() => {
      const corpo = caixa.querySelector<HTMLElement>('.material-corpo')!;
      const e = new Event('drop', { bubbles: true, cancelable: true });
      Object.assign(e, { dataTransfer: { types: ['Files'], files: [umArquivo('C.mov', 10), umArquivo('D.mov', 20)] } });
      corpo.dispatchEvent(e);
    });
    expect(nome()).toBe('C.mov');
    act(() => botao('Cancelar').click());
    expect(nome()).toBe('D.mov');
    act(() => botao('Cancelar').click());
    expect(janela()).toBeNull();
  });

  it('P39: o mesmo caminho citado duas vezes é uma linha só, com "2 trechos"; o clique vai a um trecho de cada vez', () => {
    const duas = arquivosDosTextos(['MATERIAL: \\\\srv-ficticio\\PROMO\\NOVELA\\CENA_01.mov', 'De novo \\\\srv-ficticio\\PROMO\\NOVELA\\CENA_01.mov']);
    expect(duas).toHaveLength(2);
    const ir = vi.fn();
    act(() => raiz.render(createElement(MaterialDoRoteiro, { arquivos: duas, recolhida: false, alternar: () => {}, ir, avisar: () => {}, tirar })));
    expect(caixa.querySelectorAll('.material-item')).toHaveLength(1);
    expect(caixa.querySelector('.material-vezes')!.textContent).toBe('2 trechos');
    const ir1 = caixa.querySelector<HTMLButtonElement>('.material-ir')!;
    act(() => ir1.click());
    act(() => ir1.click());
    expect(ir.mock.calls.map(([a]) => a.trecho)).toEqual([0, 1]);
    act(() => caixa.querySelector<HTMLButtonElement>('.material-tirar')!.click());
    expect(tirar.mock.calls[0][1]).toHaveLength(2);
  });
});
