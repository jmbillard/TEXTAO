/* A sanfona da semana com a espera da espiada à vista. Só o computador muda; no tablet e no celular é a do app, sem
   espiada.
   - A espera: com o mouse parado sobre um dia fechado por PARADA_MS, um anel se fecha em volta da conta do dia (o anel
     do Juntar no arrasto, #608), em `espera` ms. Quando ele se completa, o dia abre. Com uma claquete na mão é igual.
   - O painel: o dia espiado abre por cima dos vizinhos, preso à coluna dele. Nenhuma coluna muda de lugar nem de largura.
   - Andar mais de FOLGA_PX, sair do dia, Esc, rolar ou apertar o botão do mouse interrompe: o anel se desfaz.
   - A volta: ao sair do dia espiado, o anel se abre em VOLTA_MS e só então ele fecha. Voltar para ele cancela.
   - A rolagem: só a página rola. Cada dia e o painel têm a altura inteira do que mostram, e os cabeçalhos dos dias ficam
     presos no alto da janela. Rolar com o mouse parado não conta como sair do dia. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent as MouseEventDoReact, type ReactNode, type RefObject } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { rotuloDoDiaNaSanfona } from '../../../src/modelo/sanfona';
import { Conta } from '../../../src/ui/pecas';
import { SanfonaDaSemana, useFaixaDaSanfona, type PropsDaSanfona } from '../../../src/ui/SanfonaDaSemana';
import { semMovimento } from '../../../src/ui/util';
import './sanfonaComEspera.css';

/** Quanto o mouse fica parado antes de o anel aparecer (ms): atravessar a semana não pisca nada. O mesmo do #608. */
const PARADA_MS = 300;
/** Quanto o mouse anda, antes do anel, e ainda está parado (px): mais que isso, a parada recomeça. */
const TREMOR_PX = 1;
/** Quanto o anel leva para se fechar (ms). */
const ESPERA_MS = 1000;
/** Quanto o mouse anda com o anel correndo sem interromper (px). O mesmo do #608. */
const FOLGA_PX = 10;
/** Quanto o dia espiado espera, depois da saída do mouse, para fechar (ms). */
const VOLTA_MS = 600;
/** Quanto os dias deslizam (ms): o tempo da grade da sanfona. */
const DESLIZE_MS = 420;
/** Até onde um cartão desliza (px); mais longe, ele surge no lugar novo, para não cruzar por cima dos outros. */
const DESLIZE_MAX_PX = 240;
const SUAVE = 'cubic-bezier(0.22, 1, 0.36, 1)';
/** O vão entre os dias e o recuo do corpo de cada um (px), os da sanfona.css. */
const VAO = 8;
const RECUO = { aberto: 6, fechado: 8 };
/** A largura de um dia fechado: a do cabeçalho com a data e a conta (px) ou, na janela larga, uma parte em PARTES. O
    resto é do dia aberto, que tem duas colunas. */
const FECHADO = 106;
const PARTES = 13;
/** Onde o corpo do dia começa, embaixo do cabeçalho, e a altura do cabeçalho preso no alto da janela (px). */
const CABECA = 34;
const CABECA_PRESA = 38;

/** A largura do painel da espiada, quando cabe, a menor em que ele se lê e o recuo dele da borda da janela (px). Ele fica
    no vão entre o dia aberto e a borda; se o vão é menor que o mínimo, cobre só o que falta do dia aberto. */
const PAINEL = { largura: 384, minima: 240, borda: 12 };
/** O segundo clique de um duplo clique cai no que deslizou para baixo do mouse: por este tempo (ms), não vale. */
const DUPLO_CLIQUE_MS = 500;
/** Quanto o painel leva para sumir (ms). */
const SAIDA_MS = 200;
/** O dia de um elemento: o cabeçalho, o corpo ou o painel. O vazio embaixo de um dia curto não é dele. */
const diaDe = (el: Element | null | undefined) => el?.closest?.('.pr-cab-preso, [data-pr-corpo], .pr-espiada')?.closest<HTMLElement>('[data-coluna-dia]')?.dataset.colunaDia ?? '';
const arrastando = () => document.body.classList.contains('arrastando');

