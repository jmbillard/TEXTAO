import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { anterior, proximo, pular, type Tour } from './passos';
import { MAXIMO_DE_PASSOS, passosNaTela, tirado, type PassoDaTela } from './telas';
import { QuadroDoTour, medir, mesmo, type Geometria } from './QuadroDoTour';

/* O tour de uma tela (#434), na tela: o `QuadroDoTour` (o mesmo desenho do tour da revisão) apontando, um por vez, os
   passos que cabem. Diferente do tour da revisão, ele não segura a tela: o clique passa, a pessoa faz o que o passo
   pede (ou não) e segue com o Próximo ou com as setas; o Esc pula. Se o alvo some porque a pessoa fez a ação (o card
   pego sai da Entrada), o tour segue sozinho. */

interface Props {
  /** O nome da tela, para o leitor de tela. */
  nome: string;
  /** Os passos que a pessoa recebe (os do papel dela); os sem a âncora na tela saem aqui. */
  passos: readonly PassoDaTela[];
  /** O primeiro passo apareceu: o tour conta como visto. */
  aoMostrar: () => void;
  /** O tour saiu: pulado, terminado, ou sem nenhum passo que coubesse na tela (`nada`, que não conta como visto). */
  sair: (como: 'pulou' | 'terminou' | 'nada') => void;
  /** O seletor de onde o cursor volta ao terminar ou pular (o `focoAoSair` do catálogo). */
  focoAoSair?: string;
}

/** Quanto a tela tem para terminar de chegar (os dados, as vagas abrindo) antes de o tour desistir. */
const ESPERA_DA_TELA_MS = 6000;
/** Os passos na tela têm de ficar os mesmos por este tempo para o tour começar (a tela parou de se montar). */
const TELA_PARADA_MS = 800;
/** Depois de o tour começar, o passo cuja âncora chega tarde (o texto que só abre quando a sala responde) ainda entra por este tempo, desde que esteja à frente do passo em que a pessoa está. */
const CHEGADA_TARDIA_MS = 10000;
/** O alvo sumiu por este tempo (a pessoa fez a ação do passo): o tour segue. */
const ALVO_SUMIU_MS = 700;

/** O elemento do passo, se está na tela e ocupa lugar (o que o celular esconde não conta). */
function alvoDe(passo: PassoDaTela): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(passo.ancora)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return el;
  }
  return null;
}

/** O alvo inteiro à vista? Senão, a tela rola até ele (sem animação: o laço é medido logo depois). */
function trazerParaAVista(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  if (r.top >= 70 && r.bottom <= window.innerHeight - 20 && r.left >= 0 && r.right <= window.innerWidth) return;
  el.scrollIntoView({ block: r.height > window.innerHeight * 0.6 ? 'start' : 'center', inline: 'nearest', behavior: 'instant' as ScrollBehavior });
}

const digitando = (el: EventTarget | null) => el instanceof Element && !!el.closest('input, textarea, select, [contenteditable="true"]');

