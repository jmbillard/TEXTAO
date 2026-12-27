import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { armazenamento, lerCardSemProducao, lerProducaoAberta, roteiroDa, type CardSemProducao, type ProducaoAberta as Lida } from '../dados/armazenamento';
import { datasDoResumo, papelNoPlural, pessoaPeloNome, quemRevisou, type PapelNoResumo } from '../modelo/cardResumido';
import { separarPessoas } from '../modelo/pessoas';
import { artesDoEnvio, exportar } from '../modelo/exportar';
import { hojeEmSaoPaulo } from '../modelo/prazo';
import { CardAberto, FecharOCardAberto } from './CardAberto';
import { EtiquetaDaCampanha } from './EtiquetaDaCampanha';
import { Icone } from './icones';
import { SeloDaPraca } from './SeloDaPraca';
import { BolinhaDeEstado, BotaoDoTrello, BotaoQueSeExpande, Vazio } from './pecas';
import { ComPosterDoFilme, PessoaNoCard, TituloDoCard } from './pecasDoCard';
import { ConteudoDaProducao, Secao } from './ProducaoAberta';
import { ArteDaProducao, ListaDasArtes } from './ArteDaProducao';
import { CaminhosDoCard } from './CaminhosDaArte';
import { caminhosVazios } from '../modelo/caminhosDoCard';
import { LinhaDoTempoDoCard } from './LinhaDoTempo';
import { SemEventos } from './LinhaDoTempoDoCard';
import type { CardDaSemana, EtapaDoCard } from './fila';
import './cardUniversal.css';
import './cardResumido.css';

/* O card resumido da Agenda da fila (#241, a alternativa C do protótipo aprovado): o card aberto universal (#233)
   reduzido ao resumo, com as mesmas peças. Em cima, o estado com a bolinha; o título é a claquete, grifada quando tem
   prioridade (#247: nenhum texto de prioridade), o clique dá o apelido, como no universal, e logo depois vem a rubrica
   de quem revisou ("rev. você" quando foi a própria pessoa); numa linha, a praça, quando entrou e quando foi entregue (o que não saiu não diz
   "entregue": com prazo, o prazo e quanto falta). As pessoas em três seções, uma por papel, no plural só com mais de
   uma: o Redator leva também o roteiro, com o dia e o "Ver o roteiro". No pé, o ícone de expandir (a
   `BotaoQueSeExpande`, sempre à vista), que alarga o card no lugar até o card completo, e o botão do Trello. O card
   completo é o universal da Produção; sem Produção, o universal com o que houver: as artes do roteiro, as pessoas, os
   caminhos pela atração e a linha do tempo do card no Trello. */

/** A largura do card resumido no computador (o protótipo); o completo é a do universal. */
const LARGURA_DO_RESUMO = 600;
const LARGURA_DO_COMPLETO = 1180;
const SECAO: Record<PapelNoResumo, string> = { redator: 'redatores', editor: 'editores', designer: 'designers' };

const ETAPA_ESCRITA: Record<NonNullable<EtapaDoCard> | 'entrada', string> = { entrada: 'entrada', produzindo: 'produzindo', aprovacao: 'em aprovação', entregue: 'entregue', caiu: 'caiu' };

interface Props {
  c: CardDaSemana;
  /** o card da agenda clicado: o painel cresce dele e volta para ele */
  origem: HTMLElement | null;
  /** o id do título (o nome do diálogo) */
  titulo: string;
  fechar: () => void;
  /** a claquete como a agenda mostra (o apelido, sem o código das versões) e o sufixo das versões */
  nome: ReactNode;
  /** a claquete original (o apelido volta a ela) e o apelido de agora */
  claquete: string;
  apelido: string;
  /** a letra e a versão do roteiro, só o que não é o início ("B V2"; nada na A V1) */
  marca: string;
  podeApelidar: boolean;
  /** cada pedido do lápis e do menu do card (a partir de 1) abre o título no campo do apelido */
  pedidoDoLapis: number;
  /** o e-mail de quem olha (o "rev. você") */
  eu: string;
  abrirRoteiro: () => void;
  /** a correção da resposta da liberação (#166), quando o roteiro substituiu outro */
  liberacao?: ReactNode;
  /** o que só o card do tour tem ("só de exemplo") */
  extra?: ReactNode;
}

