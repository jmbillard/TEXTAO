import { startTransition, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CONVITE, FIM, aceita, comecar, PASSOS, passoAtual, pular, segura, seguir, terminar, type Acao, type IdDoPasso, type Tour } from './passos';
import { ARTE_COMPLEXA, ARTE_QUE_JA_EXISTE, ID_DO_EXEMPLO } from './exemplo';
import { NOME_DA_COMPLEXIDADE } from '../modelo/exportar';
import { CAMPO_DO_REDATOR, LISTA_DE_REDATORES, REDATOR_ESCOLHIDO } from '../ui/redatorDaRevisao';
import { QuadroDoTour, medir, mesmo, type Geometria, type LugarDoBalao } from './QuadroDoTour';

/* O tour da revisão na tela. O desenho (o balão de papel com a anotação à mão, o laço à mão por fora do alvo, o véu leve
   no resto da tela e a seta, só quando cabe) é o `QuadroDoTour`, o mesmo do tour de cada tela (#434). Quem decide em que
   passo o tour está é a sequência (passos.ts); aqui fica só onde cada passo aponta e qual clique da pessoa conta como a
   ação dele. */

interface Props {
  tour: Tour;
  mudar: (t: Tour) => void;
  /** Colar do Word, Escolher arquivos ou Ctrl+V no passo chegar: o exemplo entra na fila, sem ler arquivo nenhum. */
  trazerExemplo: () => void;
  /** Revisar no passo da fila: o editor do exemplo abre. */
  abrirExemplo: () => void;
  /** Enviar no passo de enviar: a tela volta para a fila, e o card do exemplo entra na Agenda. */
  levarAoTrello: () => void;
}

interface Desenho extends LugarDoBalao {
  /** O que o laço circula e o véu deixa à vista. */
  alvo?: () => Element | null;
  /** Ao lado de quem o balão fica (sem alvo, ou quando é outro). */
  ancora?: () => Element | null;
  /** O clique dentro do alvo que vale como ação do passo (null: um clique fora do lugar). */
  acaoDoClique?: (el: Element) => Acao | null;
  /** O alvo está pronto para ser mostrado (a ficha que chega termina de se montar antes). */
  pronto?: (alvo: Element) => boolean;
  /** No editor, o clique vai para o app (abrir a lista, marcar a arte, subir o fogo): o tour não o segura e vê o que ele
      fez com `feito`. */
  deixa?: (el: Element) => boolean;
  /** A ação do passo já aconteceu na tela (o editor escolhido, a arte fora do checklist, o fogo em ALTA). */
  feito?: () => Acao | null;
  /** Depois de feito, quanto o tour espera, fora da frente, para a pessoa ver o que mudou. */
  esperaDepois?: number;
  /** O passo está na segunda tela (a lista de nomes aberta, o fogo a meio caminho): o balão diz a frase `meio`. */
  meio?: () => boolean;
  /** Pronto o alvo, quanto o tour ainda espera para aparecer (a vaga terminando de abrir). */
  esperaAntes?: number;
  /** O balão tem o botão do passo (Terminar), em vez de "pular tour". */
  botao?: { rotulo: string; acao: Acao };
}

const conviteDeSoltar = () => document.querySelector('.convite-compacto, .fila-vazia');
const fichaDoExemplo = () => document.querySelector(`.ficha[data-ancora="ficha:${ID_DO_EXEMPLO}"]`);
// no editor do exemplo
// o redator, no último campo da claquete (#240, #343; os seletores seguem a peça, #411)
const cartaoDasArtes = () => document.querySelector('ol.artes')?.closest('.cartao') ?? null;
const linhaDaArte = (texto: string) => [...document.querySelectorAll('ol.artes li')].find((li) => li.querySelector('.txt')?.textContent === texto) ?? null;
const fogoDaArteComplexa = () => linhaDaArte(ARTE_COMPLEXA)?.querySelector('.cx') ?? null;
/** O fogo da arte complexa está no nível (pelo nome que o botão anuncia: "Complexidade MÉDIA"). */
const fogoEm = (n: 2 | 3) => fogoDaArteComplexa()?.getAttribute('aria-label') === `Complexidade ${NOME_DA_COMPLEXIDADE[n]}`;

/** O Enviar do editor (o botão principal do topo). */
const botaoEnviar = () => document.querySelector('.acao-principal .botao.primario');
/** O card do exemplo na Agenda. */
const cardDoExemplo = () => document.querySelector(`.secao-trello [data-card="${ID_DO_EXEMPLO}"]`);

