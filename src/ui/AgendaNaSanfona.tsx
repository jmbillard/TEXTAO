import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { designerDoMinicard, nomeQueCabe, partesDoNome, type NomeEmPartes } from '../modelo/agendaNaSanfona';
import { comAPraca } from '../modelo/pracas';
import type { CardDaSemana } from './fila';
import { RetratoDaPauta } from './pecasDaPauta';
import { Vagas } from './vagas';
import './agendaNaSanfona.css';

/* O dia da Agenda da fila na sanfona da semana (#379, a mesma peça da Pauta, `SanfonaDaSemana`; #455, na forma em
   colunas: cada dia do seletor com a sua coluna logo abaixo). O dia: os minicards empilhados na coluna, um embaixo do
   outro (no celular, o dia escolhido, um por linha); o minicard: a claquete (que quebra na largura da coluna, sem
   reticências, com o grifo da prioridade), o designer e a bolinha da etapa. O "Designers do dia" não entra na Agenda:
   o designer fica no minicard. */

const LINHAS_DO_NOME = 3;

/** Escreve o texto com um ponto de quebra depois de cada "_"; a data não se parte. O encurtado não se hifeniza: a conta
    das linhas dele (`linhasDoTexto`) não prevê o hífen. */
function escrever(el: HTMLElement, { antes, data, depois, fim }: NomeEmPartes, encurtado = false) {
  el.style.hyphens = encurtado ? 'manual' : '';
  const pedacos = (t: string) => t.split(/(?<=_)/).flatMap((p, i) => (i ? [document.createElement('wbr'), p] : [p]));
  const semPartir = document.createElement('span');
  semPartir.style.whiteSpace = 'nowrap';
  semPartir.textContent = data;
  const daData = document.createElement('span');
  daData.className = 'nome-fim';
  daData.append(semPartir, ...pedacos(depois + fim));
  el.replaceChildren(...pedacos(antes), daData);
}

/** Um nome à vista: onde ele se escreve, a caixa que mede as linhas e para que medida (`chave`) ele já foi ajustado. */
interface NomeAVista {
  el: HTMLElement;
  caixa: HTMLElement;
  partes: NomeEmPartes;
  chave: string;
  encurtado: boolean;
}
const aVista = new Map<Element, NomeAVista>();
/** O nome como coube em cada medida, para não medir de novo (null: cabe inteiro). */
const comoCouberam = new Map<string, NomeEmPartes | null>();
const MAXIMO_NA_MEMORIA = 5000;

let regua: CanvasRenderingContext2D | null = null;
/** Mede um texto na letra da caixa sem passar pelo layout da página. */
function medidor(letra: CSSStyleDeclaration): (texto: string) => number {
  regua ??= document.createElement('canvas').getContext('2d')!;
  const fonte = `${letra.fontWeight} ${letra.fontSize} ${letra.fontFamily}`;
  const entreLetras = parseFloat(letra.letterSpacing) || 0;
  return (texto) => {
    regua!.font = fonte;
    return regua!.measureText(texto).width + entreLetras * texto.length;
  };
}

/** Encurta os nomes que passam de três linhas. Todos juntos: todas as leituras e depois todas as escritas, para o
    navegador não refazer o layout a cada card. */
