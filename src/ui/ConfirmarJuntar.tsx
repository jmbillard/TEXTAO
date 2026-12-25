import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { lerPartesDoJuntar, SemSaberSeJuntou, type ArteDoCard, type PartesDoJuntar, type PedidoDoJuntar } from '../dados/armazenamento';
import { semOPrefixo } from '../modelo/alteracoes';
import {
  artesDoCard,
  artesQueFicam,
  avisoDasEntregues,
  daListaQueFicam,
  entreguesQueSaem,
  padraoDe,
  partesQueDiferem,
  recusaDoNomeNovo,
  type ArteQueFica,
  type CardComPartes,
  type Escolha,
  type Escolhas,
  type IdDaParte,
  type MudancasNasArtes,
  type Parte,
} from '../modelo/escolhasDoJuntar';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { novoId } from '../modelo/tipos';
import type { CardNaComparacao } from '../modelo/pendencias';
import { diaEHoraDoPrazo, horaCurta } from '../modelo/prazo';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { AnexosDoCard } from './AnexosDoCard';
import { ArteDaProducao, ListaDasArtes } from './ArteDaProducao';
import { ConfirmacaoNoLugar } from './ConfirmarApagar';
import { SUAVE } from './cena';
import { Icone, type NomeIcone } from './icones';
import { BolinhaDeEstado, Vazio } from './pecas';
import { PessoaNoCard } from './pecasDoCard';
import { semMovimento } from './util';
import { DURACAO_VAGA, Vagas } from './vagas';
import './confirmarJuntar.css';

/* A confirmação do Juntar (#495) com as escolhas (#608), a mesma nas Produções (o arrasto), no card aberto e nas Duplicadas:
   os dois cards lado a lado, com o "inverter", e a tabela das partes que diferem, um valor por card e, nas listas, "os dois
   juntos". O clique no valor escolhe o que fica (a regra é de src/modelo/escolhasDoJuntar.ts, a mesma do servidor). Cada valor
   aparece como no card aberto, com o ícone da parte. A lista das artes dos dois juntos se edita ali mesmo. */

/** Um card como a confirmação mostra enquanto as partes não chegam. */
export interface CardDaConfirmacao {
  /** o id da Produção */
  id: string;
  claquete: string;
  etapa: string;
  /** a frase das artes (`fraseDasArtes`) */
  artes: string;
}

/** A frase das artes de um card ("2 de 3 artes entregues"). */
export const fraseDasArtes = (entregues: number, total: number) => (total ? `${entregues} de ${total} artes entregues` : 'sem artes');

/** O card da tela (as Produções) ou o das Duplicadas como a confirmação mostra. */
export function cardDaConfirmacao(c: CardDaProducao | (CardNaComparacao & { producao: string })): CardDaConfirmacao {
  if ('codigo' in c) return { id: c.producao, claquete: c.claquete, etapa: c.etapa, artes: fraseDasArtes(c.artes.filter((a) => a.entregue).length, c.artes.length) };
  return { id: c.id, claquete: c.claquete, etapa: c.etapa, artes: fraseDasArtes(c.artes.entregues, c.artes.aProduzir ?? 0) };
}
const comoLido = (c: CardComPartes): CardDaConfirmacao => ({ id: c.id, claquete: c.apelido || c.claquete, etapa: c.etapa, artes: fraseDasArtes(c.artes.filter((a) => a.feita).length, c.artes.length) });

const ICONE_DA_PARTE: Record<IdDaParte, NomeIcone> = { nome: 'filme', atracao: 'atracao', prazo: 'calendario', descricao: 'texto', roteiro: 'folha', artes: 'arte', alteracoes: 'lapis', anexos: 'arquivo', designers: 'pessoas' };

function CardDoPar({ card, papel }: { card: CardDaConfirmacao; papel: string }) {
  return (
    <div className="juntar-card" data-par={card.id}>
      <span className="juntar-papel">{papel}</span>
      <b className="juntar-claquete">{card.claquete}</b>
      <span className="juntar-sobre">
        <BolinhaDeEstado estado={card.etapa} /> {card.artes}
      </span>
    </div>
  );
}

