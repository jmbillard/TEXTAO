import { useEffect, useLayoutEffect, useReducer, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { umEnterPorDecisao } from './ConfirmarApagar';
import { useTecladoNaTela } from './tecladoNaTela';
import { Icone, type NomeIcone } from './icones';
import { semAcento } from '../modelo/vocabularios';
import { Vazio } from './pecas';
import { focaveis, prenderOTab } from './prenderOTab';
import './configuracao.css';

/* O balão de escolher da Configuração: a busca, o título e as opções, preso ao botão que abriu (no corpo da página).
   Com `varios`, marca várias (a caixa de marcar); sem ele, uma. É o mesmo nas ligações do quadro e nas Pessoas (o papel
   e as praças de cada pessoa, #203), no prazo da Produção (#222) e, no card aberto (#233), no "+" dos designers e no
   balão da pessoa (`semLista`). O prazo usa as opções: sem a busca, o nome dela ao lado
   do título (`subtitulo`), o que vem antes das opções (`antes`: as horas) e o pé (`pe`: tirar o prazo, a exibição).
   A busca acha sem caixa nem acento, cada palavra no nome ou na nota ("grinch 2018"). Na troca do filme da exibição
   (#216), o cadastro inteiro: só as primeiras `limite` à vista, e o vazio diz `vazio`. Com `pessoa` (os designers do card
   e da arte), cada linha mostra a bolinha da pessoa e o escolhido fica no fundo tingido, no lugar da caixa. */

/** Fecha o que está aberto ao tocar fora dele ou com o Esc. Com `ancora` (o retângulo do botão que abriu), o toque nesse
    botão fecha e engole o clique que vem dele (#509): senão, o pointerdown fechava e o clique abria de novo. Vale para
    todo uso, sem cada botão precisar alternar. Com `ancoraFica` (o resumo do Mandar, P28 do teste de uso de 19/12/2026),
    o toque no botão que abriu não fecha: engole o clique e o balão continua aberto (fecha pelo Cancelar, Esc ou fora).
    Com `umPorVez` (o balão do prazo no card aberto, com a lista de horas por cima), o toque fora fecha só o de cima, como o Esc. */
export function useFecharFora(caixa: RefObject<HTMLElement | null>, aberto: boolean, fechar: () => void, ancora?: DOMRect | null, ancoraFica = false, umPorVez = false) {
  // o `fechar` novo a cada render não refaz a escuta: refeita, ela passaria para depois da do balão de dentro, que some
  // no Esc antes de este olhar, e o mesmo Esc fecharia os dois
  const fecharAgora = useRef(fechar);
  fecharAgora.current = fechar;
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (caixa.current?.contains(e.target as Node)) return;
      // o balão aberto de dentro deste (a sessão na ficha do filme, V3) não o fecha: ele veio depois, no corpo da página
      const outro = e.target instanceof Element ? e.target.closest('.cfg-escolher') : null;
      if (outro && caixa.current && caixa.current.compareDocumentPosition(outro) & Node.DOCUMENT_POSITION_FOLLOWING) return;
      if (umPorVez && temBalaoPorCima(caixa.current)) return;
      const gatilho = ancora && e.target instanceof Element ? e.target.closest('button, [role="button"], a') : null;
      if (gatilho && ancora) {
        const r = gatilho.getBoundingClientRect();
        const x = ancora.left + ancora.width / 2;
        const y = ancora.top + ancora.height / 2;
        if (x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1) {
          const engolir = (c: Event) => {
            c.stopPropagation();
            c.preventDefault();
            soltar();
          };
          const soltar = () => {
            window.removeEventListener('click', engolir, true);
            clearTimeout(t);
          };
          const t = setTimeout(soltar, 600);
          window.addEventListener('click', engolir, true);
          if (ancoraFica) return;
        }
      }
      fecharAgora.current();
    };
    // o Esc é só do balão de cima: com outro aberto por cima deste (a lista da Sessão na ficha do filme), fecha aquele
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && !temBalaoPorCima(caixa.current) && fecharAgora.current();
    window.addEventListener('pointerdown', fora, true);
    window.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('pointerdown', fora, true);
      window.removeEventListener('keydown', tecla);
    };
  }, [caixa, aberto, ancora, ancoraFica, umPorVez]);
}

/** Havia um balão ou um menu aberto quando o toque começou? Para o véu que fecha no clique fora (o diálogo, o card
    aberto): com um deles por cima, o clique é só dele, que some no apertar, antes do clique. */
export function useComBalaoNoToque() {
  const comBalao = useRef(false);
  useEffect(() => {
    const toque = () => (comBalao.current = !!document.querySelector('.cfg-escolher, [role="menu"], [role="listbox"]'));
    window.addEventListener('pointerdown', toque, true);
    return () => window.removeEventListener('pointerdown', toque, true);
  }, []);
  return comBalao;
}

/** Outro balão aberto por cima deste: dentro dele ou depois dele no corpo da página. */
export const temBalaoPorCima = (caixa: HTMLElement | null) =>
  !!caixa && [...document.querySelectorAll('.cfg-escolher')].some((el) => el !== caixa && (caixa.contains(el) || !!(caixa.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)));

// #460: o último gesto foi um toque (ou clique)? Aberto assim, o foco entra na caixa do balão, e não na primeira linha,
// que ganharia o anel do foco
let peloToque = false;
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => (peloToque = true), true);
  window.addEventListener('keydown', () => (peloToque = false), true);
}

