import type { ReactNode } from 'react';
import { CabecaQueRecolhe, Dobra } from './ArtesQueRecolhem';
import type { NomeIcone } from './icones';
import { TituloDaAgenda } from './topoDaAgenda';

/* O Hoje do designer em colunas (hoje-colunas, o protótipo aprovado da vista do designer, depois da linha de cabeças
   do #561): os grupos sem cartão, com um só intervalo entre eles, os títulos na mesma letra e as cabeças na mesma
   altura, com o mesmo recuo por dentro. O CSS mora em hoje.css. */

/**
 * O arranjo da tela, em colunas que começam juntas e crescem só até o que têm dentro (nenhuma estica). No computador
 * (a partir de 1280 px), três: Demandas | Chegou | o lado (os Avisos). No tablet (768 a 1279 px), duas: as Demandas e,
 * na outra, o lado em cima e o Chegou embaixo. No celular, uma só: Demandas, Chegou, o lado. Sem nada no lado, ele some
 * e o intervalo junto.
 */
export function ArranjoDoHoje({ demandas, chegou, lado }: { demandas: ReactNode; chegou: ReactNode; lado: ReactNode }) {
  return (
    <div className="hoje-arranjo">
      <div className="hoje-pilha hoje-pilha-demandas">{demandas}</div>
      <div className="hoje-pilha hoje-pilha-chegou">{chegou}</div>
      <div className="hoje-pilha hoje-pilha-lado">{lado}</div>
    </div>
  );
}

/** O recolher do grupo: a escolha da pessoa (a mesma dos blocos do Hoje, #333). */
type Recolhe = { recolhido: boolean; alternar: () => void };

/**
 * Um grupo do arranjo: o título com o ícone, o da Agenda (`TituloDaAgenda`), com a contagem no texto ("Chegou · 2"), e o
 * corpo. Com
 * `recolhe`, a cabeça é a `CabecaQueRecolhe` (a setinha) e o corpo dobra na `Dobra`; sem ela, o título fica na mesma
 * altura, com o mesmo fio embaixo. O corpo: `caixa` (a lista no cartão dos blocos do Hoje), `solto` (direto no fundo,
 * na largura toda: a `GradeDeCards`) ou `recuado` (o que é só para saber, no recuo da cabeça, em letra menor).
 */
export function GrupoDoHoje({ id, titulo, icone, recolhe, corpo, children }: { id: string; titulo: string; icone: NomeIcone; recolhe?: Recolhe; corpo: 'caixa' | 'solto' | 'recuado'; children: ReactNode }) {
  const idDoTitulo = `hoje-grupo-${id}`;
  const dentro = <div className={`hoje-grupo-corpo ${corpo}`}>{children}</div>;
  return (
    <section className="hoje-grupo" data-bloco={id} data-recolhido={recolhe?.recolhido || undefined} aria-labelledby={idDoTitulo}>
      {recolhe ? (
        <>
          <CabecaQueRecolhe id={idDoTitulo} corpo={`${idDoTitulo}-corpo`} titulo={titulo} icone={icone} recolhido={recolhe.recolhido} alternar={recolhe.alternar} />
          <Dobra id={`${idDoTitulo}-corpo`} dobrada={recolhe.recolhido}>
            {dentro}
          </Dobra>
        </>
      ) : (
        <>
          <TituloDaAgenda id={idDoTitulo} className="hoje-grupo-titulo" icone={icone}>
            {titulo}
          </TituloDaAgenda>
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
