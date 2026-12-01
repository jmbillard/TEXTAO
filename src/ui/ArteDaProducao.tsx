import type { ReactNode } from 'react';
import type { ArteDoCard, MarcaDaArteMudada } from '../dados/armazenamento';
import { Riscado } from './Riscado';
import { EtiquetaDeNovo } from './ConversaDoCard';
import { textoDaMarca } from '../modelo/arteNoTexto';
import { Fogo, FogoComTroca } from './fogo';
import { Icone } from './icones';
import { BolinhaDeEstado } from './pecas';
import './producoes.css';

/* Uma arte da Produção, como a janela do After (#160, #174): a bolinha laranja numerada, a feita riscada (o risco se
   escreve na hora, `desde`), o fogo da complexidade e, para quem muda, apagar. A mesma peça no card aberto de Produções
   e na ficha da claquete da Pauta (o mock-up: as artes da claquete), lá só para ler: sem `marcar`, `subirFogo` e
   `apagar`, nada é clicável. Sem `fogo` (o card aberto universal para quem não é da arte, #233), sem o fogo. A alteração
   (#234): `alteracao` (a bolinha da falta), o `rotulo` sem o prefixo e o balão da nota no `extra`. Vai dentro
   da `ol.artes.so-lista.pa-artes`. Com `chip` (#269), a pílula dos blocos do Hoje: a bolinha numerada e o nome, lado a lado
   com as outras (sem o fogo nem o apagar, que ficam no card aberto). A IA (#301) anda com o fogo: o brilho de cada arte,
   desligado por enquanto (o estado parado do botão de ícone, sem clique e sem guardar nada). #340: a arte que mudou no
   Trello (ou no card) e reescreveu o roteiro leva a etiqueta "mudou no Trello" (a `EtiquetaDeNovo`, com quem, quando e
   o nome de antes na dica) até alguém abrir o roteiro: `arte.mudou`, ou `mudou` (a revisão, que guarda as que viu). */

const NIVEL = { 1: 'BAIXA', 2: 'MÉDIA', 3: 'ALTA' } as const;

export function ArteDaProducao({ arte: a, n, desde, fogo = true, rotulo, extra, aviso, alteracao = false, chip = false, mudou, marcar, subirFogo, apagar }: { arte: ArteDoCard; n: number; desde?: number; fogo?: boolean; chip?: boolean; rotulo?: string; extra?: ReactNode; /** #343: o aviso embaixo do nome ("pontuação sobrando") */ aviso?: string; alteracao?: boolean; /** #340: a marca da arte que mudou no Trello (a revisão, que guarda as que viu) */ mudou?: MarcaDaArteMudada; marcar?: () => void; subirFogo?: () => void; apagar?: () => void }) {
  const nome = rotulo ?? a.nome;
  const marca = mudou ?? a.mudou;
  const texto = marca ? textoDaMarca(marca) : null;
  return (
    <li className={`pa-arte${a.feita ? ' marcada existe' : ''}${marca ? ' mudou' : ''}${alteracao ? ' alteracao' : ''}${chip ? ' chip' : ''}`} data-arte={a.nome}>
      <button type="button" className="arte-linha" disabled={!marcar} title={marcar ? (a.feita ? 'Feita · clique para voltar a fazer' : 'Clique: feita') : a.feita ? 'Feita' : undefined} aria-pressed={a.feita} onClick={marcar}>
        <span className="b" data-marca={a.feita ? 'existe' : 'produzir'}>
          <span className="num">{n || ''}</span>
          <Icone nome="certo" tam={11} traco={2.8} />
        </span>
        <span className="txt">
          <b>
            {a.feita ? (
              <Riscado semente={n} desde={desde}>
                {nome}
              </Riscado>
            ) : (
              nome
            )}
          </b>
          {texto && <EtiquetaDeNovo texto={chip ? 'mudou' : texto.rotulo} titulo={texto.dica} className="pa-arte-mudou" />}
          {aviso && !chip && <AvisoNaArte texto={aviso} />}
        </span>
      </button>
      {extra}
      {fogo && !chip && (
      <button type="button" className="cx" disabled={!subirFogo} aria-label={`Complexidade ${NIVEL[a.fogo]}`} title={`Complexidade: ${NIVEL[a.fogo]}`} onClick={subirFogo}>
        <FogoComTroca n={a.fogo} />
      </button>
      )}
      {fogo && !chip && (
        <button type="button" className="pa-ia" disabled aria-label="uso de IA" title="uso de IA">
          <Icone nome="brilho" tam={15} traco={1.7} />
        </button>
      )}
      {apagar && !chip && (
        <button type="button" className="tirar-arte" aria-label={`Apagar ${nome}`} title="Apagar a arte" onClick={apagar}>
          <Icone nome="lixo" tam={15} traco={1.7} />
        </button>
      )}
    </li>
  );
}

/**
 * O aviso de uma arte na lista (#343): a `BolinhaDeEstado` da falta e o que pede atenção ("pontuação sobrando"), embaixo
 * do nome, no texto (sem faixa). A mesma peça na lista da revisão e nas artes do card na revisão.
 */
export function AvisoNaArte({ texto }: { texto: string }) {
  return (
    <span className="aviso-na-arte">
      <BolinhaDeEstado estado="falta" />
      {texto}
    </span>
  );
}

/**
 * A lista das artes (#301): a `ol` das artes e das alterações do card aberto, da revisão e do Pedido avulso, com a linha
 * dos títulos das colunas em cima ("arte", "complexidade" e "IA"), no estilo dos rótulos das seções. Os títulos só vêm
 * para quem tem as colunas (o fogo e a IA, quem é da arte) e com ao menos um item. Sem espaço (a coluna estreita), o
 * título das colunas vira só o ícone, com o nome no `title`.
 * @param n quantos itens a lista tem agora
 * @param apagar a lista tem o apagar em cada linha (a coluna dele fica vazia no título)
 * @param primeira o título da primeira coluna ("arte"; "alteração" nas alterações)
 */
export function ListaDasArtes({ n, fogo, apagar = false, primeira = 'arte', className = '', children }: { n: number; fogo: boolean; apagar?: boolean; primeira?: string; className?: string; children: ReactNode }) {
  return (
    <>
      {fogo && n > 0 && <TitulosDasArtes apagar={apagar} primeira={primeira} />}
      <ol className={`artes so-lista pa-artes cu-artes${fogo ? '' : ' sem-fogo'}${className ? ` ${className}` : ''}`}>{children}</ol>
    </>
  );
}

function TitulosDasArtes({ apagar, primeira }: { apagar: boolean; primeira: string }) {
  return (
    <div className="pa-titulos" aria-hidden="true">
      <div className="pa-titulos-linha">
        <span className="pa-titulo pa-titulo-arte">{primeira}</span>
        <span className="pa-titulo pa-titulo-cx" title="complexidade">
          <span className="pa-titulo-texto">complexidade</span>
          <span className="pa-titulo-icone">
            <Fogo n={2} escala={0.6} />
          </span>
        </span>
        <span className="pa-titulo pa-titulo-ia" title="uso de IA">
          <span className="pa-titulo-texto">IA</span>
          <span className="pa-titulo-icone">
            <Icone nome="brilho" tam={13} traco={1.7} />
          </span>
        </span>
        {apagar && <span className="pa-titulo-vaga" aria-hidden="true" />}
      </div>
    </div>
  );
}
