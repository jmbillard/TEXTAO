import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icone } from './icones';
import { semMovimento } from './util';
import './cardAberto.css';

const FOCO_AO_ABRIR = 'data-foco-ao-abrir';
/** O foco foi para o card aberto porque ele acabou de abrir (ele dá o foco a si mesmo): o campo que perde o foco nesse
    instante (o título que já abre escrevendo, pelo lápis da Pauta) não está saindo. */
export const focoDoCardAoAbrir = (alvo: EventTarget | null) => alvo instanceof Element && alvo.hasAttribute(FOCO_AO_ABRIR);

/* O card aberto no centro (a alternativa A do #160, escolhida pelo usuário): um painel de 720 px sobre um véu leve,
   preso perto do topo da janela. Ele nasce do retângulo do card clicado e cresce até o meio (FLIP); ao fechar (o X, o
   Esc ou o clique no véu), volta para o card. No celular (até 600 px), ocupa a tela toda. Com o movimento reduzido, só
   esmaece. A Pauta da edição (#162) abre a ficha da claquete nele; a tela de Produções (#160) usa o mesmo painel. */

/** Quanto o painel leva para abrir e para voltar ao card, em ms (no movimento reduzido, só o esmaecer). */
const ABRE_MS = 300;
const REDUZIDO_MS = 140;
const ABRE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const FECHA = 'cubic-bezier(0.4, 0, 0.8, 0.4)';

/** Fecha o card aberto com o movimento de volta ao card; para os botões de dentro do painel. */
const FecharCardAberto = createContext<() => void>(() => undefined);
export const useFecharCardAberto = () => useContext(FecharCardAberto);

/** A tela cheia do card aberto (#473): se está ocupando a janela e o que alterna. Não persiste: ao fechar e reabrir, o card volta ao normal. */
const TelaCheiaDoCardAberto = createContext<{ cheia: boolean; alternar: () => void }>({ cheia: false, alternar: () => undefined });
export const useTelaCheiaDoCardAberto = () => useContext(TelaCheiaDoCardAberto);

/** O lado do card aberto (#246, o painel de conversa): a camada onde o painel entra e o mostrar, que abre espaço para ele
    (no computador, o card vai para a esquerda; no tablet e no celular, o painel cobre o card). */
const LadoDoCardAberto = createContext<{ camada: HTMLElement | null; mostrar: (sim: boolean) => void }>({ camada: null, mostrar: () => undefined });
export const useLadoDoCardAberto = () => useContext(LadoDoCardAberto);

/** O que recebe o foco pelo Tab dentro da caixa, na ordem da página: o que não está desligado, escondido ou fora do Tab. */
const FOCAVEL = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [contenteditable="true"], [tabindex]';
export function focaveis(caixa: HTMLElement): HTMLElement[] {
  return [...caixa.querySelectorAll<HTMLElement>(FOCAVEL)].filter((el) => {
    if ((el as HTMLButtonElement).disabled || el.tabIndex < 0 || el.closest('[inert], [hidden], [aria-hidden="true"]')) return false;
    // no navegador, o que não está à vista (display: none, visibility: hidden) fica fora do Tab
    return typeof el.checkVisibility === 'function' ? el.checkVisibility({ visibilityProperty: true } as CheckVisibilityOptions) : true;
  });
}

/** O X do canto, que fecha o card aberto (com a volta ao card). */
export function FecharOCardAberto({ rotulo = 'Fechar' }: { rotulo?: string }) {
  const fechar = useFecharCardAberto();
  return (
    <button type="button" className="card-aberto-fechar" aria-label={rotulo} title={`${rotulo} (Esc)`} onClick={fechar}>
      <Icone nome="fechar" tam={18} traco={1.8} />
    </button>
  );
}

/** O botão de tela cheia, ao lado do X: o mesmo tamanho e o mesmo estilo dele; no celular (já é tela cheia) não aparece. */
export function ExpandirOCardAberto() {
  const { cheia, alternar } = useTelaCheiaDoCardAberto();
  const rotulo = cheia ? 'Sair da tela cheia' : 'Tela cheia';
  return (
    <button type="button" className="card-aberto-expandir" aria-label={rotulo} title={rotulo} aria-pressed={cheia} onClick={alternar}>
      <Icone nome={cheia ? 'recolher' : 'expandir'} tam={18} traco={1.8} />
    </button>
  );
}

