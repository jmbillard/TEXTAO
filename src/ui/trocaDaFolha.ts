import { acharAncora, manterAncora } from '../editor/ancora';
import { deslocamentoDasFolhas, DURACAO_DA_TROCA, quadrosDaFolha, quadrosDoBloco, type QuadroDaFolha, type Sentido } from '../modelo/trocaDaFolha';
import { SUAVE } from './cena';
import { semMovimento } from './util';

/* A troca Coluna ⇄ Página na tela (#393; as contas em `modelo/trocaDaFolha.ts`). Mede tudo antes, troca (o `trocar`,
   com o `flushSync` do React, deixa a folha no lugar final, com as páginas já desenhadas), rola para o bloco à vista
   ficar onde estava e anima do lugar antigo até o novo:
   - Coluna → Página: as páginas nascem encostadas, sem borda nem sombra (parecem a coluna de antes); o tracejado do corte
     aparece onde cada página termina, e os pedaços se afastam, cada um com o texto dele, abrindo o vão entre as páginas.
   - Página → Coluna: uma cópia das páginas de antes fica atrás do texto, e elas se aproximam até se juntar, a emenda
     some e a coluna volta.
   Só transform, opacidade, borda e sombra: a digitação e a sala seguem (o texto é o mesmo, só anda). Com o movimento
   reduzido, nada anima: só a rolagem ancorada. */

/** Os elementos que andam na troca: os blocos do texto (sem os vãos das quebras), o fim e a decupagem. */
const SELETOR_QUE_ANDA = '.ProseMirror > :not(.quebra-de-folha), .folha-fim, .decupagem';

let emCurso: { animacoes: Animation[]; limpar: () => void } | null = null;

/** A troca ainda anda: a medida das páginas espera (ela leria o texto no meio do caminho, com o deslocamento). */
export const trocandoAFolha = () => emCurso !== null;

/** A troca de antes que ainda anda termina já, no lugar final (a pessoa trocou de novo no meio dela). */
function terminarAAnterior() {
  if (!emCurso) return;
  const { animacoes, limpar } = emCurso;
  emCurso = null;
  animacoes.forEach((a) => a.cancel());
  limpar();
}

const curva = (q: { suave?: boolean }) => (q.suave ? SUAVE : 'linear');

/** Os quadros de uma folha em keyframes: o lugar, a borda e a sombra (de 0 até as da página). */
function keyframesDaFolha(quadros: QuadroDaFolha[], borda: string, sombra: string): Keyframe[] {
  return quadros.map((q) => ({
    offset: q.offset,
    easing: curva(q),
    transform: `translateY(${q.y}px)`,
    borderTopColor: q.borda ? borda : 'transparent',
    borderBottomColor: q.borda ? borda : 'transparent',
    boxShadow: q.borda ? sombra : 'none',
  }));
}

/** O tracejado do corte numa folha, à altura `y` dela, que aparece e some nos quadros. */
function corte(folha: HTMLElement, y: number, quadros: QuadroDaFolha[], animacoes: Animation[]) {
  const linha = document.createElement('div');
  linha.className = 'corte-da-folha';
  linha.style.top = `${y}px`;
  folha.appendChild(linha);
  animacoes.push(linha.animate(quadros.map((q) => ({ offset: q.offset, easing: curva(q), opacity: q.corte })), { duration: DURACAO_DA_TROCA, fill: 'both' }));
  return linha;
}

/** As folhas (as páginas desenhadas) dentro do fundo, com o lugar de cada uma na tela. */
const folhasDe = (fundo: Element | null) => [...(fundo?.querySelectorAll<HTMLElement>('.folha-a4') ?? [])];

/**
 * Troca a folha entre a Coluna e a Página, animando. `folha`: o <article> da folha. `trocar`: a mudança (síncrona).
 */