const FOLGA_DO_BALAO = 12;
/** A folga entre o balão aberto dentro de outra caixa e o pé dela. */
const FOLGA_DENTRO = 8;
/** A largura mínima do balão ao lado da faixa: menos que isso, ele fica preso ao pé da tela. */
const LADO_MINIMO = 300;

/** Onde o balão fica ao lado da faixa a evitar (o lado com mais espaço), ou null quando não cabe: na janela estreita (até
    600px) ou sem 300px livres de nenhum lado. */
function aoLadoDaFaixa(faixa: DOMRect, largura: number) {
  const esquerda = faixa.left - 2 * FOLGA_DO_BALAO;
  const direita = window.innerWidth - faixa.right - 2 * FOLGA_DO_BALAO;
  const espaco = Math.max(esquerda, direita);
  if (window.innerWidth <= 600 || espaco < LADO_MINIMO) return null;
  const w = Math.min(largura, espaco);
  return { left: direita >= esquerda ? faixa.right + FOLGA_DO_BALAO : faixa.left - FOLGA_DO_BALAO - w, width: w };
}

/** A altura mínima da lista do balão que não cabe nem para baixo nem para cima. */
const LISTA_MINIMA = 120;

/** Onde o balão `preso` ao botão abre: na esquerda (ou na direita) dele, dentro da janela e da caixa de `margem`; para
    baixo e, quando falta espaço, para cima. `cabe` é a altura do lado escolhido: o que passar rola na lista. */
export function lugarDoPreso({ ancora, largura, altura, pelaEsquerda, caixa, janela }: { ancora: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>; largura: number; altura: number; pelaEsquerda: boolean; caixa?: Pick<DOMRect, 'left'> | null; janela: { w: number; h: number } }) {
  const daDireita = ancora.right - largura;
  const querido = caixa ? Math.max(caixa.left, daDireita) : pelaEsquerda && ancora.left + largura <= janela.w - FOLGA_DO_BALAO ? ancora.left : daDireita;
  const embaixo = janela.h - FOLGA_DO_BALAO - ancora.bottom - 6;
  const emCima = ancora.top - 6 - FOLGA_DO_BALAO;
  const sobe = altura > embaixo && emCima > embaixo;
  return { left: Math.max(FOLGA_DO_BALAO, Math.min(querido, janela.w - largura - FOLGA_DO_BALAO)), sobe, cabe: sobe ? emCima : embaixo };
}

export interface OpcaoDoBalao {
  id: string;
  nome: string;
  nota: string;
  desligada: boolean;
  /** a etiqueta discreta ao lado do nome (#293: "plantão" no sábado e no domingo, "sugerido" no prazo sugerido) */
  marca?: string;
  /** o ícone antes do nome (o Estilo nas Preferências) */
  icone?: NomeIcone;
  /** a dica da opção (o nome por extenso) */
  dica?: string;
}