type Espera = { dia: string; fase: 'conta' | 'volta' };

/** O anel em volta da conta: fecha contando e se abre na volta. Sem conta no dia, um círculo no lugar dela. */
function AnelDaEspera({ fase }: { fase?: 'conta' | 'volta' }) {
  return (
    <svg className="pr-anel" data-fase={fase} aria-hidden="true">
      <rect className="pr-anel-fundo" pathLength={100} />
      <rect className="pr-anel-conta" pathLength={100} />
    </svg>
  );
}

/** O dia espiado, que fica mais um pouco na tela enquanto o painel some. */
function useSaindo(espiado: string | null, abertoEm: string) {
  const [saindo, setSaindo] = useState<string | null>(null);
  const [era, setEra] = useState(espiado);
  // na própria renderização, para o painel que sai não faltar em nenhum quadro. O dia fixado abre no lugar dele, sem painel
  if (era !== espiado) {
    setEra(espiado);
    setSaindo(era === abertoEm || semMovimento() ? null : era);
  }
  useEffect(() => {
    if (!saindo) return;
    const fim = setTimeout(() => setSaindo(null), SAIDA_MS);
    return () => clearTimeout(fim);
  }, [saindo]);
  return saindo;
}

/** O painel comprido aumenta a página. Quando ele fecha com a página rolada até lá, o pé dela volta deslizando depois que
    ele some, em vez de a tela saltar. O dia fixado abre no lugar dele: ali é o próprio dia que muda de altura. */
function usePeDaPagina(raiz: RefObject<HTMLElement | null>, espiado: string | null, saindo: string | null) {
  const falta = useRef(0);
  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el) return;
    if (espiado) {
      falta.current = 0;
      el.style.paddingBottom = '';
      return;
    }
    if (saindo) {
      // a altura da página sem o painel, medida com uma sobra para a rolagem não mudar
      const sobra = document.documentElement.scrollHeight;
      const painel = el.querySelector<HTMLElement>('.pr-espiada')!;
      el.style.paddingBottom = `${sobra}px`;
      painel.style.display = 'none';
      falta.current = Math.max(0, window.scrollY + window.innerHeight - (document.documentElement.scrollHeight - sobra));
      painel.style.display = '';
      el.style.paddingBottom = `${falta.current}px`;
      return;
    }
    el.style.paddingBottom = '';
    if (falta.current) el.animate([{ paddingBottom: `${falta.current}px` }, { paddingBottom: '0px' }], { duration: DESLIZE_MS, easing: SUAVE });
    falta.current = 0;
  }, [raiz, espiado, saindo]);
}

interface DaEspiada {
  /** se o dia tem o que mostrar no painel; com uma claquete na mão, se tem onde soltar */
  espiavel: (dia: string, comClaquete: boolean) => boolean;
}

