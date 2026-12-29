import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { agirNaManutencao, type AcaoDaManutencao } from '../dados/pendencias';
import { podeDeixarNoTeable, type ApagarQueParou, type AvisoDaManutencao, type ForaDoTrello, type JuntarQueParou } from '../modelo/avisosDaManutencao';
import { textoDaMistura } from '../modelo/papeis';
import { diaEHoraEmSaoPaulo } from '../modelo/pauta';
import { apagarOCard } from './apagarDoCard';
import { Dobra } from './ArtesQueRecolhem';
import { ConfirmarApagar, umEnterPorDecisao } from './ConfirmarApagar';
import { Icone } from './icones';
import type { usePassoDasPendencias } from './passoDasPendencias';
import { BolinhaDeEstado, BotaoDoTrello } from './pecas';
import { SeloDaPraca } from './SeloDaPraca';
import { horaCurta } from '../modelo/prazo';
import './cartaoDaManutencao.css';

/* Um aviso da Manutenção das Pendências (#602), num cartão como os das outras listas. A casca é a mesma nos três tipos:
   o tipo (fora do Trello, apagar que parou, juntar que parou), a claquete com a praça, o código do card com o Trello, o que aconteceu, o
   "Também" que leva ao caso de Duplicadas ligado e a recusa do servidor. O miolo, com as saídas, é de cada tipo: na
   Produção fora do Trello, "Manter sem card" e "Apagar a Produção…" (só no PROMeiro), que abre embaixo a confirmação de
   sempre (a `ConfirmarApagar`), e o aviso de que a pessoa apagou hoje a duplicada deste card; no apagar que parou,
   "Tentar de novo" e, quando só o Teable falta, "Deixar no Teable"; no juntar que parou (#608), "Tentar de novo" e
   "Deixar assim".
   Com `abrir` (a Produção fora do Trello, que continua no PROMeiro), o clique no cartão, fora dos botões, abre o card
   aberto dela, o mesmo das Produções; a claquete é o botão que abre, para o teclado. */

/** As saídas da Produção fora do Trello. */
export interface AcoesDoForaDoTrello {
  manter: (a: ForaDoTrello) => void;
  apagar: (a: ForaDoTrello) => void;
}

/** As saídas do apagar que parou. */
export interface AcoesDoApagarQueParou {
  tentarDeNovo: (a: ApagarQueParou) => void;
  deixar: (a: ApagarQueParou) => void;
}

/** As saídas do juntar que parou. */
export interface AcoesDoJuntarQueParou {
  tentarDeNovo: (a: JuntarQueParou) => void;
  deixar: (a: JuntarQueParou) => void;
}

/** As saídas de cada tipo de aviso: cada uma vai ao servidor, e a recusa volta de quem chama, em `recusa`. */
export interface AcoesDoAviso {
  fora: AcoesDoForaDoTrello;
  apagar: AcoesDoApagarQueParou;
  juntar: AcoesDoJuntarQueParou;
}

const TIPOS = {
  fora: { nome: 'fora do Trello', icone: 'semCard' },
  apagar: { nome: 'apagar que parou', icone: 'lixo' },
  juntar: { nome: 'juntar que parou', icone: 'importar' },
} as const;

/** " em 14/12, às 18h40", em São Paulo. */
function quando(iso: string | null) {
  if (!iso) return '';
  const { dia, hora } = diaEHoraEmSaoPaulo(iso);
  const [, mes, d] = dia.split('-');
  return ` em ${d}/${mes}, às ${horaCurta(hora)}`;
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
  const parou = a.teable && a.trello ? 'O acervo não passou para o card que fica, e o card continua no Trello.' : a.teable ? 'A linha continua no banco de dados: ele não respondeu.' : 'O card continua no Trello: ele não respondeu.';
  return [`${a.por || 'Alguém'} apagou a Produção${quando(a.em)}.`, a.erro ? `${parou} (${a.erro})` : parou];
}

function fatosDoJuntar(a: JuntarQueParou) {
  const outro = `${a.outro.titulo || 'outro card'}${a.outro.codigo ? ` (${a.outro.codigo})` : ''}`;
  const parou = a.erro?.includes('banco de dados') ? 'O banco de dados não aceitou voltar a atração: confira o card que ficou.' : 'O Trello não aceitou voltar tudo: confira os dois cards lá.';
  return [a.desfeita ? `O juntar com ${outro} foi desfeito${quando(a.em)}. No PROMeiro, os dois cards estão como antes.` : `O juntar com ${outro} não valeu${quando(a.em)}. No PROMeiro, nada mudou.`, a.erro ? `${parou} (${a.erro})` : parou];
}