export function CardResumido(props: Props) {
  const { c, origem, titulo, fechar } = props;
  const producao = c.andamento?.producao ?? null;
  const [completo, setCompleto] = useState(false);
  // a Produção do card, lida ao abrir: as pessoas (a cor e o balão de cada uma) e, no card completo, o resto; sem
  // Produção, o que o servidor sabe do roteiro (a atração, as pastas e as pessoas)
  const [lida, setLida] = useState<Lida | null>(null);
  const [semProducao, setSemProducao] = useState<CardSemProducao | null>(null);
  useEffect(() => {
    if (armazenamento.tipo !== 'servidor') return;
    let vivo = true;
    if (producao) lerProducaoAberta(producao).then((l) => vivo && setLida(l), () => {});
    else lerCardSemProducao(c.r.id).then((l) => vivo && setSemProducao(l), () => {});
    return () => {
      vivo = false;
    };
  }, [producao, c.r.id]);
  const pessoas = lida?.pessoas ?? semProducao?.pessoas ?? [];
  return (
    <CardAberto origem={origem} titulo={completo && producao ? 'prod-aberta-titulo' : titulo} fechar={fechar} largura={completo ? LARGURA_DO_COMPLETO : LARGURA_DO_RESUMO}>
      {completo && producao ? (
        <ConteudoDaProducao producao={producao} origem={null} inicial={lida} hoje={hojeEmSaoPaulo()} fechar={fechar} alvoDoApelido={{ roteiro: c.r.id }} comecoDoPe={<VoltarAoResumo voltar={() => setCompleto(false)} />} />
      ) : completo ? (
        <CompletoSemProducao {...props} pessoas={pessoas} doCard={semProducao} voltar={() => setCompleto(false)} />
      ) : (
        <ResumoDoCard {...props} pessoas={pessoas} expandir={() => setCompleto(true)} foraDoTrello={!!lida?.foraDoTrello} poster={lida?.card?.poster} />
      )}
    </CardAberto>
  );
}

type PessoaDoCard = CardSemProducao['pessoas'][number];

/** O encolher do card completo (#241): as mesmas setas, para dentro, e "Voltar ao resumo" no hover e no foco; o card
    volta à largura do resumo com o mesmo deslizar. */
const VoltarAoResumo = ({ voltar }: { voltar: () => void }) => <BotaoQueSeExpande className="botao cr-expandir cr-recolher" icone={<Icone nome="recolher" tam={15} traco={2} />} texto="Voltar ao resumo" onClick={voltar} />;
const PAPEL: Record<PapelNoResumo, string> = { redator: 'Redator', editor: 'Editor', designer: 'Designer' };

/** As pessoas do card por papel (o redator e o editor do roteiro, os designers da produção da arte), e a de cada uma
    com o balão aberto: um balão por vez; o Esc fecha só o balão. */
function usePessoasDoCard(c: CardDaSemana, pessoas: readonly PessoaDoCard[]) {
  const [aberta, setAberta] = useState<string | null>(null);
  const nomes: Record<PapelNoResumo, string[]> = {
    redator: separarPessoas(c.r.meta.redator),
    editor: separarPessoas(c.r.meta.editor),
    designer: separarPessoas(c.andamento?.designers ?? []),
  };
  const lista = (papel: PapelNoResumo) =>
    nomes[papel].length ? (
      <span className="cu-pessoas">
        {nomes[papel].map((n) => {
          const chave = `${papel}:${n}`;
          return <PessoaNoCard key={chave} p={pessoaPeloNome(pessoas, n, PAPEL[papel])} aberto={aberta === chave} alternar={() => setAberta((a) => (a === chave ? null : chave))} fechar={() => setAberta(null)} />;
        })}
      </span>
    ) : (
      <Vazio pequeno como="span">
        sem {papel}
      </Vazio>
    );
  const escDoBalao = (e: React.KeyboardEvent) => {
    if (e.key !== 'Escape' || !aberta) return;
    e.preventDefault();
    e.stopPropagation();
    setAberta(null);
  };
  return { nomes, lista, escDoBalao };
}

/** O cabeçalho do card resumido e do completo sem Produção: o estado, o título com a rubrica de quem revisou e a linha
    da praça e das datas. */
