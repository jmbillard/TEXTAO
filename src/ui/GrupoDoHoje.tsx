import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { msDoToken } from './msDoToken';
import { semMovimento } from './util';
import { SUAVE } from './cena';
import { DURACAO_VAGA, MAX_ANIMADAS } from './vagas';
import { CabecaQueRecolhe, Dobra } from './ArtesQueRecolhem';
import type { NomeIcone } from './icones';
import { Conta } from './pecas';
import { TituloDaAgenda } from './topoDaAgenda';

/* O Hoje do designer em colunas (hoje-colunas, o protótipo aprovado da vista do designer, depois da linha de cabeças
   do #561): um só intervalo entre os grupos, os títulos na mesma letra e as cabeças na mesma altura, com o mesmo recuo
   por dentro. O CSS mora em hoje.css. */

/**
 * O arranjo da tela, em colunas que começam juntas e crescem só até o que têm dentro (nenhuma estica). No computador
 * (a partir de 1280 px), três: Demandas | Chegou | o lado (os Avisos). No tablet (768 a 1279 px), duas: as Demandas e,
 * na outra, o lado em cima e o Chegou embaixo. No celular, uma só: Demandas, Chegou, o lado. Sem nada no lado, ele some
 * e o intervalo junto. Nas outras vistas, a mesma ordem: em `demandas`, o trabalho da pessoa; em `chegou`, o que chega
 * para ela; no lado, os Avisos.
 */
export function ArranjoDoHoje({ demandas, chegou, lado, lendoOLado = false }: { demandas: ReactNode; chegou: ReactNode; lado: ReactNode; lendoOLado?: boolean }) {
  const arranjo = useRef<HTMLDivElement>(null);
  useColunasQueDeslizam(arranjo);
  return (
    <div className="hoje-arranjo" ref={arranjo}>
      <div className="hoje-pilha hoje-pilha-demandas">{demandas}</div>
      <div className="hoje-pilha hoje-pilha-chegou">{chegou}</div>
      <div className={`hoje-pilha hoje-pilha-lado${lendoOLado ? ' lendo' : ''}`}>{lado}</div>
    </div>
  );
}

/**
 * A troca do número de colunas (#638): quando uma coluna entra ou sai (a pilha que ficou vazia, depois que a vaga do
 * último bloco fecha), as que ficam deslizam da posição de antes até a nova, como na troca FLIP, em `--medio` e na
 * curva `--suave`. A coluna muda de largura na hora, e só a posição anda. Quem muda o arranjo é o CSS (`:empty`), depois
 * do React: as posições são lidas a cada mudança no arranjo, e o que muda com a janela (a largura do arranjo) troca
 * direto. Com o movimento reduzido, troca direto.
 */
function useColunasQueDeslizam(arranjo: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = arranjo.current;
    if (!el || typeof MutationObserver === 'undefined') return;
    const pilhas = () => [...el.children] as HTMLElement[];
    const ler = () => ({ largura: el.clientWidth, onde: pilhas().map((p) => p.getBoundingClientRect()) });
    let antes = ler();
    const conferir = () => {
      const agora = ler();
      const mesmaJanela = agora.largura === antes.largura;
      // só a troca do número de colunas desliza: o bloco que cresce numa coluna empurra os de baixo como sempre
      const colunas = (onde: DOMRect[]) => onde.filter((r) => r.width).length;
      const trocou = colunas(agora.onde) !== colunas(antes.onde);
      const de = antes.onde;
      antes = agora;
      if (!mesmaJanela || !trocou || semMovimento()) return;
      pilhas().forEach((p, i) => {
        const a = de[i];
        const b = agora.onde[i];
        // a coluna que estava escondida (ou some agora) não tem de onde deslizar
        if (!a?.width || !b.width) return;
        const dx = a.left - b.left;
        const dy = a.top - b.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        p.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: msDoToken('--medio'), easing: getComputedStyle(document.documentElement).getPropertyValue('--suave').trim() || 'ease-out' });
      });
    };
    const mo = new MutationObserver(conferir);
    mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => (antes = ler()));
    ro?.observe(el);
    return () => {
      mo.disconnect();
      ro?.disconnect();
    };
  }, [arranjo]);
}

/** O recolher do grupo: a escolha da pessoa (a mesma dos blocos do Hoje, #333). */
type Recolhe = { recolhido: boolean; alternar: () => void };

/* Mais linhas mudando de uma vez do que as `Vagas` animam (a busca do Hoje apagada, #639): o corpo vai da altura velha
   à nova numa animação só, e os blocos de baixo deslizam com ele, sem uma vaga por linha. A conta é a das `Vagas`
   (quem entrou mais quem saiu), fora o vazio. Com a animação em curso, qualquer linha que mude refaz o caminho, da
   altura em que o corpo está até a nova chegada. A primeira leitura entra direto. */
