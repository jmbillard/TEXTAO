/* O "hoje" da madrugada na tela: o dia da pauta vira às 6h, e o Montar a pauta e o que o Hoje mostra da pauta seguem
   esse dia; a data do alto do Hoje continua no calendário. Nomes e claquetes fictícios. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const pedidos = vi.hoisted(() => ({ dias: [] as string[] }));
vi.mock('../src/dados/armazenamento', async (original) => ({
  ...(await original<object>()),
  permissoesDeQuemUsa: () => ['pauta'],
  noMontar: () => ({ entra: true, pauta: true, escala: false, colar: false }),
  lerRascunhoDoDia: (dia: string) => (pedidos.dias.push(dia), new Promise(() => {})),
  lerAsClaquetesDoMontar: () => new Promise(() => {}),
  lerAusencias: () => new Promise(() => {}),
  lerAFotoDoDia: () => new Promise(() => {}),
  lerSemanaDaPauta: () => new Promise(() => {}),
  lerHoje: () =>
    Promise.resolve({
      voce: { designer: null, editor: null },
      meus: [],
      chegou: [],
      extras: {},
      raizes: { saida: '', projeto: '' },
      edicao: { atrasadas: [], sobrou: [{ producao: 'p1', claquete: 'Noite de Gala 25/12' }] },
    }),
  lerAvisosDoHoje: () => Promise.resolve([]),
}));
vi.mock('../src/ui/JuntosNoDia', async (original) => ({ ...(await original<object>()), useSalaDoDia: () => ({ outros: [], estarEm: () => {} }) }));

import { Hoje } from '../src/ui/Hoje';
import { MontarPauta } from '../src/ui/MontarPauta';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  pedidos.dias = [];
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const HORAS = [['02:00', '2026-12-25'], ['05:59', '2026-12-25'], ['06:00', '2026-12-26'], ['12:00', '2026-12-26']];
const esperar = () => act(async () => new Promise((ok) => setTimeout(ok, 20)));

it.each(HORAS)('às %s de 26/12, o Montar sem dia abre no dia depois do da pauta', async (hora, daPauta) => {
  vi.setSystemTime(new Date(`2026-12-26T${hora}:00-03:00`));
  await act(async () => raiz.render(createElement(MontarPauta, { dia: '', irPara: () => {}, voltar: () => {} })));
  await esperar();
  const amanha = daPauta === '2026-12-25' ? '2026-12-26' : '2026-12-27';
  expect(pedidos.dias[0]).toBe(amanha);
  expect(caixa.querySelector('.seletor-de-dias .hoje')?.getAttribute('data-dia')).toBe(daPauta);
});

it.each(HORAS)('às %s de 26/12, o Distribuir do Hoje abre o dia da pauta, e a data do alto é a do calendário', async (hora, daPauta) => {
  vi.setSystemTime(new Date(`2026-12-26T${hora}:00-03:00`));
  const montar = vi.fn();
  await act(async () => raiz.render(createElement(Hoje, { topo: null, montar })));
  await esperar();
  act(() => caixa.querySelector<HTMLButtonElement>('[aria-label^="Distribuir o que sobrou"]')!.click());
  expect(montar).toHaveBeenCalledWith(daPauta);
  expect(caixa.querySelector('.hoje-cabeca')?.textContent).toContain('26 de dezembro');
});
