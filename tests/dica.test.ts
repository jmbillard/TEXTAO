/* A Dica (#502): a parte pura (onde o balão fica, o title que repete o texto, o atalho no chip) e a troca do title na
   página (o data-dica, o aria-label ou o aria-description, o title que o React tira). */
import { afterEach, describe, expect, it } from 'vitest';
import { MARGEM, RAIO, VAO, lugarDaDica, repeteOTexto, separarATecla } from '../src/modelo/dica';
import { dicaDe, ligarATroca } from '../src/ui/Dica';

const JANELA = { largura: 400, altura: 800 };
const BALAO = { largura: 120, altura: 30 };
const alvo = (left: number, top: number, width = 32, height = 32) => ({ left, top, width, bottom: top + height });

describe('o lugar da Dica', () => {
  it('embaixo do botão, centrada nele, com a setinha no meio', () => {
    const l = lugarDaDica(alvo(200, 100), BALAO, JANELA, 'mouse');
    expect(l.lado).toBe('baixo');
    expect(l.top).toBe(132 + VAO);
    expect(l.left).toBe(216 - 60);
    expect(l.seta).toBe(60);
  });

  it('no toque, em cima (o dedo cobre o que fica embaixo)', () => {
    const l = lugarDaDica(alvo(200, 100), BALAO, JANELA, 'toque');
    expect(l.lado).toBe('cima');
    expect(l.top).toBe(100 - VAO - 30);
  });

  it('perto da borda de baixo, vira para cima; no toque, perto do topo, vira para baixo', () => {
    expect(lugarDaDica(alvo(200, 760), BALAO, JANELA, 'mouse').lado).toBe('cima');
    expect(lugarDaDica(alvo(200, 10), BALAO, JANELA, 'toque').lado).toBe('baixo');
  });

  it('não cabe de nenhum lado: fica do lado que tem mais espaço, sem sair da janela', () => {
    const l = lugarDaDica(alvo(200, 20, 32, 740), { largura: 120, altura: 60 }, JANELA, 'mouse');
    expect(l.top).toBeGreaterThanOrEqual(MARGEM);
    expect(l.top + 60).toBeLessThanOrEqual(JANELA.altura - MARGEM);
  });

  it('a 8 px das bordas de lado; a setinha segue o botão, mas não entra no canto arredondado', () => {
    const esquerda = lugarDaDica(alvo(0, 100, 20), BALAO, JANELA, 'mouse');
    expect(esquerda.left).toBe(MARGEM);
    expect(esquerda.seta).toBeGreaterThanOrEqual(RAIO + 7);
    const direita = lugarDaDica(alvo(385, 100, 15), BALAO, JANELA, 'mouse');
    expect(direita.left).toBe(JANELA.largura - MARGEM - BALAO.largura);
    expect(direita.seta).toBeLessThanOrEqual(BALAO.largura - RAIO - 7);
    expect(direita.left + direita.seta).toBeLessThanOrEqual(392.5);
  });
});

describe('o title que repete o texto', () => {
  it('o mesmo texto, inteiro à vista: não abre', () => {
    expect(repeteOTexto('Festa na Praça 19/11', 'Festa na Praça 19/11', false)).toBe(true);
    expect(repeteOTexto(' Festa  na Praça ', 'Festa na\nPraça', false)).toBe(true);
  });
  it('o texto cortado (as reticências) ou outro texto: abre', () => {
    expect(repeteOTexto('Festa na Praça 19/11', 'Festa na Praça 19/11', true)).toBe(false);
    expect(repeteOTexto('Abrir a Produção', 'Festa na Praça', false)).toBe(false);
  });
});

describe('o atalho no chip', () => {
  it('separa a tecla do fim', () => {
    expect(separarATecla('Fechar a Produção (Esc)')).toEqual(['Fechar a Produção', 'Esc']);
    expect(separarATecla('Buscar (/)')).toEqual(['Buscar', '/']);
    expect(separarATecla('Atalhos (?)')).toEqual(['Atalhos', '?']);
    expect(separarATecla('Desfazer (Ctrl+Z)')).toEqual(['Desfazer', 'Ctrl+Z']);
  });
  it('o parêntese que não é tecla fica no texto', () => {
    expect(separarATecla('Copiar (RJ)')).toEqual(['Copiar (RJ)', null]);
    expect(separarATecla('Itens (3)')).toEqual(['Itens (3)', null]);
    expect(separarATecla('Sem atalho')).toEqual(['Sem atalho', null]);
  });
});

describe('a troca do title', () => {
  let desligar: (() => void) | null = null;
  afterEach(() => {
    desligar?.();
    desligar = null;
    document.body.innerHTML = '';
  });
  const esperar = () => new Promise((r) => setTimeout(r, 0));

  it('tira o title; o botão sem texto ganha o aria-label, o que tem texto ganha o aria-description, o aria-label do app fica', async () => {
    document.body.innerHTML = '<button id="a" title="Fechar"></button><button id="b" title="O título inteiro">O tít…</button><button id="c" aria-label="Apagar" title="Apagar a claquete"></button>';
    desligar = ligarATroca(() => {}, () => {});
    const [a, b, c] = ['a', 'b', 'c'].map((id) => document.getElementById(id)!);
    expect(document.querySelectorAll('[title]')).toHaveLength(0);
    expect(dicaDe(a)).toBe('Fechar');
    expect(a.getAttribute('aria-label')).toBe('Fechar');
    expect(b.getAttribute('aria-description')).toBe('O título inteiro');
    expect(b.hasAttribute('aria-label')).toBe(false);
    expect(c.getAttribute('aria-label')).toBe('Apagar');
    expect(dicaDe(c)).toBe('Apagar a claquete');
  });

  it('o title novo, o que muda e o que sai (o React tira com removeAttribute) acompanham', async () => {
    const mudaram: Element[] = [];
    desligar = ligarATroca((el) => mudaram.push(el), () => {});
    const d = document.createElement('div');
    d.innerHTML = '<span><button title="Copiar"></button></span>';
    document.body.append(d);
    await esperar();
    const botao = d.querySelector('button')!;
    expect(botao.hasAttribute('title')).toBe(false);
    expect(dicaDe(botao)).toBe('Copiar');
    botao.setAttribute('title', 'Copiado');
    await esperar();
    expect(dicaDe(botao)).toBe('Copiado');
    expect(botao.getAttribute('aria-label')).toBe('Copiado');
    expect(mudaram).toContain(botao);
    botao.removeAttribute('title');
    expect(botao.hasAttribute('data-dica')).toBe(false);
    expect(botao.hasAttribute('aria-label')).toBe(false);
  });

  it('dicaDe lê o title antes da troca (a peça fora do app)', () => {
    const b = document.createElement('button');
    b.title = 'Anexar';
    expect(dicaDe(b)).toBe('Anexar');
  });
});