export function BalaoDeEscolha({
  titulo,
  ancora,
  opcoes,
  candidatos,
  atuais,
  escolher,
  fechar,
  varios = false,
  emOrdem = false,
  busca: comBusca = true,
  subtitulo,
  antes,
  pe,
  largura = 360,
  className = '',
  semLista = false,
  limite,
  vazio = 'ninguém com esse nome',
  teclado = false,
  pessoa,
  evitar,
  chao,
  dentro,
  livre,
  noPeNoCelular = false,
  pelaEsquerda = false,
  focoEm,
  ancoraFica = false,
  umPorVez = false,
  sobe = false,
  naTela = false,
  margem,
  emLinha = false,
}: {
  titulo: string;
  ancora: DOMRect;
  opcoes: OpcaoDoBalao[];
  candidatos: string[];
  atuais: string[];
  escolher: (id: string) => void;
  fechar: () => void;
  varios?: boolean;
  emOrdem?: boolean;
  /** a busca em cima (o padrão); sem ela, só o título e as opções */
  busca?: boolean;
  /** o nome do que se escolhe, à direita do título ("Prazo · Novela 20/12") */
  subtitulo?: string;
  /** o que vem entre o título e as opções */
  antes?: ReactNode;
  /** o pé, embaixo das opções */
  pe?: ReactNode;
  largura?: number;
  className?: string;
  /** só o que vem antes e o pé, sem as opções (o balão da pessoa do card aberto, #233); sem o subtítulo, sem título */
  semLista?: boolean;
  /** quantas opções ficam à vista (as outras esperam a busca), para as listas longas (o cadastro dos filmes) */
  limite?: number;
  /** o que diz a busca sem nada */
  vazio?: string;
  /** o teclado (#343): o foco abre na escolhida e as setas andam pelas opções (o `EscolhaNoBalao`, no lugar do select) */
  teclado?: boolean;
  /** a bolinha de quem a opção é (a `Bolinha` do card), no lugar da caixa de marcar do `varios`; quem está escolhido
      fica no fundo levemente tingido, sem check */
  pessoa?: (nome: string) => ReactNode;
  /** a faixa da tela que o balão não cobre (a ficha do filme: do card até a legenda do pôster). O balão abre ao lado
      dela, do lado com mais espaço; sem espaço ao lado e na janela estreita, fica preso ao pé da tela, abaixo do pé da
      faixa, e rola por dentro */
  evitar?: DOMRect;
  /** o limite de baixo na tela, acima do pé da janela (o topo da barra da fileira): o balão ao lado da faixa para
      acima dele e rola por dentro se faltar altura */
  chao?: number;
  /** o balão dentro de outra caixa (a lista da Sessão na ficha do filme): abre nela, logo embaixo de `de` (a pílula
      que abriu) e alinhado pela esquerda dele, sem sair da caixa (ela cresce embaixo o que faltar). O Tab sai para o
      campo seguinte da caixa, e o balão fecha sem escolher */
  dentro?: { caixa: HTMLElement; de: HTMLElement };
  /** #460: a opção que sai do que se escreve na busca (a duração livre: "37" vira "usar 37''"), quando não é uma das
      opções: depois das que a busca achou (sem nenhuma, a primeira); o Enter na busca escolhe a primeira da lista */
  livre?: (busca: string) => OpcaoDoBalao | null;
  /** #460: na janela de até 600px, a folha de opções que sobe do pé da tela, na largura dela */
  noPeNoCelular?: boolean;
  /** o toque no botão que abriu não fecha o balão (`useFecharFora`) */
  ancoraFica?: boolean;
  /** com outro balão por cima, o toque fora fecha só o de cima (`useFecharFora`) */
  umPorVez?: boolean;
  /** na Vitrine: o balão no lugar em que é posto, sem sair pelo corpo da página e sem fechar ao tocar fora ou com o Esc
      (como o `emLinha` da `ListaDaClaquete`) */
  emLinha?: boolean;
  /** o balão abre alinhado pela esquerda da âncora (a pílula à esquerda da página, como o Estilo nas Preferências),
      quando cabe; sem ele, ou sem espaço à direita, pela direita */
  pelaEsquerda?: boolean;
  /** #613: aberto pelo teclado, o foco entra neste elemento do balão (um seletor; se estiver apagado ou faltar, no
      primeiro focável): o resumo do Mandar abre no botão que manda, e o Enter manda */
  focoEm?: string;
  /** o balão que não cabe embaixo do botão abre para cima dele e, se não couber dos dois lados, a lista rola */
  sobe?: boolean;
  /** o balão que nunca sai da tela: embaixo do botão; sem lugar, em cima dele; sem lugar nos dois, por cima do botão,
      com a lista rolando e esmaecida no pé quando nem a tela inteira dá */
  naTela?: boolean;
  /** com o `sobe`: a caixa em volta do botão de onde o balão não sai pela esquerda (o grupo, o turno) */
  margem?: HTMLElement | null;
}) {
  const [busca, setBusca] = useState('');
  const caixa = useRef<HTMLDivElement>(null);
  // dentro de outra caixa, a pílula se mexe com ela: o retângulo de quando abriu não serve para engolir o clique (a
  // `EscolhaNoBalao` já não reabre no clique que fechou)
  useFecharFora(caixa, !emLinha, fechar, dentro ? null : ancora, ancoraFica, umPorVez);
  // #509: ao fechar, o foco (que a busca levou) volta ao botão que abriu, se ninguém o pôs em outro lugar; dentro de
  // outra caixa, quem abriu é a pílula (a `EscolhaNoBalao` devolve o foco a ela)
  const abriuEm = useRef<Element | null>(typeof document === 'undefined' ? null : dentro ? dentro.de : document.activeElement);
  useEffect(
    () => () => {
      const botao = abriuEm.current;
      const foco = document.activeElement;
      if (botao instanceof HTMLElement && botao.isConnected && (!foco || foco === document.body)) botao.focus({ preventScroll: true });
    },
    [],
  );
  // pelo teclado (#343): sem a busca, o foco abre na opção escolhida (ou na primeira); as setas andam pelas opções e,
  // da busca, a seta para baixo desce para elas
  useEffect(() => {
    if (!teclado || comBusca || semLista) return;
    const ops = [...(caixa.current?.querySelectorAll<HTMLButtonElement>('ul button:not(:disabled)') ?? [])];
    (ops.find((b) => b.getAttribute('aria-current') === 'true') ?? ops[0])?.focus({ preventScroll: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // o foco (auditoria, 12/12/2026): aberto pelo teclado, o foco entra no balão; o Tab no botão que abriu também entra, e
  // dentro dele o Tab dá a volta, como num diálogo (o Esc fecha e o foco volta ao botão)
  useEffect(() => {
    const c = caixa.current;
    const botao = abriuEm.current;
    if (!c || c.contains(document.activeElement) || !(botao instanceof HTMLElement) || !botao.matches(':focus-visible')) return;
    if (peloToque) c.focus({ preventScroll: true });
    else {
      const pedido = focoEm ? c.querySelector<HTMLElement>(`${focoEm}:not(:disabled)`) : null;
      // o foco levado a um botão pelo script não ganha o contorno do teclado sozinho: pede-se
      if (pedido) pedido.focus({ focusVisible: true } as FocusOptions);
      else focaveis(c)[0]?.focus();
    }
  }, []);
  useEffect(() => {
    const entrar = (e: KeyboardEvent) => {
      const c = caixa.current;
      if (e.key !== 'Tab' || e.shiftKey || !c || document.activeElement !== abriuEm.current) return;
      const primeiro = focaveis(c)[0];
      if (!primeiro) return;
      e.preventDefault();
      primeiro.focus();
    };
    window.addEventListener('keydown', entrar);
    return () => window.removeEventListener('keydown', entrar);
  }, []);
  // dentro de outra caixa, o Tab segue a ordem dela a partir da pílula (o Shift+Tab volta à pílula), e o balão fecha
  const sair = (e: React.KeyboardEvent, { caixa: fora, de }: { caixa: HTMLElement; de: HTMLElement }) => {
    const lista = focaveis(fora).filter((el) => !caixa.current?.contains(el));
    const alvo = e.shiftKey ? de : (lista[lista.indexOf(de) + 1] ?? lista[0]);
    e.preventDefault();
    alvo?.focus();
    fechar();
  };
  const andar = (e: React.KeyboardEvent) => {
    if (e.key === 'Tab') {
      // o Tab é deste balão: não chega ao balão em volta (a ficha do filme), que o prenderia de novo
      e.stopPropagation();
      if (dentro) sair(e, dentro);
      else if (caixa.current) prenderOTab(e, caixa.current);
      return;
    }
    if (!teclado || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    const ops = [...(caixa.current?.querySelectorAll<HTMLButtonElement>('ul button:not(:disabled)') ?? [])];
    if (!ops.length) return;
    e.preventDefault();
    const i = ops.indexOf(document.activeElement as HTMLButtonElement);
    const j = i < 0 ? (e.key === 'ArrowDown' ? 0 : ops.length - 1) : Math.min(ops.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)));
    ops[j].focus();
  };
  const doNome = new Set(candidatos);
  const atual = new Set(atuais);
  const palavras = semAcento(busca.trim().toLowerCase()).split(/\s+/).filter(Boolean);
  const achou = (o: OpcaoDoBalao) => {
    const onde = semAcento(`${o.nome} ${o.nota}`.toLowerCase());
    return palavras.every((p) => onde.includes(p));
  };
  const todas = opcoes.filter((o) => !palavras.length || achou(o));
  // as opções de um campo ficam na ordem do campo (a 1ª, a 2ª…); listas e campos, pelo nome
  if (!emOrdem) todas.sort((a, b) => Number(doNome.has(b.id)) - Number(doNome.has(a.id)) || a.nome.localeCompare(b.nome, 'pt-BR'));
  else todas.sort((a, b) => Number(doNome.has(b.id)) - Number(doNome.has(a.id)));
  const daBusca = livre && busca.trim() ? livre(busca) : null;
  const comLivre = daBusca && !opcoes.some((o) => o.id === daBusca.id);
  // o livre vem depois das achadas, sempre à vista: o Enter na busca escolhe a primeira achada
  const achadas = limite ? todas.slice(0, limite) : todas;
  const vistas = comLivre ? [...achadas, daBusca] : achadas;
  // a folha do celular continua folha enquanto aberta: girar o aparelho muda o botão de lugar, e o balão preso a ele
  // sairia da tela
  const [, aoMudarAJanela] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!noPeNoCelular) return;
    window.addEventListener('resize', aoMudarAJanela);
    return () => window.removeEventListener('resize', aoMudarAJanela);
  }, [noPeNoCelular]);
  const jaFoiFolha = useRef(false);
  // e na janela baixa no toque (o aparelho deitado), onde o balão preso ao botão não cabe
  jaFoiFolha.current ||= noPeNoCelular && !dentro && (window.innerWidth <= 600 || (window.innerHeight <= 500 && window.matchMedia('(pointer: coarse)').matches));
  const folhaQueSobe = jaFoiFolha.current;
  // o teclado do aparelho cobre o pé da janela sem encolhê-la: a folha sobe o que ele cobre e cabe no que sobra
  const coberto = useTecladoNaTela(folhaQueSobe);
  // o teclado que abre encolhe a folha: o campo em que se escreve continua à vista no que rola
  useLayoutEffect(() => {
    const campo = document.activeElement;
    if (coberto && campo && caixa.current?.contains(campo)) campo.scrollIntoView({ block: 'nearest' });
  }, [coberto]);
  const aoLado = evitar ? aoLadoDaFaixa(evitar, largura) : null;
  const noPe = !!evitar && !aoLado;
  // ao lado da faixa, o balão desce até o alto dela, sem passar do chão (a altura só se sabe depois de montar), e
  // acompanha a altura dele (a ficha que cresce com a lista da Sessão aberta dentro dela). O topo fica na página: rolar
  // a página leva o balão junto
  const piso = chao ?? window.innerHeight;
  const [topoAoLado, setTopoAoLado] = useState((evitar?.top ?? 0) + window.scrollY);
  useLayoutEffect(() => {
    const c = caixa.current;
    if (!aoLado || !evitar || !c) return;
    const acima = (topo: number) => Math.min(topo, window.scrollY + piso - FOLGA_DO_BALAO - c.offsetHeight);
    setTopoAoLado(Math.max(window.scrollY + FOLGA_DO_BALAO, acima(evitar.top + window.scrollY)));
    // depois de aberto, só sobe: o que encolhe embaixo (a lista que fecha) não tira o resto do lugar sob o ponteiro
    const o = new ResizeObserver(() => setTopoAoLado(acima));
    o.observe(c);
    return () => o.disconnect();
  }, [evitar, aoLado?.left, piso]); // eslint-disable-line react-hooks/exhaustive-deps
  // dentro de outra caixa: o lugar vem da pílula e da caixa medidas juntas; a caixa cresce embaixo o que faltar
  const [naCaixa, setNaCaixa] = useState<CSSProperties>({ left: 0, top: 0, width: largura });
  useLayoutEffect(() => {
    const c = caixa.current;
    if (!dentro || !c) return;
    const { caixa: fora, de } = dentro;
    fora.style.removeProperty('--folga-do-balao');
    const [f, d] = [fora.getBoundingClientRect(), de.getBoundingClientRect()];
    const w = Math.min(largura, fora.clientWidth);
    const top = d.bottom - f.top - fora.clientTop + 6;
    setNaCaixa({ left: Math.max(0, Math.min(d.left - f.left - fora.clientLeft, fora.clientWidth - w)), top, width: w });
    const falta = top + c.offsetHeight + FOLGA_DENTRO - fora.clientHeight;
    if (falta > 0) fora.style.setProperty('--folga-do-balao', `${Math.ceil(falta)}px`);
    return () => void fora.style.removeProperty('--folga-do-balao');
  }, [dentro?.caixa, dentro?.de, largura, vistas.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // preso ao botão: a altura só se sabe depois de montar. O lado fica o de quando abriu (a busca que encolhe a lista não
  // o faz pular), e o de cima se prende pelo pé
  const solto = sobe && !folhaQueSobe && !dentro && !evitar;
  const [preso, setPreso] = useState<{ sobe: boolean; lista: number } | null>(null);
  const noLugar = (altura: number) => lugarDoPreso({ ancora, largura, altura, pelaEsquerda, caixa: margem?.getBoundingClientRect(), janela: { w: window.innerWidth, h: window.innerHeight } });
  useLayoutEffect(() => {
    const c = caixa.current;
    if (!solto || !c) return;
    const { sobe: paraCima, cabe } = noLugar(c.offsetHeight);
    const lista = c.querySelector<HTMLElement>('ul:not([hidden])');
    setPreso({ sobe: paraCima, lista: lista ? Math.max(LISTA_MINIMA, cabe - (c.offsetHeight - lista.offsetHeight)) : cabe });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const c = caixa.current;
    // no lugar (a Vitrine), quem posiciona é a página
    if (!naTela || emLinha || !c) return;
    // o que rola e a lista do próprio balão (o conteúdo de antes pode ter outras)
    const rolagem = c.querySelector<HTMLElement>(':scope > .cfg-escolher-rolagem')!;
    const lista = rolagem.querySelector<HTMLElement>(':scope > ul')!;
    const haMais = () => lista.toggleAttribute('data-mais-depois', lista.scrollTop < lista.scrollHeight - lista.clientHeight - 1);
    const ajustar = () => {
      const rolado = [rolagem.scrollTop, lista.scrollTop];
      ['--lista-maxima', 'max-height'].forEach((q) => c.style.removeProperty(q));
      const cabe = window.innerHeight - 2 * FOLGA_DO_BALAO;
      const sobra = c.offsetHeight - cabe;
      if (sobra > 0 && lista.offsetHeight) c.style.setProperty('--lista-maxima', `${Math.max(LISTA_MINIMA, lista.offsetHeight - sobra)}px`);
      // sem a lista (o calendário do prazo), rola o que vem antes do pé
      c.toggleAttribute('data-com-teto', sobra > 0 && !lista.offsetHeight);
      if (sobra > 0 && !lista.offsetHeight) c.style.maxHeight = `${cabe}px`;
      const altura = c.offsetHeight;
      const embaixo = ancora.bottom + 6;
      const emCima = ancora.top - 6 - altura;
      const topo = embaixo + altura <= window.innerHeight - FOLGA_DO_BALAO ? embaixo : emCima >= FOLGA_DO_BALAO ? emCima : Math.max(FOLGA_DO_BALAO, window.innerHeight - FOLGA_DO_BALAO - altura);
      c.style.top = `${topo + window.scrollY}px`;
      [rolagem.scrollTop, lista.scrollTop] = rolado;
      haMais();
    };
    ajustar();
    lista.addEventListener('scroll', haMais, { passive: true });
    window.addEventListener('resize', ajustar);
    const olho = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(ajustar);
    olho?.observe(c);
    return () => {
      lista.removeEventListener('scroll', haMais);
      window.removeEventListener('resize', ajustar);
      olho?.disconnect();
    };
    // o conteúdo que troca (a lista e o calendário do prazo) refaz a conta do teto
  }, [naTela, semLista]); // eslint-disable-line react-hooks/exhaustive-deps
  const larguraNoPe = Math.min(largura, window.innerWidth - 2 * FOLGA_DO_BALAO);
  // a folha que sobe para acima da caixinha do Desfazer aberta, em vez de ficar embaixo dela
  const lugar: CSSProperties = folhaQueSobe
    ? { position: 'fixed', left: FOLGA_DO_BALAO, right: FOLGA_DO_BALAO, top: 'auto', bottom: `calc(${FOLGA_DO_BALAO + coberto}px + var(--sobe-do-desfazer, 0px))`, width: 'auto', maxHeight: coberto ? `calc(var(--altura-visivel) - ${2 * FOLGA_DO_BALAO}px)` : '70vh' }
    : dentro
    ? naCaixa
    : aoLado
    ? { left: aoLado.left, top: topoAoLado, width: aoLado.width, maxHeight: piso - 2 * FOLGA_DO_BALAO }
    : noPe && evitar
      ? { position: 'fixed', left: (window.innerWidth - larguraNoPe) / 2, top: 'auto', bottom: FOLGA_DO_BALAO, width: larguraNoPe, maxHeight: Math.max(180, window.innerHeight - FOLGA_DO_BALAO - evitar.bottom - 8) }
      : solto
        ? { left: noLugar(0).left, top: (preso?.sobe ? ancora.top - 6 : ancora.bottom + 6) + window.scrollY, width: largura, ...(preso ? ({ '--lista-maxima': `${preso.lista}px` } as CSSProperties) : {}) }
      : { left: Math.max(12, Math.min(pelaEsquerda && ancora.left + largura <= window.innerWidth - 12 ? ancora.left : ancora.right - largura, window.innerWidth - largura - 12)), top: ancora.bottom + 6 + window.scrollY, width: largura };
  const conteudo = (
    <>
      {comBusca && (
        <label className="cfg-escolher-busca">
          <Icone nome="lupa" tam={15} />
          <input
            autoFocus
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => {
              umEnterPorDecisao(e);
              if (e.isDefaultPrevented()) return;
              if (!livre || e.key !== 'Enter' || !vistas[0] || vistas[0].desligada) return;
              e.preventDefault();
              escolher(vistas[0].id);
            }}
            placeholder="Buscar"
            aria-label="Buscar"
          />
        </label>
      )}
      {(!semLista || subtitulo) && (
        <div className={`cfg-escolher-titulo${subtitulo ? ' com-sub' : ''}`}>
          {titulo}
          {subtitulo && <span>{subtitulo}</span>}
        </div>
      )}
      {antes}
      <ul hidden={semLista}>
        {vistas.map((o) => (
          <li key={o.id}>
            <button type="button" data-valor={o.id} disabled={o.desligada} title={o.dica} className={pessoa && varios && atual.has(o.id) ? 'escolhida' : undefined} aria-current={(!varios && atual.has(o.id)) || undefined} aria-pressed={varios ? atual.has(o.id) : undefined} onClick={() => escolher(o.id)}>
              {pessoa && (
                <span className="cfg-pessoa" aria-hidden>
                  {pessoa(o.nome)}
                </span>
              )}
              {varios && !pessoa && (
                <span className="cfg-marcar" aria-hidden>
                  {atual.has(o.id) && <Icone nome="certo" tam={12} traco={2.6} />}
                </span>
              )}
              {o.icone && <Icone nome={o.icone} tam={16} />}
              <span className="n">
                {o.nome}
                {o.marca && <span className="cfg-escolher-marca">{o.marca}</span>}
              </span>
              {o.nota && <span className="nota">{o.nota}</span>}
            </button>
          </li>
        ))}
        {!vistas.length && <Vazio como="li" pequeno className="cfg-escolher-vazio">{vazio}</Vazio>}
        {todas.length > achadas.length && (
          <li className="cfg-escolher-mais" aria-live="polite">
            mais {todas.length - achadas.length}: escreva para achar
          </li>
        )}
      </ul>
    </>
  );
  // no corpo da página (fora da seção), na altura do botão que abriu; dentro de outra caixa, nela
  const balao = (
    <div className={`cfg-escolher ${noPe || folhaQueSobe ? 'no-pe ' : ''}${folhaQueSobe ? 'folha-que-sobe ' : ''}${aoLado ? 'ao-lado ' : ''}${dentro ? 'dentro ' : ''}${preso?.sobe ? 'para-cima ' : ''}${className}`.trim()} ref={caixa} tabIndex={-1} onKeyDown={andar} role="dialog" aria-label={subtitulo ? `${titulo} de ${subtitulo}` : titulo} style={emLinha ? { position: 'relative', width: largura, maxWidth: '100%' } : lugar}>
      {/* o que rola, quando o balão tem teto; o pé fica fora, sempre à vista. Sem teto, as duas caixas não existem para o leiaute */}
      <div className="cfg-escolher-rolagem">{conteudo}</div>
      {pe && <div className="cfg-escolher-pe">{pe}</div>}
    </div>
  );
  return emLinha ? balao : createPortal(balao, dentro?.caixa ?? document.body);
}

/** Uma opção da `EscolhaNoBalao`: o valor, o nome e, se quiser, a nota (o grupo, o horário), o desligada e o ícone (na
    `grade`, só ele; na lista, antes do nome). */
export interface OpcaoDaEscolha {
  id: string;
  nome: string;
  nota?: string;
  desligada?: boolean;
  icone?: NomeIcone;
  /** P42 (teste de uso, 19/12/2026): o que a opção é, por extenso, na dica ("G5" é a Rede) */
  dica?: string;
}

/** A grade de ícones da `EscolhaNoBalao` (#560): um botão por opção, só o ícone (o nome no `title` e no rótulo); a
    escolhida no fundo levemente tingido, sem check. O foco abre na escolhida. */
function GradeDeIcones({ opcoes, valor, rotulo, escolher }: { opcoes: readonly OpcaoDaEscolha[]; valor: string; rotulo: string; escolher: (id: string) => void }) {
  const grade = useRef<HTMLDivElement>(null);
  useEffect(() => grade.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus(), []);
  return (
    <div className="escolha-no-balao-grade" role="radiogroup" aria-label={rotulo} ref={grade}>
      {opcoes.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === valor} aria-label={o.nome} title={o.nome} data-valor={o.id} onClick={() => escolher(o.id)}>
          {o.icone && <Icone nome={o.icone} tam={18} traco={1.9} />}
        </button>
      ))}
    </div>
  );
}

