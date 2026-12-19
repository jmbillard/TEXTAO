import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { escalaDoMapa, janelaDoTexto, repartirPelasLinhas, rolagemParaOPonto, tracinhosDoTrecho, type TrechoNaLinha } from '../modelo/minimapa';
import { MinimapaComJanela, type JanelaDoMapa } from './Minimapa';
import { semMovimento } from './util';
import './minimapa.css';

/* O minimapa do roteiro (#257), como o do VS Code: o texto em miniatura à esquerda da folha (#279), preso enquanto a
   página rola, com a janela do trecho à vista (a peça comum `MinimapaComJanela`, a mesma do Gantt da campanha). As
   artes na cor da arte no texto, as etiquetas na cor do tipo delas e as artes pendentes (sem o tipo, a arte longa) em
   vermelho. O desenho é uma tela (canvas) refeita só depois que a digitação para (nunca a cada tecla): a medida do
   texto lê as caixas que o navegador já calculou. Só no computador: quem usa não põe a peça no celular.
   O movimento (#393): o mapa entra deslizando da lateral quando aparece e sai do mesmo jeito (o Original). Ao rolar, a
   janela acompanha no mesmo quadro (#460: com a transição, ela corria atrás da rolagem); o clique leva a folha com a
   rolagem suave, e a janela vai junto. Com o movimento reduzido, direto.
   Na folha de escrita (#460), o mapa cobre a folha inteira (`folhaInteira`): do título ao fim, não só o texto. */

/** O tempo sem mudança no texto antes de redesenhar: a digitação nunca espera o desenho. */
const PAUSA_MS = 120;
/** A largura do desenho, em px de CSS: a coluna própria entre a folha e a lateral (#257). */
const LARGURA = 80;
/** A cor de cada tipo de etiqueta, pelas variáveis do tema (as mesmas do texto). */
const COR_DA_ETIQUETA: Record<string, string> = { edicao: '--edicao', locutor: '--locutor', sonoplastia: '--sonoplastia', producao: '--producao', comentario: '--tinta3', cortavel: '--tinta3' };

type Tom = 'texto' | 'forte' | 'arte' | 'pendente' | string;
interface Medida {
  largura: number;
  altura: number;
  trechos: (TrechoNaLinha & { tom: Tom })[];
  /** as divisões das páginas A4 (o meio do respiro), relativas ao texto */
  divisoes: number[];
}

/** O texto de verdade (o do editor) dentro do corpo, ou o corpo inteiro (a folha toda): é por ele que o mapa desenha,
    rola e se põe. */
const textoDe = (corpo: HTMLElement): HTMLElement => ('mapaDaFolhaInteira' in corpo.dataset ? corpo : (corpo.querySelector<HTMLElement>('.ProseMirror') ?? corpo));

/** Lê o texto como está na tela: uma caixa por linha de cada nó de texto, com o tom (arte, pendente, etiqueta), e as
    divisões das páginas A4 (#257), quando a folha está nelas. */
function medirOTexto(corpo: HTMLElement, pendentes: ReadonlySet<string>): Medida {
  const texto = textoDe(corpo);
  const base = texto.getBoundingClientRect();
  const trechos: Medida['trechos'] = [];
  const faixa = document.createRange();
  const andar = document.createTreeWalker(texto, NodeFilter.SHOW_TEXT);
  for (let n = andar.nextNode(); n; n = andar.nextNode()) {
    const conteudo = n.textContent ?? '';
    if (!conteudo.trim()) continue;
    const el = n.parentElement;
    if (!el || el.closest('.etq-rotulo, [contenteditable="false"]')) continue;
    const arte = el.closest<HTMLElement>('u.arte');
    const etq = el.closest<HTMLElement>('.etq');
    const tom: Tom = arte ? (pendentes.has(arte.dataset.id ?? '') ? 'pendente' : 'arte') : etq ? (etq.dataset.tipo ?? 'comentario') : el.closest('.p-loc') ? 'forte' : 'texto';
    faixa.selectNodeContents(n);
    const caixas = [...faixa.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0);
    const partes = repartirPelasLinhas(conteudo, caixas.map((r) => r.width));
    caixas.forEach((r, i) => trechos.push({ x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height, texto: partes[i], tom }));
  }
  faixa.detach?.();
  const paginas = [...(corpo.closest('article')?.querySelectorAll<HTMLElement>('.folhas-a4-fundo .folha-a4') ?? [])];
  const divisoes = paginas.slice(1).map((pg, k) => {
    const antes = paginas[k].getBoundingClientRect();
    return (antes.bottom + pg.getBoundingClientRect().top) / 2 - base.top;
  });
  return { largura: texto.clientWidth, altura: texto.scrollHeight, trechos, divisoes: divisoes.filter((y) => y > 0 && y < texto.scrollHeight) };
}

