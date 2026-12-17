import { useRef, useState, type ReactNode } from 'react';
import { podeDeixarNoTeable, type ApagarQueParou, type AvisoDaManutencao, type ForaDoTrello } from '../modelo/avisosDaManutencao';
import { textoDaMistura } from '../modelo/papeis';
import { horaEmSaoPaulo } from '../modelo/pauta';
import { Dobra } from './ArtesQueRecolhem';
import { ConfirmarApagar, umEnterPorDecisao } from './ConfirmarApagar';
import { Icone } from './icones';
import { BolinhaDeEstado, BotaoDoTrello } from './pecas';
import { SeloDaPraca } from './SeloDaPraca';
import './cartaoDaManutencao.css';

/* Um aviso da Manutenção das Pendências (#602), num cartão como os das outras listas: o tipo (fora do Trello, apagar que
   parou), a claquete com a praça, o código do card com o Trello, o que aconteceu e as saídas. Na Produção fora do
   Trello, "Manter sem card" e "Apagar a Produção…", que abre embaixo a confirmação de sempre (a `ConfirmarApagar`); no
   apagar que parou, "Tentar de novo" e, quando só o Teable falta, "Deixar no Teable". O "Também" leva ao caso de
   Duplicadas ligado; quando a pessoa apagou hoje a duplicada deste card, o aviso diz e a confirmação pede a conferência. */

/** As saídas do aviso: cada uma devolve quando o servidor responde (a recusa vem de quem chama, em `recusa`). */
export interface AcoesDoAviso {
  manter: () => void;
  apagar: () => void;
  tentarDeNovo: () => void;
  deixar: () => void;
  /** o "ver" do Também; sem ele, o caso não está mais na lista */
  verOCaso?: () => void;
}

const TIPOS = {
  fora: { nome: 'fora do Trello', icone: 'semCard' },
  apagar: { nome: 'apagar que parou', icone: 'lixo' },
} as const;

/** "14/12, às 18:40", em São Paulo. */
function quando(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const [, mes, dia] = d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).split('-');
  return ` em ${dia}/${mes}, às ${horaEmSaoPaulo(d)}`;
}
const oCard = (codigos: readonly string[]) => (codigos.length === 1 ? `o card ${codigos[0]}` : `os cards ${textoDaMistura([...codigos])}`);

function fatosDaSaida(a: ForaDoTrello) {
  const doCard = a.codigo ? `O card ${a.codigo}` : 'O card';
  return [
    a.como === 'movido' ? `${doCard} foi movido para outro quadro${quando(a.em)}.` : `${doCard} foi apagado no Trello${quando(a.em)}.`,
    a.artes.total ? `A Produção continua no PROMeiro, com ${a.artes.entregues} de ${a.artes.total} artes entregues.` : 'A Produção continua no PROMeiro, sem artes.',
  ];
}

function fatosDoApagar(a: ApagarQueParou) {
  const parou = a.teable && a.trello ? 'O acervo não passou para o card que fica, e o card continua no Trello.' : a.teable ? 'A linha continua no Teable: ele não respondeu.' : 'O card continua no Trello: ele não respondeu.';
  return [`${a.por || 'Alguém'} apagou a Produção${quando(a.em)}.`, a.erro ? `${parou} (${a.erro})` : parou];
}

export function CartaoDaManutencao({ aviso: a, acoes, ocupado = false, soOlhar = false, recusa }: { aviso: AvisoDaManutencao; acoes: AcoesDoAviso; ocupado?: boolean; soOlhar?: boolean; recusa?: string }) {
  const [confirmando, setConfirmando] = useState(false);
  const abrir = useRef<HTMLButtonElement>(null);
  const tipo = TIPOS[a.tipo];
  const fatos = a.tipo === 'fora' ? fatosDaSaida(a) : fatosDoApagar(a);
  const apagadaHoje = a.tipo === 'fora' ? a.apagadaHoje : null;
  const cancelar = () => {
    setConfirmando(false);
    abrir.current?.focus();
  };
  let saidas: ReactNode;
  if (a.tipo === 'fora')
    saidas = (
      <>
        <button type="button" className="botao primario quebra" data-foco disabled={ocupado} onClick={acoes.manter}>
          Manter sem card
        </button>
        {!soOlhar && (
          <button ref={abrir} type="button" className="botao quebra" disabled={ocupado} aria-expanded={confirmando} onKeyDown={umEnterPorDecisao} onClick={() => setConfirmando((c) => !c)}>
            Apagar a Produção…
          </button>
        )}
      </>
    );
  else
    saidas = (
      <>
        <button type="button" className="botao primario quebra" data-foco disabled={ocupado} onClick={acoes.tentarDeNovo}>
          {ocupado ? 'Tentando…' : 'Tentar de novo'}
        </button>
        {podeDeixarNoTeable(a) && (
          <button type="button" className="botao quebra" disabled={ocupado} onClick={acoes.deixar}>
            Deixar no Teable
          </button>
        )}
      </>
    );

  return (
    <div className="pd-linha am-aviso" data-linha={a.id} aria-busy={ocupado || undefined}>
      <div className="am-cabeca">
        <span className="am-tipo">
          <Icone nome={tipo.icone} tam={15} /> {tipo.nome}
        </span>
        <h3 className="am-titulo">
          <b>{a.titulo}</b> {a.praca && <SeloDaPraca praca={a.praca} />}
        </h3>
        {a.codigo && (
          <span className="am-card">
            <span className="am-codigo">{a.codigo}</span>
            <BotaoDoTrello href={a.tipo === 'fora' ? (a.url ?? undefined) : undefined} pequeno fora={a.tipo === 'fora' ? !a.url : true} />
          </span>
        )}
      </div>
      <ul className="am-fatos">
        {fatos.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      {a.tambem && acoes.verOCaso && (
        <p className="am-tambem">
          <Icone nome="elo" tam={13} />
          <span>
            Também: duplicada com {oCard(a.tambem.codigos)}{' '}
            <button type="button" className="botao-texto" onClick={acoes.verOCaso}>
              ver
            </button>
          </span>
        </p>
      )}
      {apagadaHoje !== null && (
        <p className="am-alerta">
          <BolinhaDeEstado estado="falta" /> Você apagou hoje a duplicada dela{apagadaHoje ? `, o card ${apagadaHoje}` : ''}. Este é o card que ficou.
        </p>
      )}
      <div className="am-acoes">{saidas}</div>
      {a.tipo === 'fora' && (
        <Dobra dobrada={!confirmando}>
          {confirmando && (
            <ConfirmarApagar rotulo="Apagar a Produção" visto={a.tambem || apagadaHoje !== null ? 'Conferi nas Duplicadas qual card deve ficar' : undefined} apagar={() => (setConfirmando(false), acoes.apagar())} cancelar={cancelar}>
              Apaga a Produção <b>{a.titulo}</b> no PROMeiro e a linha dela no Teable. {a.como === 'movido' ? 'O card continua no outro quadro.' : 'O card já saiu do Trello.'}
              {apagadaHoje !== null ? ' Sem ela, não sobra nenhuma Produção desta claquete.' : ''}
            </ConfirmarApagar>
          )}
        </Dobra>
      )}
      {recusa && (
        <p className="am-alerta" role="alert">
          <BolinhaDeEstado estado="falta" /> {recusa}
        </p>
      )}
    </div>
  );
}
