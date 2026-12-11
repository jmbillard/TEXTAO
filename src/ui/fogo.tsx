import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Complexidade } from '../modelo/exportar';
import type { UsoDeIa } from '../modelo/usoDeIa';
import { BRILHO } from './icones';
import { acabarTroca, comecarFogo, DURACAO_BRILHO, razaoDoFogo, trocarNivel, type RazaoDaTroca } from './trocaDoFogo';

/*
  A complexidade da arte desenhada: o fogo cresce com o nível, em traço à mão nos tokens do app (#443: um desenho por
  nível). BAIXA é a chaminha de uma vela (só a chama, sem o pavio e a base); MÉDIA, o fogo; ALTA, o fogo grande, de base
  redonda e com a língua de dentro, com as brasas soltas em volta. Um viewBox por nível (1 unidade = 1 px), com o chão
  em y≈21. Os dois primeiros ficam parados; no grande, só as brasas (`.brasas`) e o brilho se mexem, a chama não.
*/
/** A chaminha da vela (BAIXA), num viewBox de 9 × 24 com a ponta em (5.6, 6.6): os fogos da fila zerada estouram nela. */
export const CHAMA_DA_VELA = 'M5.6 6.6 C 5.9 8.4, 7.6 10.2, 7.5 13 C 7.4 15.3, 6.2 16.6, 5 16.5 C 3.5 16.4, 2.6 15.1, 2.8 13.4 C 3 11.4, 4.6 9.8, 5.2 7.4';

const FOGO: Record<Complexidade, { w: number; x0?: number; y0?: number; chama: string[]; brasas?: string[] }> = {
  1: { w: 9, x0: 0.5, chama: [CHAMA_DA_VELA] },
  2: { w: 16, x0: 4, y0: -3, chama: ['M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2-5.5 1 1.5 1.5 2 2.5 2.5C11.5 7.5 11.5 5.5 12 3z'] },
  3: {
    w: 24,
    chama: [
      'M4.6 14.6 C 4.4 12, 5.4 10.2, 6.6 9 C 6.8 10.6, 7.6 11.7, 8.6 12.2 C 8.1 8.6, 9.6 5.6, 12 3.6 C 12.6 6.8, 15.4 8.4, 17.8 10.4 C 19.4 11.8, 19.9 13.6, 19.4 15.4 A 7.6 7.6 0 0 1 4.6 14.6 Z',
      'M12 20.6 C 9.9 20.2, 9.3 18, 10.4 16.3 C 10.8 17.2, 11.4 17.7, 12.1 17.9 C 11.9 16.2, 12.7 14.8, 13.9 13.9 C 14.5 15.6, 15.5 17, 15.1 18.8 C 14.8 20, 13.6 20.7, 12 20.6 Z',
    ],
    brasas: ['M2.4 7.4h.01', 'M21.8 5h.01', 'M9.2 1.4h.01'],
  },
};

/**
  O fogo de um nível, alinhado pelo chão; `escala` aumenta o desenho inteiro (a vela da barra de lote).
  No fogo grande, as brasas e o brilho pulsam num ciclo único, todos na mesma fase: a animação de cada um começa no zero
  do relógio da página, então o que acabou de entrar cai no mesmo ponto do ciclo dos que já estavam lá.
*/
export function Fogo({ n, escala = 1 }: { n: Complexidade; escala?: number }) {
  const f = FOGO[n];
  const svg = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    // sem animação (movimento reduzido, níveis 1 e 2) a lista vem vazia e nada muda. #497: nos níveis 1 e 2 nem
    // pergunta (a pergunta força o navegador a calcular o estilo da página no meio da montagem)
    if (n !== 3) return;
    for (const a of svg.current?.getAnimations?.({ subtree: true }) ?? []) if (a.startTime !== 0 && (a as CSSAnimation).animationName !== 'fogo-brilho') a.startTime = 0;
  }, [n]);
  return (
    <svg ref={svg} className={`fogo n${n}`} width={f.w * escala} height={24 * escala} viewBox={`${f.x0 ?? 0} ${f.y0 ?? 0} ${f.w} 24`} aria-hidden="true">
      <g className="chama">
        {f.chama.map((d) => <path key={d} d={d} />)}
      </g>
      {f.brasas && (
        <g className="brasas">
          {f.brasas.map((d) => <path key={d} className="brasa" d={d} />)}
        </g>
      )}
    </svg>
  );
}

/** Uma estrela de quatro pontas no centro (x, y), de raio r: o mesmo desenho do brilho dos ícones. */
const estrela = (x: number, y: number, r: number) => {
  const k = (v: number) => +v.toFixed(2);
  const m = r * 0.27;
  return `M${k(x)} ${k(y - r)}L${k(x + m)} ${k(y - m)}L${k(x + r)} ${k(y)}L${k(x + m)} ${k(y + m)}L${k(x)} ${k(y + r)}L${k(x - m)} ${k(y + m)}L${k(x - r)} ${k(y)}L${k(x - m)} ${k(y - m)}z`;
};