function CabecaDoCard({ c, titulo, nome, claquete, apelido, marca, podeApelidar, pedidoDoLapis, eu, extra, poster }: Props & { /** #283: o pôster do filme da Produção (o card com um filme só) */ poster?: string | null }) {
  const { r, etapa, andamento } = c;
  const estado = etapa ?? 'entrada';
  const datas = datasDoResumo({ entrada: c.entrada, entrega: andamento?.entrega, prazo: andamento?.prazo });
  const rev = quemRevisou(r.revisadoPor, eu);
  return (
    <header className="cu-cabeca">
      <span className="cu-sobre" data-etapa={estado}>
        {estado !== 'caiu' && <BolinhaDeEstado estado={estado} tam="ficha" />}
        <span>{ETAPA_ESCRITA[estado]}</span>
        {/* as campanhas (#181): todas, cada uma abre a página dela */}
        {!!andamento?.campanhas?.length && <EtiquetaDaCampanha campanhas={andamento.campanhas} modo="todas" />}
      </span>
      <FecharOCardAberto rotulo="Fechar o card" />
      {/* #283: o pôster do filme, à esquerda do título e da linha, como na lista e no card aberto */}
      <ComPosterDoFilme poster={poster}>
        <div className="cr-titulo">
          <TituloDoCard key={pedidoDoLapis} id={titulo} alvo={{ roteiro: r.id }} claquete={claquete} apelido={apelido} podeMudar={podeApelidar} versaoDoRoteiro={marca.replace(' ', ' · ')} editar={pedidoDoLapis > 0}>
            {nome}
          </TituloDoCard>
          {rev && (
            <span className="card-semana-rubrica cr-rubrica" title={`Revisado por ${r.revisadoPor?.nome}`}>
              <small>rev.</small> <b>{rev}</b>
            </span>
          )}
        </div>
        {extra}
        <p className="cu-linha">
          {r.meta.praca && <SeloDaPraca praca={r.meta.praca} forma="solta" className="cu-praca" tam={12} />}
          {datas.entrou && (
            <span className="cr-data">
              entrou <b>{datas.entrou}</b>
            </span>
          )}
          {datas.entregue && (
            <span className="cr-data">
              entregue <b>{datas.entregue}</b>
            </span>
          )}
          {datas.prazo && (
            <span className={`prod-prazo cr-prazo${datas.prazo.atrasou ? ' passou' : ''}`}>
              prazo <b>{datas.prazo.quando}</b> · <span className="cr-falta">{datas.prazo.falta}</span>
            </span>
          )}
        </p>
      </ComPosterDoFilme>
    </header>
  );
}

/** "ter 24/11": o dia do roteiro (o escrito no PROMeiro, quando começou; o que chegou de fora, a última versão). */
const diaDoRoteiro = (c: CardDaSemana) => datasDoResumo({ entrada: c.r.criadoEm ?? c.r.atualizadoEm, entrega: null, prazo: null }).entrou.split(' · ')[0];

function VerORoteiro({ c, abrirRoteiro }: { c: CardDaSemana; abrirRoteiro: () => void }) {
  const dia = diaDoRoteiro(c);
  return (
    <span className="cr-roteiro">
      {dia && <span className="cu-suave">roteiro de {dia}</span>}
      <button type="button" className="botao cu-ver-roteiro" onClick={abrirRoteiro}>
        <Icone nome="arquivo" tam={15} traco={1.9} />
        Ver o roteiro
      </button>
    </span>
  );
}

function ResumoDoCard(props: Props & { pessoas: readonly PessoaDoCard[]; expandir: () => void; /** #297: o card não está mais no Trello */ foraDoTrello: boolean; /** #283: o pôster do filme */ poster?: string | null }) {
  const { c, abrirRoteiro, liberacao, pessoas, expandir, foraDoTrello } = props;
  const { r } = c;
  const { nomes, lista, escDoBalao } = usePessoasDoCard(c, pessoas);
  const secao = (papel: PapelNoResumo, corpo?: ReactNode) => (
    <Secao id={SECAO[papel]} titulo={papelNoPlural(papel, nomes[papel].length)} fixa>
      <div className="cr-pessoas">
        {lista(papel)}
        {corpo}
      </div>
    </Secao>
  );
  return (
    <div className="pa cu cr" data-card-resumido={r.id} onKeyDown={escDoBalao}>
      <CabecaDoCard {...props} />
      <div className="cr-secoes">
        {secao('redator', <VerORoteiro c={c} abrirRoteiro={abrirRoteiro} />)}
        {secao('editor')}
        {secao('designer')}
        {liberacao}
      </div>
      <footer className="pa-pe cu-pe">
        <BotaoQueSeExpande className="botao cr-expandir" icone={<Icone nome="expandir" tam={15} traco={2} />} texto="Abrir o card completo" onClick={expandir} />
        <span className="pa-espaco" />
        {/* #297: o card que saiu do Trello mostra o mesmo botão, parado */}
        {(foraDoTrello || r.trello?.url) && <BotaoDoTrello href={r.trello?.url} fora={foraDoTrello} />}
      </footer>
    </div>
  );
}

