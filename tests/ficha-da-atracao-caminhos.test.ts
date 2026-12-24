/* A ligação da ficha da atração com os Caminhos dela: cada caminho grava o campo da sua área, só muda quem pode, o que
   está indo já aparece, e a gravação que falha deixa o texto digitado no campo, aberto. Nomes e caminhos inventados. */
import { act, createElement, type ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AtracaoCadastro, Cadastros } from '../src/dados/armazenamento';

const { mudarAtracao, mudarSubpastasDaAtracao } = vi.hoisted(() => ({ mudarAtracao: vi.fn(), mudarSubpastasDaAtracao: vi.fn() }));
vi.mock('../src/dados/armazenamento', async (original) => ({
  ...(await original<typeof import('../src/dados/armazenamento')>()),
  mudarAtracao,
  mudarSubpastasDaAtracao,
  lerAcervoDaFicha: () => new Promise(() => {}),
  lerImportacoes: () => new Promise(() => {}),
  lerRegrasDaAtracao: () => new Promise(() => {}),
}));
import { FichaDaAtracao } from '../src/ui/AtracoesDaConfiguracao';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  mudarAtracao.mockReset().mockResolvedValue(undefined);
  mudarSubpastasDaAtracao.mockReset().mockResolvedValue(undefined);
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.unstubAllGlobals();
});

const ATRACAO: AtracaoCadastro = {
  id: 'recGala',
  nome: 'Noite de Gala',
  categoria: 'Variedades',
  acervo: 'proprio',
  keys: [{ id: 'recK', key: 'GALA' }],
  campos: { pasta_projeto: '/Volumes/COFRE/GALA', pasta_output: '/Volumes/ENTREGA/GALA' },
  caminhos: { projeto_win: '/Volumes/COFRE/GALA', output_win: '/Volumes/ENTREGA/GALA' },
  subpastas: [{ rotulo: 'REDES', caminho: 'REDES' }, { rotulo: 'TV', caminho: 'TV' }],
} as AtracaoCadastro;

type Props = ComponentProps<typeof FichaDaAtracao>;
async function abrir(pastas: Props['pode']['pastas'], a = ATRACAO) {
  const avisar = vi.fn();
  const dados = { ligado: true, atracoes: [a], redatores: [], editores: [], categorias: ['Variedades'], camposCaminho: [], formulas: {}, podeApagar: true, sugestoes: [], camposDasPastas: { projeto: ['pasta_projeto'], output: ['pasta_output'] } } as Cadastros;
  const nada = async () => {};
  await act(async () => raiz.render(createElement(FichaDaAtracao, { a, comOAcervo: false, dados, pode: { mudar: true, apagar: true, acervo: true, pastas }, celular: false, avisar, releitura: 0, recarregar: nada, carregarTotais: nada, conflitos: [], remover: () => {}, desfazerImportacao: nada, retomarImportacao: nada })));
  return avisar;
}
const campo = (qual: string) => caixa.querySelector<HTMLElement>(`[data-caminho="${qual}"]`)!;
const texto = (qual: string) => campo(qual).querySelector('.cdc-linha')?.textContent?.replace(/\\/g, '/');
const entrada = (raizDele: Element) => raizDele.querySelector<HTMLInputElement | HTMLTextAreaElement>('.campo-caminho-entrada');
const clicar = (e: Element | null) => act(async () => (e as HTMLElement).click());
const escrever = async (e: HTMLInputElement | HTMLTextAreaElement, t: string) => {
  await act(async () => {
    e.focus();
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value')!.set!.call(e, t);
    e.dispatchEvent(new Event('input', { bubbles: true }));
  });
  // o Esc fecha a lista das sugestões, se abriu: o Enter dela escolheria uma
  if (e.getAttribute('aria-expanded') === 'true') await act(async () => void e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
  await act(async () => void e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })));
};
const linha = (rotulo: string) => campo('saida').querySelector(`[data-rotulo="${rotulo}"]`);

