/* A sanfona da semana com a espera da espiada à vista. Só o computador muda; no tablet e no celular é a do app, sem
   espiada.
   - A espera: o mouse para sobre um dia fechado; depois de PARADA_MS, um anel se fecha em volta da conta do dia (o anel
     do Juntar no arrasto, #608), em `espera` ms. Quando ele se completa, o dia abre.
   - Andar mais de FOLGA_PX, sair do dia, Esc, rolar ou apertar o botão do mouse interrompe: o anel se desfaz.
   - A volta: ao sair do dia espiado, o anel se abre em VOLTA_MS e só então ele fecha. Voltar para ele cancela. Indo para
     outro dia fechado, ele fica aberto até o outro abrir: a troca é um movimento só.
   - Nada em cadeia: enquanto os dias deslizam o mouse não conta, e depois ele precisa andar para a espera começar. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { rotuloDoDiaNaSanfona } from '../../../src/modelo/sanfona';
import { Conta } from '../../../src/ui/pecas';
import { SanfonaDaSemana, useFaixaDaSanfona, type PropsDaSanfona } from '../../../src/ui/SanfonaDaSemana';
import { semMovimento } from '../../../src/ui/util';
import './sanfonaComEspera.css';

/** Quanto o mouse fica parado antes de o anel aparecer (ms): atravessar a semana não pisca nada. O mesmo do #608. */
const PARADA_MS = 300;
/** Quanto o anel leva para se fechar (ms). */
const ESPERA_MS = 1000;
/** Quanto o mouse anda e ainda está parado (px). O mesmo do #608. */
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

