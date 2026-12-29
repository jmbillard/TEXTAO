/* Os caminhos do topo (#168): só os ícones, sempre na mesma ordem e no mesmo lugar; o da tela atual se abre com o
   texto, como as abas dos Cadastros. As telas comuns (Roteiros e Pauta; #238; o Montar mora na Pauta, #286) vêm por último, sem a bolinha
   separadora (#335), e o
   aviso de filme para revisar vai no ícone dos Filmes. */
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const previas = vi.hoisted(() => ({ lista: [] as { paginas: number; diasParaApagar: number | null }[] }));
// as permissões de quem usa (#269: os caminhos que o papel usa no celular); de início, as da Designer
const quem = vi.hoisted(() => ({ permissoes: ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'producoes', 'pedir-arte', 'campanhas'] as string[] }));
// a Fila (hoje-colunas): os roteiros que esperam a revisão
const fila = vi.hoisted(() => ({ lista: [] as unknown[] }));
vi.mock('../src/dados/armazenamento', () => ({ listarPrevias: () => Promise.resolve(previas.lista), permissoesDeQuemUsa: () => quem.permissoes, armazenamento: { listar: () => Promise.resolve(fila.lista) } }));
// os avisos de comentário (#192): os roteiros com aviso não visto da pessoa
// e os da conversa do card (#246): os cards em que chamaram a pessoa
const avisos = vi.hoisted(() => ({ roteiros: {} as Record<string, { n: number; mencao: boolean }>, cards: {} as Record<string, { n: number; claquete: string }> }));
vi.mock('../src/dados/eventos', () => ({ ouvirMudancas: () => () => {} }));
vi.mock('../src/dados/comentarios', () => ({ lerAvisos: () => Promise.resolve({ roteiros: avisos.roteiros, cards: avisos.cards }), ouvirComentarios: () => () => {} }));
const pedidos = vi.hoisted(() => ({ conversa: [] as string[] }));
vi.mock('../src/dados/conversaDoCard', () => ({ EVENTO_DOS_AVISOS: 'teste:avisos', pedirConversa: (id: string) => pedidos.conversa.push(id) }));

import { CaminhosDoTopo } from '../src/ui/SeletorDeArea';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  previas.lista = [];
  fila.lista = [];
  avisos.roteiros = {};
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
});

const nada = () => {};
const todos = { agenda: nada, producoes: nada, filmes: nada, pauta: nada };
type Props = Parameters<typeof CaminhosDoTopo>[0];
/** Espera os quadros da troca do aberto (para a largura animar) e a resposta da lista das prévias. */
async function quadros(ate: () => boolean = () => false) {
  for (let i = 0; i < 40 && !ate(); i++) await act(async () => new Promise((r) => setTimeout(r, 20)));
}
async function montar(props: Props) {
  await act(async () => raiz.render(createElement(CaminhosDoTopo, props)));
  await quadros(() => abertos()[0] === (props.atual ? `topo-${props.atual}` : undefined) && caixa.querySelector('nav') !== null);
  await act(async () => new Promise((r) => setTimeout(r, 30)));
}
const filhos = () => [...caixa.querySelectorAll('nav > *')].map((e) => (e.tagName === 'A' ? e.classList[0] : '•'));
function abertos() {
  return [...caixa.querySelectorAll('nav a.aberto')].map((e) => e.classList[0]);
}

