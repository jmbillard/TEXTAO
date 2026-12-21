import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ESCONDIDAS_NO, IDS_DAS_LISTAS, useEstadoDaFolha } from '../src/ui/folha/estadoDaFolha';
import { workspaceGuardado } from '../src/ui/folha/workspaceGuardado';
import type { Visao } from '../src/editor/colunas';

/* O estado da folha de escrita (#612): o workspace (a escolha, o guardado e o Alt+1/2/3) e a gaveta das listas na grade
   média (todas fechadas ao entrar nela, todas à vista ao sair). Roteiro inventado. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** A janela de mentira: a grade média (até 1180 px) bate ou não, e avisa quem ouve quando muda. */
let media = false;
const ouvintes = new Set<() => void>();
const mudarMedia = (agora: boolean) => {
  media = agora;
  act(() => ouvintes.forEach((f) => f()));
};
beforeEach(() => {
  media = false;
  vi.stubGlobal('matchMedia', (q: string) => ({
    get matches() {
      return q.includes('1180') && media;
    },
    media: q,
    addEventListener: (_: string, f: () => void) => q.includes('1180') && ouvintes.add(f),
    removeEventListener: (_: string, f: () => void) => ouvintes.delete(f),
  }));
});

let raiz: Root | null = null;
afterEach(() => {
  act(() => raiz?.unmount());
  raiz = null;
  ouvintes.clear();
  document.body.innerHTML = '';
  localStorage.clear();
  vi.unstubAllGlobals();
});

type Estado = ReturnType<typeof useEstadoDaFolha>;
const montar = (trocarVisao = vi.fn<(v: Visao) => void>()) => {
  const visto: { agora: Estado | null } = { agora: null };
  const campoDoTitulo = { current: null };
  function Tela() {
    visto.agora = useEstadoDaFolha({
      editor: null,
      roteiro: 'r1',
      artigo: null,
      visao: 'texto',
      trocarVisao,
      naFolha: false,
      alternarFolha: () => {},
      celular: false,
      escreve: true,
      avisar: () => {},
      campoDoTitulo,
      polegar: false,
      comentarOTexto: () => {},
      comentarNoTrecho: () => {},
      enviarPelaTecla: null,
      comDecupagem: true,
      comClaquete: true,
      edicao: false,
      decupagemNaLateral: true,
    });
    return null;
  }
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
  act(() => raiz!.render(createElement(Tela)));
  return { folha: () => visto.agora!.folha, trocarVisao, renderDeNovo: () => act(() => raiz!.render(createElement(Tela))) };
};
const alt = (code: string, extra: KeyboardEventInit = {}) => act(() => void dispatchEvent(new KeyboardEvent('keydown', { code, altKey: true, cancelable: true, ...extra })));

describe('o workspace da folha', () => {
  it('abre no workspace guardado neste navegador', () => {
    localStorage.setItem('promeiro:escrita.workspace', 'revisao');
    expect(montar().folha().workspace).toBe('revisao');
  });

  it('escolher arruma as listas e o jeito de ver, e fica guardado', () => {
    const { folha, trocarVisao } = montar();
    act(() => folha().escolherWorkspace('revisao'));
    expect(folha().workspace).toBe('revisao');
    expect([...folha().listas.escondidas].sort()).toEqual([...ESCONDIDAS_NO.revisao].sort());
    expect(trocarVisao).not.toHaveBeenCalled();
    expect(workspaceGuardado('r1')).toBe('revisao');
    act(() => folha().escolherWorkspace('decupagem'));
    expect(trocarVisao).toHaveBeenCalledWith('colunas');
    expect([...folha().listas.escondidas].sort()).toEqual([...ESCONDIDAS_NO.decupagem].sort());
  });

  it('Alt+1, Alt+2 e Alt+3 trocam pela tecla; com o Ctrl junto, não', () => {
    const { folha } = montar();
    alt('Digit1');
    expect(folha().workspace).toBe('decupagem');
    alt('Digit3');
    expect(folha().workspace).toBe('revisao');
    alt('Digit2', { ctrlKey: true });
    expect(folha().workspace).toBe('revisao');
    alt('Digit2');
    expect(folha().workspace).toBe('escrita');
  });

  it('o valor da folha não muda quando a tela só renderiza de novo', () => {
    const { folha, renderDeNovo } = montar();
    const antes = folha();
    renderDeNovo();
    expect(folha()).toBe(antes);
  });
});

describe('a gaveta das listas (a grade média)', () => {
  it('abre com todas fechadas, e o workspace não as abre', () => {
    media = true;
    const { folha } = montar();
    expect(folha().listas.gaveta).toBe(true);
    expect(folha().listas.aVista).toEqual([]);
    act(() => folha().escolherWorkspace('revisao'));
    expect(folha().listas.aVista).toEqual([]);
  });

  it('ao entrar nela, todas fecham; ao sair, todas voltam à vista', () => {
    const { folha } = montar();
    expect(folha().listas.aVista).toEqual(IDS_DAS_LISTAS);
    mudarMedia(true);
    expect(folha().listas.gaveta).toBe(true);
    expect(folha().listas.aVista).toEqual([]);
    act(() => folha().listas.alternar('artes'));
    expect(folha().listas.aVista).toEqual(['artes']);
    mudarMedia(false);
    expect(folha().listas.aVista).toEqual(IDS_DAS_LISTAS);
  });
});