describe('os Caminhos na ficha da atração', () => {
  it('cada caminho grava o campo da sua área', async () => {
    await abrir(['projeto', 'output']);
    for (const [qual, doTeable] of [['saida', 'pasta_output'], ['projeto', 'pasta_projeto']]) {
      await clicar(campo(qual).querySelector('.cdc-cabeca .cdc-editar'));
      await escrever(entrada(campo(qual))!, `/Volumes/NOVA/${qual}`);
      expect(mudarAtracao).toHaveBeenLastCalledWith('recGala', { campos: { [doTeable]: `/Volumes/NOVA/${qual}` } });
    }
  });

  it('só muda quem pode: o lápis é o da área da pessoa, e as subpastas são de quem muda o output', async () => {
    const mudaveis = () => ({ saida: !!campo('saida').querySelector('.cdc-cabeca .cdc-editar'), projeto: !!campo('projeto').querySelector('.cdc-cabeca .cdc-editar'), incluir: !!caixa.querySelector('.cdc-mais'), subpasta: !!linha('TV')!.querySelector('.cdc-editar, .cdc-tirar') });
    await abrir(['output']);
    expect(mudaveis()).toEqual({ saida: true, projeto: false, incluir: true, subpasta: true });
    await abrir(['projeto']);
    expect(mudaveis()).toEqual({ saida: false, projeto: true, incluir: false, subpasta: false });
    await abrir([]);
    expect(mudaveis()).toEqual({ saida: false, projeto: false, incluir: false, subpasta: false });
  });

  it('nas Bases, só o caminho: a regra escrita fica na página dela, em Configuração', async () => {
    await abrir(['projeto', 'output']);
    expect(campo('base').textContent).not.toContain('A regra');
  });

  it('o que está indo já aparece, antes de o servidor responder', async () => {
    mudarAtracao.mockReturnValue(new Promise(() => {}));
    mudarSubpastasDaAtracao.mockReturnValue(new Promise(() => {}));
    await abrir(['projeto', 'output']);
    await clicar(campo('projeto').querySelector('.cdc-cabeca .cdc-editar'));
    await escrever(entrada(campo('projeto'))!, '/Volumes/NOVA/GALA');
    expect(texto('projeto')).toBe('/Volumes/NOVA/GALA');
    await clicar(linha('TV')!.querySelector('.cdc-editar'));
    await escrever(entrada(linha('TV')!)!, '/CINEMA');
    expect(linha('CINEMA')).not.toBeNull();
  });

  it('a gravação que falha: o aviso, e o texto fica no campo, aberto, para tentar de novo', async () => {
    mudarAtracao.mockRejectedValueOnce(new Error('O caminho passa de 200 caracteres.'));
    const avisar = await abrir(['projeto', 'output']);
    await clicar(campo('projeto').querySelector('.cdc-cabeca .cdc-editar'));
    await escrever(entrada(campo('projeto'))!, '/Volumes/NOVA/GALA');
    expect(avisar).toHaveBeenCalledWith('O caminho passa de 200 caracteres.');
    expect(entrada(campo('projeto'))?.value).toBe('/Volumes/NOVA/GALA');
    // de novo, com o mesmo texto: grava e fecha
    await escrever(entrada(campo('projeto'))!, '/Volumes/NOVA/GALA');
    expect(mudarAtracao).toHaveBeenCalledTimes(2);
    expect(entrada(campo('projeto'))).toBeNull();
  });

  it('a falha no caminho que estava vazio: o texto volta ao campo, e o Esc desiste dele', async () => {
    mudarAtracao.mockRejectedValueOnce(new Error('Failed to fetch'));
    await abrir(['projeto', 'output'], { ...ATRACAO, campos: {}, caminhos: {} });
    await escrever(entrada(campo('projeto'))!, '/Volumes/NOVA/GALA');
    expect(entrada(campo('projeto'))?.value).toBe('/Volumes/NOVA/GALA');
    await act(async () => void entrada(campo('projeto'))!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
    expect(entrada(campo('projeto'))?.value).toBe('');
  });

  it('a falha nas subpastas: o nome novo e a subpasta nova ficam no campo', async () => {
    mudarSubpastasDaAtracao.mockRejectedValue(new Error('Failed to fetch'));
    await abrir(['output']);
    await clicar(linha('TV')!.querySelector('.cdc-editar'));
    await escrever(entrada(linha('TV')!)!, '/CINEMA');
    expect(entrada(linha('TV')!)?.value).toBe('/CINEMA');
    await clicar(caixa.querySelector('.cdc-cabeca .cdc-mais'));
    const nova = () => caixa.querySelector<HTMLInputElement>('.cdc-subpasta-nova input')!;
    await escrever(nova(), '/SERVIÇO');
    expect(nova().value).toBe('/SERVIÇO');
  });
});
