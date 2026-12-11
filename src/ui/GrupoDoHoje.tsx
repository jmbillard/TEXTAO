import type { ReactNode } from 'react';
import { CabecaQueRecolhe, Dobra } from './ArtesQueRecolhem';
import { Icone, type NomeIcone } from './icones';

/* A linha de cabeças do Hoje (#561, o protótipo aprovado da vista do designer): os grupos sem cartão numa grade comum,
   com um só intervalo entre eles, os títulos na mesma letra e as cabeças na mesma altura, com o mesmo recuo por dentro.
   O CSS mora em hoje.css. */

/**
 * O arranjo da tela: a pilha principal (o Chegou e as Demandas) e, à direita, a do lado (os Avisos e a Fila), com o
 * mesmo intervalo entre os grupos e entre as pilhas. Abaixo de 900 px, uma coluna só, na ordem do DOM; sem nada no lado,
 * a principal toma a largura toda.
 */
export function ArranjoDoHoje({ principal, lado }: { principal: ReactNode; lado: ReactNode }) {
  return (
    <div className="hoje-arranjo">
      <div className="hoje-pilha">{principal}</div>
      <div className="hoje-pilha hoje-pilha-lado">{lado}</div>
    </div>
  );
}

/** O recolher do grupo: a escolha da pessoa (a mesma dos blocos do Hoje, #333). */
type Recolhe = { recolhido: boolean; alternar: () => void };

/**
 * Um grupo do arranjo: o título na letra dos títulos da tela, com a contagem no texto ("Chegou · 2"), e o corpo. Com
 * `recolhe`, a cabeça é a `CabecaQueRecolhe` (a setinha) e o corpo dobra na `Dobra`; sem ela, o título fica na mesma
 * altura, com o mesmo fio embaixo. O corpo: `caixa` (a lista no cartão dos blocos do Hoje), `solto` (direto no fundo,
 * na largura toda: a `GradeDeCards`) ou `recuado` (o que é só para saber, no recuo da cabeça, em letra menor).
 */
export function GrupoDoHoje({ id, titulo, recolhe, corpo, children }: { id: string; titulo: string; recolhe?: Recolhe; corpo: 'caixa' | 'solto' | 'recuado'; children: ReactNode }) {
  const idDoTitulo = `hoje-grupo-${id}`;
  const dentro = <div className={`hoje-grupo-corpo ${corpo}`}>{children}</div>;
  return (
    <section className="hoje-grupo" data-bloco={id} data-recolhido={recolhe?.recolhido || undefined} aria-labelledby={idDoTitulo}>
      {recolhe ? (
        <>
          <CabecaQueRecolhe id={idDoTitulo} corpo={`${idDoTitulo}-corpo`} titulo={titulo} recolhido={recolhe.recolhido} alternar={recolhe.alternar} />
          <Dobra id={`${idDoTitulo}-corpo`} dobrada={recolhe.recolhido}>
            {dentro}
          </Dobra>
        </>
      ) : (
        <>
          <h2 id={idDoTitulo} className="hoje-grupo-titulo">
            {titulo}
          </h2>
          {dentro}
        </>
      )}
    </section>
  );
}

/** Os cards em grade, direto no fundo da tela: a grade das Produções (`prod-cards`), com a largura mínima do card. Os
    filhos são as `Vagas` dos cards. */
export function GradeDeCards({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <ul className="prod-cards grade-de-cards" aria-label={rotulo}>
      {children}
    </ul>
  );
}

/** Uma linha do que é só para saber: o ícone, o texto e, à direita, o texto-botão que leva a outra tela. */
export function LinhaParaSaber({ icone, acao, children }: { icone: NomeIcone; acao?: { rotulo: string; fazer: () => void }; children: ReactNode }) {
  return (
    <div className="linha-para-saber">
      <Icone nome={icone} tam={16} traco={1.8} />
      <span className="linha-para-saber-texto">{children}</span>
      {acao && (
        <button type="button" className="botao-texto" onClick={acao.fazer}>
          {acao.rotulo}
        </button>
      )}
    </div>
  );
}
