/* #643: quem não é administrador não lê nome de variável do servidor; o administrador lê o que falta. Dados inventados. */
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { semOTeable } from '../src/ui/AtracoesDaConfiguracao';
import { NomesQueAPautaNaoReconhece } from '../src/ui/PautaEEscalaDaConfiguracao';
import { ajudaDosCartoes } from '../src/ui/TeamsDaConfiguracao';
import { porQueOEnvioDesligado } from '../src/ui/TelaEditor';

const quem = vi.hoisted(() => ({ admin: false }));
vi.mock('../src/dados/armazenamento', async (original) => ({ ...(await original<object>()), souAdministrador: () => quem.admin }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const VARIAVEL = /[A-Z]{3,}_[A-Z]{2,}/;

describe.each([
  ['a revisão com o envio desligado', () => porQueOEnvioDesligado()],
  ['as atrações sem o Teable', () => semOTeable()],
  ['os nomes da pauta sem o endereço do Teable', () => createElement(NomesQueAPautaNaoReconhece, { nomes: [{ nome: 'Fulana', dias: [{ dia: '2026-12-01' }] }] as never, teable: '' })],
  ['a ajuda dos cartões do Teams', () => ajudaDosCartoes()],
] as [string, () => ReactNode][])('%s', (_, peca) => {
  let raiz: Root;
  let caixa: HTMLElement;
  beforeEach(() => {
    caixa = document.body.appendChild(document.createElement('div'));
    raiz = createRoot(caixa);
  });
  afterEach(() => {
    act(() => raiz.unmount());
    caixa.remove();
  });
  const naTela = async (admin: boolean) => {
    quem.admin = admin;
    await act(async () => raiz.render(peca()));
    return caixa.innerHTML;
  };

  it('quem não é administrador não lê a variável', async () => {
    expect(await naTela(false)).not.toMatch(VARIAVEL);
  });
  it('o administrador lê', async () => {
    expect(await naTela(true)).toMatch(VARIAVEL);
  });
});
