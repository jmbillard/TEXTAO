/* Nenhum texto que alguém escreveu some calado: com o roteiro apagado ou trocado por outra pessoa, ou ele foi para o
   histórico, ou continua na tela com como copiar. */
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lerDoServidor, releitura, type Leitura } from '../src/dados/armazenamento';
import { CaixinhaDoDesfazer } from '../src/ui/desfazer';
import { FaixaDoApagado } from '../src/ui/LinkQuebrado';
import { metaVazia, type Roteiro } from '../src/modelo/tipos';

const roteiro = (extra: Partial<Roteiro> = {}) => ({ id: 'r1', meta: metaVazia(), doc: { type: 'doc' }, troca: 0, ...extra }) as Roteiro;
const ok = (extra?: Partial<Roteiro>): Leitura => ({ estado: 'ok', roteiro: roteiro(extra) });
const LAPIDE = { claquete: 'CHAMADA 20/12', por: 'Lia', em: '2026-12-20T15:00:00.000Z' };

let caixa: HTMLDivElement;
let raiz: Root;
const copiado = vi.fn(async (_texto: string) => {});
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('isSecureContext', true);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: copiado }, configurable: true });
  copiado.mockClear();
  caixa = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const desenhar = (no: ReactNode) => act(async () => raiz.render(no));
const clicar = (rotulo: string) => act(async () => [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(rotulo))!.click());

describe('a releitura de um roteiro aberto', () => {
  it('o mesmo texto guardado deixa a tela como está; outro texto entra', () => {
    const antes = ok();
    expect(releitura(antes, ok())).toBe(antes);
    const nova = ok({ troca: 3 });
    expect(releitura(antes, nova)).toBe(nova);
  });

  it('a leitura que falhou só tira a folha de quem não a lê sem a sala', () => {
    const erro: Leitura = { estado: 'erro', mensagem: 'sem rede' };
    expect(releitura(ok(), erro)).toBe(erro);
    const semSala = ok({ semSala: true });
    expect(releitura(semSala, erro)).toBe(semSala);
  });

  it('apagado: com o texto no histórico da versão nova, a tela diz que há uma; sem isso, a folha fica', () => {
    const guardado: Leitura = { estado: 'apagado', lapide: { ...LAPIDE, substituto: 'r2', guardado: true } };
    expect(releitura(ok(), guardado)).toBe(guardado);
    const antes = ok();
    // o roteiro de mesma claquete é só um palpite: o texto não foi para lá
    const palpite = { ...LAPIDE, substituto: 'r2' };
    expect(releitura(antes, { estado: 'apagado', lapide: palpite })).toEqual({ ...antes, apagado: palpite });
    // quem abre o link de um apagado não tem folha nenhuma para guardar
    expect(releitura(undefined, { estado: 'apagado', lapide: palpite })).toEqual({ estado: 'apagado', lapide: palpite });
  });

  it('o 410 diz se o texto foi guardado', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ ...LAPIDE, guardado: true }), { status: 410 }));
    expect(await lerDoServidor('r1')).toEqual({ estado: 'apagado', lapide: { ...LAPIDE, guardado: true } });
  });
});

describe('o texto do apagado', () => {
  it('na folha aberta, a faixa diz quem apagou e copia o texto de agora', async () => {
    await desenhar(createElement(FaixaDoApagado, { texto: 'LOC: o que escrevi' }));
    expect(caixa.textContent).toBe('');
    await desenhar(createElement(FaixaDoApagado, { lapide: LAPIDE, texto: 'LOC: o que escrevi' }));
    expect(caixa.textContent).toContain('CHAMADA 20/12 foi apagado por Lia em');
    await clicar('Copiar texto');
    expect(copiado).toHaveBeenCalledWith('LOC: o que escrevi');
    expect(caixa.textContent).toContain('Copiado');
  });

  it('para quem já saiu, a caixinha fica até alguém fechar, e copia o texto', async () => {
    vi.useFakeTimers();
    const fechar = vi.fn();
    await desenhar(createElement(CaixinhaDoDesfazer, { caixinhas: [{ id: 1, texto: 'O roteiro foi apagado.', copiar: 'LOC: sem rede', prazo: Infinity, fechar }] }));
    await act(async () => vi.advanceTimersByTimeAsync(600_000));
    expect(fechar).not.toHaveBeenCalled();
    expect(document.querySelector('.desfazer-trilho')).toBeNull();
    await clicar('Copiar texto');
    expect(copiado).toHaveBeenCalledWith('LOC: sem rede');
    expect(document.querySelector('.desfazer')?.textContent).toContain('Copiado');
  });
});
