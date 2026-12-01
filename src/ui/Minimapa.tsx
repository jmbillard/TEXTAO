import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

/* O minimapa com a janela (#256, #257): o desenho inteiro de alguma coisa que rola (a campanha no Gantt, o texto do
   roteiro) e, por cima, a janela do trecho que está à vista. O clique leva até o ponto (o trecho fica no meio), arrastar
   a janela rola junto (#345: presa no ponto em que foi pega, sem pular), e o teclado anda pelas setas (Início e Fim
   vão às pontas). A mesma peça no Gantt da campanha
   (deitado, `eixo="x"`) e no editor do roteiro (em pé, `eixo="y"`): quem usa desenha o conteúdo dentro. */

/** O trecho à vista, de 0 a 1 do todo. */
export interface JanelaDoMapa {
  ini: number;
  fim: number;
}

interface Props {
  /** deitado (o tempo, da esquerda para a direita) ou em pé (o texto, de cima para baixo) */
  eixo: 'x' | 'y';
  janela: JanelaDoMapa;
  /** leva o ponto (0 a 1) para o meio do que está à vista; `liso` anima (o clique; o arrasto e o teclado, não) */
  irPara: (ponto: number, liso?: boolean) => void;
  /** #345: o arrasto da janela pega a rolagem de agora e devolve como andar dali (o tanto do todo, de 0 a 1, desde que
      foi pega): a janela fica presa no ponto em que foi pega, sem pular para o meio dela */
  pegar: () => (andou: number) => void;
  /** o nome para o leitor de tela */
  rotulo: string;
  /** o valor por extenso para o leitor de tela */
  valorEscrito?: string;
  /** o passo das setas e o das setas com Shift, de 0 a 1 */
  passo: number;
  passoGrande: number;
  className: string;
  classeDentro: string;
  classeJanela: string;
  /** a folga do desenho dentro do mapa, no eixo (px antes e depois): a janela anda só sobre o desenho */
  folga?: [number, number];
  children: ReactNode;
}

const limitar = (x: number) => Math.max(0, Math.min(1, x));

export function MinimapaComJanela({ eixo, janela, irPara, pegar, rotulo, valorEscrito, passo, passoGrande, className, classeDentro, classeJanela, folga = [0, 0], children }: Props) {
  const dentro = useRef<HTMLDivElement>(null);
  const quadro = useRef<HTMLSpanElement>(null);
  /** o arrasto em curso: de onde o ponteiro saiu e como andar a rolagem; null sem arrasto */
  const arrastando = useRef<{ de: number; andar: ((andou: number) => void) | null } | null>(null);
  const deitado = eixo === 'x';
  const pontoDe = (e: PointerEvent) => {
    const r = dentro.current?.getBoundingClientRect();
    if (!r) return 0;
    return limitar(deitado ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height);
  };
  const meio = (janela.ini + janela.fim) / 2;
  const [antes, depois] = deitado ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
  const tecla = (e: KeyboardEvent) => {
    const p = e.shiftKey ? passoGrande : passo;
    if (e.key === antes || e.key === depois) {
      e.preventDefault();
      irPara(limitar(meio + (e.key === antes ? -p : p)));
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      irPara(e.key === 'Home' ? 0 : 1, true);
    }
  };
  const tudoAVista = janela.fim - janela.ini >= 0.995;
  const [a, b] = folga;
  const onde = `calc(${a}px + (100% - ${a + b}px) * ${janela.ini.toFixed(4)})`;
  const tamanho = `calc((100% - ${a + b}px) * ${Math.max(0, janela.fim - janela.ini).toFixed(4)})`;
  return (
    <div
      className={`${className}${tudoAVista ? ' inteiro' : ''}`}
      role="slider"
      tabIndex={0}
      aria-label={rotulo}
      aria-orientation={deitado ? 'horizontal' : 'vertical'}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(janela.ini * 100)}
      aria-valuetext={valorEscrito}
      onKeyDown={tecla}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        const r = quadro.current?.getBoundingClientRect();
        const noQuadro = !!r && (deitado ? e.clientX >= r.left && e.clientX <= r.right : e.clientY >= r.top && e.clientY <= r.bottom);
        // pegou o quadro: ele anda junto do ponteiro, do ponto em que foi pego; fora dele, o clique leva até o ponto
        arrastando.current = { de: pontoDe(e), andar: noQuadro ? pegar() : null };
        if (!noQuadro) irPara(pontoDe(e), true);
      }}
      onPointerMove={(e) => {
        const a = arrastando.current;
        if (!a) return;
        if (a.andar) a.andar(pontoDe(e) - a.de);
        else irPara(pontoDe(e));
      }}
      onPointerUp={() => (arrastando.current = null)}
      onPointerCancel={() => (arrastando.current = null)}
    >
      <div ref={dentro} className={classeDentro}>
        {children}
      </div>
      {!tudoAVista && <span ref={quadro} className={classeJanela} style={deitado ? { left: onde, width: tamanho } : { top: onde, height: tamanho }} />}
    </div>
  );
}