/** Os dois cards, o que sai e o que fica; o "inverter" troca os dois de lugar, deslizando. */
function ParQueTroca({ sai, fica, inverter }: { sai: CardDaConfirmacao; fica: CardDaConfirmacao; inverter?: () => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const antes = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    for (const el of caixa.current?.querySelectorAll<HTMLElement>('[data-par]') ?? []) {
      const agora = el.getBoundingClientRect();
      const de = antes.current.get(el.dataset.par!);
      antes.current.set(el.dataset.par!, agora);
      if (de && !semMovimento()) el.animate([{ transform: `translate(${de.left - agora.left}px, ${de.top - agora.top}px)` }, { transform: 'none' }], { duration: DURACAO_VAGA, easing: SUAVE });
    }
  }, [sai.id]);
  return (
    <div className="juntar-par" ref={caixa}>
      <CardDoPar key={sai.id} card={sai} papel="sai" />
      <span className="juntar-meio">
        <Icone nome="direita" tam={18} />
        <button type="button" className="botao-texto" title="Trocar: o outro card fica" disabled={!inverter} onClick={inverter}>
          inverter
        </button>
      </span>
      <CardDoPar key={fica.id} card={fica} papel="fica" />
    </div>
  );
}

const comoArte = ({ arte }: ArteQueFica): ArteDoCard => ({ nome: arte.nome, itens: [], feita: arte.feita, fogo: 1 });

/** A lista das artes (ou das alterações) como o card aberto mostra; com `mexer`, renomear e apagar cada uma. */
function Artes({ lista, alteracao = false, saem, mexer }: { lista: ArteQueFica[]; alteracao?: boolean; /** as entregues que saem do card ao juntar */ saem?: ReadonlySet<string>; mexer?: (id: string, novo: string | null) => void }) {
  return (
    <ListaDasArtes n={lista.length} fogo={false}>
      <Vagas itens={lista} chave={(a) => a.id}>
        {(a) => (
          <ArteDaProducao
            arte={comoArte(a)}
            n={lista.findIndex((x) => x.id === a.id) + 1}
            fogo={false}
            alteracao={alteracao}
            rotulo={alteracao ? semOPrefixo(a.arte.nome) : undefined}
            extra={saem?.has(a.id) ? <span className="juntar-arte-sai">sai</span> : undefined}
            renomear={mexer && ((novo) => mexer(a.id, novo))}
            apagar={mexer && (() => mexer(a.id, null))}
          />
        )}
      </Vagas>
    </ListaDasArtes>
  );
}

const SEM_O_PRAZO = 'Mudar o prazo do card que fica é de quem tem a permissão do prazo ou de quem criou a Produção.';
const SEMANA = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
const DIA = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
/** O roteiro pelo dia em que chegou ("o de 16/12", "a V2, de 16/12"), com a hora quando os dois são do mesmo dia. */
function nomeDoRoteiro(r: NonNullable<CardComPartes['roteiro']>, outro: CardComPartes['roteiro']) {
  const dia = r.em ? DIA.format(new Date(r.em)) : 'data desconhecida';
  const mesmo = !!outro?.em && !!r.em && outro.versao === r.versao && DIA.format(new Date(outro.em)) === dia;
  return `${r.versao > 1 ? `a V${r.versao}, de` : 'o de'} ${dia}${mesmo ? `, ${diaEHoraDoPrazo(r.em!).hora}` : ''}`;
}

/** O prazo com o dia da semana e a data ("sex, 18/12 às 15h"): os dois se comparam sem o "hoje" e o "amanhã". */
function prazoPorExtenso(prazo: string) {
  const { hora } = diaEHoraDoPrazo(prazo);
  return `${SEMANA.format(new Date(prazo)).replace('.', '')} às ${horaCurta(hora)}`;
}

/** O campo num card em texto corrido. */
const emTexto = (p: Parte, c: CardComPartes, outro: CardComPartes) => (p.id === 'nome' ? c.apelido || c.claquete : ((valorDoCampo(p, c, outro) as string | null) ?? ''));

