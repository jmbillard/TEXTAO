/* O "Escolher" do "Sem redator" (Para revisar) abre a lista de nomes do redator, que mora na claquete desde o #343
   (`RedatorDaRevisao`), fora das informações da revisão. O botão e o tour acham o campo pelos mesmos seletores
   (`redatorDaRevisao.ts`); antes, eles procuravam o campo dentro de `.info-da-revisao`, e o clique não fazia nada (#411). */
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RedatorDaRevisao, type ProducaoDoRoteiro } from '../src/ui/InformacoesDaRevisao';
import { Claquete } from '../src/ui/Claquete';
import { abrirEscolhaDoRedator, CAMPO_DO_REDATOR } from '../src/ui/redatorDaRevisao';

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
});

const producao: ProducaoDoRoteiro = { lida: null, setLida: () => {}, semProducao: null, registrados: [], comServidor: false };

describe('o redator na revisão', () => {
  it('o "Escolher" do "Sem redator" abre o campo do redator, que fica na claquete', async () => {
    const abriu = vi.fn();
    // o campo como a TelaEditor o monta (a EscolhaDeNome): o botão com o nome do papel no aria-label
    const campo = createElement('div', { className: 'escolha-nome' }, createElement('button', { type: 'button', className: 'escolha-nome-valor vago', 'aria-label': 'Redator: não preenchido', onClick: abriu }));
    const redator = createElement(RedatorDaRevisao, { producao, redator: { nome: '', podeTrocar: true, campo } });
    const dados = { claquete: 'CHAMADA_FESTIVAL_20/12', redator: '', dataExibicao: '2026-12-20' };
    await act(async () => raiz.render(createElement(Claquete, { dados, revisao: { recolhida: false, alternar: () => {}, mudar: () => {}, redator } })));
    expect(document.querySelector(CAMPO_DO_REDATOR)).not.toBeNull();
    act(() => abrirEscolhaDoRedator(false));
    expect(abriu).toHaveBeenCalledTimes(1);
  });
});