/** As cores do tema de agora, lidas das variáveis. */
function coresDoTema(el: HTMLElement): (tom: Tom) => string {
  const cs = getComputedStyle(el);
  const v = (nome: string) => cs.getPropertyValue(nome).trim() || '#888';
  const fixas: Record<string, string> = { texto: v('--tinta3'), forte: v('--tinta2'), arte: v('--ultra'), pendente: v('--perigo') };
  return (tom) => fixas[tom] ?? v(COR_DA_ETIQUETA[tom] ?? '--tinta3');
}

interface Props {
  /** o corpo da folha (o texto): o mapa desenha e rola por ele */
  corpo: RefObject<HTMLElement | null>;
  /** os ids das artes pendentes (sem o tipo, a arte longa) */
  pendentes: ReadonlySet<string>;
  /** muda quando o documento muda (a versão do editor) */
  versao: number;
  /** #393: com o texto fora da tela (o Original), o mapa sai deslizando para a lateral, e volta do mesmo jeito */
  visivel?: boolean;
  /** #460: o mapa da folha inteira (o título, o texto e o que vem depois dele), e não só do texto */
  folhaInteira?: boolean;
}

export function MinimapaDoRoteiro({ corpo, pendentes, versao, visivel = true, folhaInteira = false }: Props) {
  const tela = useRef<HTMLCanvasElement>(null);
  const [lugar, setLugar] = useState<{ topo: number; altura: number; desenho: number } | null>(null);
  const [janela, setJanela] = useState<JanelaDoMapa>({ ini: 0, fim: 1 });
  const desenhos = useRef(0);
  const pendentesAgora = useRef(pendentes);
  pendentesAgora.current = pendentes;
  const chavePendentes = [...pendentes].sort().join('|');
  useLayoutEffect(() => {
    const c = corpo.current;
    if (!c) return;
    if (folhaInteira) c.dataset.mapaDaFolhaInteira = '';
    else delete c.dataset.mapaDaFolhaInteira;
  }, [corpo, folhaInteira]);

  /** O alto do que fica preso em cima (o topo da página): o trecho à vista começa embaixo dele. */
  const inicio = () => document.querySelector('.pagina .topo')?.getBoundingClientRect().bottom ?? 0;

  const acompanhar = useCallback(() => {
    const c = corpo.current;
    if (!c) return;
    const r = textoDe(c).getBoundingClientRect();
    const j = janelaDoTexto({ topo: r.top, altura: r.height, visivel: innerHeight, inicio: inicio() });
    // a janela vai já, no quadro da rolagem: o React só pinta depois dele, e ela ficava um quadro atrás
    const q = tela.current?.closest('.minimapa-roteiro')?.querySelector<HTMLElement>('.minimapa-roteiro-janela');
    if (q) {
      q.style.top = `calc(0px + (100% - 0px) * ${j.ini.toFixed(4)})`;
      q.style.height = `calc((100% - 0px) * ${Math.max(0, j.fim - j.ini).toFixed(4)})`;
    }
    setJanela((x) => (Math.abs(x.ini - j.ini) < 0.001 && Math.abs(x.fim - j.fim) < 0.001 ? x : j));
  }, [corpo]);

  /** Mede o texto e desenha a miniatura (fora da digitação: depois da pausa). */
  const desenhar = useCallback(() => {
    const c = corpo.current;
    const t = tela.current;
    // a coluna escondida (a tela média, sem espaço para ela): nada a desenhar
    if (!c || !t || c.hidden || !c.offsetHeight || !t.offsetParent) return;
    const comeco = performance.now();
    const m = medirOTexto(c, pendentesAgora.current);
    const disponivel = Math.max(120, innerHeight - 88);
    const s = escalaDoMapa({ largura: m.largura, altura: m.altura }, { largura: LARGURA, altura: disponivel });
    const w = Math.max(1, Math.round(m.largura * s.x));
    const h = Math.max(1, Math.round(m.altura * s.y));
    const dpr = devicePixelRatio || 1;
    t.width = Math.round(w * dpr);
    t.height = Math.round(h * dpr);
    t.style.width = `${w}px`;
    t.style.height = `${h}px`;
    const ctx = t.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const cor = coresDoTema(c);
      // o texto comum, apagado; as marcas por cima, cheias. Cada tracinho na linha de pixels da tela: meio pixel acima
      // ou abaixo, o traço de 1px se espalhava por duas linhas, desbotado (#460, a grade da folha mudou as alturas)
      const naLinha = (y: number) => Math.round(y * dpr) / dpr;
      for (const tr of m.trechos) {
        ctx.globalAlpha = tr.tom === 'texto' ? 0.55 : tr.tom === 'forte' ? 0.8 : 1;
        ctx.fillStyle = cor(tr.tom);
        for (const x of tracinhosDoTrecho(tr, s.x, s.y)) ctx.fillRect(x.x, naLinha(x.y), x.w, Math.max(1 / dpr, naLinha(x.h)));
      }
      ctx.globalAlpha = 1;
      // as divisões das páginas A4: um fio na largura do desenho, no meio do respiro
      ctx.fillStyle = cor('forte');
      for (const y of m.divisoes) ctx.fillRect(0, Math.round(y * s.y) - 0.5, w, 1);
    }
    t.dataset.paginas = String(m.divisoes.length ? m.divisoes.length + 1 : 0);
    desenhos.current += 1;
    t.dataset.desenhos = String(desenhos.current);
    t.dataset.ms = (performance.now() - comeco).toFixed(1);
    // o trilho do mapa vai do alto ao fim do texto, na folha
    const tx = textoDe(c);
    const folha = c.closest('article');
    const topo = Math.round(tx.getBoundingClientRect().top - (folha?.getBoundingClientRect().top ?? 0));
    const altura = tx.offsetHeight;
    setLugar((x) => (x && x.topo === topo && x.altura === altura && x.desenho === h ? x : { topo, altura, desenho: h }));
    acompanhar();
  }, [corpo, acompanhar]);

  // o texto mudou (a versão do documento, as pendências): desenha depois de uma pausa curta, nunca a cada tecla (no
  // roteiro longo o desenho pesa). 19/12/2026 (Jean: "um pequeno delay até o mini mapa atualizar"): a pausa caiu de
  // 260 para 120 ms, e a troca de vista, de folha e de lista não espera mais (o `depois` abaixo, quadro a quadro)
  useEffect(() => {
    const t = setTimeout(desenhar, PAUSA_MS);
    return () => clearTimeout(t);
  }, [versao, chavePendentes, desenhar]);
  useLayoutEffect(() => {
    desenhar();
  }, [desenhar]);
  // o corpo muda de tamanho (a janela, as fontes, a vista), o tema troca: desenha de novo, também depois da pausa
  useEffect(() => {
    const c = corpo.current;
    // um desenho por quadro, no máximo: a troca de vista anima, e o mapa acompanha a folha quadro a quadro
    let espera = 0;
    const depois = () => {
      cancelAnimationFrame(espera);
      espera = requestAnimationFrame(desenhar);
    };
    const ro = typeof ResizeObserver === 'undefined' || !c ? null : new ResizeObserver(depois);
    if (c) ro?.observe(c);
    // a janela que cresce até caber a coluna do mapa: desenha quando ela aparece
    addEventListener('resize', depois);
    const tema = matchMedia('(prefers-color-scheme: dark)');
    tema.addEventListener?.('change', depois);
    const observarTema = new MutationObserver(depois);
    observarTema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    let vivo = true;
    document.fonts?.ready.then(() => vivo && depois());
    return () => {
      vivo = false;
      cancelAnimationFrame(espera);
      ro?.disconnect();
      removeEventListener('resize', depois);
      tema.removeEventListener?.('change', depois);
      observarTema.disconnect();
    };
  }, [corpo, desenhar]);
  // a rolagem: a janela acompanha, um quadro por vez
  useEffect(() => {
    let quadro = 0;
    const depois = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(acompanhar);
    };
    addEventListener('scroll', depois, { passive: true });
    addEventListener('resize', depois);
    return () => {
      cancelAnimationFrame(quadro);
      removeEventListener('scroll', depois);
      removeEventListener('resize', depois);
    };
  }, [acompanhar]);

  const irPara = useCallback(
    (p: number, liso = false) => {
      const c = corpo.current;
      if (!c) return;
      const r = textoDe(c).getBoundingClientRect();
      const delta = rolagemParaOPonto({ p, topo: r.top, altura: r.height, visivel: innerHeight, inicio: inicio() });
      scrollBy({ top: delta, behavior: liso && !semMovimento() ? 'smooth' : 'auto' });
    },
    [corpo],
  );
  /** #345: o quadro pego anda a rolagem do ponto em que foi pego (o tanto do texto que o ponteiro andou no mapa) */
  const pegar = useCallback(() => {
    const c = corpo.current;
    if (!c) return () => {};
    const altura = textoDe(c).getBoundingClientRect().height;
    const de = scrollY;
    return (andou: number) => scrollTo({ top: de + andou * altura, behavior: 'auto' });
  }, [corpo]);

  return (
    <div className={`minimapa-trilho${lugar ? ' pronto' : ''}${visivel ? '' : ' fora'}`} aria-hidden={!lugar || !visivel || undefined} inert={!visivel || undefined} style={lugar ? { top: lugar.topo, height: lugar.altura } : { visibility: 'hidden' }}>
      <MinimapaComJanela
        eixo="y"
        janela={janela}
        irPara={irPara}
        pegar={pegar}
        rotulo="O roteiro inteiro: arraste a janela para ir a outro trecho"
        valorEscrito={`${Math.round(janela.ini * 100)}% do texto`}
        passo={0.05}
        passoGrande={0.25}
        className="minimapa-roteiro"
        classeDentro="minimapa-roteiro-dentro"
        classeJanela="minimapa-roteiro-janela"
      >
        <canvas ref={tela} className="minimapa-roteiro-tela" />
      </MinimapaComJanela>
    </div>
  );
}
