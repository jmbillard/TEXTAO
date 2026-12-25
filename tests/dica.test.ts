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

  it('#521: o lado pedido pelo botão (data-dica-lado) vale quando cabe; sem lugar, vira', () => {
    expect(lugarDaDica(alvo(200, 100), BALAO, JANELA, 'mouse', 'cima').lado).toBe('cima');
    expect(lugarDaDica(alvo(200, 10), BALAO, JANELA, 'mouse', 'cima').lado).toBe('baixo');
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

describe('a Dica ao lado (P26 do teste de uso, 20/12/2026)', () => {
  it('à direita do botão, no meio da altura dele, com a setinha na esquerda', () => {
    const l = lugarDaDica(alvo(100, 100), BALAO, JANELA, 'mouse', 'direita');
    expect(l).toEqual({ top: 116 - 15, left: 132 + VAO, lado: 'direita', seta: 15 });
  });

  it('sem lugar à direita ou no toque, embaixo, como as outras', () => {
    expect(lugarDaDica(alvo(300, 100), BALAO, JANELA, 'mouse', 'direita').lado).toBe('baixo');
    expect(lugarDaDica(alvo(100, 100), BALAO, JANELA, 'toque', 'direita').lado).toBe('cima');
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
  // sem o requestIdleCallback (o jsdom), o lote roda depois do quadro seguinte
  const depoisDoLote = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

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

  it('a montagem não lê o texto à vista; o lote lê todos antes de escrever e acerta o texto que o CSS esconde (#533)', async () => {
    // o innerText do navegador respeita o CSS (aqui, a classe "escondido"); o jsdom não tem, então o teste o imita e anota as leituras
    const diario: string[] = [];
    const visto = (n: Node): string => (n instanceof HTMLElement && n.classList.contains('escondido') ? '' : n.nodeType === 3 ? (n.textContent ?? '') : [...n.childNodes].map(visto).join(''));
    Object.defineProperty(HTMLElement.prototype, 'innerText', { configurable: true, get(this: HTMLElement) { diario.push(`ler ${this.id}`); return visto(this); } });
    const setAttribute = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (this: Element, nome: string, valor: string) {
      if (nome.startsWith('aria-')) diario.push(`escrever ${this.id}`);
      setAttribute.call(this, nome, valor);
    };
    try {
      desligar = ligarATroca(() => {}, () => {});
      const d = document.createElement('div');
      d.innerHTML = '<button id="nova" title="Nova Produção"><i></i><span class="escondido">Nova</span></button><button id="outro" title="Fechar o card">Fechar</button>';
      document.body.append(d);
      // só as microtarefas (o observador): com um `setTimeout`, o quadro do lote podia passar na frente, na máquina cheia
      await Promise.resolve();
      const [nova, outro] = ['nova', 'outro'].map((id) => document.getElementById(id)!);
      expect(diario.filter((l) => l.startsWith('ler'))).toEqual([]);
      expect(dicaDe(nova)).toBe('Nova Produção');
      diario.length = 0;
      await depoisDoLote();
      expect(nova.getAttribute('aria-label')).toBe('Nova Produção');
      expect(nova.hasAttribute('aria-description')).toBe(false);
      expect(outro.getAttribute('aria-description')).toBe('Fechar o card');
      const primeiraEscrita = diario.findIndex((l) => l.startsWith('escrever'));
      expect(diario.slice(0, primeiraEscrita).sort()).toEqual(['ler nova', 'ler outro']);
      expect(diario.slice(primeiraEscrita).filter((l) => l.startsWith('ler'))).toEqual([]);
    } finally {
      delete (HTMLElement.prototype as { innerText?: string }).innerText;
      Element.prototype.setAttribute = setAttribute;
    }
  });

  it('dicaDe lê o title antes da troca (a peça fora do app)', () => {
    const b = document.createElement('button');
    b.title = 'Anexar';
    expect(dicaDe(b)).toBe('Anexar');
  });
});