/** O miolo da Produção fora do Trello: o aviso da duplicada apagada hoje, as saídas e a confirmação do Apagar. */
function SaidasDoForaDoTrello({ aviso: a, acoes, ocupado }: { aviso: ForaDoTrello; acoes: AcoesDoForaDoTrello; ocupado: boolean }) {
  const [confirmando, setConfirmando] = useState(false);
  const abrir = useRef<HTMLButtonElement>(null);
  const cancelar = () => {
    setConfirmando(false);
    abrir.current?.focus();
  };
  return (
    <>
      {a.apagadaHoje !== null && (
        <p className="am-alerta">
          <BolinhaDeEstado estado="falta" /> Você apagou hoje a duplicada dela{a.apagadaHoje ? `, o card ${a.apagadaHoje}` : ''}. Este é o card que ficou.
        </p>
      )}
      <div className="am-acoes">
        <button type="button" className="botao primario quebra" data-foco disabled={ocupado} onClick={() => acoes.manter(a)}>
          Manter sem card
        </button>
        <button ref={abrir} type="button" className="botao quebra" disabled={ocupado} aria-expanded={confirmando} onKeyDown={umEnterPorDecisao} onClick={() => setConfirmando((c) => !c)}>
          Apagar a Produção…
        </button>
      </div>
      <Dobra dobrada={!confirmando}>
        {confirmando && (
          <ConfirmarApagar rotulo="Apagar a Produção" visto={a.tambem || a.apagadaHoje !== null ? 'Conferi nas Duplicadas qual card deve ficar' : undefined} apagar={() => (setConfirmando(false), acoes.apagar(a))} cancelar={cancelar}>
            Apaga a Produção <b>{a.titulo}</b> só no PROMeiro: a linha dela e as artes do acervo ficam no banco de dados. {a.como === 'movido' ? 'O card continua no outro quadro.' : 'O card já saiu do Trello.'}
            {a.apagadaHoje !== null ? ' Sem ela, não sobra nenhuma Produção desta claquete.' : ''}
          </ConfirmarApagar>
        )}
      </Dobra>
    </>
  );
}

/** O miolo do apagar que parou: as saídas. */
function SaidasDoApagarQueParou({ aviso: a, acoes, ocupado }: { aviso: ApagarQueParou; acoes: AcoesDoApagarQueParou; ocupado: boolean }) {
  return (
    <div className="am-acoes">
      <button type="button" className="botao primario quebra" data-foco disabled={ocupado} onClick={() => acoes.tentarDeNovo(a)}>
        {ocupado ? 'Tentando…' : 'Tentar de novo'}
      </button>
      {podeDeixarNoTeable(a) && (
        <button type="button" className="botao quebra" disabled={ocupado} onClick={() => acoes.deixar(a)}>
          Deixar no banco
        </button>
      )}
    </div>
  );
}

/** O miolo do juntar que parou: as saídas. */
function SaidasDoJuntarQueParou({ aviso: a, acoes, ocupado }: { aviso: JuntarQueParou; acoes: AcoesDoJuntarQueParou; ocupado: boolean }) {
  return (
    <div className="am-acoes">
      <button type="button" className="botao primario quebra" data-foco disabled={ocupado} onClick={() => acoes.tentarDeNovo(a)}>
        {ocupado ? 'Tentando…' : 'Tentar de novo'}
      </button>
      <button type="button" className="botao quebra" disabled={ocupado} onClick={() => acoes.deixar(a)}>
        Deixar assim
      </button>
    </div>
  );
}

