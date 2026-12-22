import type { ReactNode } from 'react';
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
  return (
    <div className="hoje-arranjo">
      <div className="hoje-pilha hoje-pilha-demandas">{demandas}</div>
      <div className="hoje-pilha hoje-pilha-chegou">{chegou}</div>
      <div className={`hoje-pilha hoje-pilha-lado${lendoOLado ? ' lendo' : ''}`}>{lado}</div>
    </div>
  );
}

/** O recolher do grupo: a escolha da pessoa (a mesma dos blocos do Hoje, #333). */
type Recolhe = { recolhido: boolean; alternar: () => void };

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
  const dentro = <div className={`hoje-grupo-corpo ${corpo === 'linhas' ? 'em-linhas' : 'em-cards'}`}>{children}</div>;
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
