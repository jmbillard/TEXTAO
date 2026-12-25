import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registrarCores } from '../src/dados/cores';
import { PRACAS_DE_FABRICA, registrarPracas } from '../src/modelo/pracas';
import type { CardDaProducao, TelaDeProducoes } from '../src/modelo/producoesPorPraca';

/* O quadro das Produções só redesenha o card que mudou. O risco é o card com dado velho: aqui, depois de cada mudança, a
   tela que ficou aberta tem de ficar igual à tela aberta agora, com o mesmo dado. Nomes inventados. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DE_ANTES: CardDaProducao = {
  id: 'p1', claquete: 'FESTA FICT 13/12', atracao: 'Festa Fictícia', praca: 'SP', etapa: 'produzindo', marcador: '', designers: ['Lia Moraes'],
  artes: { aProduzir: 2, entregues: 0, lista: [{ nome: 'HOJE', feita: false }, { nome: 'AMANHÃ', feita: false }] }, alta: false, prazo: null, semCard: false, entregaEm: null,
};
// de outra praça: com duas na tela, cada card mostra a sigla
const VIZINHO: CardDaProducao = { ...DE_ANTES, id: 'p2', claquete: 'VIZINHO FICT 13/12', praca: 'G5' };
let card = DE_ANTES;
let designer: string | null = 'Lia Moraes';
/** O que o papel não deixa fazer. */
const semPermissao = new Set<string>();
let responder: (r: object) => void;
const respostaDepois = vi.fn((..._pedido: unknown[]) => new Promise<object>((r) => (responder = r)));
const tela = (): TelaDeProducoes =>
  JSON.parse(JSON.stringify({
    blocos: [{ praca: 'SP', nome: 'SP', colunas: { entrada: card.etapa === 'entrada' ? [card] : [], produzindo: card.etapa === 'produzindo' ? [card] : [], entregue: [] } }, { praca: 'G5', nome: 'G5', colunas: { entrada: [], produzindo: [VIZINHO], entregue: [] } }],
    voce: { designer }, pessoas: [{ nome: 'Lia Moraes', email: 'lia@exemplo.com' }, { nome: 'Rui Costa', email: 'rui@exemplo.com' }],
  }));

vi.mock('../src/dados/armazenamento', async (original) => {
  const real = await original<typeof import('../src/dados/armazenamento')>();
  return {
    ...real,
    armazenamento: { ...real.armazenamento, tipo: 'servidor' },
    pode: (permissao: string) => !semPermissao.has(permissao),
    lerProducoesPorPraca: () => Promise.resolve(tela()),
    mudarEtapaDaProducao: (...pedido: unknown[]) => respostaDepois(...pedido),
    mudarDesignerDaProducao: (...pedido: unknown[]) => respostaDepois(...pedido),
  };
});