/** O valor fora das opções, escrito num campo embaixo delas (a hora do prazo): sem a lupa e sem ganhar o foco ao abrir
    (no celular, o teclado não sobe sozinho). Quem o usa confere o texto: o inválido não muda nada, e o `usar` diz se
    valeu. */
export interface CampoLivre {
  rotulo: string;
  placeholder: string;
  inputMode?: 'numeric';
  maxLength?: number;
  usar: (texto: string) => boolean;
}

/** O campo do `CampoLivre`: o Enter e a saída do campo (o Tab, o clique fora) usam o escrito; o Esc e o toque numa das
    opções o descartam. O Enter com um valor que vale fecha a lista. */
function CampoDoValorLivre({ campo, fechar }: { campo: CampoLivre; fechar: () => void }) {
  const [texto, setTexto] = useState('');
  const pendente = useRef('');
  const usar = useRef(campo.usar);
  usar.current = campo.usar;
  const escrever = (t: string) => {
    pendente.current = t;
    setTexto(t);
  };
  const aplicar = () => {
    const t = pendente.current;
    if (!t) return false;
    escrever('');
    return usar.current(t);
  };
  // o clique fora pode tirar o balão da tela antes de o campo perder o foco: o escrito vale na saída
  useLayoutEffect(() => () => void (pendente.current && usar.current(pendente.current)), []);
  // o toque numa opção vence o escrito, que sai antes de o campo perder o foco: usado ali, ele mudaria a lista no meio
  // do toque
  const entrada = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const toque = (e: PointerEvent) => entrada.current?.closest('.cfg-escolher')?.querySelector('ul')?.contains(e.target as Node) && escrever('');
    window.addEventListener('pointerdown', toque, true);
    return () => window.removeEventListener('pointerdown', toque, true);
  }, []);
  return (
    <label className="cfg-escolher-busca cfg-escolher-campo">
      <input
        ref={entrada}
        inputMode={campo.inputMode}
        maxLength={campo.maxLength}
        value={texto}
        placeholder={campo.placeholder}
        aria-label={campo.rotulo}
        onChange={(e) => escrever(e.target.value)}
        onBlur={aplicar}
        onKeyDown={(e) => {
          if (e.key === 'Escape') pendente.current = '';
          if (e.key !== 'Enter') return;
          e.preventDefault();
          if (aplicar()) fechar();
        }}
      />
    </label>
  );
}

