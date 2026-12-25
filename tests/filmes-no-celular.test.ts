import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lerAgendaDeFilmes, listarPrevias } from '../src/dados/armazenamento';
import { EntradaDoCelular } from '../src/ui/FilmesCelular';

/* #638: depois da subida, a lista do celular relê pelo mesmo `reler` da leitura, que tira a falha quando a lista vem.
   Com a lista já lida, o que a falha desligada ainda faz é calar o aviso de desligada da agenda. O Subir prévia some
   antes de se tocar nele, então o arquivo vai direto no campo, como o de um seletor que já estava aberto. */

vi.mock('../src/dados/armazenamento', async (original) => ({
  ...(await original<typeof import('../src/dados/armazenamento')>()),
  listarPrevias: vi.fn(),
  abrirPrevia: vi.fn(() => Promise.resolve({ paginas: [] })),
  lerAgendaDeFilmes: vi.fn(),
}));
vi.mock('../src/filmes/preparar', () => ({
  subirPrevia: (_arquivo: File, _feito: unknown, passo: (p: { tipo: 'criada'; id: string; existente: boolean }) => void) => {
    passo({ tipo: 'criada', id: 'previa-1', existente: false });
    return Promise.resolve('previa-1');
  },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desmonta: (() => void) | null = null;
afterEach(() => {
  desmonta?.();
  desmonta = null;
  document.body.innerHTML = '';
});

const desligada = (frase: string) => Object.assign(new Error(frase), { corpo: { desligada: true } });

describe('a aba Filmes no celular (#638)', () => {
  it('a lista que vem depois da subida tira a falha, e a agenda volta a dizer que está desligada', async () => {
    vi.mocked(listarPrevias).mockRejectedValueOnce(desligada('A aba Filmes ainda não está ligada.')).mockResolvedValue([]);
    vi.mocked(lerAgendaDeFilmes).mockRejectedValue(desligada('A agenda de filmes ainda não está ligada.'));
    const raiz = document.createElement('div');
    document.body.append(raiz);
    const r = createRoot(raiz);
    await act(async () => r.render(createElement(EntradaDoCelular, { abrir: vi.fn(), avisar: vi.fn() })));
    desmonta = () => act(() => r.unmount());
    const tela = () => document.body.textContent;
    await vi.waitFor(() => expect(tela()).toContain('A aba Filmes ainda não está ligada.'));
    expect(tela()).not.toContain('A agenda de filmes');

    const campo = document.querySelector<HTMLInputElement>('input[type=file]')!;
    Object.defineProperty(campo, 'files', { value: [new File(['%PDF'], 'PREVIA.pdf', { type: 'application/pdf' })] });
    await act(async () => void campo.dispatchEvent(new Event('change', { bubbles: true })));
    await vi.waitFor(() => expect(tela()).toContain('A agenda de filmes ainda não está ligada.'));
  });
});