export function TourDaTela({ nome, passos, aoMostrar, sair, focoAoSair }: Props) {
  // os passos que cabem, decididos uma vez, quando a tela para de se montar
  const [lista, setLista] = useState<PassoDaTela[] | null>(null);
  const [tour, setTour] = useState<Tour>({ fase: 'passo', i: 0 });
  const [geo, setGeo] = useState<Geometria | null>(null);
  const balao = useRef<HTMLDivElement>(null);
  const sairRef = useRef(sair);
  sairRef.current = sair;
  const mostrarRef = useRef(aoMostrar);
  mostrarRef.current = aoMostrar;

  useEffect(() => {
    const desde = performance.now();
    let antes = '';
    let paradaDesde = 0;
    const t = window.setInterval(() => {
      const agora = performance.now();
      const naTela = passosNaTela(passos, (p) => !!alvoDe(p));
      const chave = naTela.map((p) => p.id).join(' ');
      if (chave !== antes) {
        antes = chave;
        paradaDesde = agora;
      }
      const parada = naTela.length > 0 && agora - paradaDesde >= TELA_PARADA_MS;
      if (!parada && agora - desde < ESPERA_DA_TELA_MS) return;
      window.clearInterval(t);
      if (!naTela.length) return sairRef.current('nada');
      setLista(naTela);
      mostrarRef.current();
    }, 150);
    return () => window.clearInterval(t);
  }, [passos]);

  // o passo que a âncora dele só chega depois (a tela terminou de carregar com o tour já aberto) entra no lugar dele,
  // se ainda está à frente: o passo que a pessoa já passou não volta
  const atual = useRef<string | null>(null);
  useEffect(() => {
    if (!lista) return;
    const desde = performance.now();
    const t = window.setInterval(() => {
      if (performance.now() - desde > CHEGADA_TARDIA_MS) return window.clearInterval(t);
      setLista((l) => {
        if (!l || l.length >= MAXIMO_DE_PASSOS) return l;
        const ordem = (p: PassoDaTela) => passos.findIndex((x) => x.id === p.id);
        const daVez = passos.findIndex((x) => x.id === atual.current);
        const novos = passos.filter((p, n) => n > daVez && !l.some((x) => x.id === p.id) && !tirado(p, l) && !!alvoDe(p));
        if (!novos.length) return l;
        return [...l, ...novos].sort((a, b) => ordem(a) - ordem(b)).slice(0, MAXIMO_DE_PASSOS);
      });
    }, 200);
    return () => window.clearInterval(t);
  }, [lista === null, passos]); // eslint-disable-line react-hooks/exhaustive-deps

  const mudar = useRef((_t: Tour) => {});
  mudar.current = (t: Tour) => {
    if (t.fase === 'fora') {
      sairRef.current(t.como);
      // o botão do balão, que tinha o foco, sai com ele: o cursor volta para onde a tela o quer (#590); quem pulou com
      // o Esc num campo fica nele
      if (focoAoSair)
        requestAnimationFrame(() => {
          if (document.activeElement && document.activeElement !== document.body) return;
          document.querySelector<HTMLElement>(focoAoSair)?.focus();
        });
      return;
    }
    setTour(t);
  };
  const i = tour.fase === 'passo' ? tour.i : 0;
  const passo = lista?.[i] ?? null;
  const total = lista?.length ?? 0;
  atual.current = passo?.id ?? null;

  // acompanha o alvo do passo na tela; só redesenha quando algo mudou
  useLayoutEffect(() => {
    setGeo(null);
    if (!passo) return;
    let quadro = 0;
    let ultima: Geometria | null = null;
    let sumiuDesde = 0;
    let trouxe = false;
    const olhar = () => {
      quadro = requestAnimationFrame(olhar);
      const alvo = alvoDe(passo);
      const b = balao.current;
      if (!alvo) {
        sumiuDesde ||= performance.now();
        if (performance.now() - sumiuDesde > ALVO_SUMIU_MS) {
          cancelAnimationFrame(quadro);
          mudar.current(proximo({ fase: 'passo', i }, total));
        }
        return;
      }
      sumiuDesde = 0;
      if (!b) return;
      if (!trouxe) {
        trouxe = true;
        trazerParaAVista(alvo);
      }
      const g = medir(alvo, alvo, { w: b.offsetWidth, h: b.offsetHeight }, { seta: true }, i + 1);
      if (mesmo(ultima, g)) return;
      ultima = g;
      setGeo(g);
    };
    olhar();
    return () => cancelAnimationFrame(quadro);
  }, [passo, i, total]);

  // o teclado: o Esc pula e as setas andam (fora dos campos de digitar, onde a seta é do texto)
  useEffect(() => {
    if (!lista) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t: Tour = { fase: 'passo', i };
      const novo = e.key === 'Escape' ? pular(t) : digitando(e.target) ? null : e.key === 'ArrowRight' ? proximo(t, lista.length) : e.key === 'ArrowLeft' ? anterior(t) : null;
      if (!novo) return;
      e.preventDefault();
      e.stopPropagation();
      mudar.current(novo);
    };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [lista, i]);

  if (!lista || !passo) return null;
  const ultimo = i + 1 === total;
  return (
    <QuadroDoTour key={passo.id} geo={geo} visivel={!!geo} balao={balao} rotulo={`Tour: ${nome}`} etapa={passo.etapa} texto={passo.texto}>
      <div className="tour-pe" data-passo={passo.id}>
        <span className="tour-prog">{i + 1}/{total}</span>
        <span className="tour-acoes">
          {!ultimo && (
            <button type="button" className="botao-texto" title="Pular o tour (Esc)" onClick={() => mudar.current(pular(tour))}>pular tour</button>
          )}
          <button type="button" className="botao primario" title={ultimo ? undefined : 'Próximo passo (→)'} onClick={() => mudar.current(proximo(tour, total))}>{ultimo ? 'Terminar' : 'Próximo'}</button>
        </span>
      </div>
    </QuadroDoTour>
  );
}