/** Onde cada passo aponta. */
const DESENHOS: Partial<Record<IdDoPasso, Desenho>> = {
  chegar: {
    alvo: conviteDeSoltar,
    seta: true,
    // os dois botões e a própria área do convite (que abriria o seletor de arquivos)
    acaoDoClique: (el) => (el.closest('[aria-keyshortcuts], .convite-acoes .botao-texto:not(.escolher)') ? 'colar' : 'escolher-arquivo'),
  },
  fila: {
    alvo: fichaDoExemplo,
    seta: true,
    acaoDoClique: (el) => (el.closest('.ficha-acoes .botao, .ficha-claquete') ? 'revisar' : null),
    pronto: (ficha) => ficha.classList.contains('montada'),
  },
  ficha: {
    // "Sem redator" em Para revisar; com a lista de nomes aberta (nas informações), a lista
    alvo: () => document.querySelector(`${LISTA_DE_REDATORES} ul`) ?? document.querySelector('.pendencias-editor li'),
    ancora: () => document.querySelector('.pendencias-editor'),
    // sem espaço à direita da coluna, o balão desce para baixo da lista, e a seta sobe pela esquerda dela
    evitar: () => [document.querySelector('ol.artes')],
    via: 'esq',
    seta: true,
    deixa: (el) => !!el.closest(`.pendencias-editor li .botao-texto, ${CAMPO_DO_REDATOR}, ${LISTA_DE_REDATORES}`),
    meio: () => !!document.querySelector(LISTA_DE_REDATORES),
    // escolhido, o redator vira a bolinha (#240)
    feito: () => (document.querySelector(REDATOR_ESCOLHIDO) ? 'escolher-redator' : null),
    esperaDepois: 500,
  },
  bolinha: {
    alvo: () => linhaDaArte(ARTE_QUE_JA_EXISTE)?.querySelector('.b') ?? null,
    ancora: cartaoDasArtes,
    lado: 'sob',
    via: 'esq',
    seta: true,
    deixa: (el) => !!el.closest('.b') && el.closest('li') === linhaDaArte(ARTE_QUE_JA_EXISTE),
    feito: () => (linhaDaArte(ARTE_QUE_JA_EXISTE)?.classList.contains('existe') ? 'bolinha' : null),
    esperaDepois: 450,
  },
  fogo: {
    alvo: fogoDaArteComplexa,
    ancora: cartaoDasArtes,
    lado: 'sob',
    via: 'dir',
    seta: true,
    deixa: (el) => !!el.closest('.cx') && el.closest('li') === linhaDaArte(ARTE_COMPLEXA),
    meio: () => fogoEm(2),
    feito: () => (fogoEm(3) ? 'fogo-alta' : null),
    // o incêndio termina de subir, na linha e no rodapé
    esperaDepois: 900,
  },
  enviar: {
    alvo: botaoEnviar,
    seta: true,
    // o clique vai para o editor, que pede ao tour (e o Ctrl+Enter também): o tour segue quando o envio simulado acaba
    deixa: (el) => !!botaoEnviar()?.contains(el),
  },
  'no-trello': {
    alvo: cardDoExemplo,
    lado: 'sob',
    seta: true,
    // o balão espera a vaga do card terminar de abrir (e não aponta um card que está saindo)
    pronto: (card) => !card.closest('.saindo'),
    esperaAntes: 520,
    botao: { rotulo: 'Terminar', acao: 'terminar' },
  },
};
/** O convite e a despedida: o balão ao lado do convite de soltar, sem laço. */
const AO_LADO_DO_CONVITE: Desenho = { ancora: conviteDeSoltar };
/** A ficha nova acaba de se montar: o círculo das artes ainda está sendo desenhado. */
const ESPERA_DEPOIS_DE_MONTAR_MS = 1250;

/** O Enviar do editor do exemplo (o botão ou Ctrl+Enter) pede ao tour. Devolve se o tour aceitou (no passo de enviar);
    antes dele, o tour segura e o balão lembra o passo atual. */
const PEDIDO_DE_ENVIO = 'tour-revisao:enviar';
export const enviarNoTour = (): boolean => !window.dispatchEvent(new Event(PEDIDO_DE_ENVIO, { cancelable: true }));
/** O envio simulado acabou ("Mandando…" já apareceu): o tour segue e a tela volta para a fila. */
const ENVIO_FEITO = 'tour-revisao:enviado';
export const enviadoNoTour = () => void window.dispatchEvent(new Event(ENVIO_FEITO));

