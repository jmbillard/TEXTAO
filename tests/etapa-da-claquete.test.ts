import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { EtapaDaClaquete } from '../src/ui/EtapaDaClaquete';
import { claqueteDaMeta, guardarDaEtapa, mudancasDaEtapa, tirarDaEtapa } from '../src/ui/claqueteDaEtapa';
import type { ClaqueteDaEtapa, VocabularioDaLinha } from '../src/modelo/linhaDaClaquete';

/* A etapa da claquete (Jean, 19/12/2026): a linha livre em cima da claquete preta. O Tab confirma a primeira opção do
   autocompletar; a etapa do roteiro que já existe volta com a linha escrita pela claquete dele; e a claquete que ela
   deixa para a folha leva só o que mudou. */

const V: VocabularioDaLinha = {
  atracoes: [
    { nome: 'Fantástico', chaves: ['fant'] },
    { nome: 'Avenida Brasil', chaves: ['avenida'] },
    { nome: 'Avenida Brasil 2', chaves: ['avenida2'] },
  ],
  redatores: ['Caio Teste'],
  pracas: [{ sigla: 'RJ', nomes: ['rj'] }],
};

let raiz: Root;
const seguir = vi.fn();
const montar = (props: Partial<Parameters<typeof EtapaDaClaquete>[0]> = {}) => act(() => raiz.render(createElement(EtapaDaClaquete, { vocabulario: V, seguir, rotuloDoSeguir: 'Seguir para a decupagem', ...props })));
const linha = () => document.querySelector<HTMLInputElement>('.etapa-linha-campo')!;
const escrever = (texto: string) =>
  act(() => {
    const campo = linha();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(campo, texto);
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  });
const tecla = (key: string, mais: KeyboardEventInit = {}) => act(() => void linha().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...mais })));

beforeEach(() => {
  seguir.mockClear();
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(() => act(() => raiz.unmount()));

describe('a etapa da claquete', () => {
  it('o Tab confirma a primeira opção da lista, mesmo com várias', () => {
    montar();
    escrever('avenida bra');
    expect([...document.querySelectorAll('.etapa-sugestao-valor')].map((e) => e.textContent)).toEqual(['Avenida Brasil', 'Avenida Brasil 2']);
    tecla('Tab');
    expect(linha().value).toBe('Avenida Brasil ');
  });

  it('a seta escolhe outra antes do Tab', () => {
    montar();
    escrever('avenida bra');
    tecla('ArrowDown');
    tecla('Tab');
    expect(linha().value).toBe('Avenida Brasil 2 ');
  });

  it('o Seguir leva a claquete que a linha montou, sem parêntese dobrado', () => {
    montar({ redator: 'Caio Teste' });
    escrever('45s avenida2 (prologo) RJ');
    tecla('Enter', { ctrlKey: true });
    expect(seguir).toHaveBeenCalledWith({ titulo: 'AVENIDA2(PROLOGO)', programa: 'Avenida Brasil 2', redator: 'Caio Teste', praca: 'RJ', selo: '', duracaoAlvoSeg: 45 });
  });

  it('do roteiro que já existe, a linha volta escrita e o Seguir devolve a mesma claquete', () => {
    const c: ClaqueteDaEtapa = { titulo: 'FANT(INTERPOL)', programa: 'Fantástico', redator: 'Caio Teste', praca: 'RJ', selo: 'A12', duracaoAlvoSeg: 45 };
    montar({ inicial: c });
    expect(linha().value).toBe('45s FANT(INTERPOL) A12 RJ Caio Teste');
    tecla('Enter', { ctrlKey: true });
    expect(seguir).toHaveBeenCalledWith(c);
  });

  it('o redator fora do cadastro continua na claquete do roteiro que volta', () => {
    montar({ inicial: { titulo: 'FANT', programa: 'Fantástico', redator: 'Alguém de Fora', praca: '', selo: '', duracaoAlvoSeg: 30 } });
    tecla('Enter', { ctrlKey: true });
    expect(seguir).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'FANT', programa: 'Fantástico', redator: 'Alguém de Fora', duracaoAlvoSeg: 30 }));
  });
});

describe('a claquete que a etapa deixa para a folha', () => {
  it('leva só o que mudou, e sai de lá ao ser lida', () => {
    const meta = { titulo: 'FANT(INTERPOL)', programa: 'Fantástico', redator: 'Caio Teste', praca: 'RJ', selo: 'A12', duracaoAlvoSeg: 45 };
    guardarDaEtapa('r1', { ...claqueteDaMeta(meta), duracaoAlvoSeg: 30 });
    const daEtapa = tirarDaEtapa('r1')!;
    expect(mudancasDaEtapa(claqueteDaMeta(daEtapa), meta)).toEqual({ duracaoAlvoSeg: 30 });
    expect(tirarDaEtapa('r1')).toBeNull();
  });
});

describe('a claquete do roteiro que volta', () => {
  it('fica com a caixa como estava escrita', () => {
    const r = createRoot(document.body.appendChild(document.createElement('div')));
    const s = vi.fn();
    act(() => r.render(createElement(EtapaDaClaquete, { vocabulario: V, seguir: s, rotuloDoSeguir: 'Seguir', inicial: { titulo: 'Fant(Interpol)21/12', programa: 'Fantástico', redator: '', praca: '', selo: '', duracaoAlvoSeg: null } })));
    const campo = r && document.querySelectorAll<HTMLInputElement>('.etapa-linha-campo');
    act(() => void campo[campo.length - 1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true })));
    expect(s).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'Fant(Interpol)21/12', programa: 'Fantástico' }));
    act(() => r.unmount());
  });
});