/**
 * A escolha de uma opção no lugar do `<select>` do navegador (#264): a pílula com o valor e a setinha (a mesma do papel
 * da pessoa nas Pessoas) que abre o `BalaoDeEscolha`, preso a ela, com as opções; escolher fecha o balão. A busca só
 * aparece com muitas opções. Os toques no balão não sobem para quem está em volta (o card que arrasta, a linha que
 * abre).
 * @param rotulo o nome para o leitor de tela e o título do balão ("Designer de eprado")
 * @param vazio o texto da pílula sem nada escolhido ("Escolha…")
 * @param fixo a pílula diz sempre `vazio` (a escolha que age e não guarda, como o "Mover para…")
 * @param icone no lugar da pílula, só o ícone (o do Mover para… do Montar a pauta), sem a setinha
 * @param dados os `data-*` da caixa, para o estado que a peça de fora desenha (a praça que pede atenção, #435)
 * @param abrir abre sozinha ao aparecer, com o foco nas opções (a pergunta que a escolha responde, na ficha do filme)
 * @param grade as opções são ícones (o ícone da praça, #560): a pílula mostra o ícone e o nome da escolhida, e o balão,
 *   a grade dos ícones (`subtitulo` ao lado do título). Sem a `grade`, as opções com ícone (o Estilo) levam o ícone na
 *   pílula e em cada linha da lista, e a escolhida fica no fundo levemente tingido
 * @param dentro o seletor da caixa em volta de onde a lista não sai (`.ficha-da-previa`): a lista abre nela, logo embaixo
 *   da pílula e alinhada pela esquerda; o Tab passa ao campo seguinte da caixa (o `dentro` do `BalaoDeEscolha`)
 * @param alvoDeToque no celular (até 600px), a pílula com 44px de altura, como os campos em volta e o `SeletorDePraca`
 * @param semOpcoes o que o balão diz quando não há o que escolher ("Este dia ainda não tem editor na pauta.")
 * @param margem o seletor da caixa em volta de onde a lista não sai pela esquerda (o grupo da coluna, o turno)
 * @param campo o campo do valor livre embaixo das opções (`CampoLivre`)
 * @param pelaEsquerda a lista abre alinhada pela esquerda da pílula (a pílula à esquerda da página, o Estilo nas
 *   Preferências), quando cabe; sem ele, ou sem espaço à direita, pela direita
 */
