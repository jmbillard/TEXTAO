/* O roteiro da demonstração (#578): em toda tela, embaixo da barra do topo, a ordem do fluxo, do roteiro escrito ao
   recomeçar, cada passo com a pessoa num botão que troca para ela e abre a tela do passo. Fecha e reabre, e o fechado
   fica no navegador do visitante. O texto mora num lugar só, que o e2e da demonstração também lê. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AbrirORoteiroDaDemonstracao, RoteiroDaDemonstracao } from '../src/ui/RoteiroDaDemonstracao';
import { PASSOS_DO_ROTEIRO_DA_DEMONSTRACAO, fecharRoteiroDaDemonstracao, registrarDemonstracao } from '../src/dados/demonstracao';
import { usarNomesNeutros } from '../src/modelo/tipos';
// @ts-expect-error módulo JS sem tipos
import { PESSOAS_DA_DEMO, pessoasParaEscolher } from '../servidor/demonstracao.mjs';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const HELENA = 'helena.sarmento@exemplo.com';

let caixa: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
  localStorage.clear();
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  registrarDemonstracao(null);
  usarNomesNeutros(false);
  localStorage.clear();
});

const montar = (props: Parameters<typeof RoteiroDaDemonstracao>[0] = {}) =>
  act(() =>
    raiz.render(
      createElement('div', null, createElement(AbrirORoteiroDaDemonstracao), createElement(RoteiroDaDemonstracao, props)),
    ),
  );
const passos = () => [...caixa.querySelectorAll<HTMLButtonElement>('.roteiro-da-demonstracao-passos .espera-pessoa')];
const reabrir = () => caixa.querySelector<HTMLButtonElement>('.abrir-o-roteiro');
const roteiro = () => caixa.querySelector<HTMLElement>('.roteiro-da-demonstracao');

describe('o texto do roteiro da demonstração', () => {
  it('cobre o fluxo do roteiro ao recomeçar: Caio, Helena, Téo, Paula, Rui e Bento', () => {
    const nome = (email: string) => (PESSOAS_DA_DEMO as { email: string; nome: string }[]).find((p) => p.email === email)?.nome.split(' ')[0];
    expect(PASSOS_DO_ROTEIRO_DA_DEMONSTRACAO.map((p) => nome(p.pessoa))).toEqual(['Caio', 'Helena', 'Téo', 'Paula', 'Rui', 'Bento']);
  });

  it('cada passo diz o que a pessoa faz e abre uma tela do app', () => {
    for (const p of PASSOS_DO_ROTEIRO_DA_DEMONSTRACAO) {
      expect(p.faz.length).toBeGreaterThan(10);
      expect(p.tela).toMatch(/^#\//);
    }
  });
});

describe('o roteiro na tela (#578)', () => {
  it('fora da demonstração, não desenha nada', () => {
    montar();
    expect(caixa.querySelector('div')!.innerHTML).toBe('');
  });

  it('na demonstração, aberto: os seis passos, na ordem, com o número, a pessoa e o que ela faz', () => {
    registrarDemonstracao({ passou: true, pessoas: pessoasParaEscolher() });
    montar();
    expect(roteiro()?.getAttribute('aria-labelledby')).toBeTruthy();
    expect(passos().map((b) => b.querySelector('strong')?.textContent)).toEqual(['1Caio Tavares', '2Helena Sarmento', '3Téo Arantes', '4Paula Viana', '5Rui Bastos', '6Bento Aguiar']);
    expect(passos()[1].textContent).toMatch(/aprova o roteiro/);
    expect(reabrir()).toBeNull();
  });

  it('o passo da pessoa de agora é o atual, no fundo tingido', () => {
    registrarDemonstracao({ passou: true, pessoas: pessoasParaEscolher() });
    montar({ atual: HELENA });
    expect(passos()[1].getAttribute('aria-current')).toBe('step');
    expect(passos()[0].getAttribute('aria-current')).toBeNull();
  });

  it('o botão de um passo troca para a pessoa e abre a tela do passo, com a troca da etiqueta', async () => {
    registrarDemonstracao({ passou: true, pessoas: pessoasParaEscolher() });
    const trocar = vi.fn(async () => {});
    montar({ atual: HELENA, trocar });
    expect(passos()[2].getAttribute('aria-label')).toMatch(/Trocar para Téo Arantes/);
    await act(async () => passos()[2].click());
    expect(trocar).toHaveBeenCalledWith('teo.arantes@exemplo.com', '#/designer/producoes');
  });

  it('o passo da pessoa de agora só leva à tela, sem trocar', async () => {
    registrarDemonstracao({ passou: true, pessoas: pessoasParaEscolher() });
    const trocar = vi.fn(async () => {});
    montar({ atual: 'bento.aguiar@exemplo.com', trocar });
    await act(async () => passos()[5].click());
    expect(trocar).not.toHaveBeenCalled();
    expect(location.hash).toBe('#/configuracao/sistema');
    location.hash = '';
  });

  it('fecha, fecha a vaga e deixa o botão de reabrir ao lado da etiqueta; o fechado fica no navegador', () => {
    registrarDemonstracao({ passou: true, pessoas: pessoasParaEscolher() });
    montar();
    act(() => caixa.querySelector<HTMLButtonElement>('.roteiro-da-demonstracao-fechar')!.click());
    expect(roteiro()?.hasAttribute('data-fechado')).toBe(true);
    expect(roteiro()?.querySelector('.artes-dobra')?.hasAttribute('data-dobrada')).toBe(true);
    expect(reabrir()?.getAttribute('aria-label')).toMatch(/Abrir o roteiro/);
    // outra tela, outra pessoa: continua fechado
    act(() => raiz.unmount());
    raiz = createRoot(caixa);
    montar();
    expect(roteiro()?.hasAttribute('data-fechado')).toBe(true);
    act(() => reabrir()!.click());
    expect(roteiro()?.hasAttribute('data-fechado')).toBe(false);
    expect(reabrir()).toBeNull();
  });

  it('sem o armazenamento do navegador, fecha e reabre do mesmo jeito', () => {
    registrarDemonstracao({ passou: true, pessoas: pessoasParaEscolher() });
    const ler = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    const gravar = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    try {
      montar();
      act(() => fecharRoteiroDaDemonstracao(true));
      expect(roteiro()?.hasAttribute('data-fechado')).toBe(true);
      act(() => fecharRoteiroDaDemonstracao(false));
      expect(roteiro()?.hasAttribute('data-fechado')).toBe(false);
    } finally {
      ler.mockRestore();
      gravar.mockRestore();
    }
  });
});
