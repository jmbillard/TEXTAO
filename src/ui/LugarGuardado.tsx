import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { msDoToken } from './msDoToken';
import { SUAVE } from './topoDaAgenda';
import { semMovimento } from './util';
import './lugarGuardado.css';

/** O calço no fim da página: enquanto existe, ela não fica mais curta que o ponto até onde a pessoa rolou. */
let calco: HTMLElement | null = null;
const ateOndeVai = (rolagem: number) => rolagem + document.documentElement.clientHeight;
function tirarOCalco() {
  removeEventListener('scroll', aoRolar);
  calco?.remove();
  calco = null;
}
/** Quem rola para cima leva o calço junto, e o branco some fora da tela. */
function aoRolar() {
  if (!calco) return;
  if (scrollY <= 0) return tirarOCalco();
  calco.style.height = `${Math.min(parseFloat(calco.style.height), ateOndeVai(scrollY))}px`;
}
/** A página que encolhe com a pessoa rolada até o fim puxaria a rolagem: o calço a segura até ela rolar. */
function calcarAPagina(rolagem: number) {
  if (rolagem <= 0) return;
  if (!calco) {
    calco = document.createElement('div');
    calco.className = 'calco-da-pagina';
    document.body.append(calco);
    addEventListener('scroll', aoRolar, { passive: true });
  }
  calco.style.height = `${Math.max(parseFloat(calco.style.height) || 0, ateOndeVai(rolagem))}px`;
}
/** O que mudou de altura acima da janela: a rolagem acompanha, com o calço para ela caber. */
function rolarJunto(quanto: number) {
  if (!quanto) return;
  calcarAPagina(scrollY + quanto);
  scrollBy(0, quanto);
}

/** Até onde o lugar se vê na janela: a margem embaixo do conteúdo e o que está atrás da borda não contam. */
const fimAVista = (lugar: HTMLElement, dentro: HTMLElement | null) => Math.min(lugar.getBoundingClientRect().bottom, dentro?.lastElementChild?.getBoundingClientRect().bottom ?? Infinity);

/** O lugar de um bloco que muda de altura com outras peças embaixo (o recado do dia, as colunas da semana). Enquanto
    `segura` (a troca de semana que ainda não assentou, `useSemanaPedida`), fica na altura em que estava; solto, vai à do
    conteúdo num movimento só. A `vez` (o dia escolhido) que muda sem segurar também anima. Fora disso, a altura é a do
    conteúdo. O que está à vista não pula: o lugar que já passou do alto da janela troca de uma vez, com a rolagem junto. */
export function LugarGuardado({ segura = false, vez, children }: { segura?: boolean; vez?: string; children: ReactNode }) {
  const fora = useRef<HTMLDivElement>(null);
  const dentro = useRef<HTMLDivElement>(null);
  const movimento = useRef<Animation | null>(null);
  const quieto = useRef(0);
  const antes = useRef({ segura, vez });
  const mudou = antes.current.segura !== segura || antes.current.vez !== vez;
  // a foto de antes: na renderização, antes de o React mexer na tela
  const foto = mudou && fora.current ? { altura: fora.current.getBoundingClientRect().height, passou: fimAVista(fora.current, dentro.current) <= 0, rolagem: scrollY } : null;
  useLayoutEffect(() => {
    antes.current = { segura, vez };
    const [lugar, conteudo] = [fora.current, dentro.current];
    if (!lugar || !conteudo) return;
    if (foto) {
      calcarAPagina(foto.rolagem);
      movimento.current?.cancel();
      movimento.current = null;
      const reduzido = semMovimento();
      lugar.style.height = segura && !reduzido ? `${foto.altura}px` : '';
      lugar.classList.add('mudando');
      clearTimeout(quieto.current);
      if (!segura) quieto.current = window.setTimeout(() => lugar.classList.remove('mudando'), msDoToken('--medio') + 50);
      const altura = lugar.getBoundingClientRect().height;
      if (foto.passou) rolarJunto(altura - foto.altura);
      else if (!reduzido && Math.abs(altura - foto.altura) >= 1) movimento.current = lugar.animate([{ height: `${foto.altura}px` }, { height: `${altura}px` }], { duration: msDoToken('--medio'), easing: SUAVE });
    }
    // o conteúdo mais alto que o lugar fica atrás da borda até ele crescer
    const passa = conteudo.getBoundingClientRect().height > lugar.getBoundingClientRect().height + 1;
    lugar.classList.toggle('corta', passa);
    if (passa && movimento.current) movimento.current.onfinish = () => lugar.classList.remove('corta');
  });
  useEffect(() => () => (clearTimeout(quieto.current), tirarOCalco()), []);
  return (
    <div ref={fora} className="lugar-guardado">
      <div ref={dentro} className="lugar-guardado-dentro">
        {children}
      </div>
    </div>
  );
}
