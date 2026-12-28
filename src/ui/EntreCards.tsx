import { useEffect, useRef, useState, type ReactNode } from 'react';
import { desfazerOJuntar, juntarProducao, lerDestinosDoJuntar, type PedidoDoJuntar } from '../dados/armazenamento';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { hojeEmSaoPaulo } from '../modelo/prazo';
import { pracaComDe } from '../modelo/pracas';
import { sairComCaixinha } from './apagarDoCard';
import { BuscaNaLupa } from './BuscaNaLupa';
import { cardDaConfirmacao, ConfirmarJuntar } from './ConfirmarJuntar';
import { EscolhaDaProducao } from './EscolhaDaProducao';
import { JanelaDoDialogo } from './JanelaDoDialogo';
import { BolinhaDeEstado, NadaNaBusca, Vazio } from './pecas';
import './entreCards.css';

/* As ações entre dois cards (#495, ADR 0015 item 8), na `JanelaDoDialogo`: a janela que confirma o juntar de dois cards já
   escolhidos (o arrasto das Produções, #608) e o diálogo do card aberto, que antes escolhe o outro card. Cada ação é uma
   linha de `ACOES`: o título, a dica e o carregador dos outros cards. Hoje, só o Juntar; o Associar (#494) entra como mais
   uma linha. */

/** As ações entre dois cards: o Juntar (#495); o Associar (#494) entra aqui. */
export type AcaoEntreCards = 'juntar';

type OutrosCards = { sugeridos: CardDaProducao[]; outros: CardDaProducao[] };

interface AcaoDaTabela {
  titulo: string;
  dica: (c: CardDaProducao) => ReactNode;
  /** os outros cards possíveis: os da mesma chamada e os outros (no Juntar, só os da mesma praça) */
  outros: (producao: string, busca: string, sinal: AbortSignal) => Promise<OutrosCards>;
}

const ACOES: Record<AcaoEntreCards, AcaoDaTabela> = {
  juntar: {
    titulo: 'Juntar a outro card',
    dica: (c) => (
      <>
        <b className="entre-claquete">{c.claquete}</b> sai. Escolha o card que fica, {pracaComDe(c.praca)}.
      </>
    ),
    outros: lerDestinosDoJuntar,
  },
};

/** A frase da caixinha do juntar: "Juntou X a Y". */
export const fraseDoJuntar = (sai: string, fica: string): ReactNode => (
  <>
    Juntou <b className={sai ? 'mono' : undefined}>{sai || 'o card'}</b> a <b className={fica ? 'mono' : undefined}>{fica || 'outro card'}</b>
  </>
);

/** Junta os dois cards pelo pedido da confirmação; feito, o que sai some da tela, e a caixinha desfaz a junção. Os nomes
    são os que a tela mostra. */
export async function juntarOsCards(pedido: PedidoDoJuntar, cards: readonly Pick<CardDaProducao, 'id' | 'claquete'>[]) {
  await juntarProducao(pedido);
  const nome = (id: string) => cards.find((c) => c.id === id)?.claquete ?? '';
  await sairComCaixinha(pedido.sai, async () => ({ texto: fraseDoJuntar(nome(pedido.sai), nome(pedido.fica)), desfazer: () => desfazerOJuntar(pedido.sai) }));
}

const TITULO_DA_CONFIRMACAO = 'Juntar dois cards';
const LARGURA_DA_CONFIRMACAO = 880;

/** A janela do Juntar de dois cards já escolhidos: `sai` entra em `fica` (a confirmação tem o inverter). */
export function JanelaDoJuntar({ sai, fica, fechar }: { sai: CardDaProducao; fica: CardDaProducao; fechar: () => void }) {
  const gravando = useRef(false);
  return (
    <JanelaDoDialogo idDoTitulo="titulo-entre-cards" titulo={TITULO_DA_CONFIRMACAO} largura={LARGURA_DA_CONFIRMACAO} cabeNaTela fechar={() => !gravando.current && fechar()} className="entre-dialogo">
      <ConfirmarJuntar sai={cardDaConfirmacao(sai)} fica={cardDaConfirmacao(fica)} juntar={(pedido) => juntarOsCards(pedido, [sai, fica]).then(fechar)} cancelar={fechar} gravando={(sim) => (gravando.current = sim)} />
    </JanelaDoDialogo>
  );
}

/**
 * O diálogo do card aberto: escolher o outro card (os da mesma chamada e, pela busca, os outros que a ação aceita) e, na
 * mesma janela, confirmar. `juntou`: os dois são um card só (quem chama fecha o card).
 */
export function DialogoEntreCards({ acao = 'juntar', card, juntou, fechar }: { acao?: AcaoEntreCards; card: CardDaProducao; juntou: () => void; fechar: () => void }) {
  const a = ACOES[acao];
  const [busca, setBusca] = useState('');
  const [lidos, setLidos] = useState<OutrosCards | null>(null);
  const [escolhida, setEscolhida] = useState<CardDaProducao | null>(null);
  const gravando = useRef(false);
  const [erro, setErro] = useState('');
  const hoje = hojeEmSaoPaulo();
  const { outros } = a;
  const daPraca = pracaComDe(card.praca);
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
  const sair = () => !gravando.current && fechar();
  const lista = (cards: CardDaProducao[], rotulo: string) => <EscolhaDaProducao cards={cards} escolhida={escolhida?.id ?? null} escolher={(c) => (setEscolhida(c), setErro(''))} hoje={hoje} rotulo={rotulo} />;
  return (
    <JanelaDoDialogo idDoTitulo="titulo-entre-cards" titulo={escolhida ? TITULO_DA_CONFIRMACAO : a.titulo} largura={escolhida ? LARGURA_DA_CONFIRMACAO : undefined} cabeNaTela={!!escolhida} fechar={sair} className="entre-dialogo">
      {escolhida ? (
        <ConfirmarJuntar sai={cardDaConfirmacao(card)} fica={cardDaConfirmacao(escolhida)} juntar={(pedido) => juntarOsCards(pedido, [card, escolhida]).then(juntou)} cancelar={() => setEscolhida(null)} gravando={(sim) => (gravando.current = sim)} />
      ) : (
        <>
          <p className="entre-dica">{a.dica(card)}</p>
          <BuscaNaLupa valor={busca} mudar={setBusca} ativa={false} focar fixa dica={`Buscar um card ${daPraca}`} rotulo={`Buscar um card ${daPraca}`} className="entre-busca" />
          {!lidos ? (
            <Vazio pequeno>lendo os cards…</Vazio>
          ) : !lidos.sugeridos.length && !lidos.outros.length ? (
            busca.trim() ? <NadaNaBusca termo={busca} onde={`nos cards ${daPraca}`} /> : <Vazio pequeno>nenhum outro card {daPraca}</Vazio>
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
                    {busca ? 'Achados' : 'Outros'} {daPraca}
                  </h3>
                  {lista(lidos.outros, `Os outros cards ${daPraca}`)}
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