export function EscolhaNoBalao({ valor, opcoes, escolher, rotulo, titulo, vazio = 'Escolha…', fixo = false, icone, disabled = false, className = '', largura = 280, emOrdem = true, dados, grade, subtitulo, abrir = false, dentro, alvoDeToque = false, livre, noPeNoCelular, pelaEsquerda, margem, semOpcoes, campo }: { valor: string; opcoes: readonly OpcaoDaEscolha[]; escolher: (id: string) => void; rotulo: string; titulo?: string; vazio?: string; fixo?: boolean; icone?: ReactNode; disabled?: boolean; className?: string; largura?: number; emOrdem?: boolean; dados?: Record<`data-${string}`, string>; grade?: boolean; subtitulo?: string; abrir?: boolean; dentro?: string; alvoDeToque?: boolean; /** #460: o valor fora das opções, escrito na busca (a busca fica sempre à vista; o `livre` do `BalaoDeEscolha`) */ livre?: (busca: string) => OpcaoDaEscolha | null; /** #460: no celular, a folha de opções que sobe (o `noPeNoCelular` do `BalaoDeEscolha`) */ noPeNoCelular?: boolean; pelaEsquerda?: boolean; margem?: string; semOpcoes?: string; campo?: CampoLivre }) {
  const [ancora, setAncora] = useState<DOMRect | null>(null);
  const fechouEm = useRef(0);
  const botao = useRef<HTMLButtonElement>(null);
  // a pergunta que a escolha responde (a ficha do filme): já abre, com as opções, ao aparecer
  useEffect(() => {
    if (abrir && botao.current) setAncora(botao.current.getBoundingClientRect());
  }, [abrir]);
  const atual = fixo ? undefined : opcoes.find((o) => o.id === valor);
  const fechar = () => {
    fechouEm.current = performance.now();
    setAncora(null);
    // o foco que estava no balão (o teclado) volta para a pílula, se o clique que fechou não o levou a outro lugar
    const solto = (foco: Element | null) => !foco || foco === document.body || !!foco.closest('.escolha-no-balao-lista');
    if (solto(document.activeElement)) requestAnimationFrame(() => solto(document.activeElement) && botao.current?.focus({ preventScroll: true }));
  };
  const parar = (e: React.SyntheticEvent) => e.stopPropagation();
  const caixaEmVolta = ancora && dentro ? botao.current?.closest<HTMLElement>(dentro) : null;
  const naCaixa = caixaEmVolta && botao.current ? { caixa: caixaEmVolta, de: botao.current } : undefined;
  return (
    <span className={`escolha-no-balao-caixa ${className}`.trim()} {...dados} onPointerDown={parar} onClick={parar} onKeyDown={umEnterPorDecisao}>
      <button
        ref={botao}
        type="button"
        className={`escolha-no-balao${atual ? '' : ' vazia'}${icone ? ' so-icone' : ''}${alvoDeToque ? ' alvo-de-toque' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={!!ancora}
        // o nome acessível leva o que está escolhido: sem ele, o leitor de tela só ouve o rótulo
        aria-label={atual ? `${rotulo}: ${atual.nome}` : rotulo}
        title={rotulo}
        data-valor={atual?.id ?? ''}
        disabled={disabled}
        onClick={(e) => {
          if (ancora) return fechar(); // #509: o clique no botão que abriu fecha (o pointerdown dele não fecha)
          // só o clique do ponteiro pode ser o que acabou de fechar; o do teclado (`detail` 0) sempre abre
          if (e.detail && performance.now() - fechouEm.current < 250) return;
          setAncora(e.currentTarget.getBoundingClientRect());
        }}
      >
        {icone ?? (
          <>
            {atual?.icone && <Icone nome={atual.icone} tam={15} traco={2} />}
            <span className="escolha-no-balao-valor">{atual?.nome ?? vazio}</span>
            <Icone nome="baixo" tam={11} />
          </>
        )}
      </button>
      {ancora && grade && (
        <BalaoDeEscolha
          titulo={titulo ?? rotulo}
          subtitulo={subtitulo}
          ancora={ancora}
          opcoes={[]}
          candidatos={[]}
          atuais={[]}
          escolher={() => {}}
          fechar={fechar}
          busca={false}
          semLista
          sobe
          pelaEsquerda={pelaEsquerda}
          largura={Math.min(largura, window.innerWidth - 24)}
          className="escolha-no-balao-lista"
          antes={
            <GradeDeIcones
              opcoes={opcoes}
              valor={atual?.id ?? ''}
              rotulo={rotulo}
              escolher={(id) => {
                fechar();
                escolher(id);
              }}
            />
          }
        />
      )}
      {ancora && !grade && (
        <BalaoDeEscolha
          titulo={titulo ?? rotulo}
          subtitulo={subtitulo}
          sobe
          margem={margem ? botao.current?.closest<HTMLElement>(margem) : undefined}
          ancora={ancora}
          opcoes={opcoes.map((o) => ({ id: o.id, nome: o.nome, nota: o.nota ?? '', desligada: !!o.desligada, icone: o.icone, dica: o.dica }))}
          candidatos={[]}
          semLista={!opcoes.length && !!semOpcoes}
          antes={!opcoes.length && semOpcoes ? <p className="escolha-no-balao-sem-opcoes">{semOpcoes}</p> : undefined}
          atuais={atual ? [atual.id] : []}
          escolher={(id) => {
            fechar();
            escolher(id);
          }}
          fechar={fechar}
          busca={!!livre || opcoes.length > 8}
          livre={livre && ((q) => {
            const o = livre(q);
            return o && { id: o.id, nome: o.nome, nota: o.nota ?? '', desligada: false };
          })}
          noPeNoCelular={noPeNoCelular}
          pe={campo && <CampoDoValorLivre campo={campo} fechar={fechar} />}
          pelaEsquerda={pelaEsquerda}
          emOrdem={emOrdem}
          largura={Math.min(largura, window.innerWidth - 24)}
          className={`escolha-no-balao-lista${opcoes.some((o) => o.icone) ? ' com-icones' : ''}`}
          teclado
          dentro={naCaixa}
        />
      )}
    </span>
  );
}