function ajustar(nomes: NomeAVista[]) {
  const mudaram = nomes.flatMap((n) => {
    const letra = getComputedStyle(n.caixa);
    // o código e o selo, depois do nome, ocupam as mesmas três linhas
    const soltos = [...n.caixa.querySelectorAll<HTMLElement>('.sufixo-versoes, .selo-da-versao')];
    const largura = n.caixa.clientWidth - parseFloat(letra.paddingLeft) - parseFloat(letra.paddingRight);
    const chave = [largura, letra.lineHeight, ...Object.values(n.partes), ...soltos.map((s) => s.textContent)].join('|');
    if (chave === n.chave) return [];
    n.chave = chave;
    return [{ n, letra, largura, soltos }];
  });
  // o inteiro primeiro: só ele diz se cabe (a hifenização conta)
  const semMemoria = mudaram.filter(({ n }) => !comoCouberam.has(n.chave));
  for (const { n } of semMemoria) if (n.encurtado) escrever(n.el, n.partes);
  if (comoCouberam.size > MAXIMO_NA_MEMORIA) comoCouberam.clear();
  for (const { n, letra, largura, soltos } of semMemoria) {
    const cabe = n.caixa.offsetHeight < (LINHAS_DO_NOME + 0.5) * parseFloat(letra.lineHeight);
    const medir = medidor(letra);
    const espaco = medir(' ');
    comoCouberam.set(n.chave, cabe ? null : nomeQueCabe(n.partes, LINHAS_DO_NOME, largura, medir, soltos.map((s) => s.offsetWidth + espaco)));
  }
  for (const { n } of mudaram) {
    const curto = comoCouberam.get(n.chave) ?? null;
    if (curto || n.encurtado) escrever(n.el, curto ?? n.partes, !!curto);
    n.encurtado = !!curto;
  }
}

let vigia: ResizeObserver | null = null;
/** Um observador só para todos os nomes: ele entrega juntas as caixas que mudaram, com o layout já feito. */
function observar(n: NomeAVista) {
  if (!vigia) {
    vigia = new ResizeObserver((mudaram) => ajustar(mudaram.flatMap((m) => aVista.get(m.target) ?? [])));
    // a fonte que chega depois muda a largura das letras
    document.fonts?.addEventListener('loadingdone', () => {
      comoCouberam.clear();
      for (const x of aVista.values()) x.chave = '';
      ajustar([...aVista.values()]);
    });
  }
  aVista.set(n.caixa, n);
  vigia.observe(n.caixa);
  return () => {
    aVista.delete(n.caixa);
    vigia!.unobserve(n.caixa);
  };
}

/** O nome no card da Agenda, em até três linhas: quebra no espaço ou no "_" e, se ainda não couber, encurta o texto em
    volta da data (a data, a praça e o código ficam sempre à vista). O inteiro fica no title de quem o mostra. */
export function NomeNaAgenda({ nome: semPraca, praca }: { nome: string; praca: string }) {
  const nome = comAPraca(semPraca, praca);
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const partes = partesDoNome(nome);
    escrever(el, partes);
    const caixa = el.closest<HTMLElement>('.prod-claquete, .card-semana-claquete');
    if (!caixa || typeof ResizeObserver === 'undefined') return;
    return observar({ el, caixa, partes, chave: '', encurtado: false });
  }, [nome]);
  return <span ref={ref} />;
}

/** O designer no minicard: o retrato da Pauta (18 px) com as iniciais e, no card de 280 px ou mais, o primeiro nome. */
export function DesignerNoMinicard({ designers }: { designers: readonly string[] | undefined }) {
  const d = designerDoMinicard(designers);
  if (!d) return null;
  return (
    <span className="minicard-designer" title={`Designer: ${d.todos}`}>
      <RetratoDaPauta nome={d.nome} />
      <b className="minicard-designer-nome">{d.primeiro}</b>
    </span>
  );
}

/** Quem desenha o card da Agenda: o `CardNoTrello`. */
export type CardDaAgenda = (c: CardDaSemana) => ReactNode;

/** O dia: os minicards empilhados na coluna. Vazio, a caixa fica sem texto, e só o leitor de tela ouve que não há
    card. */
export function DiaAbertoDaAgenda({ cards, card, deslizam, chave }: { cards: readonly CardDaSemana[]; card: CardDaAgenda; deslizam: ReadonlySet<string>; chave: string }) {
  return (
    <ul className="agenda-dia-aberto" data-grade="">
      <Vagas key={chave} como="li" itens={[...cards]} chave={(c) => c.r.id} deslizam={deslizam}>
        {(c) => card(c)}
      </Vagas>
      {!cards.length && <li className="agenda-dia-leitor">nenhum card</li>}
    </ul>
  );
}