/** O valor de um campo num card, ou null quando ele não tem. */
function valorDoCampo(p: Parte, c: CardComPartes, outro: CardComPartes): ReactNode {
  if (p.id === 'nome')
    return (
      <>
        {c.apelido || c.claquete}
        {c.apelido && <span className="juntar-original">{c.claquete}</span>}
      </>
    );
  if (p.id === 'prazo') return c.prazo && prazoPorExtenso(c.prazo);
  if (p.id === 'roteiro') return c.roteiro && nomeDoRoteiro(c.roteiro, outro.roteiro);
  return p.id === 'atracao' ? c.atracao : c.descricao.trim();
}

/** Lê as partes dos dois cards, e de novo quando pedido (a recusa do servidor pode ser de um card que mudou). */
function usePartes(um: string, outro: string, inicial?: PartesDoJuntar) {
  const [lidas, setLidas] = useState<PartesDoJuntar | null>(inicial ?? null);
  const [erro, setErro] = useState('');
  const ler = useCallback(
    () =>
      lerPartesDoJuntar(um, outro).then(
        (l) => (setLidas(l), setErro('')),
        (e: unknown) => setErro(`Não deu para ler os cards: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`),
      ),
    [um, outro],
  );
  useEffect(() => {
    if (!inicial) void ler();
  }, [ler, inicial]);
  return { lidas, erro, ler };
}

/**
 * @param sai o card que sai; `fica`, o que fica (antes do inverter)
 * @param juntar junta com as escolhas; recusado, lança: o porquê aparece aqui, e as escolhas continuam
 * @param gravando avisa quando começa e quando termina de juntar (quem mostra a janela não a fecha no meio)
 * @param partes as partes já lidas (a vitrine); sem elas, lê do servidor
 */
