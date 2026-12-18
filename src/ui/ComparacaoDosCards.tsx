import { useRef, useState, type ReactNode } from 'react';
import { textoDaMistura } from '../modelo/papeis';
import { temProducao, trechoQueDifere, type CardComProducao, type CardNaComparacao } from '../modelo/pendencias';
import { Dobra } from './ArtesQueRecolhem';
import { ConfirmarApagar, umEnterPorDecisao } from './ConfirmarApagar';
import { Icone } from './icones';
import { ConfirmarJuntar, type CardNaJuntada } from './JuntarCards';
import { BolinhaDeEstado, BotaoDoTrello } from './pecas';
import { Vagas } from './vagas';
import './comparacaoDosCards.css';

/* A comparação dos cards de um caso de Duplicadas (#594): uma tabela sem borda nem raio, um card por linha, com o fio
   entre eles; a coluna em que os cards diferem vai no peso. Nenhum card vem marcado e nada diz qual sai: cada card com
   Produção tem a lixeira, que abre embaixo dele a confirmação (o `ConfirmarApagar`), e o card apagado fecha a vaga. Ao
   lado da lixeira, o Juntar (#495) abre a confirmação do `ConfirmarJuntar`, com a escolha do card que fica quando há
   mais de um; o card juntado também fecha a vaga. As
   artes aparecem uma vez: no bloco "Artes de cada card" quando mais de um card tem arte; senão, numa frase no próprio
   card. */

const ENTRADA = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const DIA = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
const quando = (iso: string | null) => (iso ? ENTRADA.format(new Date(iso)).replace(', ', ' ') : 'sem data');
const entreguesDe = (c: CardNaComparacao) => c.artes.filter((a) => a.entregue);
const naJuntada = (c: CardNaComparacao): CardNaJuntada => ({ claquete: c.claquete, etapa: c.etapa, artes: c.artes.length ? `${entreguesDe(c).length} de ${c.artes.length} artes entregues` : 'sem artes' });
type Acao = 'apagar' | 'juntar';

/** As colunas da tabela: o valor (o que se compara) e, quando não é o próprio valor, a célula. */
const COLUNAS: { nome: string; valor: (c: CardNaComparacao) => string; celula?: (c: CardNaComparacao) => ReactNode }[] = [
  { nome: 'entrou', valor: (c) => quando(c.entrada) },
  {
    nome: 'etapa',
    valor: (c) => c.etapa,
    celula: (c) => (
      <span className="cc-etapa">
        <BolinhaDeEstado estado={c.etapa} />
        {c.etapa}
      </span>
    ),
  },
  { nome: 'designer', valor: (c) => (c.designers.length ? c.designers.join(', ') : 'sem designer') },
  { nome: 'roteiro', valor: (c) => (c.roteiro ? `de ${DIA.format(new Date(c.roteiro))}` : 'sem roteiro') },
];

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
 * @param apagar apaga o card (a Produção dele); sem ele, a tabela só compara
 * @param juntar junta o card (`sai`) ao outro (`fica`), os dois com Produção; sem ele, não há o Juntar
 * @param recusa a recusa do servidor ao último apagar, embaixo da tabela (quem chama guarda: o caso pode ter saído e voltado)
 */