export function CartaoDaManutencao({ aviso: a, acoes, verOCaso, ocupado = false, recusa, abrir }: { aviso: AvisoDaManutencao; acoes: AcoesDoAviso; /** o "ver" do Também; sem ele, o caso não está mais na lista */ verOCaso?: () => void; ocupado?: boolean; recusa?: string; /** abre o card aberto da Produção, crescendo do cartão */ abrir?: (origem: HTMLElement) => void }) {
  const tipo = TIPOS[a.tipo];
  const fatos = a.tipo === 'fora' ? fatosDaSaida(a) : a.tipo === 'juntar' ? fatosDoJuntar(a) : fatosDoApagar(a);
  const titulo = (
    <>
      <b>{a.titulo}</b> {a.praca && <SeloDaPraca praca={a.praca} />}
    </>
  );
  // o clique no cartão abre o card; nos botões, nos links e na confirmação (o grupo), faz só o que já fazia
  const clique = abrir && ((e: MouseEvent<HTMLDivElement>) => {
    const alvo = e.target as Element;
    if (!e.currentTarget.contains(alvo) || alvo.closest('a, input, textarea, label, [role="dialog"], [role="group"], button:not([data-abre])')) return;
    abrir(e.currentTarget);
  });
  return (
    <div className={`pd-linha am-aviso${abrir ? ' abre' : ''}`} data-linha={a.id} aria-busy={ocupado || undefined} onClick={clique}>
      <div className="am-cabeca">
        <span className="am-tipo">
          <Icone nome={tipo.icone} tam={15} /> {tipo.nome}
        </span>
        <h3 className="am-titulo">
          {abrir ? (
            <button type="button" className="am-abrir" data-abre title="Abrir o card">
              {titulo}
            </button>
          ) : (
            titulo
          )}
        </h3>
        {a.codigo && (
          <span className="am-card">
            <span className="am-codigo">{a.codigo}</span>
            <BotaoDoTrello href={a.url ?? undefined} pequeno fora={!a.url} />
          </span>
        )}
      </div>
      <ul className="am-fatos">
        {fatos.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      {a.tambem && verOCaso && (
        <p className="am-tambem">
          <Icone nome="elo" tam={13} />
          <span>
            Também: duplicada com {oCard(a.tambem.codigos)}{' '}
            <button type="button" className="botao-texto" onClick={verOCaso}>
              ver
            </button>
          </span>
        </p>
      )}
      {a.tipo === 'fora' ? <SaidasDoForaDoTrello aviso={a} acoes={acoes.fora} ocupado={ocupado} /> : a.tipo === 'juntar' ? <SaidasDoJuntarQueParou aviso={a} acoes={acoes.juntar} ocupado={ocupado} /> : <SaidasDoApagarQueParou aviso={a} acoes={acoes.apagar} ocupado={ocupado} />}
      {recusa && (
        <p className="am-alerta" role="alert">
          <BolinhaDeEstado estado="falta" /> {recusa}
        </p>
      )}
    </div>
  );
}

/**
 * A orquestração da aba Manutenção na tela das Pendências: cada saída é um passo (`usePassoDasPendencias`), com a
 * caixinha do Desfazer no "Manter sem card" e no "Deixar no Teable"; o Apagar é o da lixeira (a caixinha de 60 s). Depois
 * que o aviso sai, `focarDepois` passa o foco adiante.
 * @returns a linha de cada aviso
 */
export function useManutencao({ passo, casos, focarDepois, verOCaso, abrir }: {
  passo: ReturnType<typeof usePassoDasPendencias>;
  /** os casos de Duplicadas que o servidor mandou: o "ver" só vai a eles */
  casos: ReadonlySet<string>;
  focarDepois: (aviso: string) => void;
  verOCaso: (caso: string) => void;
  /** abre o card aberto da Produção fora do Trello (a do apagar que parou pode já não existir) */
  abrir?: (aviso: AvisoDaManutencao, origem: HTMLElement) => void;
}) {
  const agir = (a: AvisoDaManutencao, acao: AcaoDaManutencao, frase?: ReactNode) => void passo.dar({ item: a.id, pedir: () => agirNaManutencao(acao, a.producao), frase, depois: () => focarDepois(a.id) });

  const apagar = async (a: ForaDoTrello) => {
    passo.semRecusa(a.id);
    try {
      await apagarOCard(a.producao, () => <>Apagou a Produção <b>{a.titulo}</b>.</>, { fica: null, lista: 'manutencao' });
      focarDepois(a.id);
    } catch (e) {
      passo.recusou(a.id, e);
    }
  };

  const acoes: AcoesDoAviso = {
    fora: {
      manter: (a) => agir(a, 'manter-sem-card', <><b>{a.titulo}</b> fica sem card.</>),
      apagar: (a) => void apagar(a),
    },
    apagar: {
      tentarDeNovo: (a) => agir(a, 'tentar-de-novo'),
      deixar: (a) => agir(a, 'deixar-no-teable', <>A linha de <b>{a.titulo}</b> fica no banco de dados.</>),
    },
    juntar: {
      tentarDeNovo: (a) => agir(a, 'voltar-o-trello'),
      deixar: (a) => agir(a, 'deixar-o-trello', <>O Trello de <b>{a.titulo}</b> fica como está.</>),
    },
  };

  return function linha(a: AvisoDaManutencao) {
    const caso = a.tambem?.caso;
    return <CartaoDaManutencao aviso={a} acoes={acoes} ocupado={passo.ocupados.has(a.id)} recusa={passo.recusas[a.id]} verOCaso={caso && casos.has(caso) ? () => verOCaso(caso) : undefined} abrir={abrir && a.tipo !== 'apagar' ? (el) => abrir(a, el) : undefined} />;
  };
}
