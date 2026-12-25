import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { designerDoMinicard, nomeComAPraca, partesDoNome } from '../modelo/agendaNaSanfona';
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

/** Escreve o texto com um ponto de quebra depois de cada "_"; a data não se parte. */
function escrever(el: HTMLElement, cabeca: string, fim: string) {
  const [, data = '', resto = fim] = /^(\d{1,2}[/-]\d{1,2})(.*)$/s.exec(fim) ?? [];
  const pedacos = (t: string) => t.split(/(?<=_)/).flatMap((p, i) => (i ? [document.createElement('wbr'), p] : [p]));
  const semPartir = document.createElement('span');
  semPartir.style.whiteSpace = 'nowrap';
  semPartir.textContent = data;
  const doFim = document.createElement('span');
  doFim.className = 'nome-fim';
  doFim.append(semPartir, ...pedacos(resto));
  el.replaceChildren(...pedacos(cabeca), doFim);
}

/** O nome no card da Agenda, em até três linhas: quebra no espaço ou no "_" e, se ainda não couber, encurta antes da
    data (o fim do nome fica sempre à vista). O inteiro fica no title de quem o mostra. */
export function NomeNaAgenda({ nome: semPraca, praca }: { nome: string; praca: string }) {
  const nome = nomeComAPraca(semPraca, praca);
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const { cabeca, fim } = partesDoNome(nome);
    escrever(el, cabeca, fim);
    const caixa = el.closest<HTMLElement>('.prod-claquete, .card-semana-claquete');
    if (!caixa || typeof ResizeObserver === 'undefined') return;
    const cabe = () => caixa.offsetHeight < (LINHAS_DO_NOME + 0.5) * parseFloat(getComputedStyle(caixa).lineHeight);
    let largura = 0;
    const vigia = new ResizeObserver(() => {
      if (caixa.clientWidth === largura) return;
      largura = caixa.clientWidth;
      escrever(el, cabeca, fim);
      if (cabe()) return;
      let [min, max] = [0, cabeca.length - 1];
      while (min < max) {
        const meio = Math.ceil((min + max) / 2);
        escrever(el, `${cabeca.slice(0, meio).replace(/[\s_]+$/, '')}… `, fim);
        if (cabe()) min = meio;
        else max = meio - 1;
      }
      escrever(el, `${cabeca.slice(0, min).replace(/[\s_]+$/, '')}… `, fim);
    });
    vigia.observe(caixa);
    return () => vigia.disconnect();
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
