/* O código das versões nas listas do Montar a pauta e na ficha da claquete sem Produção: digitar não cruza as Produções
   de novo; o feito à mão aparece com o Montar aberto direto; o código solto no nome não se repete; a claquete do
   roteiro sem data não perde o código no Para distribuir; e a resposta de um servidor antigo, sem os campos das versões, não
   derruba a tela. Nomes e claquetes fictícios; 27/11/2026 é uma sexta. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import type { ApelidoGuardado, ClaquetesDoMontar } from '../src/dados/armazenamento';
import type { DiaDaEscala } from '../src/modelo/escala';
import type { LinhaDaPauta, Versao } from '../src/modelo/pauta';

const DIA = '2026-11-27';
const A: Versao = { codigo: 'A', rotulo: 'amanhã', conhecida: true };
const H: Versao = { codigo: 'H', rotulo: 'hoje', conhecida: true };
const demanda = (texto: string) => ({ id: `d-${texto}`, texto });
const diaCom = (mais: Partial<DiaDaEscala>, demandas: string[] = []): DiaDaEscala => ({
  dia: DIA,
  estado: 'rascunho',
  posicoes: [
    { id: 'pos-1', turno: 'manha', editor: 'Rui Teixeira', ilha: '', horario: '6h às 15h', demandas: demandas.map(demanda), avisos: [] },
    { id: 'pos-2', turno: 'manha', editor: 'Elis Furtado', ilha: '', horario: '6h às 15h', demandas: [], avisos: [] },
  ],
  recado: '',
  semana: [{ dia: DIA, estado: 'rascunho' }],
  turnos: [{ id: 'manha', nome: 'Manhã', horario: '6h às 15h' }],
  editores: ['Rui Teixeira', 'Elis Furtado'],
  ilhas: [],
  costume: {},
  ocupadas: [],
  gravadoEm: null,
  gravadoPor: null,
  publicacao: null,
  historico: [],
  dispensadas: [],
  paraDistribuir: [],
  repetir: null,
  versao: 1,
  ...mais,
});
const produ = (id: string, claquete: string, mais: Partial<ClaquetesDoMontar['producoesDoDia'][number]> = {}) => ({ id, claquete, praca: '', entradaEm: `${DIA}T12:00:00Z`, ...mais }) as ClaquetesDoMontar['producoesDoDia'][number];
const escolha = (id: string, claquete: string, mais: Partial<ClaquetesDoMontar['claquetes'][number]> = {}) => ({ claquete, chave: claquete, pracas: [], etapa: 'entrada', producoes: [id], versoesLidas: [], comApelido: id, ...mais }) as ClaquetesDoMontar['claquetes'][number];
const lista = (mais: Partial<ClaquetesDoMontar>): ClaquetesDoMontar => ({ dia: DIA, claquetes: [], producoesDoDia: [], deFora: [], ...mais });

const servidor = vi.hoisted(() => ({ dia: null as unknown, claquetes: null as unknown, apelidos: [] as unknown[], leituras: 0 }));
vi.mock('../src/dados/armazenamento', async (original) => {
  const oDia = () => Promise.resolve(servidor.dia);
  return {
    ...(await original<object>()),
    noMontar: () => ({ entra: true, pauta: true, escala: true, colar: true }),
    motivoDaClaquete: () => null,
    lerApelidos: () => (servidor.leituras++, Promise.resolve(servidor.apelidos)),
    lerRascunhoDoDia: oDia,
    // a gravação fica a caminho: o que aparece é o que a tela decidiu
    escolherAClaquete: () => new Promise(() => {}),
    gravarRascunhoDoDia: oDia,
    levarParaAPosicao: oDia,
    publicarODia: oDia,
    lerAsClaquetesDoMontar: () => Promise.resolve(servidor.claquetes),
    lerAusencias: () => Promise.resolve({ dia: '2026-11-27', ausencias: [], fora: [], noPublicado: [], paraDistribuir: [] }),
    lerAFotoDoDia: () => Promise.resolve({ dia: '2026-11-27', foto: null, daFoto: null, diferencas: null }),
  };
});
vi.mock('../src/ui/JuntosNoDia', async (original) => ({ ...(await original<object>()), useSalaDoDia: () => ({ outros: [], estarEm: () => {} }) }));

import { lembrarCodigoDasVersoes } from '../src/dados/armazenamento';
import { relerApelidos } from '../src/dados/apelidos';
import { MontarPauta } from '../src/ui/MontarPauta';
import { ClaqueteAberta } from '../src/ui/pecasDaPauta';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  Object.assign(servidor, { dia: diaCom({}), claquetes: lista({}), apelidos: [], leituras: 0 });
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
});
afterEach(async () => {
  act(() => raiz.unmount());
  caixa.remove();
  servidor.apelidos = [];
  await relerApelidos();
});
const assentar = () => act(async () => new Promise((ok) => setTimeout(ok, 30)));
async function abrir(dia: DiaDaEscala, claquetes: Partial<ClaquetesDoMontar>) {
  servidor.dia = dia;
  servidor.claquetes = lista(claquetes);
  await act(async () => raiz.render(createElement(MontarPauta, { dia: DIA, irPara: () => {}, voltar: () => {} })));
  await assentar();
}
const textos = (seletor: string) => [...document.querySelectorAll(seletor)].map((e) => e.textContent!.trim());
const nomes = (rotulo: string) => textos(`section[aria-label="${rotulo}"] li .mono`);
const clicar = (quem: Element | undefined | null) => act(async () => (quem as HTMLElement).click());
const botao = (texto: string) => [...document.querySelectorAll('button')].find((b) => b.textContent!.includes(texto));

describe('o código das versões no Montar a pauta', () => {
  it('digitar não lê as Produções de novo: o cruzamento fica guardado', async () => {
    const leituras = { claquete: 0, versoesLidas: 0 };
    const contada = (id: string, claquete: string) =>
      Object.defineProperties(produ(id, claquete), { claquete: { get: () => (leituras.claquete++, claquete) }, versoesLidas: { get: () => (leituras.versoesLidas++, [H]) } });
    const NOMES = ['Novela Sol 27/11', 'Show da Tarde 28/11', 'Terra Viva 29/11'];
    await abrir(diaCom({}, NOMES), { producoesDoDia: NOMES.map((n, i) => contada(`p${i}`, n)) });
    expect(textos('.montar-claquete .sufixo-versoes')).toEqual(['(H)', '(H)', '(H)']);
    // o nome de cada Produção, uma vez para o dia todo
    expect(leituras.claquete).toBe(NOMES.length);
    const antes = { ...leituras };
    await clicar(botao('+ recado'));
    const recado = document.querySelector<HTMLTextAreaElement>('.montar-recado textarea')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(recado, 'chega cedo');
      recado.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(recado.value).toBe('chega cedo');
    expect(leituras).toEqual(antes);
  });

  it('aberto direto, lê os apelidos e mostra o código feito à mão; a mudança de outra pessoa redesenha', async () => {
    const aMao = (versoes: string): ApelidoGuardado[] => [{ roteiros: [], producoes: ['p1', 'p2'], apelido: '', versoes }] as unknown as ApelidoGuardado[];
    // o que outro teste leu há menos de 30 s ainda vale: o relógio anda
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000);
    servidor.apelidos = aMao('NAH');
    await abrir(diaCom({}, ['Novela Sol 27/11']), { claquetes: [escolha('p2', 'Show da Tarde 28/11')], producoesDoDia: [produ('p1', 'Novela Sol 27/11'), produ('p2', 'Show da Tarde 28/11')] });
    vi.restoreAllMocks();
    expect(servidor.leituras).toBeGreaterThan(0);
    expect(textos('.montar-claquete .sufixo-versoes')).toEqual(['(NAH)']);
    expect(nomes('Em produção')).toEqual(['Show da Tarde 28/11 (NAH)']);
    servidor.apelidos = aMao('H');
    await act(async () => relerApelidos());
    expect(textos('.montar-claquete .sufixo-versoes')).toEqual(['(H)']);
    expect(nomes('Em produção')).toEqual(['Show da Tarde 28/11 (H)']);
  });

  it('o código solto no nome não se repete: Das Produções, Para distribuir e o "de fora"', async () => {
    await abrir(diaCom({ paraDistribuir: [{ ...demanda('Festa da Vila 29/11 H'), deQuem: '' }] }), {
      claquetes: [escolha('p1', 'Feira Livre 28/11 AH', { versoesLidas: [A, H] })],
      deFora: [{ id: 'f1', dia: DIA, editor: 'Rui Teixeira', tipo: 'claquete', texto: 'Vale a Pena 30/11 NAH', infos: [] }],
    });
    expect(nomes('Em produção')).toEqual(['Feira Livre 28/11 (AH)']);
    expect(nomes('Para distribuir')).toEqual(['Festa da Vila 29/11 (H)']);
    // a lista do "de fora" começa fechada
    await clicar(document.querySelector('section[aria-label="De fora da Pauta"] button'));
    expect(nomes('De fora da Pauta')).toEqual(['Vale a Pena 30/11 (NAH)']);
  });

  it.each([
    ['a primeira e a "N" ficam as duas em Para distribuir', undefined, ['Feira Livre 28/11', 'Feira Livre 28/11 N']],
    ['com a "N" arquivada, é a mesma e não entra de novo', 'arquivada', ['Feira Livre 28/11']],
  ] as const)('%s', async (_, etapa, ficam) => {
    await abrir(diaCom({ paraDistribuir: [{ ...demanda('Feira Livre 28/11'), deQuem: '' }] }), {
      claquetes: [escolha('p2', 'Feira Livre 28/11 N')],
      producoesDoDia: [produ('p1', 'Feira Livre 28/11'), produ('p2', 'Feira Livre 28/11 N', etapa ? { etapa } : {})],
    });
    await clicar(document.querySelector('[aria-label="Pôr Feira Livre 28/11 N em Para distribuir"]'));
    expect(nomes('Para distribuir').map((n) => n.replace(' (N)', ' N'))).toEqual(ficam);
  });

  it('Das Produções: a grafia da planilha da edição vale sobre o roteiro (#334)', async () => {
    await abrir(diaCom({}), { claquetes: [escolha('p1', 'Feira Livre 28/11', { versoesLidas: [A, H], planilha: 'Feira Livre 28/11 (H)' })] });
    expect(nomes('Em produção')).toEqual(['Feira Livre 28/11 (H)']);
  });

  it('a claquete do roteiro sem data mostra o código no Para distribuir', async () => {
    const SEM_DATA = 'Bastidores do Verao';
    await abrir(diaCom({ paraDistribuir: [{ ...demanda(SEM_DATA), deQuem: '' }] }), { producoesDoDia: [produ('p1', SEM_DATA, { versoesLidas: [A, H], roteiro: 'rot-1' })] });
    expect(nomes('Para distribuir')).toEqual([`${SEM_DATA} (AH)`]);
  });

  it('a data escrita com espaço, que casa pelo Roteiro com a Produção de data com barra, mostra o código', async () => {
    const COM_ESPACO = 'Caldeira N 11 10 Rec';
    await abrir(diaCom({ paraDistribuir: [{ ...demanda(COM_ESPACO), deQuem: '' }] }), { producoesDoDia: [produ('p1', 'Caldeira N 11/10 Rec', { versoesLidas: [A, H], roteiro: 'rot-1' })] });
    expect(nomes('Para distribuir')).toEqual([`${COM_ESPACO} (AH)`]);
  });

  it('a letra D da chamada fica no nome quando o código é "(D)", ligado ou desligado', async () => {
    const D: Versao = { codigo: 'D', rotulo: 'dia 25', conhecida: true };
    await abrir(diaCom({}), { claquetes: [escolha('p1', 'Luta Livre 25/10 D', { versoesLidas: [D] })] });
    const nome = () => document.querySelector('section[aria-label="Em produção"] li .mono')!.textContent!.replace(/\s+/g, ' ').trim();
    expect(nome()).toBe('Luta Livre 25/10 (D) D');
    vi.stubGlobal('fetch', async () => new Response('{}', { headers: { 'content-type': 'application/json' } }));
    onTestFinished(async () => {
      await act(async () => void (await lembrarCodigoDasVersoes(true)));
      vi.unstubAllGlobals();
    });
    await act(async () => void (await lembrarCodigoDasVersoes(false)));
    expect(nome()).toBe('Luta Livre 25/10 D');
  });

  it('com a resposta de um servidor antigo, sem os campos das versões, a tela abre', async () => {
    servidor.apelidos = [{ roteiros: [], producoes: ['p1'], apelido: '', versoes: 'AH' }];
    await relerApelidos();
    const antigaEscolha = (id: string, claquete: string) => {
      const { versoesLidas: _v, comApelido: _c, ...semVersoes } = escolha(id, claquete);
      return semVersoes;
    };
    // a segunda não tem apelido, nem código em lugar nenhum
    const { producoesDoDia: _p, ...antiga } = lista({ claquetes: [antigaEscolha('p1', 'Novela Sol 27/11'), antigaEscolha('p2', 'Terra Viva 29/11')] });
    servidor.claquetes = antiga;
    servidor.dia = diaCom({}, ['Show da Tarde 28/11 (H)']);
    await act(async () => raiz.render(createElement(MontarPauta, { dia: DIA, irPara: () => {}, voltar: () => {} })));
    await assentar();
    expect(nomes('Em produção')).toEqual(['Novela Sol 27/11 (AH)', 'Terra Viva 29/11']);
    expect(textos('.montar-claquete .sufixo-versoes')).toEqual(['(H)']);
  });

  it('o dia publicado e o aviso "foi para" levam o código', async () => {
    // o jsdom não anima, e a claquete movida desliza
    const animate = HTMLElement.prototype.animate;
    HTMLElement.prototype.animate = () => ({ cancel: () => {}, finished: Promise.resolve() }) as unknown as Animation;
    onTestFinished(() => void (HTMLElement.prototype.animate = animate));
    const SEM_DATA = 'Bastidores do Verao';
    await abrir(diaCom({ paraDistribuir: [{ ...demanda('Show da Tarde 28/11'), deQuem: '' }] }, ['Novela Sol 27/11', SEM_DATA]), {
      producoesDoDia: [produ('p1', 'Novela Sol 27/11', { versoesLidas: [A, H] }), produ('p2', 'Show da Tarde 28/11', { versoesLidas: [H] }), produ('p3', SEM_DATA, { versoesLidas: [H], roteiro: 'rot-1' })],
    });
    await clicar(document.querySelector('section[aria-label="Para distribuir"] li .mover-menu button, section[aria-label="Para distribuir"] li button.mover-menu'));
    await clicar([...document.querySelectorAll('.escolha-no-balao-lista li button')].find((o) => o.textContent!.includes('Elis Furtado')));
    await assentar();
    expect(textos('.desfazer-texto')).toEqual(['Show da Tarde 28/11 (H) foi para Elis Furtado']);
    await clicar(botao('Conferir e publicar'));
    await clicar([...document.querySelectorAll('button')].find((b) => /^publicar/i.test(b.textContent!.trim())));
    await assentar();
    expect(textos('.pub-itens > li')).toEqual(['Novela Sol 27/11 (AH)', `${SEM_DATA} (H)`]);
  });
});

describe('a ficha da claquete sem Produção', () => {
  it.each([
    ['Vale a Pena 30/11 (AH)', 'Vale a Pena 30/11 (AH)'],
    ['Vale a Pena 30/11 AH', 'Vale a Pena 30/11 (AH)'],
    ['Vale a Pena 30/11', 'Vale a Pena 30/11'],
  ])('o título de "%s" traz o código uma vez só', async (texto, titulo) => {
    const linha = { id: 'l1', dia: DIA, editor: 'Rui Teixeira', tipo: 'claquete', texto, turno: null, versoes: [], semVersao: texto, producoes: [] } as LinhaDaPauta;
    await act(async () => raiz.render(createElement(ClaqueteAberta, { aberta: { linha, origem: null } as never, linhas: [linha], hoje: DIA, voce: null, fechar: () => {} })));
    expect(textos('#pauta-ficha-titulo')).toEqual([titulo]);
  });
});