describe('os caminhos do topo', () => {
  it('o Hoje (#269) vem primeiro, com o calendário, e o endereço da raiz', async () => {
    await montar({ ...todos, hoje: nada, atual: 'hoje' });
    expect(filhos()).toEqual(['topo-hoje', 'topo-agenda', 'topo-producoes', 'topo-filmes', 'topo-pauta']);
    const hoje = caixa.querySelector('nav a.topo-hoje')!;
    expect([hoje.getAttribute('href'), hoje.getAttribute('aria-label'), hoje.getAttribute('aria-current')]).toEqual(['#/', 'Hoje', 'page']);
  });

  it('no celular (#269), só os caminhos que o papel usa, e o da tela em que a pessoa está', async () => {
    const noCelular = () => [...caixa.querySelectorAll('nav > *')].filter((e) => !e.classList.contains('fora-do-celular')).map((e) => (e.tagName === 'A' ? e.classList[0] : '•'));
    await montar({ ...todos, hoje: nada, campanhas: nada, atual: 'hoje' });
    expect(noCelular()).toEqual(['topo-hoje', 'topo-agenda', 'topo-producoes']);
    // nas Campanhas, o caminho dela fica à vista
    await montar({ ...todos, hoje: nada, campanhas: nada, atual: 'campanhas' });
    expect(noCelular()).toEqual(['topo-hoje', 'topo-agenda', 'topo-producoes', 'topo-campanhas']);
    // a redatora: Hoje, Roteiros e Pauta, sem nada entre eles (#335)
    quem.permissoes = ['ver', 'revisar', 'escrever', 'campanhas'];
    await montar({ hoje: nada, roteiros: nada, pauta: nada, atual: 'hoje' });
    expect(noCelular()).toEqual(['topo-hoje', 'topo-roteiros', 'topo-pauta']);
    quem.permissoes = ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'producoes', 'pedir-arte', 'campanhas'];
    // o caminho com aviso não se esconde: o filme para revisar acende os Filmes também no celular
    previas.lista = [{ paginas: 1, diasParaApagar: null }];
    await montar({ ...todos, hoje: nada, atual: 'hoje' });
    await quadros(() => !!caixa.querySelector('nav a.topo-filmes .caminho-aviso'));
    expect(noCelular()).toEqual(['topo-hoje', 'topo-agenda', 'topo-producoes', 'topo-filmes']);
  });

  it('ficam sempre na mesma ordem, com o da tela atual no lugar e marcado', async () => {
    for (const atual of ['agenda', 'producoes', 'filmes', 'pauta'] as const) {
      await montar({ ...todos, atual });
      expect(filhos()).toEqual(['topo-agenda', 'topo-producoes', 'topo-filmes', 'topo-pauta']);
      const marcados = [...caixa.querySelectorAll('nav a[aria-current="page"]')].map((e) => e.classList[0]);
      expect(marcados).toEqual([`topo-${atual}`]);
      expect(abertos()).toEqual([`topo-${atual}`]);
    }
  });

  it('nada entre os caminhos (#335): sem a bolinha separadora, com ou sem tela comum', async () => {
    await montar({ ...todos, atual: 'agenda' });
    expect(filhos()).toEqual(['topo-agenda', 'topo-producoes', 'topo-filmes', 'topo-pauta']);
    await montar({ pauta: nada });
    expect(filhos()).toEqual(['topo-pauta']);
    await montar({ agenda: nada, producoes: nada, atual: 'agenda' });
    expect(filhos()).toEqual(['topo-agenda', 'topo-producoes']);
  });

  it('cada caminho tem o nome na dica e no aria-label', async () => {
    await montar({ ...todos, atual: 'producoes' });
    const as = [...caixa.querySelectorAll('nav a')];
    expect(as.map((a) => a.getAttribute('aria-label'))).toEqual(['Fila', 'Produções', 'Filmes', 'Pauta']);
    expect(as.map((a) => a.getAttribute('data-nome-do-caminho'))).toEqual(['Fila', 'Produções', 'Filmes', 'Pauta']);
  });

  it('a Fila (hoje-colunas): o número na aba, depois do nome e no canto do ícone, com a frase na dica; só para quem revisa, e some com a fila vazia', async () => {
    const umaHoraAtras = new Date(Date.now() - 3_600_000).toISOString();
    fila.lista = [
      { id: 'r1', meta: {}, criadoEm: umaHoraAtras, atualizadoEm: umaHoraAtras },
      { id: 'r2', meta: {}, criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString() },
      { id: 'r3', meta: {}, trello: { estado: 'enviado' }, atualizadoEm: umaHoraAtras },
    ];
    await montar({ ...todos, hoje: nada, atual: 'hoje' });
    await quadros(() => !!caixa.querySelector('nav a.topo-agenda .caminho-conta'));
    const aba = caixa.querySelector('nav a.topo-agenda')!;
    expect([...aba.querySelectorAll('.caminho-conta')].map((c) => [c.className, c.textContent])).toEqual([
      ['caminho-conta no-icone', '2'],
      ['caminho-conta no-nome', '2'],
    ]);
    // com o Hoje aberto, o número da Fila fica na bolinha monocromática (a laranja é só a da Fila aberta)
    expect([...aba.querySelectorAll('.prod-conta')].map((c) => c.className)).toEqual(['prod-conta na-escolha', 'prod-conta na-escolha']);
    expect(aba.getAttribute('data-nome-do-caminho')).toBe('2 roteiros para revisar · o mais antigo chegou há 1 h');
    expect([aba.getAttribute('aria-label'), aba.getAttribute('aria-description')]).toEqual(['Fila', '2 roteiros para revisar · o mais antigo chegou há 1 h']);
    // sem roteiro para revisar, o número some (a tela nova lê a fila de novo)
    const deNovo = () => {
      act(() => raiz.unmount());
      raiz = createRoot(caixa);
    };
    fila.lista = [];
    deNovo();
    await montar({ ...todos, hoje: nada, atual: 'hoje' });
    expect(caixa.querySelector('.caminho-conta')).toBeNull();
    expect(caixa.querySelector('nav a.topo-agenda')!.hasAttribute('aria-description')).toBe(false);
    // quem não revisa não vê o número
    fila.lista = [{ id: 'r1', meta: {}, criadoEm: umaHoraAtras, atualizadoEm: umaHoraAtras }];
    const antes = quem.permissoes;
    quem.permissoes = antes.filter((p) => p !== 'revisar');
    deNovo();
    await montar({ ...todos, hoje: nada, atual: 'hoje' });
    expect(caixa.querySelector('.caminho-conta')).toBeNull();
    quem.permissoes = antes;
  });

  it('o caminho que estava aberto na tela de antes se fecha, e o da tela nova se abre', async () => {
    await montar({ ...todos, atual: 'producoes' });
    act(() => raiz.unmount());
    raiz = createRoot(caixa);
    // #411: os quadros na mão. A troca espera dois quadros (o requestAnimationFrame do jsdom, de 16 em 16 ms); com a
    // máquina carregada, o act levava mais que isso e os dois já tinham passado antes da primeira conferência
    const quadrosNaFila: FrameRequestCallback[] = [];
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((f) => quadrosNaFila.push(f));
    const umQuadro = () => act(() => quadrosNaFila.splice(0).forEach((f) => f(performance.now())));
    try {
      await act(async () => raiz.render(createElement(CaminhosDoTopo, { ...todos, atual: 'pauta' })));
      // o primeiro quadro pinta o caminho de antes aberto; o segundo troca
      expect(abertos()).toEqual(['topo-producoes']);
      umQuadro();
      expect(abertos()).toEqual(['topo-producoes']);
      umQuadro();
    } finally {
      raf.mockRestore();
    }
    expect(abertos()).toEqual(['topo-pauta']);
    // #232: o ícone do aberto é o escolhido do seletor (o pulinho, a mesma peça da coluna da Configuração e das abas)
    expect([...caixa.querySelectorAll('nav a .icone-do-seletor[data-escolhido]')].map((e) => e.closest('a')!.classList[0])).toEqual(['topo-pauta']);
  });

  it('o aviso de filme para revisar fica no ícone dos Filmes', async () => {
    previas.lista = [{ paginas: 4, diasParaApagar: null }];
    await montar({ ...todos, atual: 'agenda' });
    const filmes = caixa.querySelector('nav a.topo-filmes')!;
    expect(filmes.querySelector('.caminho-icone .caminho-aviso')).not.toBeNull();
    expect(filmes.getAttribute('aria-label')).toBe('Filmes, com filme para revisar');
    expect(filmes.getAttribute('data-nome-do-caminho')).toBe('Filmes: há filme esperando revisão');
    expect(caixa.querySelectorAll('.caminho-aviso')).toHaveLength(1);
  });

  it('sem filme para revisar, não há aviso', async () => {
    previas.lista = [{ paginas: 4, diasParaApagar: 30 }];
    await montar({ ...todos, atual: 'agenda' });
    expect(caixa.querySelector('.caminho-aviso')).toBeNull();
    expect(caixa.querySelector('nav a.topo-filmes')!.getAttribute('aria-label')).toBe('Filmes');
  });

  it('os Roteiros (#189) vêm logo antes da Pauta (#238), no endereço da área', async () => {
    await montar({ ...todos, roteiros: nada, atual: 'roteiros' });
    expect(filhos()).toEqual(['topo-agenda', 'topo-producoes', 'topo-filmes', 'topo-roteiros', 'topo-pauta']);
    expect(caixa.querySelector('nav a.topo-roteiros')!.getAttribute('href')).toBe('#/roteiros');
    expect(abertos()).toEqual(['topo-roteiros']);
    // o redator vê "· Roteiros, Pauta"
    await montar({ roteiros: nada, roteirosEm: '#/redator', pauta: nada, atual: 'roteiros' });
    expect(filhos()).toEqual(['topo-roteiros', 'topo-pauta']);
    expect(caixa.querySelector('nav a.topo-roteiros')!.getAttribute('href')).toBe('#/redator');
  });

  it('a ordem (#238): Fila, Produções, Filmes, Campanhas, Roteiros e Pauta, sem bolinha (#335; o Montar não é caminho, #286)', async () => {
    await montar({ ...todos, campanhas: nada, roteiros: nada, atual: 'campanhas' });
    expect(filhos()).toEqual(['topo-agenda', 'topo-producoes', 'topo-filmes', 'topo-campanhas', 'topo-roteiros', 'topo-pauta']);
    expect([...caixa.querySelectorAll('nav a')].map((a) => a.getAttribute('aria-label'))).toEqual(['Fila', 'Produções', 'Filmes', 'Campanhas', 'Roteiros', 'Pauta']);
    expect(caixa.querySelector('nav a[href*="montar"]')).toBeNull();
  });

  it('#286: numa tela de dentro (o Montar, na Pauta), a Pauta fica aberta e o clique volta a ela', async () => {
    const pauta = vi.fn();
    await montar({ ...todos, pauta, atual: 'pauta', dentro: true });
    expect(abertos()).toEqual(['topo-pauta']);
    const a = caixa.querySelector<HTMLAnchorElement>('nav a.topo-pauta')!;
    expect(a.getAttribute('aria-current')).toBe('location');
    act(() => a.click());
    expect(pauta).toHaveBeenCalledTimes(1);
    // na própria Pauta, o clique não faz nada
    await montar({ ...todos, pauta, atual: 'pauta' });
    expect(caixa.querySelector('nav a.topo-pauta')!.getAttribute('aria-current')).toBe('page');
    act(() => caixa.querySelector<HTMLAnchorElement>('nav a.topo-pauta')!.click());
    expect(pauta).toHaveBeenCalledTimes(1);
  });

  it('#266: o rótulo curto ("Pauta") é o que o aberto mostra, e cabe no nome acessível', async () => {
    await montar({ ...todos, campanhas: nada, roteiros: nada, atual: 'campanhas' });
    const as = [...caixa.querySelectorAll('nav a')];
    const rotulos = as.map((a) => a.querySelector('.caminho-texto')?.firstChild?.textContent);
    expect(rotulos).toEqual(['Fila', 'Produções', 'Filmes', 'Campanhas', 'Roteiros', 'Pauta']);
    // o texto à vista faz parte do nome acessível (o axe: label-content-name-mismatch)
    as.forEach((a, i) => expect(a.getAttribute('aria-label')).toContain(rotulos[i]));
  });

  it('#305: todos os nomes quando cabem (data-nomes="todos"), senão só o do aberto; com todos à vista, sem a dica', () => {
    const css = readFileSync(join(__dirname, '..', 'src', 'ui', 'areas.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    // o nome abre (a coluna vai a 1fr) no aberto e, quando cabem (a medida da barra), em todos; nenhum ponto de quebra
    const abrem = [...css.matchAll(/([^{}]*)\{[^{}]*grid-template-columns: 1fr;[^{}]*opacity: 1;/g)].flatMap((m) => m[1].split(',').map((sel) => sel.trim())).filter((sel) => sel.includes('.caminho-nome'));
    expect(abrem).toEqual(['.caminhos-do-topo > a.aberto .caminho-nome', ".caminhos-do-topo[data-nomes='todos'] > a .caminho-nome"]);
    // a dica com o nome: só para quem está só com o ícone (o aberto e, com todos à vista, todos ficam sem ela, fora o aviso
    // e a Fila com o número, cuja dica diz o que espera)
    const semDica = [...css.matchAll(/([^{}]*::after)\s*\{[^{}]*display: none;/g)].map((m) => m[1].trim()).filter((sel) => sel.startsWith('.caminhos-do-topo'));
    expect(semDica).toContain('.caminhos-do-topo > a.aberto:not(:has(.caminho-aviso, .caminho-conta))::after');
    expect(semDica).toContain(".caminhos-do-topo[data-nomes='todos'] > a:not(:has(.caminho-aviso, .caminho-conta))::after");
    expect(semDica).not.toContain('.caminhos-do-topo > a:not(:has(.caminho-aviso))::after');
  });

  it('#305: sem a medida da barra (antes do primeiro ResizeObserver), começa só com o nome do aberto', async () => {
    await montar({ ...todos, atual: 'agenda' });
    expect(caixa.querySelector('nav')!.getAttribute('data-nomes')).toBe('ativo');
  });

  it('#266, #313: o toque do ícone tem 44 px no tablet; no celular, 36 px de largura (o passo dos ícones) e 44 de altura', () => {
    const css = readFileSync(join(__dirname, '..', 'src', 'ui', 'areas.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const blocos = [...css.matchAll(/@media [^{]*max-width: (?:600|1000)px\) \{([\s\S]*?)\n\}/g)].map((m) => m[1]).filter((c) => c.includes('.caminhos-do-topo > a {'));
    expect(blocos).toHaveLength(2);
    const larguras = blocos.map((corpo) => /\.caminhos-do-topo > a \{[^}]*width: (\d+)px; height: 44px;/.exec(corpo)?.[1]);
    expect(larguras.sort()).toEqual(['36', '44']);
  });

  it('o comentário novo para a pessoa (#192) acende a mesma bolinha no ícone dos Roteiros', async () => {
    avisos.roteiros = { 'roteiro-1': { n: 1, mencao: true } };
    await montar({ ...todos, roteiros: nada, atual: 'agenda' });
    await quadros(() => caixa.querySelector('.topo-roteiros .caminho-aviso') !== null);
    const r = caixa.querySelector('a.topo-roteiros')!;
    expect(r.querySelector('.caminho-icone .caminho-aviso')).not.toBeNull();
    expect(r.getAttribute('aria-label')).toBe('Roteiros, com comentário novo para você');
  });

  it('a menção na conversa de um card (#246) acende a bolinha nas Produções, e o clique pede o card com a conversa aberta', async () => {
    avisos.roteiros = {};
    avisos.cards = { 'prod-1': { n: 2, claquete: 'Festa na Praça 02/12' } };
    const ir = vi.fn();
    await montar({ ...todos, producoes: ir, atual: 'agenda' });
    await quadros(() => caixa.querySelector('.topo-producoes .caminho-aviso') !== null);
    const a = caixa.querySelector<HTMLAnchorElement>('a.topo-producoes')!;
    expect(a.getAttribute('aria-label')).toBe('Produções, chamaram você na conversa de Festa na Praça 02/12');
    act(() => a.click());
    expect(pedidos.conversa).toEqual(['prod-1']);
    expect(ir).toHaveBeenCalled();
    avisos.cards = {};
  });

  it('#587: nas Produções de outra área, o aviso da conversa abre o card ali mesmo, sem levar às Produções do papel', async () => {
    avisos.cards = { 'prod-2': { n: 1, claquete: 'Festa na Praça 16/12' } };
    pedidos.conversa = [];
    const ir = vi.fn();
    await montar({ ...todos, producoes: ir, atual: 'producoes', dentro: true });
    await quadros(() => caixa.querySelector('.topo-producoes .caminho-aviso') !== null);
    act(() => caixa.querySelector<HTMLAnchorElement>('a.topo-producoes')!.click());
    expect(pedidos.conversa).toEqual(['prod-2']);
    expect(ir).not.toHaveBeenCalled();
    avisos.cards = {};
  });
});
