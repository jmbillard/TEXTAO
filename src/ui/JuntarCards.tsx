import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { lerDestinosDoJuntar } from '../dados/armazenamento';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { hojeEmSaoPaulo } from '../modelo/prazo';
import { umEnterPorDecisao } from './ConfirmarApagar';
import { EscolhaDaProducao } from './EscolhaDaProducao';
import { Icone } from './icones';
import { BolinhaDeEstado, Vazio } from './pecas';
import './juntarCards.css';

/* Juntar cards (#495, ADR 0015 item 8): a peça da ação entre dois cards da mesma praça. A ação é uma opção (`acao`):
   hoje só o Juntar; o Associar (#494) entra ao lado, com as frases dele. A confirmação mostra os dois cards lado a lado
   e o que acontece em cada sistema, no padrão do Apagar das Duplicadas (abre no lugar; o foco no Cancelar; o Esc
   cancela). O diálogo do card aberto soma a escolha do destino: primeiro os sugeridos, e a busca acha qualquer card da
   praça. */

/** As ações entre dois cards: o Juntar (#495); o Associar (#494) entra aqui. */
export type AcaoEntreCards = 'juntar';

/** Um card como a confirmação mostra. */
export interface CardNaJuntada {
  claquete: string;
  etapa: string;
  /** a frase das artes ("2 de 3 artes feitas") */
  artes: string;
  /** o card não está no Trello */
  semCard?: boolean;
}

const ACOES: Record<AcaoEntreCards, { verbo: string; indo: string; efeitos: (sai: CardNaJuntada, fica: CardNaJuntada) => [string, string][] }> = {
  juntar: {
    verbo: 'Juntar',
    indo: 'Juntando…',
    efeitos: (sai, fica) => [
      ['PROMeiro', 'As artes, as alterações, os anexos e os designers passam para o card que fica, com o estado e quem fez. A Produção do card que sai é apagada e não conta duas vezes.'],
      ['Trello', [fica.semCard ? '' : 'O card que fica ganha os itens no checklist.', sai.semCard ? '' : 'O card que sai ganha um comentário com o link do outro e é arquivado.'].filter(Boolean).join(' ') || 'Nada: os dois cards não estão no Trello.'],
      ['Teable', 'Nada muda.'],
    ],
  },
};

/** A frase das artes de um card da tela. */
export const artesDoCard = (c: CardDaProducao) => (c.artes.aProduzir ? `${c.artes.entregues} de ${c.artes.aProduzir} artes feitas` : 'sem artes');
/** O card da tela como a confirmação mostra. */
export const naJuntada = (c: CardDaProducao): CardNaJuntada => ({ claquete: c.claquete, etapa: c.etapa, artes: artesDoCard(c), semCard: c.semCard });

function CardDoPar({ papel, card }: { papel: string; card: CardNaJuntada }) {
  return (
    <div className="juntar-card">
      <span className="juntar-papel">{papel}</span>
      <b className="juntar-claquete">{card.claquete}</b>
      <span className="juntar-sobre">
        <BolinhaDeEstado estado={card.etapa} /> {card.artes}
      </span>
    </div>
  );
}

/**
 * A confirmação da ação entre `sai` e `fica`: os dois cards lado a lado, o que acontece em cada sistema e os botões. O
 * foco abre no Cancelar; o Esc cancela.
 */
export function ConfirmarJuntar({ acao = 'juntar', sai, fica, confirmar, cancelar, indo = false }: { acao?: AcaoEntreCards; sai: CardNaJuntada; fica: CardNaJuntada; confirmar: () => void; cancelar: () => void; indo?: boolean }) {
  const a = ACOES[acao];
  const voltar = useRef<HTMLButtonElement>(null);
  useEffect(() => voltar.current?.focus({ preventScroll: true }), []);
  const tecla = (e: KeyboardEvent) => {
    umEnterPorDecisao(e);
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    cancelar();
  };
  return (
    <div className="juntar-confirma" role="group" aria-label={`${a.verbo} ${sai.claquete} a ${fica.claquete}`} onKeyDown={tecla}>
      <div className="juntar-par">
        <CardDoPar papel="sai" card={sai} />
        <span className="juntar-seta" aria-hidden="true">
          <Icone nome="direita" tam={18} />
        </span>
        <CardDoPar papel="fica" card={fica} />
      </div>
      <dl className="juntar-efeitos">
        {a.efeitos(sai, fica).map(([sistema, texto]) => (
          <div key={sistema}>
            <dt>{sistema}</dt>
            <dd>{texto}</dd>
          </div>
        ))}
      </dl>
      <div className="juntar-acoes">
        <button ref={voltar} type="button" className="botao quebra" disabled={indo} onClick={cancelar}>
          Cancelar
        </button>
        <button type="button" className="botao quebra primario juntar-sim" disabled={indo} onClick={confirmar}>
          {indo ? a.indo : a.verbo}
        </button>
      </div>
    </div>
  );
}

