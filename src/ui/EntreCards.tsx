import { useEffect, useState, type ReactNode } from 'react';
import { desfazerOJuntar, juntarProducao, lerDestinosDoJuntar } from '../dados/armazenamento';
import type { CardNaComparacao } from '../modelo/pendencias';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { hojeEmSaoPaulo } from '../modelo/prazo';
import { sairComCaixinha } from './apagarDoCard';
import { BuscaNaLupa } from './BuscaNaLupa';
import { ConfirmacaoNoLugar } from './ConfirmarApagar';
import { EscolhaDaProducao } from './EscolhaDaProducao';
import { Icone } from './icones';
import { JanelaDoDialogo } from './JanelaDoDialogo';
import { BolinhaDeEstado, NadaNaBusca, Vazio } from './pecas';
import './entreCards.css';

/* As ações entre dois cards (#495, ADR 0015 item 8): a confirmação e o diálogo do card aberto. Cada ação é uma linha de
   `ACOES`: o verbo, os papéis dos dois cards, a dica, o carregador dos outros cards (com ou sem o filtro da praça) e o
   que acontece em cada sistema. Hoje, só o Juntar; o Associar (#494) entra como mais uma linha. A confirmação é a
   `ConfirmacaoNoLugar` (o foco no Cancelar, o Esc cancela, só o clique ou o Shift + Enter confirmam), com os dois cards
   lado a lado. */

/** As ações entre dois cards: o Juntar (#495); o Associar (#494) entra aqui. */
export type AcaoEntreCards = 'juntar';

/** Um card como a confirmação mostra. */
export interface CardDaConfirmacao {
  claquete: string;
  etapa: string;
  /** a frase das artes (`fraseDasArtes`) */
  artes: string;
  /** o card não está no Trello (sem card, ou fora do Trello) */
  semCard?: boolean;
}

type OutrosCards = { sugeridos: CardDaProducao[]; outros: CardDaProducao[] };

interface AcaoDaTabela {
  verbo: string;
  indo: string;
  /** o começo da frase da recusa ("Não juntou") */
  recusa: string;
  /** o que o Shift + Enter faz, na dica da confirmação */
  noTeclado: string;
  titulo: string;
  /** os papéis do card que pede a ação e do outro */
  papeis: [string, string];
  dica: (c: CardDaProducao) => ReactNode;
  /** os outros cards possíveis: os da mesma chamada e os outros (no Juntar, só os da mesma praça) */
  outros: (producao: string, busca: string, sinal: AbortSignal) => Promise<OutrosCards>;
  efeitos: (um: CardDaConfirmacao, outro: CardDaConfirmacao) => [string, string][];
}

const ACOES: Record<AcaoEntreCards, AcaoDaTabela> = {
  juntar: {
    verbo: 'Juntar',
    indo: 'Juntando…',
    recusa: 'Não juntou',
    noTeclado: 'junta',
    titulo: 'Juntar a outro card',
    papeis: ['sai', 'fica'],
    dica: (c) => (
      <>
        <b className="entre-claquete">{c.claquete}</b> sai. Escolha o card que fica, do {c.praca}.
      </>
    ),
    outros: lerDestinosDoJuntar,
    efeitos: (sai, fica) => [
      ['PROMeiro', 'As artes, as alterações, os anexos e os designers passam para o card que fica, com o estado e quem fez. A Produção do card que sai é apagada e não conta duas vezes.'],
      ['Trello', [fica.semCard ? '' : 'O card que fica ganha os itens no checklist.', sai.semCard ? '' : 'O card que sai ganha um comentário com o link do outro e é arquivado.'].filter(Boolean).join(' ') || 'Nada: os dois cards não estão no Trello.'],
      ['Teable', 'Nada muda.'],
    ],
  },
};

/** A frase da caixinha do juntar: "Juntou X a Y". */
export const fraseDoJuntar = (sai: string, fica: string): ReactNode => (
  <>
    Juntou <b className={sai ? 'mono' : undefined}>{sai || 'o card'}</b> a <b className={fica ? 'mono' : undefined}>{fica || 'outro card'}</b>
  </>
);

/** Junta o card aberto `producao` (a claquete que a tela mostra) a `fica`: o card some, e a caixinha desfaz a junção. */
export const juntarOCard = (producao: string, claquete: string, fica: CardDaProducao) =>
  sairComCaixinha(producao, async () => {
    await juntarProducao(producao, fica.id);
    return { texto: fraseDoJuntar(claquete, fica.claquete), desfazer: () => desfazerOJuntar(producao) };
  });

/** A frase das artes de um card ("2 de 3 artes feitas"). */
export const fraseDasArtes = (feitas: number, total: number) => (total ? `${feitas} de ${total} artes feitas` : 'sem artes');

/** O card da tela (as Produções) ou o das Duplicadas como a confirmação mostra. */
export function cardDaConfirmacao(c: CardDaProducao | CardNaComparacao): CardDaConfirmacao {
  if (Array.isArray(c.artes)) {
    const d = c as CardNaComparacao;
    return { claquete: d.claquete, etapa: d.etapa, artes: fraseDasArtes(d.artes.filter((a) => a.entregue).length, d.artes.length), semCard: !!d.foraDoTrello };
  }
  const p = c as CardDaProducao;
  return { claquete: p.claquete, etapa: p.etapa, artes: fraseDasArtes(p.artes.entregues, p.artes.aProduzir ?? 0), semCard: p.semCard || !!p.foraDoTrello };
}