/** O brilho do #301 (a estrela grande e a pequena), o mesmo desenho do nível 2, para o sem IA (apagado). */
const BRILHO_APAGADO = [estrela(10, 12, 7.5), estrela(19, 5, 3)];

const IA: Record<UsoDeIa, { estrelas: string[]; cheia?: string; estrelinhas?: string[] }> = {
  0: { estrelas: BRILHO_APAGADO },
  1: { estrelas: [estrela(12, 11.8, 4.6)] },
  2: { estrelas: [BRILHO] },
  3: { estrelas: [estrela(10.6, 10.6, 10)], estrelinhas: [estrela(20.4, 19.6, 2.4), estrela(20.8, 2.6, 1.8), estrela(2.4, 21, 1.6)] },
  4: { estrelas: [estrela(12, 12, 8.8)], cheia: estrela(12, 12, 8.8), estrelinhas: [estrela(2.6, 2.8, 1.7), estrela(21.4, 2.8, 1.7), estrela(21.4, 21.2, 1.7), estrela(2.6, 21.2, 1.7)] },
};

/**
  O uso de IA de uma arte (#443, #548), como o fogo: sem IA, o brilho apagado no cinza; nível 1, a estrelinha; 2, o
  brilho de agora; 3, a estrela grande com as estrelinhas em volta, que piscam; 4, a estrela grande cheia com uma
  estrelinha em cada canto, e o brilho em volta pulsa. Do 1 ao 4 na cor da IA (`--ia`).
*/
export function IconeDaIa({ n, tam = 15, traco = 1.7 }: { n: UsoDeIa; tam?: number; traco?: number }) {
  const ia = IA[n];
  return (
    <svg className={`ia n${n}`} width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={traco} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ia.cheia && <path className="cheia" d={ia.cheia} stroke="none" />}
      {ia.estrelas.map((d) => <path key={d} d={d} />)}
      {ia.estrelinhas && (
        <g className="estrelinhas">
          {ia.estrelinhas.map((d) => <path key={d} d={d} />)}
        </g>
      )}
    </svg>
  );
}

/**
  O ícone de níveis que troca com transição: o desenho velho e o novo, sobrepostos no mesmo lugar, numa troca cruzada,
  com um brilho curto só no que entra. Quem usa põe as camadas numa grade de uma célula só.
*/
function ComTroca<N extends number>({ n, razao, desenho }: { n: N; razao: RazaoDaTroca<N>; desenho: (n: N) => ReactNode }) {
  const [estado, setEstado] = useState(() => comecarFogo(n));
  // o nível mudou: a troca começa já neste desenho, sem um quadro do nível novo parado antes dela
  const atual = n === estado.n ? estado : trocarNivel(estado, n, razao);
  if (atual !== estado) setEstado(atual);
  const trocando = atual.camadas.length > 1;
  useEffect(() => {
    if (!trocando) return;
    const t = setTimeout(() => setEstado(acabarTroca), DURACAO_BRILHO);
    return () => clearTimeout(t);
  }, [trocando, atual.proxima]);
  return (
    <>
      {atual.camadas.map((c) => (
        <span
          key={c.k}
          className={c.papel === 'fica' ? undefined : c.papel}
          style={c.papel === 'fica' ? undefined : ({ '--escala': c.escala } as CSSProperties)}
        >
          {desenho(c.n)}
        </span>
      ))}
    </>
  );
}

/** O fogo que troca de nível: a troca cruzada a partir do chão, cada desenho no tamanho aparente do outro. */
export function FogoComTroca({ n }: { n: Complexidade }) {
  return <ComTroca n={n} razao={razaoDoFogo} desenho={(k) => <Fogo n={k} />} />;
}

const razaoDaIa: RazaoDaTroca<UsoDeIa> = () => 0.7;
/** A estrelinha que troca de nível (#548): o velho encolhe e some, o novo cresce do centro. */
export function IaComTroca({ n }: { n: UsoDeIa }) {
  return <ComTroca n={n} razao={razaoDaIa} desenho={(k) => <IconeDaIa n={k} />} />;
}

/**
  O número do nível ao lado do ícone (#548), pequeno, na cor do ícone; o número novo entra junto com a troca do desenho.
  `de` é o ícone ("fogo" ou "ia"), para a cor de cada nível.
*/
export function NumeroDoNivel({ n, de }: { n: number; de: 'fogo' | 'ia' }) {
  return (
    <span key={n} className={`numero-do-nivel do-${de} nivel-${n}`} aria-hidden="true">
      {n}
    </span>
  );
}