/**
 * O diálogo do card aberto: escolher o card de destino (os sugeridos e, pela busca, qualquer card da praça) e confirmar.
 * `juntar` grava (quem chama fecha o card); recusado, o erro fica no diálogo.
 */
export function DialogoDeJuntar({ acao = 'juntar', sai, juntar, fechar }: { acao?: AcaoEntreCards; sai: CardDaProducao; juntar: (fica: CardDaProducao) => Promise<void>; fechar: () => void }) {
  const [busca, setBusca] = useState('');
  const [lidos, setLidos] = useState<{ sugeridos: CardDaProducao[]; outros: CardDaProducao[] } | null>(null);
  const [escolhida, setEscolhida] = useState<CardDaProducao | null>(null);
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState('');
  const campo = useRef<HTMLInputElement>(null);
  const hoje = hojeEmSaoPaulo();
  useEffect(() => campo.current?.focus(), []);
  useEffect(() => {
    const sinal = new AbortController();
    const t = setTimeout(
      () =>
        lerDestinosDoJuntar(sai.id, busca.trim(), sinal.signal).then(setLidos, (e: unknown) => {
          if (!sinal.signal.aborted) setErro(e instanceof Error ? e.message : 'O servidor não respondeu.');
        }),
      busca ? 250 : 0,
    );
    return () => (clearTimeout(t), sinal.abort());
  }, [sai.id, busca]);
  const ir = () => {
    if (!escolhida || indo) return;
    setIndo(true);
    setErro('');
    juntar(escolhida).catch((e: unknown) => {
      setIndo(false);
      setErro(`Não juntou: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
    });
  };
  const sair = () => !indo && fechar();
  const lista = (cards: CardDaProducao[], rotulo: string) => <EscolhaDaProducao cards={cards} escolhida={escolhida?.id ?? null} escolher={(c) => (setEscolhida(c), setErro(''))} hoje={hoje} rotulo={rotulo} />;
  return (
    <div className="juntar-veu" onMouseDown={(e) => e.target === e.currentTarget && sair()} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), sair())}>
      <div className="juntar-dialogo" role="dialog" aria-modal="true" aria-labelledby="titulo-juntar">
        <h2 id="titulo-juntar">{ACOES[acao].verbo} a outro card</h2>
        <p className="juntar-dica">
          <b className="juntar-claquete">{sai.claquete}</b> sai. Escolha o card que fica, do {sai.praca}.
        </p>
        {escolhida ? (
          <ConfirmarJuntar acao={acao} sai={naJuntada(sai)} fica={naJuntada(escolhida)} confirmar={ir} cancelar={() => (setEscolhida(null), setErro(''))} indo={indo} />
        ) : (
          <>
            <label className="juntar-busca">
              <Icone nome="lupa" tam={16} />
              <input ref={campo} type="search" value={busca} placeholder="buscar um card da praça" aria-label="Buscar um card da praça" onChange={(e) => setBusca(e.target.value)} />
            </label>
            {!lidos ? (
              <Vazio pequeno>lendo os cards…</Vazio>
            ) : !lidos.sugeridos.length && !lidos.outros.length ? (
              <Vazio pequeno>{busca ? 'nenhum card da praça com essa busca' : 'nenhum outro card da praça'}</Vazio>
            ) : (
              <>
                {!!lidos.sugeridos.length && (
                  <section className="juntar-grupo">
                    <h3>Da mesma chamada</h3>
                    {lista(lidos.sugeridos, 'Os cards da mesma chamada')}
                  </section>
                )}
                {!!lidos.outros.length && (
                  <section className="juntar-grupo">
                    <h3>{busca ? 'Achados na praça' : 'Outros da praça'}</h3>
                    {lista(lidos.outros, 'Os outros cards da praça')}
                  </section>
                )}
              </>
            )}
            <div className="juntar-acoes">
              <button type="button" className="botao quebra" onClick={sair}>
                Cancelar
              </button>
            </div>
          </>
        )}
        {erro && (
          <p className="juntar-erro" role="alert">
            <BolinhaDeEstado estado="falta" /> {erro}
          </p>
        )}
      </div>
    </div>
  );
}