/**
 * O painel do card aberto, por cima de tudo (no corpo da página).
 * @param origem o card clicado: o painel cresce dele e volta para ele (e o foco também); sem ele, só esmaece
 * @param titulo o id do título do painel, para o leitor de tela
 * @param fechar chamado depois que o painel voltou ao card
 * @param largura a largura do painel no computador (o card aberto universal, #233, em duas colunas); sem ela, 720 px
 */
export function CardAberto({ origem, titulo, fechar, largura, children }: { origem: HTMLElement | null; titulo: string; fechar: () => void; largura?: number; children: ReactNode }) {
  const painel = useRef<HTMLElement>(null);
  const veu = useRef<HTMLDivElement>(null);
  const [camada, setCamada] = useState<HTMLDivElement | null>(null);
  const [comLado, setComLado] = useState(false);
  const lado = useMemo(() => ({ camada, mostrar: setComLado }), [camada]);
  const [cheia, setCheia] = useState(false);
  /** o que a troca de tela cheia mede antes de mudar: o painel e a conversa ao lado */
  const antesDaTroca = useRef<Array<[HTMLElement, DOMRect]> | null>(null);
  const fechando = useRef(false);
  // o card de onde ele veio pode ter sido redesenhado (a releitura): vale o que está na página na hora
  const deOnde = useRef(origem);
  deOnde.current = origem;

  /** As animações de abrir (ou, ao contrário, de voltar ao card). */
  const animar = useCallback((abrindo: boolean): Animation[] => {
    const p = painel.current;
    const v = veu.current;
    if (!p || !v || typeof p.animate !== 'function') return [];
    // a animação que já corre (o efeito rodado duas vezes no modo estrito, ou o fechar no meio do abrir) sai antes da
    // medida: senão o painel se mede no meio dela e o FLIP sai parado
    for (const el of [p, v, p.firstElementChild]) for (const a of el?.getAnimations?.() ?? []) a.cancel();
    const reduzido = semMovimento();
    const op: KeyframeAnimationOptions = { duration: reduzido ? REDUZIDO_MS : ABRE_MS, easing: abrindo ? ABRE : FECHA, fill: 'both' };
    const sentido = (k: Keyframe[]) => (abrindo ? k : [...k].reverse());
    const lista = [v.animate(sentido([{ opacity: 0 }, { opacity: 1 }]), op)];
    const c = deOnde.current?.isConnected ? deOnde.current.getBoundingClientRect() : null;
    if (reduzido || !c || !c.width || !c.height) {
      lista.push(p.animate(sentido([{ opacity: 0 }, { opacity: 1 }]), op));
      return lista;
    }
    // FLIP: o painel nasce do retângulo do card e cresce até o lugar dele
    const r = p.getBoundingClientRect();
    const de = `translate(${c.left - r.left}px, ${c.top - r.top}px) scale(${c.width / r.width}, ${c.height / r.height})`;
    p.style.transformOrigin = '0 0';
    lista.push(p.animate(sentido([{ transform: de, opacity: 0.35, borderRadius: '9px' }, { transform: 'none', opacity: 1 }]), op));
    const dentro = p.firstElementChild as HTMLElement | null;
    if (dentro) lista.push(dentro.animate(sentido([{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1 }]), op));
    return lista;
  }, []);

  const pedirParaFechar = useCallback(() => {
    if (fechando.current) return;
    fechando.current = true;
    const devolverFoco = () => {
      const o = deOnde.current;
      if (o?.isConnected) (o.matches('button, a, [tabindex]') ? o : (o.querySelector<HTMLElement>('button, a, [tabindex]') ?? o)).focus({ preventScroll: true });
    };
    const lista = animar(false);
    if (!lista.length) return void (fechar(), devolverFoco());
    void Promise.all(lista.map((a) => a.finished)).then(
      () => (fechar(), devolverFoco()),
      () => fechar(),
    );
  }, [animar, fechar]);

  useLayoutEffect(() => {
    animar(true);
    const p = painel.current;
    if (!p) return;
    // marcado só durante o focus(): o blur que ele causa sabe que foi o card abrindo (focoDoCardAoAbrir)
    p.setAttribute(FOCO_AO_ABRIR, '');
    p.focus({ preventScroll: true });
    p.removeAttribute(FOCO_AO_ABRIR);
  }, [animar]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      // o Tab fica preso no card aberto (#266, o aria-modal): nem a página de trás, nem fora dele
      if (e.key === 'Tab' && !e.defaultPrevented && !e.altKey && !e.ctrlKey && !e.metaKey) return prenderOTab(e);
      // um menu ou um campo aberto dentro do painel trata o Esc antes
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      pedirParaFechar();
    };
    document.addEventListener('keydown', tecla);
    // a página atrás não rola enquanto o painel está aberto
    const antes = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', tecla);
      document.documentElement.style.overflow = antes;
    };
  }, [pedirParaFechar]);

  /** O Tab nas pontas (#266): do último volta ao primeiro, do primeiro (ou do painel) vai ao último; fora do card (a página
      de trás), volta para ele. No meio, o navegador anda sozinho. Um menu ou balão aberto por cima (fora da camada, no
      corpo da página) cuida do próprio Tab. */
  const prenderOTab = (e: KeyboardEvent) => {
    const caixa = camadaAgora.current;
    const p = painel.current;
    if (!caixa || !p) return;
    const agora = document.activeElement as HTMLElement | null;
    const dentro = !!agora && caixa.contains(agora);
    if (!dentro && agora?.closest('[role="menu"], [role="listbox"], [role="dialog"], .balao')) return;
    const lista = focaveis(caixa);
    if (!lista.length) return void (e.preventDefault(), p.focus({ preventScroll: true }));
    const primeiro = lista[0];
    const ultimo = lista[lista.length - 1];
    let alvo: HTMLElement | null = null;
    if (!dentro) alvo = e.shiftKey ? ultimo : primeiro;
    else if (e.shiftKey && (agora === primeiro || agora === p)) alvo = ultimo;
    else if (!e.shiftKey && agora === ultimo) alvo = primeiro;
    if (!alvo) return;
    e.preventDefault();
    alvo.focus();
  };
  const camadaAgora = useRef<HTMLDivElement | null>(null);
  camadaAgora.current = camada;

  /** Alterna a tela cheia (#473): mede o painel e a conversa antes; o efeito abaixo anima da medida antiga à nova. */
  const alternar = useCallback(() => {
    if (fechando.current) return;
    antesDaTroca.current = [painel.current, camadaAgora.current?.querySelector<HTMLElement>('.conversa-do-card') ?? null].flatMap((el) => (el ? [[el, el.getBoundingClientRect()] as [HTMLElement, DOMRect]] : []));
    /* #459: a transição do CSS (a margem e a largura, a do lado da conversa) sai antes da troca de classe: na cascata ela
       vale por cima da animação, e na janela estreita o painel passava da tela (a margem andava junto com o left) e
       voltava; sem ela, a medida nova é a do fim, e a animação vai só de uma medida à outra */
    for (const [el] of antesDaTroca.current) el.style.transition = 'none';
    setCheia((v) => !v);
  }, []);
  const telaCheia = useMemo(() => ({ cheia, alternar }), [cheia, alternar]);

  // a troca suave (FLIP da largura e da altura): do retângulo de antes ao de agora; no movimento reduzido, direta
  useLayoutEffect(() => {
    const antes = antesDaTroca.current;
    antesDaTroca.current = null;
    if (!antes) return;
    for (const [el, r0] of antes) {
      const r1 = el.getBoundingClientRect();
      const fim = () => { el.style.transition = ''; };
      if (semMovimento() || typeof el.animate !== 'function' || (Math.abs(r1.width - r0.width) < 1 && Math.abs(r1.height - r0.height) < 1 && Math.abs(r1.left - r0.left) < 1 && Math.abs(r1.top - r0.top) < 1)) {
        fim();
        continue;
      }
      const q = (r: DOMRect): Keyframe => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, marginLeft: '0px', maxHeight: 'none' });
      const a = el.animate([q(r0), q(r1)], { duration: ABRE_MS, easing: ABRE });
      a.onfinish = fim;
      a.oncancel = fim;
    }
  }, [cheia]);

  return createPortal(
    <FecharCardAberto.Provider value={pedirParaFechar}>
      <LadoDoCardAberto.Provider value={lado}>
      <TelaCheiaDoCardAberto.Provider value={telaCheia}>
      <div className={`card-aberto-camada${comLado ? ' com-lado' : ''}${cheia ? ' tela-cheia' : ''}`} ref={setCamada} style={largura ? ({ '--card-aberto-largura': `${largura}px` } as React.CSSProperties) : undefined}>
        <div className="card-aberto-veu" ref={veu} onClick={pedirParaFechar} />
        <section className="card-aberto" role="dialog" aria-modal="true" aria-labelledby={titulo} tabIndex={-1} ref={painel}>
          <div className="card-aberto-rolar">{children}</div>
        </section>
      </div>
      </TelaCheiaDoCardAberto.Provider>
      </LadoDoCardAberto.Provider>
    </FecharCardAberto.Provider>,
    document.body,
  );
}