const abertas: { raiz: Root; caixa: HTMLElement }[] = [];
const abrir = async () => {
  const { Producoes } = await import('../src/ui/Producoes');
  const caixa = document.body.appendChild(document.createElement('div'));
  const raiz = createRoot(caixa);
  abertas.push({ raiz, caixa });
  await act(async () => raiz.render(createElement(Producoes, {} as never)));
  await act(async () => void (await vi.advanceTimersByTimeAsync(1000)));
  return caixa;
};
/** A tela redesenha sem dado novo (a pessoa digitou na busca, abriu um menu). */
const redesenhar = async () => {
  const { Producoes } = await import('../src/ui/Producoes');
  await act(async () => abertas[0].raiz.render(createElement(Producoes, {} as never)));
};
const reler = async () => {
  await act(async () => void window.dispatchEvent(new Event('focus')));
  await act(async () => void (await vi.advanceTimersByTimeAsync(3000)));
};
const LIXO = ['id', 'aria-describedby', 'aria-controls', 'aria-labelledby', 'style', 'data-passada'];
/** O card como está na tela: a coluna e o desenho, sem os ids de cada montagem nem o ponto da animação. */
const naTela = (caixa: HTMLElement) => {
  const el = caixa.querySelector<HTMLElement>('.quadro-coluna .prod-card[data-producao="p1"]');
  if (!el) return null;
  const cor = [...el.querySelectorAll<HTMLElement>('.cu-bolinha')].map((b) => b.style.getPropertyValue('--cor')).join();
  const copia = el.cloneNode(true) as HTMLElement;
  for (const e of [copia, ...copia.querySelectorAll('*')]) {
    for (const a of LIXO) e.removeAttribute(a);
    // o atributo que sai e volta vai para o fim: a ordem não conta
    for (const n of e.getAttributeNames().sort()) {
      const v = e.getAttribute(n)!;
      e.removeAttribute(n);
      e.setAttribute(n, v);
    }
  }
  return `${el.closest('.quadro-coluna')?.getAttribute('data-coluna')}|${cor}|${copia.outerHTML.replace(/ (passando|parado|trocou)\b/g, '')}`;
};

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-13T12:00:00-03:00') });
  // com o movimento reduzido, o grifo da prioridade troca direto: não há passada para esperar
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }));
  card = DE_ANTES;
  designer = 'Lia Moraes';
  semPermissao.clear();
  respostaDepois.mockClear();
  registrarPracas(null);
});
afterEach(() => {
  act(() => abertas.forEach((a) => a.raiz.unmount()));
  abertas.splice(0).forEach((a) => a.caixa.remove());
  registrarCores([{ email: 'lia@exemplo.com', cor: null }]);
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const MUDANCAS: [string, Partial<CardDaProducao>][] = [
  ['a claquete', { claquete: 'OUTRA FESTA 14/12' }],
  ['a atração', { atracao: 'Outra Atração' }],
  ['a praça', { praca: 'RJ' }],
  ['a etapa', { etapa: 'entrada' }],
  ['os designers', { designers: ['Rui Costa', 'Lia Moraes'] }],
  ['a arte feita', { artes: { aProduzir: 2, entregues: 1, lista: [{ nome: 'HOJE', feita: true }, { nome: 'AMANHÃ', feita: false }] } }],
  ['a prioridade', { alta: true }],
  ['o prazo', { prazo: '2026-12-20T18:00:00.000Z' }],
  ['sem card no Trello', { semCard: true }],
  ['a letra e a versão', { letraEVersao: 'B V2' }],
  ['as etiquetas', { etiquetas: [{ nome: 'Aguardando material', automatica: true }] }],
  ['o pedido que acabou de chegar', { etapa: 'entrada', pedidoNovo: true }],
  ['o filme', { filme: true, poster: '/poster.png' }],
];

describe('o card do quadro nunca fica com dado velho', () => {
  it.each(MUDANCAS)('muda %s, e volta com o desfazer de outra pessoa', async (_nome, mudou) => {
    const aberta = await abrir();
    const antes = naTela(aberta);
    expect(antes).not.toBeNull();
    card = { ...DE_ANTES, ...mudou };
    await reler();
    expect(naTela(aberta)).not.toBe(antes);
    expect(naTela(aberta)).toBe(naTela(await abrir()));
    card = DE_ANTES;
    await reler();
    expect(naTela(aberta)).toBe(antes);
  });

  it('o prazo que venceu e a virada do dia aparecem no próximo desenho da tela', async () => {
    card = { ...DE_ANTES, prazo: '2026-12-13T18:00:00.000Z' };
    const aberta = await abrir();
    const passou = () => aberta.querySelector('.prod-prazo')?.classList.contains('passou');
    const escrito = aberta.querySelector('.prod-prazo')?.textContent;
    expect(passou()).toBe(false);
    vi.setSystemTime(new Date('2026-12-13T15:01:00-03:00'));
    await redesenhar();
    expect(passou()).toBe(true);
    vi.setSystemTime(new Date('2026-12-14T09:00:00-03:00'));
    await reler();
    expect(aberta.querySelector('.prod-prazo')?.textContent).not.toBe(escrito);
  });

  it('a cor que a pessoa trocou no perfil chega à bolinha dela no card', async () => {
    const aberta = await abrir();
    registrarCores([{ email: 'lia@exemplo.com', cor: '#0f6b63' }]);
    await redesenhar();
    expect(naTela(aberta)).toMatch(/^produzindo\|#0f6b63/);
  });

  /** O que muda fora do card: a tela que ficou aberta fica igual à aberta agora, na ida e na volta. */
  const mudaENaVolta = async (mudar: () => void, voltar: () => void) => {
    const aberta = await abrir();
    const antes = naTela(aberta);
    mudar();
    await reler();
    await redesenhar();
    expect(naTela(aberta)).not.toBe(antes);
    expect(naTela(aberta)).toBe(naTela(await abrir()));
    voltar();
    await reler();
    await redesenhar();
    expect(naTela(aberta)).toBe(antes);
  };

  it('a permissão de mexer nas Produções da praça', async () => {
    card = { ...DE_ANTES, designers: ['Rui Costa'] };
    await mudaENaVolta(() => semPermissao.add('producoes'), () => semPermissao.clear());
  });

  it('a permissão de mexer nas Produções, no card em que a pessoa é designer (a prioridade)', async () => {
    await mudaENaVolta(() => semPermissao.add('producoes'), () => semPermissao.clear());
  });

  it('a permissão de definir o prazo', async () => {
    card = { ...DE_ANTES, prazo: '2026-12-20T18:00:00.000Z' };
    await mudaENaVolta(() => semPermissao.add('prazo'), () => semPermissao.clear());
  });

  it('as praças da Configuração (o ícone e as letras)', async () => {
    await mudaENaVolta(() => registrarPracas(PRACAS_DE_FABRICA.map((p) => (p.sigla === 'SP' ? { ...p, letras: 'XY', icone: 'tela' } : p))), () => registrarPracas(null));
  });

  it.each([
    ['outra pessoa', 'Rui Costa'],
    ['ninguém ligado ao cadastro', null],
  ])('as ações do card quando quem usa passa a ser %s', async (_quem, outro) => {
    await mudaENaVolta(() => (designer = outro), () => (designer = 'Lia Moraes'));
  });

  it('a mudança em andamento apaga os botões do card, e o "+" faz a ação do card de agora', async () => {
    card = { ...DE_ANTES, designers: [] };
    const aberta = await abrir();
    const mais = () => aberta.querySelector<HTMLButtonElement>('.prod-card[data-producao="p1"] .prod-pegar');
    expect(mais()?.disabled).toBe(false);
    card = { ...card, designers: ['Rui Costa'] };
    await reler();
    await act(async () => mais()!.click());
    const doCard = () => aberta.querySelector('.prod-card[data-producao="p1"]');
    expect(respostaDepois.mock.calls).toEqual([['p1', 'Lia Moraes', true]]);
    expect(doCard()?.getAttribute('aria-busy')).toBe('true');
    expect(aberta.querySelector<HTMLButtonElement>('.prod-card[data-producao="p1"] .prod-sair')?.disabled).toBe(true);
    // a resposta sem a Produção: o card já é o de depois, e só o andamento muda
    await act(async () => responder({}));
    expect(doCard()?.getAttribute('aria-busy')).toBeNull();
    expect(aberta.querySelector<HTMLButtonElement>('.prod-card[data-producao="p1"] .prod-sair')?.disabled).toBe(false);
  });
});