function NoComputador({ espera: esperaMs, espiavel, ...p }: PropsDaSanfona & DaEspiada & { espera: number }) {
  const [espiado, setEspiado] = useState<string | null>(null);
  const [espera, setEspera] = useState<Espera | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  /** onde o painel abre: embaixo do cabeçalho, à vista também com a página rolada */
  const [topo, setTopo] = useState(CABECA);

  /* o mouse */
  const relogios = useRef<ReturnType<typeof setTimeout>[]>([]);
  const mouse = useRef({ x: 0, y: 0 });
  /** onde o mouse parou e em que dia; `gasta`: só vale de novo depois que ele andar */
  const parado = useRef<{ dia: string; x: number; y: number; gasta: boolean } | null>(null);
  const deslizando = useRef(false);
  const fase = useRef<Espera | null>(null);
  const mostrar = useCallback((e: Espera | null) => ((fase.current = e), setEspera(e)), []);
  const parar = useCallback(() => {
    relogios.current.forEach(clearTimeout);
    relogios.current = [];
    mostrar(null);
  }, [mostrar]);
  /** interrompe, e o mouse precisa andar para começar de novo */
  const interromper = useCallback(() => {
    parar();
    const dia = diaDe(document.elementFromPoint(mouse.current.x, mouse.current.y));
    parado.current = { dia, ...mouse.current, gasta: true };
  }, [parar]);
  useEffect(() => parar, [parar]);
  // a troca do dia fixo (ou da semana) fecha a espiada
  useEffect(() => (interromper(), setEspiado(null)), [p.aberto, p.dias[0]]); // eslint-disable-line react-hooks/exhaustive-deps

  const contar = (dia: string) => {
    parar();
    relogios.current = [
      setTimeout(() => mostrar({ dia, fase: 'conta' }), PARADA_MS),
      setTimeout(() => (interromper(), setTopo(Math.max(CABECA, CABECA_PRESA - (raiz.current?.getBoundingClientRect().top ?? 0))), setEspiado(dia)), PARADA_MS + esperaMs),
    ];
  };
  const voltar = () => {
    if (!espiado || fase.current?.fase === 'volta') return;
    parar();
    mostrar({ dia: espiado, fase: 'volta' });
    relogios.current = [setTimeout(() => (interromper(), setEspiado(null)), VOLTA_MS)];
  };
  /** a página que rola manda o mouse parado "andar": só conta o que mudou de lugar na janela */
  const parou = (e: { clientX: number; clientY: number }) => e.clientX === mouse.current.x && e.clientY === mouse.current.y;
  const sobre = (dia: string, e: { clientX: number; clientY: number; buttons: number }) => {
    if (parou(e)) return;
    mouse.current = { x: e.clientX, y: e.clientY };
    if (deslizando.current || (e.buttons && !arrastando())) return;
    const antes = parado.current;
    const correndo = fase.current?.fase === 'conta' || antes?.gasta;
    const andou = !antes || Math.hypot(e.clientX - antes.x, e.clientY - antes.y) > (correndo ? FOLGA_PX : TREMOR_PX);
    if (dia === p.aberto || !espiavel(dia, arrastando())) {
      if (andou || !antes?.gasta) {
        parado.current = null;
        if (espiado) voltar();
        else if (fase.current || relogios.current.length) parar();
      }
      return;
    }
    if (dia === espiado) {
      parado.current = null;
      if (relogios.current.length) parar();
      return;
    }
    if (antes?.dia === dia && !andou) return;
    if (antes?.gasta && !andou) return;
    parado.current = { dia, x: e.clientX, y: e.clientY, gasta: false };
    contar(dia);
  };
  const sair = () => {
    parado.current = null;
    if (espiado && !deslizando.current) voltar();
    else if (!espiado) parar();
  };
  const fixou = useRef(-DUPLO_CLIQUE_MS);
  const fixar = (dia: string) => {
    fixou.current = performance.now();
    interromper();
    setEspiado(null);
    p.escolher(dia);
  };
  const semOSegundoClique = (e: MouseEventDoReact) => {
    if (e.detail > 1 && performance.now() - fixou.current < DUPLO_CLIQUE_MS) e.stopPropagation();
  };

  // Esc fecha na hora; rolar e apertar o botão só interrompem a contagem
  useEffect(() => {
    const contando = () => relogios.current.length > 0 && fase.current?.fase !== 'volta';
    const tecla = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && (interromper(), setEspiado(null));
    const mexeu = () => contando() && interromper();
    // o mouse fora dos dias: fora da sanfona, mesmo sem o mouseleave (os dias deslizaram embaixo dele), ou no vão entre dois
    const fora = (e: MouseEvent) => {
      if (parou(e)) return;
      mouse.current = { x: e.clientX, y: e.clientY };
      // um balão ou o card aberto a partir do painel: ele fica
      if ((e.target as Element).closest?.('[role="dialog"], [role="menu"], .cfg-escolher, .arrasto-fantasma')) return;
      if (!arrastando() && !deslizando.current && !diaDe(e.target as Element)) sair();
    };
    // com a claquete na mão, o que vale é o ponteiro (o arrastar pela alça não manda mousemove)
    const comClaquete = (e: PointerEvent) => {
      if (!arrastando() || parou(e)) return;
      const dia = diaDe(document.elementFromPoint(e.clientX, e.clientY));
      if (dia) return sobre(dia, e);
      mouse.current = { x: e.clientX, y: e.clientY };
      sair();
    };
    window.addEventListener('pointermove', comClaquete);
    window.addEventListener('keydown', tecla);
    window.addEventListener('scroll', mexeu, { capture: true, passive: true });
    window.addEventListener('wheel', mexeu, { passive: true });
    window.addEventListener('pointerdown', mexeu, true);
    window.addEventListener('mousemove', fora);
    return () => {
      window.removeEventListener('pointermove', comClaquete);
      window.removeEventListener('keydown', tecla);
      window.removeEventListener('scroll', mexeu, { capture: true });
      window.removeEventListener('wheel', mexeu);
      window.removeEventListener('pointerdown', mexeu, true);
      window.removeEventListener('mousemove', fora);
    };
  });

  const [largura, setLargura] = useState(0);
  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const medir = () => setLargura(el.clientWidth);
    medir();
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const semVaos = largura - VAO * (p.dias.length - 1);
  const parte = Math.max(FECHADO, semVaos / PARTES);
  const larguraDe = (dia: string) => (dia === p.aberto ? semVaos - parte * (p.dias.length - 1) : parte);
  // a mesma conta no CSS: a grade acompanha a janela sem esperar a medida, e desliza quando o dia aberto muda
  const vaos = `${VAO * (p.dias.length - 1)}px`;
  const fechadoNoCss = `max(${FECHADO}px, (100% - ${vaos}) / ${PARTES})`;
  const colunaDe = (dia: string) => (dia === p.aberto ? `calc(100% - ${vaos} - ${p.dias.length - 1} * ${fechadoNoCss})` : `calc(${fechadoNoCss})`);
  /** o corpo já nasce na largura em que vai ficar: o dia revela o que tem, sem refazer as linhas a cada quadro */
  const medida = (dia: string, recuo: number): CSSProperties => (largura ? { width: larguraDe(dia) - 2 * recuo } : {});

  /** o lugar do painel: no vão entre o dia aberto e a borda da janela, no lado do dia espiado */
  const lugarDoPainel = (dia: string) => {
    const [i, a] = [p.dias.indexOf(dia), p.dias.indexOf(p.aberto)];
    const esquerda = (n: number) => p.dias.slice(0, n).reduce((x, d) => x + larguraDe(d) + VAO, 0);
    const caixa = raiz.current?.getBoundingClientRect();
    const [antes, depois] = caixa ? [caixa.left - PAINEL.borda, document.documentElement.clientWidth - caixa.right - PAINEL.borda] : [0, 0];
    const vao = i < a ? esquerda(a) - VAO : largura - esquerda(a + 1);
    // a margem da página só entra quando o vão dos dias não basta
    const w = Math.max(PAINEL.minima, Math.min(PAINEL.largura, vao + Math.max(0, i < a ? antes : depois)));
    const noVao = i < a ? Math.min(Math.max(esquerda(i), 0), esquerda(a) - VAO - w) : Math.max(esquerda(a + 1), Math.min(esquerda(i), Math.max(largura, esquerda(a + 1) + w) - w));
    // nunca sai da janela: o que não cabe no vão avança sobre o dia aberto
    const x = i < a ? Math.max(noVao, -Math.max(0, antes)) : Math.min(noVao, largura + Math.max(0, depois) - w);
    const daColuna = esquerda(i) - x;
    return { top: topo, left: -daColuna, width: w, '--pr-corte': `${w - daColuna - parte}px`, '--pr-corte-e': `${daColuna}px` } as CSSProperties;
  };

  /* o deslize: a altura de cada dia e os cartões do dia aberto vão do lugar de antes até o novo */
  const disposicao = `${p.dias[0]} ${p.aberto}`;
  const ultima = useRef(disposicao);
  const fotografar = () => {
    const corpos = new Map<string, number>();
    const cartoes = new Map<string, { x: number; y: number }>();
    for (const corpo of raiz.current?.querySelectorAll<HTMLElement>('[data-pr-corpo]') ?? []) {
      const dia = corpo.dataset.prCorpo!;
      const c = corpo.getBoundingClientRect();
      corpos.set(dia, c.height);
      corpo.querySelectorAll('.pr-cartao').forEach((el, i) => {
        const r = el.getBoundingClientRect();
        cartoes.set(`${dia} ${i}`, { x: r.left - c.left, y: r.top - c.top });
      });
    }
    return { corpos, cartoes, altura: raiz.current?.offsetHeight ?? 0 };
  };
  const mudou = ultima.current !== disposicao;
  // o dia que fechou sai da tela antes de o novo entrar: sem segurar a altura, a página curta desse instante rola ao alto
  if (mudou && raiz.current) raiz.current.style.minHeight = `${raiz.current.offsetHeight}px`;
  const antes = mudou && raiz.current && !semMovimento() && ultima.current.startsWith(p.dias[0]) ? fotografar() : null;
  useLayoutEffect(() => {
    if (ultima.current === disposicao) return;
    ultima.current = disposicao;
    if (!raiz.current) return;
    const estilo = raiz.current.style;
    // a margem segura a página enquanto a altura nova é medida: curta por um instante, ela rolaria de uma vez
    if (antes) estilo.marginBottom = `${antes.altura}px`;
    estilo.minHeight = '';
    if (!antes) return;
    deslizando.current = true;
    const o = { duration: DESLIZE_MS, easing: SUAVE };
    const depois = fotografar();
    // um dia encolhe enquanto o outro cresce: a semana vai direto da altura de antes à nova, e a página rolada não balança
    raiz.current.animate([{ minHeight: `${antes.altura}px` }, { minHeight: `${depois.altura}px` }], o);
    estilo.marginBottom = '';
    for (const corpo of raiz.current.querySelectorAll<HTMLElement>('[data-pr-corpo]')) {
      const dia = corpo.dataset.prCorpo!;
      const [de, para] = [antes.corpos.get(dia), depois.corpos.get(dia)];
      if (de !== undefined && para !== undefined && Math.abs(de - para) > 1) corpo.animate([{ height: `${de}px`, minHeight: 0 }, { height: `${para}px`, minHeight: 0 }], o);
      corpo.querySelectorAll('.pr-cartao').forEach((el, i) => {
        const [a, d] = [antes.cartoes.get(`${dia} ${i}`), depois.cartoes.get(`${dia} ${i}`)];
        const longe = a && d ? Math.hypot(a.x - d.x, a.y - d.y) : 0;
        if (longe > DESLIZE_MAX_PX) el.animate([{ opacity: 0 }, { opacity: 1 }], o);
        else if (a && d && longe > 0.5) el.animate([{ transform: `translate(${a.x - d.x}px, ${a.y - d.y}px)` }, { transform: 'none' }], o);
      });
    }
    const fim = setTimeout(() => {
      deslizando.current = false;
      // o mouse ficou onde estava; os dias é que mudaram: só vale de novo quando ele andar
      const sob = document.elementFromPoint(mouse.current.x, mouse.current.y)?.closest<HTMLElement>('[data-coluna-dia]')?.dataset.colunaDia ?? '';
      parado.current = { dia: sob, ...mouse.current, gasta: true };
    }, DESLIZE_MS);
    return () => clearTimeout(fim);
  }, [disposicao]); // eslint-disable-line react-hooks/exhaustive-deps

  const saindo = useSaindo(espiado, p.aberto);
  usePeDaPagina(raiz, espiado, saindo);
  const teclaQueAbre = (e: KeyboardEvent, dia: string) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    fixar(dia);
  };
  return (
    <div
      className={`sanfona sanfona-computador pr-sanfona ${p.className ?? ''}`}
      ref={raiz}
      role="group"
      aria-label={p.rotulo}
      style={{ gridTemplateColumns: p.dias.map(colunaDe).join(' '), '--pr-espera': `${esperaMs}ms`, '--pr-volta': `${VOLTA_MS}ms` } as CSSProperties}
      onMouseLeave={(e) => !parou(e) && sair()}
      onClickCapture={semOSegundoClique}
    >
      {p.dias.map((dia) => {
        const aberto = dia === p.aberto;
        const espiando = dia === espiado;
        const c = p.conta(dia);
        const nome = rotuloDoDiaNaSanfona(dia, p.hoje, true);
        // o dia que acabou de abrir continua com o foco: sem o tabIndex, o foco se perde e a página salta
        const clicavel = aberto ? { tabIndex: -1 } : { role: 'button', tabIndex: 0, onClick: () => fixar(dia), onKeyDown: (e: KeyboardEvent) => teclaQueAbre(e, dia) };
        const conteudo: ReactNode = aberto ? p.corpoAberto(dia, { passou: dia < p.hoje }) : c.n ? p.corpoFechado?.(dia) : null;
        return (
          <section key={dia} className={`sanfona-dia${aberto ? ' aberto' : ''}${espiando ? ' espiando' : ''}`} data-dia={dia} data-coluna-dia={dia} aria-label={nome} onMouseMove={(e) => !arrastando() && diaDe(e.target as Element) && sobre(dia, e)}>
            <div className="pr-cab-preso">
              <span className="pr-cab-fundo" aria-hidden="true"><i /></span>
              <div className={`sanfona-cab${aberto ? ' largo' : ''}${aberto ? '' : ' clicavel'}`} {...clicavel}>
                <span className={`sanfona-rotulo${dia === p.hoje ? ' hoje' : ''}`}>{rotuloDoDiaNaSanfona(dia, p.hoje, aberto)}</span>
                <span className="pr-conta-do-dia" title={c.n ? c.rotulo : undefined}>
                  {c.n > 0 && <Conta n={c.n} rotulo={c.rotulo} />}
                  {!aberto && <AnelDaEspera fase={espera?.dia === dia ? espera.fase : undefined} />}
                </span>
              </div>
            </div>
            <div
              data-pr-corpo={dia}
              className={`${aberto ? 'sanfona-aberto' : 'sanfona-fechado'}${dia === p.hoje ? ' hoje' : ''}`}
              {...clicavel}
              aria-label={aberto ? undefined : `Abrir ${nome}, ${c.rotulo}`}
            >
              <div key={aberto ? 'largo' : 'fechado'} className="pr-medida" style={medida(dia, aberto ? RECUO.aberto : RECUO.fechado)}>
                {conteudo}
              </div>
            </div>
            {!aberto && (espiando || dia === saindo) && (
              <div className={`pr-espiada${dia === p.hoje ? ' pr-hoje' : ''}`} data-saindo={espiando ? undefined : ''} style={lugarDoPainel(dia)} onClick={(e) => !(e.target as Element).closest('button, a, [role="button"], .cfg-escolher, [role="dialog"]') && fixar(dia)}>
                <button type="button" className="pr-espiada-cab" onClick={() => fixar(dia)}>
                  <b>{nome}</b>
                  <span>clique para fixar</span>
                </button>
                {p.corpoAberto(dia, { passou: dia < p.hoje })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

export const SanfonaComEspera = pecaNova('sanfona com a espera da espiada', function SanfonaComEspera({ espera = ESPERA_MS, espiavel, ...p }: PropsDaSanfona & DaEspiada & { espera?: number }) {
  return useFaixaDaSanfona() === 'computador' ? <NoComputador {...p} espiavel={espiavel} espera={espera} /> : <SanfonaDaSemana {...p} />;
});
