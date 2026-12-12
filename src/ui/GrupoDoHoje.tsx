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
 * Um grupo do arranjo: o título com o ícone, o da Agenda (`TituloDaAgenda`), com a `Conta` ao lado (`n`, e o `rotulo`
 * dela para o leitor de tela), e o corpo. Com `recolhe`, a cabeça é a `CabecaQueRecolhe` (a setinha) e o corpo dobra na
 * `Dobra`; sem ela, a mesma cabeça sem a setinha, na mesma altura e com o mesmo fio embaixo. O corpo: `cartao` (o grupo
 * é o cartão de grupo, `.cartao-do-grupo`: a cabeça dentro dele, com a setinha na ponta, e os itens em linhas com o
 * fio, começando na mesma linha vertical do título) ou `solto` (direto no fundo, na largura toda: a `GradeDeCards`).
 */
export function GrupoDoHoje({ id, titulo, n, rotulo, icone, recolhe, corpo, children }: { id: string; titulo: string; n: number; rotulo: string; icone: NomeIcone; recolhe?: Recolhe; corpo: 'cartao' | 'solto'; children: ReactNode }) {
  const idDoTitulo = `hoje-grupo-${id}`;
  const cartao = corpo === 'cartao';
  // `em-linhas`, e não `cartao`: a `.cartao` é a superfície do card no app todo
  const dentro = <div className={`hoje-grupo-corpo ${cartao ? 'em-linhas' : corpo}`}>{children}</div>;
  return (
    <section className={cartao ? 'hoje-grupo cartao-do-grupo' : 'hoje-grupo'} data-bloco={id} data-recolhido={recolhe?.recolhido || undefined} aria-labelledby={idDoTitulo}>
      {recolhe ? (
        <>
          <CabecaQueRecolhe id={idDoTitulo} corpo={`${idDoTitulo}-corpo`} titulo={titulo} icone={icone} n={n} rotuloDaConta={rotulo} seta={cartao ? 'na-ponta' : 'antes'} recolhido={recolhe.recolhido} alternar={recolhe.alternar} />
          <Dobra id={`${idDoTitulo}-corpo`} dobrada={recolhe.recolhido}>
            {dentro}
          </Dobra>
        </>
      ) : (
        <>
          <header className="hoje-bloco-cabeca">
            <TituloDaAgenda id={idDoTitulo} icone={icone}>
              {titulo}
            </TituloDaAgenda>
            <Conta n={n} rotulo={rotulo} />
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