function useAlturaNaTrocaGrande(corpo: RefObject<HTMLDivElement | null>) {
  const emCurso = useRef<Animation | null>(null);
  const linhas = (el: HTMLElement) => new Set(el.querySelectorAll('.vaga-y:not(.saindo):not(:has(> .vaga-dentro > .vazio-a-mao))'));
  const el = corpo.current;
  // sem vaga nenhuma, nem a do vazio, o bloco ainda não foi lido
  const antes = el?.querySelector('.vaga-y') && !semMovimento() ? { altura: el.offsetHeight, linhas: linhas(el) } : null;
  useLayoutEffect(() => {
    const el = corpo.current;
    if (!antes || !el) return;
    const agora = linhas(el);
    const ficaram = [...agora].filter((v) => antes.linhas.has(v)).length;
    const mudaram = antes.linhas.size + agora.size - 2 * ficaram;
    const animando = !!emCurso.current && emCurso.current.playState !== 'finished';
    if (!mudaram || (!animando && mudaram <= MAX_ANIMADAS)) return;
    // solta a altura que a animação segurava, para medir a natural
    emCurso.current?.cancel();
    // a altura de chegada, com as vagas já abertas ou fechadas
    let altura = el.offsetHeight;
    for (const v of el.querySelectorAll<HTMLElement>('.vaga-y.saindo')) altura -= v.offsetHeight;
    for (const v of el.querySelectorAll<HTMLElement>('.vaga-y.entrando')) altura += v.firstElementChild!.scrollHeight - v.offsetHeight;
    emCurso.current = el.animate([{ height: `${antes.altura}px`, overflow: 'clip' }, { height: `${altura}px`, overflow: 'clip' }], { duration: DURACAO_VAGA, easing: SUAVE });
  });
}

/**
 * Um grupo do arranjo: o título com o ícone, o da Agenda (`TituloDaAgenda`), o que vem ao lado dele (`sub`: o turno da
 * Minha pauta, o dia de Amanhã) e a `Conta` (`n`, e o `rotulo` dela para o leitor de tela; sem `n`, sem Conta), e o
 * corpo. Com `recolhe`, a cabeça é a `CabecaQueRecolhe` (a setinha) e o corpo dobra na
 * `Dobra`; sem ela, a mesma cabeça sem a setinha, na mesma altura e com o mesmo fio embaixo. Todo grupo é o cartão de
 * grupo (`.cartao-do-grupo`): a cabeça dentro dele, com o título de 24/22 px e a setinha na ponta. O corpo: `linhas` (os
 * itens em linhas com o fio, começando na mesma linha vertical do título) ou `cards` (os cards inteiros, como são, a
 * `GradeDeCards`, com o primeiro começando na mesma linha vertical do título). Com `vazio` (#630, A-S1: o bloco sem nada; só junto com o `recolhe`),
 * o grupo vira uma linha só, recolhida: a cabeça com a frase do vazio no lugar da `Conta` e sem a seta, e o corpo dobrado.
 */
/** A linha do vazio (`vazio`) só existe no grupo que recolhe (#636): sem o `recolhe`, o tipo não a aceita. */
type RecolheEVazio = { recolhe: Recolhe; vazio?: string } | { recolhe?: undefined; vazio?: never };

export function GrupoDoHoje({ id, titulo, sub, n, rotulo, icone, recolhe, vazio, corpo, children }: { id: string; titulo: string; sub?: string; n?: number; rotulo?: string; icone: NomeIcone; corpo: 'linhas' | 'cards'; children: ReactNode } & RecolheEVazio) {
  const idDoTitulo = `hoje-grupo-${id}`;
  const corpoRef = useRef<HTMLDivElement>(null);
  useAlturaNaTrocaGrande(corpoRef);
  const dentro = <div ref={corpoRef} className={`hoje-grupo-corpo ${corpo === 'linhas' ? 'em-linhas' : 'em-cards'}`}>{children}</div>;
  const linha = vazio !== undefined;
  const recolhido = linha || !!recolhe?.recolhido;
  return (
    <section className="hoje-grupo cartao-do-grupo" data-bloco={id} data-recolhido={recolhido || undefined} data-vazio={linha || undefined} aria-labelledby={idDoTitulo}>
      {recolhe ? (
        <>
          <CabecaQueRecolhe id={idDoTitulo} corpo={`${idDoTitulo}-corpo`} titulo={titulo} icone={icone} sub={linha ? [sub, vazio].filter(Boolean).join(' · ') : sub} n={linha ? undefined : n} rotuloDaConta={rotulo} seta={linha ? 'nenhuma' : 'na-ponta'} recolhido={recolhido} alternar={recolhe.alternar} />
          <Dobra id={`${idDoTitulo}-corpo`} dobrada={recolhido}>
            {dentro}
          </Dobra>
        </>
      ) : (
        <>
          <header className="hoje-bloco-cabeca">
            <TituloDaAgenda id={idDoTitulo} icone={icone}>
              {titulo}
            </TituloDaAgenda>
            {sub && <span className="hoje-bloco-sub">{sub}</span>}
            {n !== undefined && <Conta n={n} rotulo={rotulo ?? `${n}`} />}
          </header>
          {dentro}
        </>
      )}
    </section>
  );
}

/** Os cards empilhados direto no fundo da tela: a lista dos cards das Produções (`prod-cards`), numa coluna só. Os
    filhos são as `Vagas` dos cards. */
export function GradeDeCards({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <ul className="prod-cards grade-de-cards" aria-label={rotulo}>
      {children}
    </ul>
  );
}