export function trocarAFolha(folha: HTMLElement | null, sentido: Sentido, trocar: () => void) {
  terminarAAnterior();
  if (!folha) return trocar();
  const anda = () => [...folha.querySelectorAll<HTMLElement>(SELETOR_QUE_ANDA)];
  const blocosAntes = [...folha.querySelectorAll<HTMLElement>('.ProseMirror > :not(.quebra-de-folha)')];
  const ancora = acharAncora(blocosAntes);
  const animar = !semMovimento() && typeof folha.animate === 'function';
  const antes = new Map(anda().map((el) => [el, el.getBoundingClientRect().top] as const));
  const caixaAntes = folha.getBoundingClientRect();
  // na volta à Coluna: as páginas de antes, para se juntarem (a cópia fica atrás do texto durante a troca)
  const fundoAntes = sentido === 'juntar' ? folha.querySelector<HTMLElement>(':scope > .folhas-a4-fundo') : null;
  const folhasAntes = folhasDe(fundoAntes).map((f) => f.getBoundingClientRect());
  const quebrasAntes = [...folha.querySelectorAll<HTMLElement>('.quebra-de-folha')].map((q) => q.getBoundingClientRect().bottom);
  const copia = animar && fundoAntes ? (fundoAntes.cloneNode(true) as HTMLElement) : null;

  trocar();
  manterAncora(ancora);
  if (!animar) return;

  const animacoes: Animation[] = [];
  const extras: HTMLElement[] = [];
  const opcoes: KeyframeAnimationOptions = { duration: DURACAO_DA_TROCA, fill: 'both' };
  const dys = anda()
    .map((el) => {
      const a = antes.get(el);
      const r = el.getBoundingClientRect();
      return a === undefined ? null : { el, topo: r.top, de: a, dy: a - r.top };
    })
    .filter((x): x is { el: HTMLElement; topo: number; de: number; dy: number } => !!x);
  if (!dys.some((x) => Math.abs(x.dy) > 0.5)) return;

  // o texto anda com a folha dele
  for (const { el, dy } of dys) {
    if (Math.abs(dy) < 0.5) continue;
    el.getAnimations().forEach((x) => x.cancel());
    animacoes.push(el.animate(quadrosDoBloco(sentido, dy).map((q) => ({ offset: q.offset, easing: curva(q), transform: `translateY(${q.y}px)` })), opcoes));
  }

  if (sentido === 'separar') {
    const fundo = folha.querySelector<HTMLElement>(':scope > .folhas-a4-fundo');
    const folhas = folhasDe(fundo);
    const caixas = folhas.map((f) => f.getBoundingClientRect());
    const passo = caixas.length > 1 ? caixas[1].top - caixas[0].top : (caixas[0]?.height ?? 0);
    const d = deslocamentoDasFolhas(caixas.map((c) => ({ topo: c.top, altura: passo })), dys.map((x) => ({ topo: x.topo, dy: x.dy })));
    const cs = folhas[0] && getComputedStyle(folhas[0]);
    const quebras = [...folha.querySelectorAll<HTMLElement>('.quebra-de-folha')].map((q) => q.getBoundingClientRect().bottom);
    folhas.forEach((f, k) => {
      const quadros = quadrosDaFolha('separar', d[k], 0);
      animacoes.push(f.animate(keyframesDaFolha(quadros, cs.borderTopColor, cs.boxShadow), opcoes));
      // o corte: onde o texto desta página emendava no da de cima (o fim do vão da quebra)
      const y = quebras.find((b) => b > caixas[k].top + 1 && b <= caixas[k].top + passo);
      if (k > 0 && y !== undefined) extras.push(corte(f, y - caixas[k].top, quadros, animacoes));
    });
  } else if (copia && folhasAntes.length) {
    // as páginas de antes, no lugar delas na tela, se aproximam até se juntar e a emenda some
    const caixaDepois = folha.getBoundingClientRect();
    const base = caixaAntes.top - caixaDepois.top;
    const passo = folhasAntes.length > 1 ? folhasAntes[1].top - folhasAntes[0].top : folhasAntes[0].height;
    const d = deslocamentoDasFolhas(folhasAntes.map((c) => ({ topo: c.top, altura: passo })), dys.map((x) => ({ topo: x.de, dy: x.dy })));
    copia.classList.add('folhas-a4-copia');
    folha.prepend(copia);
    folha.classList.add('trocando-folha');
    extras.push(copia);
    const folhas = folhasDe(copia);
    const cs = folhas[0] && getComputedStyle(folhas[0]);
    folhas.forEach((f, k) => {
      const quadros = quadrosDaFolha('juntar', base, base - d[k]);
      animacoes.push(f.animate(keyframesDaFolha(quadros, cs.borderTopColor, cs.boxShadow), opcoes));
      const y = quebrasAntes.find((b) => b > folhasAntes[k].top + 1 && b <= folhasAntes[k].top + passo);
      if (k > 0 && y !== undefined) corte(f, y - folhasAntes[k].top, quadros, animacoes);
    });
  }

  const limpar = () => {
    extras.forEach((x) => x.remove());
    folha.classList.remove('trocando-folha');
    animacoes.forEach((a) => a.cancel());
  };
  emCurso = { animacoes, limpar };
  const vez = emCurso;
  Promise.all(animacoes.map((a) => a.finished)).then(
    () => {
      if (emCurso !== vez) return;
      emCurso = null;
      limpar();
    },
    () => {},
  );
}