/**
 * O card completo do roteiro sem Produção (#241): o card universal com o que houver. Na coluna larga, as artes do
 * roteiro (as que vão para a produção, sem as que já existem nem as que não vão ser produzidas) e a linha do tempo do card
 * no Trello; na estreita, a atração, as pessoas por papel e os caminhos pela atração. As seções recolhem, como no
 * universal (aqui sem guardar a escolha: sem Produção, não há card para lembrar).
 */
function CompletoSemProducao(props: Props & { pessoas: readonly PessoaDoCard[]; doCard: CardSemProducao | null; voltar: () => void }) {
  const { c, abrirRoteiro, liberacao, pessoas, doCard, voltar } = props;
  const { r } = c;
  const { nomes, lista, escDoBalao } = usePessoasDoCard(c, pessoas);
  const [fechadas, setFechadas] = useState<Set<string>>(new Set());
  const alternar = (id: string) => () => setFechadas((f) => (f.has(id) ? new Set([...f].filter((x) => x !== id)) : new Set([...f, id])));
  const [artes, setArtes] = useState<{ texto: string }[] | null>(null);
  useEffect(() => {
    let vivo = true;
    armazenamento.ler(r.id).then(
      (l) => {
        const roteiro = roteiroDa(l);
        if (vivo) setArtes(roteiro ? artesDoEnvio(exportar(roteiro), roteiro.meta).filter((a) => !a.existe) : []);
      },
      () => vivo && setArtes([]),
    );
    return () => {
      vivo = false;
    };
  }, [r.id]);
  const atracao = doCard?.atracao ?? '';
  return (
    <div className="pa cu cr cr-completo" data-card-completo={r.id} onKeyDown={escDoBalao}>
      <CabecaDoCard {...props} />
      <div className="cu-colunas">
        <div className="cu-principal">
          <Secao id="artes" titulo="Artes" extra={artes?.length ? <span className="cu-conta">{artes.length}</span> : undefined} resumo={artes?.map((a) => a.texto).join(' · ') || 'sem a lista de artes'} aberta={!fechadas.has('artes')} alternar={alternar('artes')}>
            {artes?.length ? (
              <ListaDasArtes n={artes.length} fogo={false}>
                {artes.map((a, i) => (
                  <ArteDaProducao key={a.texto} arte={{ nome: a.texto, itens: [a.texto], feita: false, fogo: 1 }} n={i + 1} fogo={false} />
                ))}
              </ListaDasArtes>
            ) : (
              <Vazio pequeno>{artes ? 'sem a lista de artes' : 'lendo o roteiro…'}</Vazio>
            )}
          </Secao>
          <Secao id="tempo" titulo="Linha do tempo" resumo="o card no Trello" aberta={!fechadas.has('tempo')} alternar={alternar('tempo')}>
            <LinhaDoTempoDoCard card={r.trello?.card} vazio={<SemEventos />} />
          </Secao>
        </div>
        <div className="cu-lado">
          <div className="cu-secao cu-secao-ficha">
            <dl className="cu-ficha">
              <dt>Atração</dt>
              <dd>{atracao || <Vazio pequeno como="span">sem atração</Vazio>}</dd>
              {(['redator', 'editor', 'designer'] as const).map((papel) => (
                <Fragment key={papel}>
                  <dt>{papelNoPlural(papel, nomes[papel].length)}</dt>
                  <dd>{lista(papel)}</dd>
                </Fragment>
              ))}
            </dl>
          </div>
          <Secao id="roteiro" titulo="Roteiro" fixa>
            <VerORoteiro c={c} abrirRoteiro={abrirRoteiro} />
          </Secao>
          <Secao id="caminhos" titulo="Caminhos" resumo={doCard && caminhosVazios({ atracao, pastas: doCard.pastas, ajuste: null }).length === 3 ? 'sem caminhos' : atracao ? 'bases, output e projeto' : 'falta ligar a atração'} aberta={!fechadas.has('caminhos')} alternar={alternar('caminhos')}>
            {doCard ? <CaminhosDoCard praca={r.meta.praca ?? ''} atracao={atracao} claquete={r.meta.claquete} categoria={doCard.categoria} pastas={doCard.pastas} raizes={doCard.raizes} caminhosDeRede={doCard.caminhosDeRede} /> : <Vazio pequeno>lendo os caminhos…</Vazio>}
          </Secao>
          {liberacao}
        </div>
      </div>
      <footer className="pa-pe cu-pe">
        <VoltarAoResumo voltar={voltar} />
        <span className="pa-espaco" />
        {r.trello?.url && <BotaoDoTrello href={r.trello.url} />}
      </footer>
    </div>
  );
}