function NoComputador({ espera: esperaMs, ...p }: PropsDaSanfona & { espera: number }) {
  const [espiado, setEspiado] = useState<string | null>(null);
  const [espera, setEspera] = useState<Espera | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const peso = p.peso ?? 3;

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
    const dia = document.elementFromPoint(mouse.current.x, mouse.current.y)?.closest<HTMLElement>('[data-coluna-dia]')?.dataset.colunaDia ?? '';
    parado.current = { dia, ...mouse.current, gasta: true };
  }, [parar]);
  useEffect(() => parar, [parar]);
  // a troca do dia fixo (ou da semana) fecha a espiada
  useEffect(() => (interromper(), setEspiado(null)), [p.aberto, p.dias[0]]); // eslint-disable-line react-hooks/exhaustive-deps

  const contar = (dia: string) => {
    parar();
    relogios.current = [
      setTimeout(() => mostrar({ dia, fase: 'conta' }), PARADA_MS),
      setTimeout(() => (interromper(), setEspiado(dia)), PARADA_MS + esperaMs),
    ];
  };
  const voltar = () => {
    if (!espiado || fase.current?.fase === 'volta') return;
    parar();
    mostrar({ dia: espiado, fase: 'volta' });
    relogios.current = [setTimeout(() => (interromper(), setEspiado(null)), VOLTA_MS)];
  };
  const sobre = (dia: string, e: { clientX: number; clientY: number; buttons: number }) => {
    mouse.current = { x: e.clientX, y: e.clientY };
    if (deslizando.current || e.buttons) return;
    const antes = parado.current;
    const andou = !antes || Math.hypot(e.clientX - antes.x, e.clientY - antes.y) > FOLGA_PX;
    if (dia === p.aberto) {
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
  const fixar = (dia: string) => (interromper(), setEspiado(null), p.escolher(dia));

  // Esc fecha na hora; rolar e apertar o botão só interrompem a contagem
  useEffect(() => {
    const contando = () => relogios.current.length > 0 && fase.current?.fase !== 'volta';
    const tecla = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && (interromper(), setEspiado(null));
    const mexeu = () => contando() && interromper();
    // o mouse fora da sanfona, mesmo sem o mouseleave (os dias deslizaram embaixo dele)
    const fora = (e: MouseEvent) => {
      mouse.current = { x: e.clientX, y: e.clientY };
      if (!deslizando.current && !raiz.current?.contains(e.target as Node)) sair();
    };
    window.addEventListener('keydown', tecla);
    window.addEventListener('scroll', mexeu, { capture: true, passive: true });
    window.addEventListener('wheel', mexeu, { passive: true });
    window.addEventListener('pointerdown', mexeu, true);
    window.addEventListener('mousemove', fora);
    return () => {
      window.removeEventListener('keydown', tecla);
      window.removeEventListener('scroll', mexeu, { capture: true });
      window.removeEventListener('wheel', mexeu);
      window.removeEventListener('pointerdown', mexeu, true);
      window.removeEventListener('mousemove', fora);
    };
  });

  /* as larguras: o dia espiado divide o espaço só com o dia aberto, meio a meio; os fechados não mudam de largura */
  const partes = (dia: string) => (dia === p.aberto || dia === espiado ? (espiado ? (peso + 1) / 2 : peso) : 1);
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
  const parte = (largura - VAO * (p.dias.length - 1)) / (peso + p.dias.length - 1);
  /** o corpo já nasce na largura em que vai ficar: o dia revela o que tem, sem refazer as linhas a cada quadro */
  const medida = (dia: string, recuo: number): CSSProperties => (largura ? { width: partes(dia) * parte - 2 * recuo } : {});

  /* o deslize: a altura de cada dia e os cartões do dia aberto vão do lugar de antes até o novo */
  const disposicao = `${p.dias[0]} ${p.aberto} ${espiado ?? ''}`;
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
    return { corpos, cartoes };
  };
  const mudou = ultima.current !== disposicao;
  const antes = mudou && raiz.current && !semMovimento() && ultima.current.startsWith(p.dias[0]) ? fotografar() : null;
  useLayoutEffect(() => {
    if (ultima.current === disposicao) return;
    ultima.current = disposicao;
    if (!antes || !raiz.current) return;
    deslizando.current = true;
    const o = { duration: DESLIZE_MS, easing: SUAVE };
    const depois = fotografar();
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
      if (espiado && sob !== espiado) voltar();
      else parado.current = { dia: sob, ...mouse.current, gasta: true };
    }, DESLIZE_MS);
    return () => clearTimeout(fim);
  }, [disposicao]); // eslint-disable-line react-hooks/exhaustive-deps

  const teclaQueAbre = (e: KeyboardEvent, dia: string) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    fixar(dia);
  };
  return (
    <div
      className={`sanfona sanfona-computador pr-sanfona altura-na-tela ${p.className ?? ''}`}
      ref={raiz}
      role="group"
      aria-label={p.rotulo}
      style={{ gridTemplateColumns: p.dias.map((d) => `minmax(0, ${partes(d)}fr)`).join(' '), '--pr-espera': `${esperaMs}ms`, '--pr-volta': `${VOLTA_MS}ms` } as CSSProperties}
      onMouseLeave={sair}
    >
      {p.dias.map((dia) => {
        const aberto = dia === p.aberto;
        const espiando = dia === espiado;
        const largo = aberto || espiando;
        const c = p.conta(dia);
        const nome = rotuloDoDiaNaSanfona(dia, p.hoje, true);
        const clicavel = aberto ? {} : { role: 'button', tabIndex: 0, onClick: () => fixar(dia), onKeyDown: (e: KeyboardEvent) => teclaQueAbre(e, dia) };
        const conteudo: ReactNode = largo ? p.corpoAberto(dia, { passou: dia < p.hoje }) : c.n ? p.corpoFechado?.(dia) : null;
        return (
          <section key={dia} className={`sanfona-dia${aberto ? ' aberto' : ''}${espiando ? ' espiando' : ''}`} data-dia={dia} data-coluna-dia={dia} aria-label={nome} onMouseMove={(e) => sobre(dia, e)}>
            <div className={`sanfona-cab${largo ? ' largo' : ''}${aberto ? '' : ' clicavel'}`} {...clicavel}>
              <span className={`sanfona-rotulo${dia === p.hoje ? ' hoje' : ''}`}>{rotuloDoDiaNaSanfona(dia, p.hoje, largo)}</span>
              <span className="pr-conta-do-dia">
                {c.n > 0 && <Conta n={c.n} rotulo={c.rotulo} />}
                {!aberto && <AnelDaEspera fase={espera?.dia === dia ? espera.fase : undefined} />}
              </span>
              {espiando && <span className="pr-espiada-nota">clique para fixar</span>}
            </div>
            <div
              data-pr-corpo={dia}
              className={`${largo ? 'sanfona-aberto' : 'sanfona-fechado'}${dia === p.hoje ? ' hoje' : ''}${espiando ? ' sanfona-espiada' : ''}`}
              {...(largo ? {} : clicavel)}
              aria-label={largo ? undefined : `Abrir ${nome}, ${c.rotulo}`}
              onClick={aberto ? undefined : () => fixar(dia)}
            >
              <div key={largo ? 'largo' : 'fechado'} className="sanfona-rolo pr-medida" style={medida(dia, largo ? RECUO.aberto : RECUO.fechado)}>
                {conteudo}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

export const SanfonaComEspera = pecaNova('sanfona com a espera da espiada', function SanfonaComEspera({ espera = ESPERA_MS, ...p }: PropsDaSanfona & { espera?: number }) {
  return useFaixaDaSanfona() === 'computador' ? <NoComputador {...p} espera={espera} /> : <SanfonaDaSemana {...p} />;
});
