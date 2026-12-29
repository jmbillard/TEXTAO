import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SUAVE } from './cena';
import { criarLevada } from './levarOCard';
import { DURACAO_VAGA } from './vagas';
import { semMovimento } from './util';

/* Montar a pauta, o arrastar (#126): pelos eventos de ponteiro, para valer igual no mouse e no dedo (o arrastar nativo
   do navegador não funciona no tablet). No mouse, o item inteiro arrasta (depois de andar uns pixels, para o clique
   continuar clique); no dedo, só a alça (⠿), que não rola a página, e o resto do item rola como sempre.
   Cada item arrastável chama `iniciar(item)` no onPointerDown; cada lugar que recebe tem `data-solta="tipo:id"` (a
   demanda, "demanda:posicao:id"). Levado na direção da borda da janela, a página rola sozinha, e vale o lugar que ficou
   embaixo do ponteiro parado; solto onde subiu, ou sobre o que a tela pôs embaixo dele, nada muda (`levarOCard.ts`). Esc
   cancela. Solto onde não pode, o item volta deslizando para o lugar dele, e `recusa` diz por quê.
   No item com `data-arrasta`, o mouse arrasta também por um botão (a pílula da pessoa: o clique abre o balão). */

/** O item arrastado; 'producao' é uma claquete da lista das Produções (#199), pela chave. */
export type ItemArrastado = { tipo: 'lista' | 'demanda' | 'pessoa' | 'producao'; id: string };
/** 'editor' é o bloco do editor no dia aberto da Pauta (#424), com `dia` e o nome em `id`. */
export type LugarDeSoltar = { tipo: 'posicao' | 'turno' | 'lista' | 'editor'; id: string; antesDe: string | null; dia?: string };

/** O `data-solta` do bloco do editor na Pauta (#424): o dia e o nome (codificado: o nome pode ter ":"). */
export const soltaNoEditor = (dia: string, editor: string) => `editor:${dia}:${encodeURIComponent(editor)}`;

/** O lugar de um `data-solta`: "posicao:id", "turno:id", "lista", "demanda:posicao:id" (antes daquela demanda) ou
    "editor:dia:nome" (soltaNoEditor). */
export function lerLugar(valor: string): LugarDeSoltar | null {
  const [tipo, a = '', b = ''] = valor.split(':');
  if (tipo === 'editor') return a && b ? { tipo, id: decodeURIComponent(b), antesDe: null, dia: a } : null;
  if (tipo === 'posicao' || tipo === 'turno') return a ? { tipo, id: a, antesDe: null } : null;
  if (tipo === 'lista') return { tipo, id: '', antesDe: null };
  if (tipo === 'demanda') return a && b ? { tipo: 'posicao', id: a, antesDe: b } : null;
  return null;
}

const BORDA = 64;
const ANDAR_NO_MOUSE = 5;
/** Quanto o aviso de que o item não podia ser solto ali fica à vista, em ms. */
const AVISO_MS = 4000;

/** O item solto onde não pode desliza de onde estava na mão até o lugar dele. */
function voltarAoLugar(origem: HTMLElement, naMao: DOMRect) {
  if (!origem.isConnected || semMovimento()) return;
  const r = origem.getBoundingClientRect();
  const porCima = { zIndex: 60, position: 'relative' };
  origem.animate([{ transform: `translate(${naMao.left - r.left}px, ${naMao.top - r.top}px)`, ...porCima }, { transform: 'none', ...porCima }], { duration: DURACAO_VAGA, easing: SUAVE });
}

/**
 * @param aceita se o item pode ir para o lugar
 * @param soltar o que fazer quando o item é solto num lugar que aceita
 * @param parado o dia da tela está de saída (`ParadoNaTroca`): o arrasto que vinha é largado sem soltar
 * @param recusa por que o item não pode ser solto no que está embaixo do ponteiro ('': não há o que dizer); o texto sai
 *   em `recusado`, por um instante
 */