function CardDoPar({ papel, card }: { papel: string; card: CardDaConfirmacao }) {
  return (
    <div className="entre-card">
      <span className="entre-papel">{papel}</span>
      <b className="entre-claquete">{card.claquete}</b>
      <span className="entre-sobre">
        <BolinhaDeEstado estado={card.etapa} /> {card.artes}
      </span>
    </div>
  );
}

/**
 * A confirmação da ação entre `um` (o card que pede a ação) e `outro`: os dois lado a lado, com os papéis da ação, o que
 * acontece em cada sistema e os botões, na `ConfirmacaoNoLugar`.
 */
export function ConfirmarEntreCards({ acao = 'juntar', um, outro, confirmar, cancelar, indo = false }: { acao?: AcaoEntreCards; um: CardDaConfirmacao; outro: CardDaConfirmacao; confirmar: () => void; cancelar: () => void; indo?: boolean }) {
  const a = ACOES[acao];
  return (
    <ConfirmacaoNoLugar rotulo={`${a.verbo} ${um.claquete} a ${outro.claquete}`} acao={indo ? a.indo : a.verbo} noTeclado={a.noTeclado} liberado={!indo} confirmar={confirmar} cancelar={cancelar} className="entre-confirma">
      <div className="entre-par">
        <CardDoPar papel={a.papeis[0]} card={um} />
        <span className="entre-seta" aria-hidden="true">
          <Icone nome="direita" tam={18} />
        </span>
        <CardDoPar papel={a.papeis[1]} card={outro} />
      </div>
      <dl className="entre-efeitos">
        {a.efeitos(um, outro).map(([sistema, texto]) => (
          <div key={sistema}>
            <dt>{sistema}</dt>
            <dd>{texto}</dd>
          </div>
        ))}
      </dl>
    </ConfirmacaoNoLugar>
  );
}

/**
 * O diálogo do card aberto, na `JanelaDoDialogo`: escolher o outro card (os da mesma chamada e, pela busca, os outros
 * que a ação aceita) e confirmar. `fazer` grava (quem chama fecha o card); recusado, o erro fica no diálogo.
 */
export function DialogoEntreCards({ acao = 'juntar', card, fazer, fechar }: { acao?: AcaoEntreCards; card: CardDaProducao; fazer: (outro: CardDaProducao) => Promise<void>; fechar: () => void }) {
  const a = ACOES[acao];
  const [busca, setBusca] = useState('');
  const [lidos, setLidos] = useState<OutrosCards | null>(null);
  const [escolhida, setEscolhida] = useState<CardDaProducao | null>(null);
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState('');
  const hoje = hojeEmSaoPaulo();
  const { outros } = a;
  useEffect(() => {
    const sinal = new AbortController();
    const t = setTimeout(
      () =>
        outros(card.id, busca.trim(), sinal.signal).then(setLidos, (e: unknown) => {
          if (!sinal.signal.aborted) setErro(e instanceof Error ? e.message : 'O servidor não respondeu.');
        }),
      busca ? 250 : 0,
    );
    return () => (clearTimeout(t), sinal.abort());
  }, [card.id, busca, outros]);
  const ir = () => {
    if (!escolhida || indo) return;
    setIndo(true);
    setErro('');
    fazer(escolhida).catch((e: unknown) => {
      setIndo(false);
      setErro(`${a.recusa}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
    });
  };
  const sair = () => !indo && fechar();
  const lista = (cards: CardDaProducao[], rotulo: string) => <EscolhaDaProducao cards={cards} escolhida={escolhida?.id ?? null} escolher={(c) => (setEscolhida(c), setErro(''))} hoje={hoje} rotulo={rotulo} />;
  return (
    <JanelaDoDialogo titulo="titulo-entre-cards" fechar={sair} className="entre-dialogo">
      <h2 id="titulo-entre-cards">{a.titulo}</h2>
      <p className="entre-dica">{a.dica(card)}</p>
      {escolhida ? (
        <ConfirmarEntreCards acao={acao} um={cardDaConfirmacao(card)} outro={cardDaConfirmacao(escolhida)} confirmar={ir} cancelar={() => (setEscolhida(null), setErro(''))} indo={indo} />
      ) : (
        <>
          <BuscaNaLupa valor={busca} mudar={setBusca} ativa={false} focar fixa dica={`Buscar um card do ${card.praca}`} rotulo={`Buscar um card do ${card.praca}`} className="entre-busca" />
          {!lidos ? (
            <Vazio pequeno>lendo os cards…</Vazio>
          ) : !lidos.sugeridos.length && !lidos.outros.length ? (
            busca.trim() ? <NadaNaBusca termo={busca} onde={`nos cards do ${card.praca}`} /> : <Vazio pequeno>nenhum outro card do {card.praca}</Vazio>
          ) : (
            <>
              {!!lidos.sugeridos.length && (
                <section className="entre-grupo">
                  <h3>Da mesma chamada</h3>
                  {lista(lidos.sugeridos, 'Os cards da mesma chamada')}
                </section>
              )}
              {!!lidos.outros.length && (
                <section className="entre-grupo">
                  <h3>
                    {busca ? 'Achados' : 'Outros'} do {card.praca}
                  </h3>
                  {lista(lidos.outros, `Os outros cards do ${card.praca}`)}
                </section>
              )}
            </>
          )}
          <div className="entre-rodape">
            <button type="button" className="botao quebra" onClick={sair}>
              Cancelar
            </button>
          </div>
        </>
      )}
      {erro && (
        <p className="entre-erro" role="alert">
          <BolinhaDeEstado estado="falta" /> {erro}
        </p>
      )}
    </JanelaDoDialogo>
  );
}
