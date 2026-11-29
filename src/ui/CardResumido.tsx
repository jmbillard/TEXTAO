import { useEffect, useState, type ReactNode } from 'react';
import { lerProducaoAberta, type ProducaoAberta as Lida } from '../dados/armazenamento';
import { datasDoResumo, papelNoPlural, pessoaPeloNome, quemRevisou, type PapelNoResumo } from '../modelo/cardResumido';
import { separarPessoas } from '../modelo/pessoas';
import { hojeEmSaoPaulo } from '../modelo/prazo';
import { CardAberto, FecharOCardAberto } from './CardAberto';
import { EtiquetaDaCampanha } from './EtiquetaDaCampanha';
import { Icone } from './icones';
import { BolinhaDeEstado, BotaoDoTrello, BotaoQueSeExpande, Vazio } from './pecas';
import { PessoaNoCard, TituloDoCard } from './pecasDoCard';
import { ConteudoDaProducao, Secao } from './ProducaoAberta';
import type { CardDaSemana, EtapaDoCard } from './fila';
import './cardUniversal.css';
import './cardResumido.css';

/* O card resumido da Agenda da fila (#241, a alternativa C do protótipo aprovado): o card aberto universal (#233)
   reduzido ao resumo, com as mesmas peças. Em cima, o estado com a bolinha e a prioridade; o título é a claquete (sem o
   "?" das versões a conferir; o clique dá o apelido, como no universal) e, logo depois, a rubrica de quem revisou ("rev.
   você" quando foi a própria pessoa); numa linha, a praça, quando entrou e quando foi entregue (o que não saiu não diz
   "entregue": com prazo, o prazo e quanto falta). As pessoas em três seções, uma por papel, no plural só com mais de
   uma: o Redator leva também o roteiro, com o dia e o "Ver o roteiro". No pé, o ícone de expandir (a
   `BotaoQueSeExpande`), que alarga o card no lugar até o card completo da Produção, e o botão do Trello. */

/** A largura do card resumido no computador (o protótipo); o completo é a do universal. */
const LARGURA_DO_RESUMO = 600;
const LARGURA_DO_COMPLETO = 1060;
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
  /** o que só o card do tour tem ("só de exemplo") e o aviso do conflito das versões */
  extra?: ReactNode;
}

export function CardResumido(props: Props) {
  const { c, origem, titulo, fechar } = props;
  const producao = c.andamento?.producao ?? null;
  const [completo, setCompleto] = useState(false);
  // a Produção do card, lida ao abrir: as pessoas (a cor e o balão de cada uma) e, no card completo, o resto
  const [lida, setLida] = useState<Lida | null>(null);
  useEffect(() => {
    if (!producao) return;
    let vivo = true;
    lerProducaoAberta(producao).then(
      (l) => vivo && setLida(l),
      () => {},
    );
    return () => {
      vivo = false;
    };
  }, [producao]);
  return (
    <CardAberto origem={origem} titulo={completo ? 'prod-aberta-titulo' : titulo} fechar={fechar} largura={completo ? LARGURA_DO_COMPLETO : LARGURA_DO_RESUMO}>
      {completo && producao ? (
        <ConteudoDaProducao producao={producao} origem={null} inicial={lida} hoje={hojeEmSaoPaulo()} fechar={fechar} alvoDoApelido={{ roteiro: c.r.id }} />
      ) : (
        <ResumoDoCard {...props} lida={lida} expandir={producao ? () => setCompleto(true) : undefined} />
      )}
    </CardAberto>
  );
}

function ResumoDoCard({ c, titulo, nome, claquete, apelido, marca, podeApelidar, pedidoDoLapis, eu, abrirRoteiro, liberacao, extra, lida, expandir }: Props & { lida: Lida | null; expandir?: () => void }) {
  const { r, etapa, andamento } = c;
  const [aberta, setAberta] = useState<string | null>(null);
  const estado = etapa ?? 'entrada';
  const datas = datasDoResumo({ entrada: c.entrada, entrega: andamento?.entrega, prazo: andamento?.prazo });
  const rev = quemRevisou(r.revisadoPor, eu);
  const pessoas = lida?.pessoas ?? [];
  const nomes: Record<PapelNoResumo, string[]> = {
    redator: separarPessoas(r.meta.redator),
    editor: separarPessoas(r.meta.editor),
    designer: separarPessoas(andamento?.designers ?? []),
  };
  const PAPEL: Record<PapelNoResumo, string> = { redator: 'Redator', editor: 'Editor', designer: 'Designer' };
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
  const secao = (papel: PapelNoResumo, corpo?: ReactNode) => (
    <Secao id={SECAO[papel]} titulo={papelNoPlural(papel, nomes[papel].length)} fixa>
      <div className="cr-pessoas">
        {lista(papel)}
        {corpo}
      </div>
    </Secao>
  );
  const diaDoRoteiro = datasDoResumo({ entrada: r.criadoEm ?? '', entrega: null, prazo: null }).entrou.split(' · ')[0];
  return (
    <div
      className="pa cu cr"
      data-card-resumido={r.id}
      onKeyDown={(e) => {
        // o Esc com o balão da pessoa aberto fecha só o balão (como no card universal)
        if (e.key !== 'Escape' || !aberta) return;
        e.preventDefault();
        e.stopPropagation();
        setAberta(null);
      }}
    >
      <header className="cu-cabeca">
        <span className="cu-sobre" data-etapa={estado}>
          {estado !== 'caiu' && <BolinhaDeEstado estado={estado} tam="ficha" />}
          <span>{ETAPA_ESCRITA[estado]}</span>
          {c.prioridade && <span className="cu-prioridade">prioridade alta</span>}
          {/* as campanhas (#181): todas, cada uma abre a página dela */}
          {!!andamento?.campanhas?.length && <EtiquetaDaCampanha campanhas={andamento.campanhas} modo="todas" />}
        </span>
        <FecharOCardAberto rotulo="Fechar o card" />
        <div className="cr-titulo">
          <TituloDoCard key={pedidoDoLapis} id={titulo} alvo={{ roteiro: r.id }} claquete={claquete} apelido={apelido} podeMudar={podeApelidar} versaoDoRoteiro={marca.replace(' ', ' · ')} editar={pedidoDoLapis > 0}>
            {nome}
          </TituloDoCard>
          {rev && (
            <span className="card-semana-rubrica cr-rubrica" title={`Revisado por ${r.revisadoPor?.nome}`}>
              <small>rev.</small> {rev}
            </span>
          )}
        </div>
        {extra}
        <p className="cu-linha">
          {r.meta.praca && <span className="cu-praca">{r.meta.praca}</span>}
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
      </header>

      <div className="cr-secoes">
        {secao(
          'redator',
          <span className="cr-roteiro">
            {diaDoRoteiro && <span className="cu-suave">roteiro de {diaDoRoteiro}</span>}
            <button type="button" className="botao cu-ver-roteiro" onClick={abrirRoteiro}>
              <Icone nome="arquivo" tam={15} traco={1.9} />
              Ver o roteiro
            </button>
          </span>,
        )}
        {secao('editor')}
        {secao('designer')}
        {liberacao}
      </div>

      <footer className="pa-pe cu-pe">
        {expandir && <BotaoQueSeExpande className="botao cr-expandir" icone={<Icone nome="expandir" tam={15} traco={2} />} texto="Abrir o card completo" onClick={expandir} />}
        <span className="pa-espaco" />
        {r.trello?.url && <BotaoDoTrello href={r.trello.url} />}
      </footer>
    </div>
  );
}
