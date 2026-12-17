import { useState } from 'react';
import { trechoQueDifere, type CardDoCaso } from '../modelo/pendencias';
import { Dobra } from './ArtesQueRecolhem';
import { ConfirmarApagar } from './ConfirmarApagar';
import { Icone } from './icones';
import { BolinhaDeEstado, BotaoDoTrello } from './pecas';
import { Vagas } from './vagas';
import './comparacaoDosCards.css';

/* A comparação dos cards de um caso de Duplicadas (#594): uma tabela sem borda nem raio, um card por linha, com o fio
   entre eles; a coluna em que os cards diferem vai no peso. Nenhum card vem marcado e nada diz qual sai: cada card tem
   a lixeira, que abre embaixo dele a confirmação (o `ConfirmarApagar`), e o card apagado fecha a vaga. As artes aparecem
   uma vez: no bloco "Artes de cada card" quando mais de um card tem arte; senão, numa frase no próprio card. */

const ENTRADA = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const DIA = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
const quando = (iso: string | null) => (iso ? ENTRADA.format(new Date(iso)).replace(', ', ' ') : 'sem data');
const roteiroDe = (c: CardDoCaso) => (c.roteiro ? `de ${DIA.format(new Date(c.roteiro))}` : 'sem roteiro');
const designersDe = (c: CardDoCaso) => (c.designers.length ? c.designers.join(', ') : 'sem designer');
const entreguesDe = (c: CardDoCaso) => c.artes.filter((a) => a.entregue);
const emLista = (nomes: string[]) => (nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`);

/** A claquete do card com o trecho que difere dos outros cards marcado. */
function ClaqueteMarcada({ claquete, todas }: { claquete: string; todas: string[] }) {
  const t = trechoQueDifere(claquete, todas);
  if (!t) return <>{claquete}</>;
  return (
    <>
      {t.antes}
      {t.meio ? <mark className="cc-dif">{t.meio}</mark> : <span className="cc-dif-vazia" title="Aqui o outro card tem um trecho a mais" />}
      {t.depois}
    </>
  );
}

/**
 * @param titulo o título do caso: a claquete do card só aparece quando difere dele ou dos outros cards
 * @param apagar apaga o card (a Produção dele); sem ele, a tabela só compara. A recusa (a promessa rejeitada) aparece embaixo da tabela.
 */
export function ComparacaoDosCards({ titulo, cards, apagar }: { titulo: string; cards: CardDoCaso[]; apagar?: (card: CardDoCaso, ficam: CardDoCaso[]) => Promise<void> }) {
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [recusa, setRecusa] = useState('');
  const claquetes = cards.map((c) => c.claquete);
  const difere = (f: (c: CardDoCaso) => string) => new Set(cards.map(f)).size > 1;
  const comBloco = cards.filter((c) => c.artes.length).length > 1;
  const nomesDasArtes = [...new Set(cards.flatMap((c) => c.artes.map((a) => a.nome)))];
  const pedirApagar = (c: CardDoCaso, ficam: CardDoCaso[]) => {
    if (!apagar) return;
    setConfirmando(null);
    setRecusa('');
    apagar(c, ficam).catch((e: unknown) => setRecusa(e instanceof Error ? e.message : 'O servidor não apagou o card.'));
  };
  const colunas: [string, (c: CardDoCaso) => string][] = [
    ['entrou', (c) => quando(c.entrada)],
    ['etapa', (c) => c.etapa],
    ['designer', designersDe],
    ['roteiro', roteiroDe],
  ];

  return (
    <div className="comparacao-cards">
      {difere((c) => c.claquete) && (
        <p className="cc-aviso">
          <BolinhaDeEstado estado="falta" /> As claquetes dos cards não são iguais (a diferença está marcada). Pode ser outra versão ou outro pedido.
        </p>
      )}
      <div className="cc-tabela" role="table" aria-label={`Os cards de ${titulo}`}>
        <div className="cc-cabeca" role="row">
          <span role="columnheader">card</span>
          {colunas.map(([nome]) => (
            <span key={nome} role="columnheader">
              {nome}
            </span>
          ))}
          <span />
        </div>
        <Vagas itens={cards} chave={(c) => c.card}>
          {(c) => {
            const ficam = cards.filter((x) => x !== c);
            const entregues = entreguesDe(c);
            const aberta = confirmando === c.card;
            return (
              <div className="cc-vaga">
                <div className="cc-card" role="row">
                  <span role="cell" className="cc-nome">
                    {(difere((x) => x.claquete) || c.claquete !== titulo) && (
                      <b>
                        <ClaqueteMarcada claquete={c.claquete} todas={claquetes} />
                      </b>
                    )}
                    <span className="cc-codigo-e-trello">
                      <span className="cc-codigo">{c.codigo}</span>
                      <BotaoDoTrello href={c.url} pequeno />
                    </span>
                    {!c.artes.length ? <span className="cc-frase">sem artes</span> : !comBloco && <span className="cc-frase">{entregues.length} de {c.artes.length} artes entregues</span>}
                  </span>
                  {colunas.map(([nome, valor]) => (
                    <span key={nome} role="cell" data-rotulo={nome} data-dif={difere(valor) || undefined}>
                      {nome === 'etapa' ? (
                        <span className="cc-etapa">
                          <BolinhaDeEstado estado={c.etapa} />
                          {c.etapa}
                        </span>
                      ) : (
                        valor(c)
                      )}
                    </span>
                  ))}
                  <span role="cell" className="cc-lixo">
                    {apagar && c.producao && (
                      <button type="button" className="botao-icone cc-lixeira" title={`Apagar o card ${c.codigo}`} aria-label={`Apagar o card ${c.codigo}`} aria-expanded={aberta} onClick={() => (setRecusa(''), setConfirmando(aberta ? null : c.card))}>
                        <Icone nome="lixo" tam={16} />
                      </button>
                    )}
                  </span>
                </div>
                <Dobra dobrada={!aberta}>
                  {aberta && (
                    <ConfirmarApagar
                      rotulo={`Apagar o card ${c.codigo}`}
                      visto={entregues.length === 1 ? 'Vi a arte entregue que sai' : entregues.length ? `Vi as ${entregues.length} artes entregues que saem` : undefined}
                      risco={
                        entregues.length > 0 ? (
                          <ul className="cc-saem">
                            {entregues.map((a) => (
                              <li key={a.nome}>{a.nome}</li>
                            ))}
                          </ul>
                        ) : undefined
                      }
                      apagar={() => pedirApagar(c, ficam)}
                      cancelar={() => setConfirmando(null)}
                    >
                      Apaga o card <b>{c.codigo}</b> e a Produção dele, também no Trello. {ficam.length === 1 ? 'Fica o card' : 'Ficam os cards'} {emLista(ficam.map((x) => x.codigo))}.
                    </ConfirmarApagar>
                  )}
                </Dobra>
              </div>
            );
          }}
        </Vagas>
      </div>
      {recusa && (
        <p className="cc-aviso" role="alert">
          <BolinhaDeEstado estado="falta" /> {recusa}
        </p>
      )}
      {comBloco && (
        <div className="cc-artes-bloco">
          <p className="cc-artes-titulo">Artes de cada card</p>
          <div className="cc-artes" style={{ gridTemplateColumns: `minmax(0, 1.3fr) repeat(${cards.length}, minmax(0, 1fr))` }}>
            <span className="cc-artes-cabeca" />
            {cards.map((c) => (
              <span key={c.card} className="cc-artes-cabeca cc-codigo">
                {c.codigo}
              </span>
            ))}
            {nomesDasArtes.flatMap((nome) => [
              <span key={nome} className="cc-arte-nome">
                {nome}
              </span>,
              ...cards.map((c) => {
                const arte = c.artes.find((a) => a.nome === nome);
                return (
                  <span key={`${nome}-${c.card}`} className="cc-arte-estado">
                    {arte ? (
                      <>
                        <BolinhaDeEstado estado={arte.entregue ? 'entregue' : 'entrada'} /> {arte.entregue ? 'entregue' : 'por fazer'}
                      </>
                    ) : (
                      <span className="cc-nao-tem">não tem</span>
                    )}
                  </span>
                );
              }),
            ])}
          </div>
        </div>
      )}
    </div>
  );
}