export function ConfirmarJuntar({ sai: um, fica: outro, juntar, cancelar, gravando, partes: inicial }: { sai: CardDaConfirmacao; fica: CardDaConfirmacao; juntar: (pedido: PedidoDoJuntar) => Promise<unknown>; cancelar: () => void; gravando?: (sim: boolean) => void; partes?: PartesDoJuntar }) {
  const { lidas, erro: erroDaLeitura, ler } = usePartes(um.id, outro.id, inicial);
  const [invertido, setInvertido] = useState(false);
  /** o card de onde vem cada parte que a pessoa escolheu (o id dele, ou 'juntar'): vale também depois do inverter */
  const [escolhidas, setEscolhidas] = useState<Partial<Record<IdDaParte, string>>>({});
  const [mudancas, setMudancas] = useState<MudancasNasArtes>({});
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState('');
  /** o nome recusado ao sair do campo pelo próprio botão de juntar: a pessoa ainda não leu o porquê */
  const nomeRecusado = useRef(false);

  const doCard = (id: string) => (lidas ? [lidas.sai, lidas.fica].find((c) => c.id === id)! : null);
  const [sai, fica] = invertido ? [doCard(outro.id), doCard(um.id)] : [doCard(um.id), doCard(outro.id)];
  const [cardQueSai, cardQueFica] = sai && fica ? [comoLido(sai), comoLido(fica)] : invertido ? [outro, um] : [um, outro];

  // sem a permissão de mudar o prazo do card que fica, o dele continua
  const semOPrazo = !!fica && !lidas?.podePrazo[fica.id];
  const partes = sai && fica ? partesQueDiferem(fica, sai) : [];
  const escolhas: Escolhas = {};
  if (sai && fica)
    for (const p of partes) {
      const de = escolhidas[p.id];
      escolhas[p.id] = p.id === 'prazo' && semOPrazo ? 'fica' : de === undefined ? padraoDe(p, fica, sai) : de === 'juntar' ? 'juntar' : de === fica.id ? 'fica' : 'sai';
    }
  const editadas = escolhas.artes === 'juntar' ? mudancas : {};
  const saem = sai && fica ? entreguesQueSaem(fica, sai, escolhas, editadas) : new Set<string>();

  const mexerNasArtes = (id: string, novo: string | null) => {
    if (!sai || !fica) return;
    const recusa = novo === null ? null : recusaDoNomeNovo(id, novo, fica, sai, mudancas);
    nomeRecusado.current = !!recusa;
    setErro(recusa ?? '');
    if (!recusa) setMudancas((m) => ({ ...m, [id]: novo }));
  };
  const confirmar = () => {
    if (!sai || !fica || indo) return;
    if (nomeRecusado.current) return void (nomeRecusado.current = false);
    setIndo(true);
    setErro('');
    gravando?.(true);
    juntar({ sai: sai.id, fica: fica.id, escolhas, artes: editadas, visto: lidas!.visto, pedido: novoId() })
      .catch(async (e: unknown) => {
        if (e instanceof SemSaberSeJuntou) return setErro(e.message);
        await ler();
        setErro(`Não juntou. ${e instanceof Error ? e.message : 'O servidor não respondeu.'}`);
      })
      .finally(() => (gravando?.(false), setIndo(false)));
  };

  /** As setas trocam a opção da linha, como em todo grupo de opções; o Espaço e o Enter escolhem a que está no foco. */
  const tecla = (ev: KeyboardEvent<HTMLElement>, escolher: () => void) => {
    if (ev.target !== ev.currentTarget || ev.shiftKey) return;
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    if (!passo && ev.key !== ' ' && ev.key !== 'Enter') return;
    ev.preventDefault();
    if (!passo) return escolher();
    const opcoes = [...ev.currentTarget.parentElement!.querySelectorAll<HTMLElement>('[role="radio"]:not([aria-disabled])')];
    const outra = opcoes[(opcoes.indexOf(ev.currentTarget) + passo + opcoes.length) % opcoes.length];
    outra.focus();
    outra.click();
  };

  /** As artes de uma coluna: a escolhida e a dos dois juntos como vão ficar; a outra, como estão no card dela. */
  const artesNaColuna = (parte: 'artes' | 'alteracoes', e: Escolha, fica: CardComPartes, sai: CardComPartes) =>
    e === 'juntar' || escolhas[parte] === e ? artesQueFicam(parte, fica, sai, { ...escolhas, [parte]: e }, e === 'juntar' ? mudancas : {}) : artesDoCard(e === 'sai' ? sai : fica, parte);

  /** O valor de uma parte num card (ou nos dois juntos), como o card aberto mostra aquela parte. */
  const valor = (p: Parte, e: Escolha, fica: CardComPartes, sai: CardComPartes): ReactNode => {
    const vazio = <span className="juntar-vazio">{p.vazio}</span>;
    const dono = e === 'sai' ? sai : fica;
    if (p.id === 'artes' || p.id === 'alteracoes') {
      const lista = artesNaColuna(p.id, e, fica, sai);
      return lista.length ? <Artes lista={lista} alteracao={p.id === 'alteracoes'} saem={e === 'juntar' || p.id !== 'artes' ? undefined : saem} mexer={e === 'juntar' && p.id === 'artes' ? mexerNasArtes : undefined} /> : vazio;
    }
    if (p.id === 'anexos') {
      const anexos = daListaQueFicam(e, fica.anexos, sai.anexos, (a) => a.id);
      return anexos.length ? <AnexosDoCard lista anexos={anexos} subindo={[]} /> : vazio;
    }
    if (p.id === 'designers') {
      const nomes = daListaQueFicam(e, fica.designers, sai.designers, nomeComparavel);
      if (!nomes.length) return vazio;
      return (
        <span className="cu-pessoas">
          {nomes.map((n) => (
            <PessoaNoCard key={n} p={{ email: '', papel: 'Designer', ...lidas!.pessoas.find((x) => nomeComparavel(x.nome) === nomeComparavel(n)), nome: n }} />
          ))}
        </span>
      );
    }
    return valorDoCampo(p, dono, dono === fica ? sai : fica) || vazio;
  };

  /** O valor para o leitor de tela: as artes com o estado de cada uma. */
  const emPalavras = (p: Parte, e: Escolha, fica: CardComPartes, sai: CardComPartes): string => {
    const dono = e === 'sai' ? sai : fica;
    const itens =
      p.id === 'artes' || p.id === 'alteracoes'
        ? artesNaColuna(p.id, e, fica, sai).map(({ id, arte }) => `${arte.nome}, ${arte.feita ? 'entregue' : 'por fazer'}${e !== 'juntar' && p.id === 'artes' && saem.has(id) ? ', sai do card' : ''}`)
        : p.id === 'anexos'
          ? daListaQueFicam(e, fica.anexos, sai.anexos, (a) => a.id).map((a) => a.nome)
          : p.id === 'designers'
            ? daListaQueFicam(e, fica.designers, sai.designers, nomeComparavel)
            : [emTexto(p, dono, dono === fica ? sai : fica)].filter(Boolean);
    return itens.join('; ') || p.vazio;
  };

  const linha = (p: Parte, fica: CardComPartes, sai: CardComPartes) => {
    const celula = (e: Escolha, coluna: string) => {
      const desligada = p.id === 'prazo' && e === 'sai' && semOPrazo;
      const escolher = () => !desligada && setEscolhidas((x) => ({ ...x, [p.id]: e === 'juntar' ? e : e === 'fica' ? fica.id : sai.id }));
      const escolhida = escolhas[p.id] === e;
      return (
        <div role="radio" tabIndex={escolhida ? 0 : -1} className="juntar-valor" data-coluna={coluna} aria-checked={escolhida} aria-disabled={desligada || undefined} aria-label={`${coluna}: ${emPalavras(p, e, fica, sai)}`} title={desligada ? SEM_O_PRAZO : undefined} onClick={escolher} onKeyDown={(ev) => tecla(ev, escolher)}>
          {valor(p, e, fica, sai)}
        </div>
      );
    };
    return (
      <div key={p.id} className="juntar-linha" data-parte={p.id} role="radiogroup" aria-label={p.nome}>
        <span className="juntar-fio" />
        <span className="juntar-parte">
          <Icone nome={ICONE_DA_PARTE[p.id]} tam={15} traco={1.8} />
          {p.nome}
        </span>
        {celula('fica', 'do que fica')}
        {celula('sai', 'do que sai')}
        {p.lista ? celula('juntar', 'os dois juntos') : <span className="juntar-sem" />}
      </div>
    );
  };

  const aviso = erro || erroDaLeitura;
  return (
    <ConfirmacaoNoLugar
      rotulo={`Juntar ${cardQueSai.claquete} a ${cardQueFica.claquete}`}
      acao={
        indo ? (
          'Juntando…'
        ) : (
          <>
            Juntar
            {!!saem.size && <span className="juntar-aviso">{avisoDasEntregues(saem.size)}</span>}
          </>
        )
      }
      noTeclado="junta"
      liberado={!!lidas && !indo}
      confirmar={confirmar}
      cancelar={() => !indo && cancelar()}
      className="confirmar-juntar"
    >
      <ParQueTroca sai={cardQueSai} fica={cardQueFica} inverter={indo ? undefined : () => setInvertido((v) => !v)} />
      <div className="juntar-rolo" inert={indo}>
        {sai && fica ? (
          !!partes.length && (
            <div className="juntar-tabela">
              <span className="juntar-cabeca" />
              <span className="juntar-cabeca">do que fica</span>
              <span className="juntar-cabeca">do que sai</span>
              <span className="juntar-cabeca">os dois juntos</span>
              {partes.map((p) => linha(p, fica, sai))}
            </div>
          )
        ) : (
          !erroDaLeitura && <Vazio pequeno>lendo os cards…</Vazio>
        )}
      </div>
      {aviso && (
        <p className="juntar-erro" role="alert">
          <BolinhaDeEstado estado="falta" /> {aviso}
        </p>
      )}
    </ConfirmacaoNoLugar>
  );
}