export function ComparacaoDosCards({ titulo, cards, apagar, juntar, recusa }: { titulo: string; cards: CardNaComparacao[]; apagar?: (card: CardComProducao, ficam: CardNaComparacao[]) => void; juntar?: (sai: CardComProducao, fica: CardComProducao) => void; recusa?: string }) {
  const [confirmando, setConfirmando] = useState<{ card: string; acao: Acao; fica?: string } | null>(null);
  const botoes = useRef(new Map<string, HTMLButtonElement>());
  const claquetes = cards.map((c) => c.claquete);
  const claquetesDiferem = new Set(claquetes).size > 1;
  const diferem = new Set(COLUNAS.filter((col) => new Set(cards.map(col.valor)).size > 1).map((col) => col.nome));
  const comBloco = cards.filter((c) => c.artes.length).length > 1;
  const nomesDasArtes = [...new Set(cards.flatMap((c) => c.artes.map((a) => a.nome)))];
  const cancelar = (card: string, acao: Acao) => {
    setConfirmando(null);
    botoes.current.get(`${acao}:${card}`)?.focus();
  };
  const guardar = (acao: Acao, card: string) => (el: HTMLButtonElement | null) => void (el ? botoes.current.set(`${acao}:${card}`, el) : botoes.current.delete(`${acao}:${card}`));
  const alternar = (acao: Acao, card: string) => setConfirmando((c) => (c?.card === card && c.acao === acao ? null : { card, acao }));

  return (
    <div className="comparacao-cards">
      {claquetesDiferem && (
        <p className="cc-aviso">
          <BolinhaDeEstado estado="falta" /> As claquetes dos cards não são iguais (a diferença está marcada). Pode ser outra versão ou outro pedido.
        </p>
      )}
      <div className="cc-tabela" role="table" aria-label={`Os cards de ${titulo}`}>
        <div className="cc-cabeca" role="row">
          <span role="columnheader">card</span>
          {COLUNAS.map(({ nome }) => (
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
            const aberta = confirmando?.card === c.card ? confirmando.acao : null;
            const destinos = ficam.filter(temProducao);
            const fica = destinos.find((x) => x.card === confirmando?.fica) ?? destinos[0];
            return (
              <div className="cc-vaga">
                <div className="cc-card" role="row">
                  <span role="cell" className="cc-nome">
                    {(claquetesDiferem || c.claquete !== titulo) && (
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
                  {COLUNAS.map(({ nome, valor, celula }) => (
                    <span key={nome} role="cell" data-rotulo={nome} data-dif={diferem.has(nome) || undefined}>
                      {celula ? celula(c) : valor(c)}
                    </span>
                  ))}
                  <span role="cell" className="cc-lixo">
                    {juntar && temProducao(c) && !!destinos.length && (
                      <button
                        type="button"
                        ref={guardar('juntar', c.card)}
                        className="botao-icone cc-juntar"
                        data-card={c.card}
                        title={`Juntar o card ${c.codigo} a outro`}
                        aria-label={`Juntar o card ${c.codigo} a outro`}
                        aria-expanded={aberta === 'juntar'}
                        onKeyDown={umEnterPorDecisao}
                        onClick={() => alternar('juntar', c.card)}
                      >
                        <Icone nome="importar" tam={16} />
                      </button>
                    )}
                    {apagar && temProducao(c) && (
                      <button
                        type="button"
                        ref={guardar('apagar', c.card)}
                        className="botao-icone cc-lixeira"
                        data-card={c.card}
                        title={`Apagar o card ${c.codigo}`}
                        aria-label={`Apagar o card ${c.codigo}`}
                        aria-expanded={aberta === 'apagar'}
                        onKeyDown={umEnterPorDecisao}
                        onClick={() => alternar('apagar', c.card)}
                      >
                        <Icone nome="lixo" tam={16} />
                      </button>
                    )}
                  </span>
                </div>
                <Dobra dobrada={!aberta}>
                  {aberta === 'juntar' && juntar && temProducao(c) && fica && (
                    <div className="cc-juntar-confirma">
                      {destinos.length > 1 && (
                        <div className="cc-fica" role="radiogroup" aria-label="O card que fica">
                          <span>Fica o card</span>
                          {destinos.map((d) => (
                            <button key={d.card} type="button" role="radio" aria-checked={d === fica} className={`botao quebra${d === fica ? ' primario' : ''}`} onClick={() => setConfirmando({ card: c.card, acao: 'juntar', fica: d.card })}>
                              {d.codigo}
                            </button>
                          ))}
                        </div>
                      )}
                      <ConfirmarJuntar sai={naJuntada(c)} fica={naJuntada(fica)} confirmar={() => (setConfirmando(null), juntar(c, fica))} cancelar={() => cancelar(c.card, 'juntar')} />
                    </div>
                  )}
                  {aberta === 'apagar' && apagar && temProducao(c) && (
                    <ConfirmarApagar
                      rotulo={`Apagar o card ${c.codigo}`}
                      visto={entregues.length === 1 ? 'Vi a arte entregue que sai' : entregues.length ? `Vi as ${entregues.length} artes entregues que saem` : undefined}
                      saem={entregues.map((a) => a.nome)}
                      apagar={() => (setConfirmando(null), apagar(c, ficam))}
                      cancelar={() => cancelar(c.card, 'apagar')}
                    >
                      Apaga o card <b>{c.codigo}</b> e a Produção dele, também no Trello. {ficam.length === 1 ? 'Fica o card' : 'Ficam os cards'} {textoDaMistura(ficam.map((x) => x.codigo))}.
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
