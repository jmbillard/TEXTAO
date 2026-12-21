import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ResumoDoMandar } from '../src/ui/ResumoDoMandar';
import { resumoDoMandar } from '../src/modelo/resumoDoMandar';

/* #613: o Ctrl+Enter abre o resumo "Pronto para mandar" e o Enter manda, com ou sem avisos na lista; os avisos
   continuam no Tab e abrem com o Enter quando o foco foi levado até eles. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const IDS = ['titulo', 'atracao', 'exibicao', 'praca', 'redator', 'duracao', 'classificacao'] as const;
const campos = (...faltam: string[]) => IDS.map((id) => ({ id, feito: !faltam.includes(id) }));
const base = { campos: campos(), segundos: 29, duracao: { seg: 30, palpite: false }, comentariosAbertos: 0, tiposEmPalpite: 0, igualA: null };
const vai = { claquete: 'BRASA', praca: 'RJ', duracao: null, segundos: 29 };

// o jsdom não casa :focus-visible: a quem abriu pelo teclado (o texto) responde que sim, como o navegador
const matches = Element.prototype.matches;
Element.prototype.matches = function (this: Element, seletor: string) {
  return seletor === ':focus-visible' ? this === document.activeElement : matches.call(this, seletor);
} as typeof matches;

let desmonta: (() => void) | null = null;
afterEach(() => {
  desmonta?.();
  desmonta = null;
  document.body.innerHTML = '';
});

/** abre como o Ctrl+Enter: o foco está no texto (que casa com :focus-visible) quando o resumo monta */
function abrir(entrada: Parameters<typeof resumoDoMandar>[0]) {
  const texto = document.createElement('div');
  texto.contentEditable = 'true';
  document.body.append(texto);
  texto.focus();
  const raiz = document.createElement('div');
  document.body.append(raiz);
  const mandar = vi.fn();
  const ir = vi.fn();
  const r = createRoot(raiz);
  act(() => {
    r.render(createElement(ResumoDoMandar, { ancora: new DOMRect(0, 0, 10, 10), resumo: resumoDoMandar(entrada), vai, ir, confirmarTodos: () => {}, mandar, fechar: () => {} }));
  });
  desmonta = () => act(() => r.unmount());
  return { mandar, ir };
}
/** o Enter como o navegador o faz: o keydown e, num botão que ninguém barrou, o clique dele */
const enter = () =>
  act(() => {
    const alvo = document.activeElement;
    const tecla = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    alvo?.dispatchEvent(tecla);
    if (!tecla.defaultPrevented && alvo instanceof HTMLButtonElement) alvo.click();
  });

describe('o resumo aberto pelo teclado', () => {
  it('sem avisos, o foco abre no botão que manda e o Enter manda', () => {
    const { mandar } = abrir(base);
    expect(document.querySelectorAll('.resumo-do-mandar-linha')).toHaveLength(0);
    expect(document.activeElement).toBe(document.querySelector('.resumo-do-mandar-mandar'));
    enter();
    return new Promise<void>((ok) => setTimeout(() => (expect(mandar).toHaveBeenCalledWith(false), ok()), 400));
  });

  it('com avisos, o foco também abre no botão que manda, não no primeiro aviso', () => {
    abrir({ ...base, campos: campos('atracao', 'exibicao') });
    expect(document.querySelectorAll('.resumo-do-mandar-linha').length).toBeGreaterThan(0);
    expect(document.activeElement).toBe(document.querySelector('.resumo-do-mandar-mandar'));
  });

  it('o aviso com o foco abre com o Enter e não manda', () => {
    const { mandar, ir } = abrir({ ...base, campos: campos('atracao') });
    const linha = document.querySelector<HTMLElement>('.resumo-do-mandar-linha');
    expect(linha?.tabIndex).toBeGreaterThanOrEqual(0);
    act(() => linha?.focus());
    enter();
    return new Promise<void>((ok) => setTimeout(() => (expect(ir).toHaveBeenCalledWith('atracao'), expect(mandar).not.toHaveBeenCalled(), ok()), 400));
  });
});
