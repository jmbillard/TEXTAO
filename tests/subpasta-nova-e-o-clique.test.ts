/* O campo da subpasta nova (o "+" da saída da arte, #254, #349) fecha ao sair dele vazio. Saindo dele por um clique noutra peça
   (o "tirar" de uma subpasta da lista), ele fechava no meio do clique: no pointerdown o campo perdia o foco e sumia, a
   lista encolhia e, com a ficha rolada até o fim, tudo descia sob o ponteiro; o pointerup caía na linha, não no botão,
   e o clique se perdia (o e2e da Configuração › Atrações às vezes esperava a REDES sair para sempre, #411). Agora o
   campo vazio fecha depois que o clique termina. */
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SubpastasEditaveis } from '../src/ui/CaminhosDaArte';
import { caminhosDoCard, type SubpastaDaSaida } from '../src/modelo/caminhosDoCard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.useRealTimers();
});

const SUBPASTAS: SubpastaDaSaida[] = [{ rotulo: 'REDES', caminho: '\\\\arte\\SOCIAL\\REDES', solta: true }];
const contexto = { atracao: 'Atração Fictícia', claquete: 'ATRACAO 1/12' };
const mostradas = caminhosDoCard({ claquete: contexto.claquete, pastas: { saida: '\\\\arte\\OUTPUT', projeto: '', subpastas: SUBPASTAS }, raizes: { saida: '', projeto: '' }, sistema: 'win', contexto }).subpastas;

const apertar = (alvo: Element, tipo: string) => alvo.dispatchEvent(new Event(tipo, { bubbles: true, cancelable: true }));
const campoNovo = () => caixa.querySelector('.cdc-subpasta-nova');

function ComOCampoAberto({ gravar }: { gravar: (l: unknown[]) => void }) {
  const [aberto, setAberto] = useState(true);
  return createElement(SubpastasEditaveis, { subpastas: SUBPASTAS, mostradas, gravar, referencias: [], contexto, incluir: { aberto, fechar: () => setAberto(false) } });
}

async function comOCampoAberto(gravar: (l: unknown[]) => void) {
  await act(async () => raiz.render(createElement(ComOCampoAberto, { gravar })));
  await act(async () => new Promise<void>((r) => requestAnimationFrame(() => r())));
  const campo = caixa.querySelector<HTMLInputElement>('.cdc-subpasta-nova input')!;
  act(() => campo.focus());
  expect(document.activeElement).toBe(campo);
  return campo;
}

describe('o campo da subpasta nova e o clique noutra peça', () => {
  it('saindo pelo "tirar" de outra subpasta, o campo vazio só fecha depois do clique, e o clique tira a subpasta', async () => {
    const gravar = vi.fn();
    await comOCampoAberto(gravar);
    const tirar = caixa.querySelector<HTMLButtonElement>('[data-rotulo="REDES"] .cdc-tirar')!;
    // o clique como o navegador entrega: o pointerdown tira o foco do campo, e só depois vem o pointerup e o click
    act(() => {
      apertar(tirar, 'pointerdown');
      tirar.focus();
    });
    expect(campoNovo(), 'o campo continua no lugar com o botão ainda apertado').not.toBeNull();
    act(() => {
      apertar(tirar, 'pointerup');
      tirar.click();
    });
    expect(gravar).toHaveBeenCalledWith([]);
    await act(async () => new Promise((r) => setTimeout(r, 10)));
    expect(campoNovo(), 'terminado o clique, o campo vazio fecha').toBeNull();
  });

  it('saindo pelo teclado (Tab), o campo vazio fecha na hora', async () => {
    await comOCampoAberto(vi.fn());
    act(() => caixa.querySelector<HTMLButtonElement>('[data-rotulo="REDES"] .cdc-tirar')!.focus());
    expect(campoNovo()).toBeNull();
  });
});