export function useArrastar(aceita: (item: ItemArrastado, lugar: LugarDeSoltar) => boolean, soltar: (item: ItemArrastado, lugar: LugarDeSoltar) => void, parado = false, recusa?: (item: ItemArrastado, embaixo: Element | null) => string) {
  const [arrastado, setArrastado] = useState<ItemArrastado | null>(null);
  // o data-solta do lugar em que o item está agora (para destacar), ou ''
  const [sobre, setSobre] = useState('');
  const [recusado, setRecusado] = useState('');
  useEffect(() => {
    if (!recusado) return;
    const fim = setTimeout(() => setRecusado(''), AVISO_MS);
    return () => clearTimeout(fim);
  }, [recusado]);
  const regras = useRef({ aceita, soltar, recusa });
  regras.current = { aceita, soltar, recusa };
  const cancelar = useRef<(() => void) | null>(null);
  useEffect(() => () => cancelar.current?.(), []);
  useLayoutEffect(() => {
    if (parado) cancelar.current?.();
  }, [parado]);

  const iniciar = useCallback(
    (item: ItemArrastado) => (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0 || cancelar.current) return;
      const alvo = e.target as HTMLElement;
      const naAlca = !!alvo.closest('.arrasto-alca');
      // no dedo e na caneta, só pela alça; no mouse, não pelos campos e botões (a não ser a alça)
      if (e.pointerType !== 'mouse' && !naAlca) return;
      const controle = alvo.closest('input, textarea, select, button, a');
      if (!naAlca && controle && !controle.closest('[data-arrasta]')) return;
      const origem = e.currentTarget;
      const inicio = { x: e.clientX, y: e.clientY };
      const caixa = origem.getBoundingClientRect();
      const pega = { x: e.clientX - caixa.left, y: e.clientY - caixa.top };
      let comecou = false;
      let fantasma: HTMLElement | null = null;
      let lugar: { valor: string; lugar: LugarDeSoltar } | null = null;
      let ultimo = { x: e.clientX, y: e.clientY };
      let quadro = 0;
      const sob = (p: { x: number; y: number }) => document.elementFromPoint(p.x, p.y)?.closest<HTMLElement>('[data-solta]')?.dataset.solta ?? '';
      const levada = criarLevada({ subiuEm: inicio, lugar: sob(inicio), area: { cima: 0, baixo: innerHeight, esquerda: 0, direita: innerWidth }, sob });
      if (naAlca) e.preventDefault();

      const comecar = () => {
        comecou = true;
        fantasma = origem.cloneNode(true) as HTMLElement;
        fantasma.classList.add('arrasto-fantasma');
        fantasma.removeAttribute('data-solta');
        fantasma.setAttribute('aria-hidden', 'true');
        Object.assign(fantasma.style, { width: `${caixa.width}px`, left: '0px', top: '0px' });
        document.body.appendChild(fantasma);
        document.body.classList.add('arrastando');
        setArrastado(item);
        setRecusado('');
        window.addEventListener('scroll', rolou, { capture: true, passive: true });
        window.addEventListener('wheel', levada.girouARoda, { capture: true, passive: true });
        const rolar = () => {
          const passo = ultimo.y < BORDA && levada.rumoA('cima') ? -14 : ultimo.y > innerHeight - BORDA && levada.rumoA('baixo') ? 14 : 0;
          const antes = scrollY;
          if (passo) window.scrollBy(0, passo);
          if (scrollY !== antes) {
            levada.rolouPelaBorda();
            olhar();
          }
          quadro = requestAnimationFrame(rolar);
        };
        quadro = requestAnimationFrame(rolar);
      };
      const rolou = () => {
        if (levada.rolou()) olhar();
      };
      /** o lugar até onde a pessoa levou o item: quando o ponteiro anda e quando a página rola com ele parado */
      const olhar = () => {
        const noMesmoPonto = levada.noMesmoPonto(ultimo);
        if (!levada.foi(ultimo) && !noMesmoPonto) return;
        const valor = noMesmoPonto ? '' : sob(ultimo);
        const l = valor ? lerLugar(valor) : null;
        lugar = l && regras.current.aceita(item, l) ? { valor, lugar: l } : null;
        setSobre(lugar?.valor ?? '');
      };
      const mover = (ev: PointerEvent) => {
        if (ev.pointerId !== e.pointerId) return;
        if (!comecou) {
          const andou = Math.hypot(ev.clientX - inicio.x, ev.clientY - inicio.y);
          if (!naAlca && andou < ANDAR_NO_MOUSE) return;
          comecar();
        }
        ev.preventDefault();
        ultimo = { x: ev.clientX, y: ev.clientY };
        fantasma!.style.transform = `translate(${ev.clientX - pega.x}px, ${ev.clientY - pega.y}px)`;
        olhar();
      };
      const fim = (soltou: boolean) => {
        if (soltou && comecou) olhar();
        // o lugar que saiu da tela no meio do arrasto não recebe
        if (lugar && !document.querySelector(`[data-solta="${CSS.escape(lugar.valor)}"]`)) lugar = null;
        window.removeEventListener('pointermove', mover);
        window.removeEventListener('pointerup', solto);
        window.removeEventListener('pointercancel', cancelado);
        window.removeEventListener('keydown', esc, true);
        window.removeEventListener('scroll', rolou, { capture: true });
        window.removeEventListener('wheel', levada.girouARoda, { capture: true });
        cancelAnimationFrame(quadro);
        const naMao = fantasma?.getBoundingClientRect();
        fantasma?.remove();
        document.body.classList.remove('arrastando');
        cancelar.current = null;
        setArrastado(null);
        setSobre('');
        if (!comecou) return;
        // o clique que o mouse solta no fim do arrastar não conta
        const engolir = (ev: MouseEvent) => ev.stopPropagation();
        window.addEventListener('click', engolir, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', engolir, { capture: true }), 0);
        if (soltou && lugar) return regras.current.soltar(item, lugar.lugar);
        if (!regras.current.recusa || !naMao) return;
        // antes de o cartão começar a voltar: daí em diante, é ele que está embaixo do ponteiro
        const embaixo = document.elementFromPoint(ultimo.x, ultimo.y);
        voltarAoLugar(origem, naMao);
        if (soltou && !levada.noMesmoPonto(ultimo)) setRecusado(regras.current.recusa(item, embaixo));
      };
      const solto = (ev: PointerEvent) => ev.pointerId === e.pointerId && fim(true);
      const cancelado = (ev: PointerEvent) => ev.pointerId === e.pointerId && fim(false);
      const esc = (ev: KeyboardEvent) => {
        if (ev.key !== 'Escape' || !comecou) return;
        ev.preventDefault();
        ev.stopPropagation();
        fim(false);
      };
      cancelar.current = () => fim(false);
      window.addEventListener('pointermove', mover, { passive: false });
      window.addEventListener('pointerup', solto);
      window.addEventListener('pointercancel', cancelado);
      window.addEventListener('keydown', esc, true);
    },
    [],
  );
  return { arrastado, sobre, iniciar, recusado };
}