export function TourDaRevisao({ tour, mudar, trazerExemplo, abrirExemplo, levarAoTrello }: Props) {
  const passo = passoAtual(tour);
  const desenho: Desenho | null = tour.fase === 'convite' || tour.fase === 'fim' ? AO_LADO_DO_CONVITE : passo ? (DESENHOS[passo.id] ?? null) : null;
  // a segunda tela do passo (a lista de nomes aberta, o fogo a meio caminho): a frase muda e o laço é desenhado de novo
  const [noMeio, setNoMeio] = useState(false);
  const meio = noMeio && !!passo?.meio;
  // a chave de cada tela do tour: muda, e o balão, o laço e a seta são desenhados de novo
  const tela = tour.fase === 'passo' ? `passo-${tour.i}${meio ? '-meio' : ''}` : tour.fase;
  const n = tour.fase === 'passo' ? tour.i + 1 : 0;
  const balao = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<Geometria | null>(null);
  const [cutucado, setCutucado] = useState(0);
  // a ação do passo acabou de acontecer na tela: o tour sai da frente enquanto a pessoa vê o que mudou
  const [passando, setPassando] = useState(false);
  const tourRef = useRef(tour);
  tourRef.current = tour;

  /** A ação do passo: o que ela faz por conta do tour (trazer o exemplo, abrir o editor) e o tour segue. */
  const agir = useRef((_acao: Acao) => {});
  agir.current = (acao: Acao) => {
    const t = tourRef.current;
    if (!aceita(t, acao)) return;
    const id = passoAtual(t)?.id;
    if (id === 'chegar') trazerExemplo();
    else if (id === 'fila') abrirExemplo();
    else if (id === 'enviar') levarAoTrello();
    setNoMeio(false);
    mudar(seguir(t, acao));
  };

  // a despedida some sozinha
  useEffect(() => {
    if (tour.fase !== 'fim') return;
    const t = setTimeout(() => mudar(terminar(tourRef.current)), 3200);
    return () => clearTimeout(t);
  }, [tour.fase, mudar]);

  // acompanha o alvo na tela (a fila se mexe, a lista de artes se reorganiza); só redesenha quando algo mudou. No editor,
  // também vê se a ação do passo já aconteceu e em qual das duas telas do passo a pessoa está.
  useLayoutEffect(() => {
    setGeo(null);
    setPassando(false);
    if (!desenho) return;
    let quadro = 0;
    let prontoDesde = 0;
    let ultima: Geometria | null = null;
    let depois = 0;
    const olhar = () => {
      quadro = requestAnimationFrame(olhar);
      const feita = desenho.feito?.();
      if (feita && aceita(tourRef.current, feita)) {
        cancelAnimationFrame(quadro);
        setPassando(true);
        depois = window.setTimeout(() => agir.current(feita), desenho.esperaDepois ?? 0);
        return;
      }
      setNoMeio(!!desenho.meio?.());
      const alvo = desenho.alvo?.() ?? null;
      const ancora = desenho.ancora?.() ?? alvo;
      const b = balao.current;
      if ((desenho.alvo && !alvo) || !ancora || !b) return;
      if (alvo && desenho.pronto) {
        if (!desenho.pronto(alvo)) return void (prontoDesde = 0);
        prontoDesde ||= performance.now();
        if (performance.now() - prontoDesde < (desenho.esperaAntes ?? ESPERA_DEPOIS_DE_MONTAR_MS)) return;
      }
      const g = medir(alvo, ancora, { w: b.offsetWidth, h: b.offsetHeight }, desenho, n);
      if (mesmo(ultima, g)) return;
      ultima = g;
      setGeo(g);
    };
    olhar();
    return () => {
      cancelAnimationFrame(quadro);
      clearTimeout(depois);
    };
  }, [tela, desenho, n]);

  // o que a pessoa faz: só a ação do passo conta; um clique fora do alvo faz o balão lembrar onde clicar
  useEffect(() => {
    if (!desenho) return;
    const clique = (e: MouseEvent) => {
      const el = e.target as Element | null;
      // o balão, o cartão dos atalhos (com o "Tour desta tela") e o menu do perfil não são cliques fora do lugar
      if (!el || el.closest('.tour-balao, .atalhos-fundo, .perfil-botao')) return;
      if (el.closest('.perfil-painel')) {
        // o Sair encerra na hora, para a marca de visto partir antes do fim da sessão; a tela só se redesenha depois (a
        // transição): refeita agora, o botão sairia dela antes de receber o clique
        if (el.closest('.perfil-sair')) startTransition(() => mudar(pular(tourRef.current)));
        // o que leva a outro lugar encerra o tour, depois que o clique chega ao menu; os atalhos, o tour e o Tema ficam nele
        else if (el.closest('a, button') && !el.closest('[data-tour], .escolha-tema')) setTimeout(() => tourRef.current.fase !== 'fora' && mudar(pular(tourRef.current)));
        return;
      }
      // no editor, o clique no alvo vai para o app, que faz a ação de verdade
      if (geo && !passando && desenho.deixa?.(el)) return;
      e.preventDefault();
      e.stopPropagation();
      // o alvo ainda não apareceu (a ficha está chegando), ou o tour está passando ao próximo: o clique não faz nada
      if (!geo || passando) return;
      const alvo = desenho.alvo?.();
      const acao = alvo?.contains(el) ? desenho.acaoDoClique?.(el) : null;
      if (acao) agir.current(acao);
      else setCutucado((k) => k + 1);
    };
    const tecla = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const digitando = !!(e.target as Element | null)?.closest?.('input, textarea, [contenteditable="true"]');
      // Ctrl/⌘+V no passo chegar traz o exemplo; R (revisar o próximo) não abre o exemplo por fora do tour
      if (mod && e.key.toLowerCase() === 'v' && passoAtual(tourRef.current)?.id === 'chegar') {
        e.preventDefault();
        e.stopPropagation();
        agir.current('colar');
      } else if (!mod && !digitando && e.key.toLowerCase() === 'r' && tourRef.current.fase === 'passo') {
        e.stopPropagation();
      }
    };
    // o Enviar do editor: no passo de enviar, o tour aceita e o editor mostra "Mandando…"; antes, o tour segura e o
    // balão lembra o passo atual
    const enviar = (e: Event) => {
      const t = tourRef.current;
      if (aceita(t, 'enviar')) e.preventDefault();
      else if (segura(t, 'enviar')) setCutucado((k) => k + 1);
    };
    // o envio simulado acabou: a fila volta e o tour segue para o card na agenda
    const enviado = () => agir.current('enviar');
    window.addEventListener('click', clique, true);
    window.addEventListener('keydown', tecla, true);
    window.addEventListener(PEDIDO_DE_ENVIO, enviar);
    window.addEventListener(ENVIO_FEITO, enviado);
    return () => {
      window.removeEventListener('click', clique, true);
      window.removeEventListener('keydown', tecla, true);
      window.removeEventListener(PEDIDO_DE_ENVIO, enviar);
      window.removeEventListener(ENVIO_FEITO, enviado);
    };
  }, [desenho, geo, passando, mudar]);

  if (!desenho || tour.fase === 'fora') return null;
  const textos = tour.fase === 'convite' ? CONVITE : tour.fase === 'fim' ? FIM : { etapa: passo!.etapa, texto: meio ? passo!.meio! : passo!.texto };
  const visivel = !!geo && !passando;
  return (
    <QuadroDoTour key={tela} geo={geo} visivel={visivel} balao={balao} cutucado={cutucado} rotulo="Tour da revisão" etapa={textos.etapa} texto={textos.texto}>
      {tour.fase === 'convite' && (
        <div className="tour-pe">
          <span />
          <span className="tour-acoes">
            <button type="button" className="botao" onClick={() => mudar(pular(tour))}>Agora não</button>
            <button type="button" className="botao primario" onClick={() => mudar(comecar(tour))}>Começar</button>
          </span>
        </div>
      )}
      {tour.fase === 'passo' && (
        <div className="tour-pe">
          <span className="tour-prog">{n}/{PASSOS.length}</span>
          {desenho.botao ? (
            <button type="button" className="botao primario" onClick={() => agir.current(desenho.botao!.acao)}>{desenho.botao.rotulo}</button>
          ) : (
            <button type="button" className="botao-texto" onClick={() => mudar(pular(tour))}>pular tour</button>
          )}
        </div>
      )}
    </QuadroDoTour>
  );
}
