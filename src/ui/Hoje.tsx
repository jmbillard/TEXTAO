import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { TituloDaPagina } from './TituloDaPagina';
import { useApagadas, useRelerQuandoMudar } from './apagarDoCard';
import { temConector, lerAvisosDoHoje, lerHoje, lerProducaoAberta, marcarCardAberto, meuEmail, mudarDesignerDaProducao, lerSemanaDaPauta, permissoesDeQuemUsa, tirarAvisoDoHoje, vendoComo, type ExtrasDoCardNoHoje, type LeituraDoHoje, type PautaDoEditorNoHoje, type ProducaoAberta as ProducaoLida } from '../dados/armazenamento';
import { ouvirComentarios } from '../dados/comentarios';
import { pedirConversa } from '../dados/conversaDoCard';
import { alternarBlocoRecolhido, blocoRecolhido, blocosQueAparecem, comAEquipeNaPrimeira, deFolgaHoje, recolheNaFolga, blocosDoHoje, chaveDosBlocosRecolhidos, comOCardNoHoje, lerBlocosRecolhidos, type BlocosRecolhidos, type DestinoDoBlocoPendencias, type LinhaDoBlocoPendencias, foraHoje, quandoChegou, quandoDoRoteiro, type AtrasadaNaEdicao, type AtrasadaNoPanorama, type AusenciaMarcada, type OndeMora, type PautaDeAmanha, type CardsDoHoje, type DiaDaPessoa, type IdDoBloco, type PessoaDaEquipe, type RoteiroNoHoje } from '../modelo/hoje';
import { CICLO, type EstadoDoCiclo } from '../modelo/cicloDoRoteiro';
import { fraseDaIda, type ParaAprovar } from '../modelo/aprovacao';
import { oQueFez, quandoDoAviso, type AvisoDoHoje } from '../modelo/avisosDoHoje';
import { caminhosDoCard, pastasQueValem } from '../modelo/caminhosDoCard';
import { bateNoCardDaTela } from './buscaDoCardNaTela';
import { nomeDoTipo } from '../modelo/ausencias';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { atracaoAlemDoNome } from '../modelo/claquete';
import { diaComASemana, diaEscrito, hojeEmSaoPaulo } from '../modelo/prazo';
import { ROTULO_DA_ETAPA_NA_PAUTA, diaDaPautaAgora, segundaDaSemana, type LinhaDaPauta, type ReaparicaoNaPauta } from '../modelo/pauta';
import { categoriaDaAtracao } from '../modelo/vocabularios';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { criarMudancasNaHora } from '../modelo/mudancasNaHora';
import { BotoesDaEtapa, CardDaTela, PessoasNasProducoes, SEM_PESSOAS, VoceNasProducoes, lidaParaAbrir, useEtapaDoCard } from './Producoes';
import { PrazoNaTela, useDefinirPrazo } from './PrazoDaProducao';
import { ProducaoAberta } from './ProducaoAberta';
import { artesDosCards } from '../dados/artesDoCardNoServidor';
import { BotaoDeCopiar } from './CaminhosDaArte';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';
import { Bolinha, FaltaRevisar } from './pecasDoCard';
import { Icone } from './icones';
import { BolinhaDeEstado, FalhaDaLeitura, NadaNaBusca, Vazio, VoceAMao } from './pecas';
import { BalaoDeEscolha } from './BalaoDeEscolha';
import { CargaNaBarra } from './CargaNaBarra';
import type { FiltrosDasProducoes } from '../modelo/filmesEVts';
import { EtiquetaMudou } from './ConversaDoCard';
import { NomeDaClaquete, versoesDaClaqueteParaEscolher } from './Apelido';
import type { VersoesDaChamada } from '../modelo/versoesDoRoteiro';
import { useTomDasEtiquetas } from './Etiquetas';
import { apelidoDaProducao, apelidoDoRoteiro, useApelidos } from '../dados/apelidos';
import { BotaoNovoRoteiro } from './BotaoNovoRoteiro';
import { NumeroQueConta } from './topoDaAgenda';
import { DURACAO_VAGA, Vagas } from './vagas';
import { rolarQuandoCouber, useFichaParaAVolta, type Volta } from './volta';
import { LER_ANDAMENTO_MS } from './fila';
import { agoraSemRodeio, dataPorExtenso, haQuantoTempo, plural, semMovimento, SISTEMA_DE_QUEM_VE } from './util';
import { Enfeites, useEnfeite } from './Enfeites';
import { RecadoDoDia } from './MesaDaPauta';
import { ehDemonstracao } from '../dados/demonstracao';
import { useParaEscalarNoHoje } from './ParaEscalarNaPauta';
import { EscolherDestino } from './ColunaDaPauta';
import { diaCurto } from './ListaParaEscalar';
import { useAoMudar } from './aoVivo';
import { useFocoDepoisDaAcao } from './focoDoItem';
import { comAEditadaPelasVersoes, ReaparicaoDaClaquete, ReaparicoesDaPauta, useReleitura } from './pecasDaPauta';
import { turnoEscrito } from '../modelo/entradasDaEdicao';
import { EscalaDaEquipeAberta, useEquipeNosDias } from './EscalaNoHoje';
import { ArranjoDoHoje, GradeDeCards, GrupoDoHoje } from './GrupoDoHoje';
import { DataDaSuaSemana, SuaSemana } from './SuaSemana';
import { useMedia } from './useMedia';
import { maisDoCard } from '../modelo/cardDasProducoes';
import { diasDaSuaSemana, pedeASuaSemana, type EquipeDaEscala } from '../modelo/minhaEscala';
import './areas.css';
import './hoje.css';

/* O Hoje (#269, a spec #268): a tela inicial de todos, no lugar da Fila como entrada. Os blocos por assunto vêm das
   permissões (src/modelo/hoje.ts) e, em todas as vistas, são os grupos do arranjo em colunas (`ArranjoDoHoje` e
   `GrupoDoHoje`, hoje-colunas, o visual aprovado na vista do designer, #561): o trabalho da pessoa na primeira coluna,
   com A equipe hoje e as Ausências no fim dela (menos no celular, #645), o que chega na segunda e os Avisos curtos no
   lado; a data do título abre a `SuaSemana`, com a equipe, para
   quem tem escala. A Fila não mora no corpo: é o número na aba do topo. Os do Designer: as Demandas (os cards dele no
   card leve das Produções; marcar as artes, copiar o output e entregar ficam no card aberto) e o Chegou (o Produzir),
   com as mesmas peças das Produções: o `CardDaTela`, o `useEtapaDoCard` (a mudança na hora e a caixinha do desfazer),
   o card aberto universal e as Vagas. Os do
   Editor (#272): o Recado do dia (o `RecadoDoDia` da Pauta), a Minha pauta (o hoje dele: a pauta do dia junto com as
   Produções com o nome dele no card, com o turno e a ilha) e os Próximos dias, os itens no mesmo `CardDaTela`, com a
   etapa da arte escrita como na Pauta e, na arte pronta, o copiar do output. Os do Redator (#273): Escrevendo (o
   Continuar e o Novo roteiro), Voltou para você (o comentário ainda não visto e a alteração pedida) e O resto do ciclo,
   que começa recolhido (a `Dobra`, como os grupos das Produções); os itens no mesmo desenho do `CardDaTela` na forma
   `item`, com o `ItemDoRoteiro`. Os do Produtor do design (#274): o Panorama (os números da equipe inteira e as
   atrasadas; o card que já mora noutro bloco é a `LinhaCurta`, "seu" leva às Demandas), A equipe hoje (pela escala da
   arte: o turno, a folga e a `CargaNaBarra`) e o Sem designer (o Atribuir, o `BalaoDeEscolha`
   do "+" dos designers do card aberto com o turno e a carga, ao lado do Produzir, com a caixinha do desfazer). Os do
   Produtor da edição (#275): o Para escalar (#585, só na demonstração: as chamadas sem dia, o "Pôr em…" os editores
   de hoje e o que ficou no rascunho, com o Publicar no Montar daquele dia; sem nada esperando, o grupo fecha a vaga),
   Hoje na edição (a arte atrasada do que a edição faz hoje, no `CardDaTela` ou na `LinhaCurta` quando o card já mora noutro bloco, e o que sobrou sem editor, com o Escalar), Amanhã (a pauta de
   amanhã no Montar, com o atalho do Montar, e as claquetes sem Produção), num `ResumoNoHoje`, e as Ausências que
   chegaram, no desenho dos Avisos. */

type Recolhe = { recolhido: boolean; alternar: () => void };

/** Os blocos recolhidos da pessoa (#333), lidos e guardados no navegador, por pessoa (sem o navegador guardar, valem
    só nesta visita). No dia de folga (#570), o Chegou começa recolhido, e abrir ou recolher vale só nesta visita. */
function useBlocosRecolhidos(buscando: boolean, deFolga: boolean): (id: IdDoBloco) => Recolhe {
  const chave = chaveDosBlocosRecolhidos(meuEmail());
  const [guardados, setGuardados] = useState<BlocosRecolhidos>(() => {
    try {
      return lerBlocosRecolhidos(localStorage.getItem(chave));
    } catch {
      return {};
    }
  });
  const [doDia, setDoDia] = useState<BlocosRecolhidos>({});
  return useCallback(
    (id: IdDoBloco) => ({
      recolhido: blocoRecolhido(guardados, id, { deFolga, doDia }) && !buscando,
      alternar: () => {
        // de folga, o Chegou abre e recolhe só nesta visita (com a busca, está aberto: o clique recolhe)
        if (deFolga && recolheNaFolga(id)) setDoDia((antes) => ({ ...antes, [id]: buscando || !blocoRecolhido(guardados, id, { deFolga, doDia: antes }) }));
        else
          setGuardados((antes) => {
            // com a busca, o bloco está aberto: o clique recolhe de verdade
            const novos = buscando ? { ...antes, [id]: true } : alternarBlocoRecolhido(antes, id);
            try {
              localStorage.setItem(chave, JSON.stringify(novos));
            } catch {
              /* sem o navegador guardar, vale só nesta visita */
            }
            return novos;
          });
      },
    }),
    [guardados, doDia, buscando, deFolga, chave],
  );
}

/** A bolinha de cada estado do ciclo do roteiro: o Escrevendo é a do roteiro sendo escrito; Em revisão, a da Entrada. */
const BOLINHA_DO_CICLO: Record<EstadoDoCiclo, string> = { escrevendo: 'escrevendo', aprovacao: 'aprovacao', corrigir: 'falta', aprovado: 'ok', revisao: 'entrada', produzindo: 'produzindo', entregue: 'entregue', exibido: 'arquivada' };
const nomeDoEstado = (e: EstadoDoCiclo) => CICLO.find((c) => c.id === e)?.nome ?? '';

/** O roteiro na busca da lupa: a claquete, o título, a atração ou quem comentou e pediu, e o que disse. */
const casaORoteiro = (r: RoteiroNoHoje, termo: string) => {
  const t = nomeComparavel(termo);
  return !t || [r.claquete, r.titulo, r.atracao, apelidoDoRoteiro(r.id) ?? '', r.comentario?.quem.nome ?? '', r.comentario?.texto ?? '', r.alteracao?.quem.nome ?? '', r.alteracao?.texto ?? '', r.reprovacao?.quem.nome ?? '', r.reprovacao?.texto ?? ''].some((x) => nomeComparavel(x).includes(t));
};

/** O que voltou para o redator, como o aviso escreve: "Fulano comentou · 8h47" e o que disse; "pediu uma alteração". */
function VoltaNoItem({ v, como, hoje }: { v: NonNullable<RoteiroNoHoje['comentario']>; como: 'comentario' | 'alteracao' | 'reprovacao'; hoje: string }) {
  const quando = quandoDoAviso(v.quando, hoje);
  // #425: a reprovação diz quem pediu a correção e o motivo, quando há
  const fez = como === 'reprovacao' ? 'pediu para corrigir' : como === 'alteracao' ? oQueFez({ tipo: 'alteracao', n: v.n, texto: '' }) : v.n === 1 ? 'comentou' : `fez ${v.n} comentários`;
  return (
    <span className="hoje-volta" data-volta={como}>
      <span className="hoje-aviso-quem">
        <b>{v.quem.nome}</b> {fez}
        {quando && <span className="hoje-aviso-quando"> · {quando}</span>}
      </span>
      {v.texto && <span className="hoje-aviso-frase">“{v.texto}”</span>}
    </span>
  );
}

/** O botão do `ItemDoRoteiro` no celular (#645): ao lado do nome quando ele não ganha linha com isso; senão, embaixo dele,
    ao lado do resto. A medida marca o item com `data-ao-lado`, e o hoje.css faz os dois desenhos. */
function useAoLadoDoNome() {
  const item = useRef<HTMLDivElement>(null);
  const noCelular = useMedia('(max-width: 700px)');
  const medir = useCallback(() => {
    const el = item.current;
    const nome = el?.querySelector<HTMLElement>(':scope > .prod-identidade');
    if (!noCelular || !el || !nome) return;
    el.removeAttribute('data-ao-lado');
    const naLarguraToda = nome.offsetHeight;
    el.setAttribute('data-ao-lado', '');
    if (nome.offsetHeight > naLarguraToda) el.removeAttribute('data-ao-lado');
  }, [noCelular]);
  useLayoutEffect(medir);
  useEffect(() => {
    if (!item.current || typeof ResizeObserver === 'undefined') return;
    const olho = new ResizeObserver(medir);
    olho.observe(item.current);
    return () => olho.disconnect();
  }, [medir]);
  return item;
}

/**
 * O roteiro do Redator no Hoje (#273): o mesmo desenho do item do `CardDaTela` (a bolinha do estado à esquerda, a
 * claquete ou o título e a atração numa linha, o estado do ciclo e o quando embaixo, a marca "mudou" no lugar dela e o
 * botão à direita), para o roteiro, que não é uma Produção. No Voltou para você, o comentário e a alteração embaixo.
 * O clique abre o roteiro (o escrito, na folha de escrita).
 */
export function ItemDoRoteiro({ r, hoje, mudou, abrir, botao, pedido }: { r: RoteiroNoHoje; hoje: string; mudou: boolean; abrir: () => void; botao?: ReactNode; /** o que o item pede embaixo (#425: quem mandou para aprovar) */ pedido?: ReactNode }) {
  useApelidos();
  const item = useAoLadoDoNome();
  const apelido = apelidoDoRoteiro(r.id);
  const nome = apelido || r.claquete;
  const mexido = r.quando ? haQuantoTempo(r.quando) : '';
  const quando = r.estado === 'escrevendo' ? (mexido ? `mexido ${agoraSemRodeio(mexido)}` : '') : quandoDoRoteiro(r.estado, r.quando, hoje, { trello: temConector('trello') });
  // a atração e a praça só quando o título do item não as diz
  const titulo = nome || r.titulo;
  const atracao = [atracaoAlemDoNome(r.atracao, titulo), titulo.split(/\s+/).includes(r.praca) ? '' : r.praca].filter(Boolean).join(' · ');
  return (
    <div
      ref={item}
      className="prod-card item hoje-roteiro"
      data-roteiro={r.id}
      data-estado={r.estado}
      tabIndex={0}
      onClick={(e) => !(e.target as HTMLElement).closest('button, a') && abrir()}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && e.key === 'Enter') {
          e.preventDefault();
          abrir();
        }
      }}
    >
      <BolinhaDeEstado estado={BOLINHA_DO_CICLO[r.estado]} />
      <span className="prod-identidade">
        <span className="prod-identidade-texto">
          <span className="prod-claquete">
            <span className="prod-claquete-texto" title={apelido ? `Claquete: ${r.claquete}` : undefined}>
              {nome ? <NomeDaClaquete nome={nome} /> : r.titulo || 'Sem título'}
            </span>
          </span>
          <Vagas eixo="x" itens={mudou ? ['mudou'] : []} chave={(k) => k}>
            {() => <EtiquetaMudou className="prod-pedido-novo" titulo="Mudou desde a última vez que você abriu o card" />}
          </Vagas>
          {atracao && <span className="prod-atracao">{atracao}</span>}
        </span>
      </span>
      <span className="prod-linha">
        <b className={`estado-nome e-${r.estado}`}>{nomeDoEstado(r.estado)}</b>
        {quando && <span className="hoje-chegou">{quando}</span>}
      </span>
      {(r.comentario || r.alteracao || r.reprovacao || pedido) && (
        <span className="hoje-voltas">
          {r.reprovacao && <VoltaNoItem v={r.reprovacao} como="reprovacao" hoje={hoje} />}
          {r.comentario && <VoltaNoItem v={r.comentario} como="comentario" hoje={hoje} />}
          {r.alteracao && <VoltaNoItem v={r.alteracao} como="alteracao" hoje={hoje} />}
          {pedido}
        </span>
      )}
      {botao && <span className="prod-acoes">{botao}</span>}
    </div>
  );
}

/** O roteiro do Para aprovar (#425) como o item do roteiro: em aprovação, com quem mandou, há quanto tempo e se é a
    primeira ida ou a volta, na letra dos Avisos. */
function paraAprovarNoItem(p: ParaAprovar) {
  const a = p.aprovacao;
  const r: RoteiroNoHoje = { id: p.id, escrito: p.id, claquete: p.claquete, titulo: p.titulo, atracao: p.atracao, praca: p.praca, estado: 'aprovacao', quando: a.desde, producao: null };
  const pedido = (
    <span className="hoje-volta" data-volta="aprovar">
      <span className="hoje-aviso-quem">
        {a.mandou && (
          <>
            <b>{a.mandou.nome}</b> {a.mudou ? 'mudou o texto' : 'mandou'}
          </>
        )}
        <span className="hoje-aviso-quando"> · {haQuantoTempo(a.desde)}</span>
        <span className="hoje-aviso-quando"> · {fraseDaIda(a)}</span>
      </span>
    </span>
  );
  return { r, pedido, mandou: a.mandou?.nome ?? '' };
}

/** O card na busca da lupa (#458): a regra única do card (o nome, o apelido, a atração e as keys, as pessoas, os caminhos),
    sem caixa nem acento; sem termo, todos. */
const casa = (c: CardDaProducao, termo: string) => !termo.trim() || bateNoCardDaTela(c, termo);

/** O copiar do output do card no item (#272: a arte pronta do Editor, que pega
    as artes dali para importar), o mesmo dos caminhos do card aberto (o `BotaoDeCopiar` só ícone); sem o output inteiro
    (sem atração, sem a pasta), não aparece. */
function CopiarASaida({ c, extras, raizes, caminhosDeRede }: { c: CardDaProducao; extras?: ExtrasDoCardNoHoje; raizes: LeituraDoHoje['raizes']; caminhosDeRede: LeituraDoHoje['caminhosDeRede'] }) {
  const tipo = extras?.categoria || categoriaDaAtracao(c.atracao);
  const caminho = caminhosDoCard({ claquete: c.claquete, pastas: pastasQueValem({ atracao: c.atracao, pastas: extras?.pastas }), raizes, sistema: SISTEMA_DE_QUEM_VE, contexto: { atracao: c.atracao, tipo, praca: c.praca }, ajuste: extras?.ajusteDosCaminhos ?? null, caminhosDeRede }).saida;
  if (!caminho.completo || !caminho.texto) return null;
  return <BotaoDeCopiar icone texto={caminho.texto} rotulo="Copiar o output" descricao={`Copiar o output: ${caminho.texto}`} />;
}

/** O card mudou (o card aberto, a releitura): no mesmo lugar da pauta do Editor, quando está nela. */
function comOCardNaPauta(p: PautaDoEditorNoHoje | null, c: CardDaProducao): PautaDoEditorNoHoje | null {
  if (!p || ![...p.hoje, ...p.proximos].some((i) => i.card.id === c.id)) return p;
  return { ...p, hoje: p.hoje.map((i) => (i.card.id === c.id ? { ...i, card: c } : i)), proximos: p.proximos.map((i) => (i.card.id === c.id ? { ...i, card: c } : i)) };
}

/* ---------- os blocos do Produtor do design (#274) ---------- */

/** Por que a pessoa não está hoje, como A equipe hoje e o balão do Atribuir escrevem. */
const FORA_ESCRITO = { folga: 'de folga', ferias: 'de férias', 'fora-do-padrao': 'de folga', 'sem-padrao': 'sem escala' } as const;
/** As horas do turno de hoje ("7h–16h"; sem horário, o nome do turno) ou o motivo de não estar. */
const horasOuMotivo = (d: DiaDaPessoa) => (d.trabalha ? (d.inicio && d.fim ? `${d.inicio}–${d.fim}` : d.turno) : FORA_ESCRITO[d.motivo]);

/** O dia da pessoa d'A equipe hoje: o turno com as horas ("Manhã, 7h–16h"), a folga, as férias, o dia fora do padrão. */
const diaEscritoDaPessoa = (d: DiaDaPessoa) => (d.trabalha && d.inicio && d.fim ? `${d.turno}, ${horasOuMotivo(d)}` : horasOuMotivo(d));

/** A nota do designer no balão do Atribuir, curta para caber ao lado do nome: você, as horas de hoje (ou a folga) e
    quantos cards em andamento ("você · 7h–16h · 2 cards"). */
function notaDoDesigner(nome: string, equipe: readonly PessoaDaEquipe[]): string {
  const p = equipe.find((x) => nomeComparavel(x.nome) === nomeComparavel(nome));
  if (!p) return '';
  const n = p.carga.andamento;
  return [p.voce ? 'você' : '', horasOuMotivo(p.hoje), `${n} ${n === 1 ? 'card' : 'cards'}`].filter(Boolean).join(' · ');
}

/** A marca da linha curta e o bloco a que ela leva, por onde o card mora. */
const MARCA_DA_CURTA: Record<OndeMora, { marca: string; bloco: string }> = {
  meus: { marca: 'seu', bloco: 'Demandas' },
  semdesigner: { marca: 'sem designer', bloco: 'Sem designer' },
  chegou: { marca: 'chegou', bloco: 'Chegou' },
  pauta: { marca: 'sua pauta', bloco: 'Minha pauta' },
  panorama: { marca: 'no Panorama', bloco: 'Panorama' },
};

/**
 * A linha curta (#274, a spec #268): o card que já mora noutro bloco da pessoa (o seu, nos Meus cards; o do Sem
 * designer; o da Minha pauta, #275; o do Panorama) aparece só com a bolinha, a claquete, a marca ("seu", "sem designer",
 * "sua pauta", "no Panorama") e "atrasada"; o toque leva até ele no bloco dele (a rolagem e o foco), sem repetir o card
 * inteiro.
 */
export function LinhaCurta({ c, onde, ir, abre = false }: { c: CardDaProducao; onde: OndeMora; ir: (origem: HTMLElement) => void; /** #573: o toque abre o card (o do Panorama), em vez de levar até ele */ abre?: boolean }) {
  useApelidos();
  const nome = apelidoDaProducao(c.id) || c.claquete || 'Sem claquete';
  const { marca, bloco } = MARCA_DA_CURTA[onde];
  return (
    <button type="button" className="hoje-curta" data-producao={c.id} data-onde={onde} onClick={(e) => ir(e.currentTarget)} title={abre ? 'Abrir o card' : `Ir ao card em ${bloco}`}>
      <BolinhaDeEstado estado={c.etapa} />
      <span className="prod-claquete">
        <NomeDaClaquete nome={nome} />
      </span>
      <span className="hoje-curta-marca">{marca}</span>
      <span className="hoje-curta-tarde">atrasada</span>
      <Icone nome={abre ? 'direita' : 'subir'} tam={14} traco={2} />
    </button>
  );
}

/** Com quem a pessoa divide cards (#573): "1 card com Duda", "2 cards com Duda e Nino". */
function comQuem(t: PessoaDaEquipe['trabalho']): string {
  if (!t.divididos) return '';
  const nomes = t.com.map((d) => d.split(' ')[0]);
  return `${plural(t.divididos, 'card', 'cards')} com ${nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes[0]}`;
}

/** Uma pessoa d'A equipe hoje: a bolinha das iniciais, o nome (o "você" à mão, como no grupo seu das Produções), o dia
    (de folga, na cor do atraso) com quem ela divide cards, e a carga, a mesma peça da cabeça dos grupos das
    Produções, com a Entrada à parte de Produzindo e a conta das artes (#573). A barrinha dela vai na `escala` da equipe. */
export function PessoaNaEquipe({ p, escala }: { p: PessoaDaEquipe; escala: number }) {
  const fora = foraHoje(p.hoje);
  const com = comQuem(p.trabalho);
  return (
    <div className="hoje-pessoa" data-pessoa={p.email} data-ausente={fora || undefined}>
      <Bolinha p={{ nome: p.nome, email: p.email, papel: 'Designer' }} />
      <span className="hoje-pessoa-quem">
        <span className="hoje-pessoa-nome">
          {p.nome}
          {p.voce && <VoceAMao />}
        </span>
        <small className="hoje-pessoa-dia">
          <span>{diaEscritoDaPessoa(p.hoje)}</span>
          {com && <span className="hoje-pessoa-com">· {com}</span>}
        </small>
      </span>
      <CargaNaBarra carga={p.carga} escala={escala} trabalho={p.trabalho} />
    </div>
  );
}

/** O Atribuir do Sem designer (#274): o botão que abre o balão de sempre (o do "+" dos designers do card aberto), com o
    dia e a carga de cada um na nota. */
function AtribuirNoItem({ c, designers, equipe, atribuir }: { c: CardDaProducao; designers: readonly string[]; equipe: readonly PessoaDaEquipe[]; atribuir: (nome: string) => void }) {
  const [ancora, setAncora] = useState<DOMRect | null>(null);
  return (
    <>
      <button
        type="button"
        className="botao hoje-atribuir"
        aria-expanded={!!ancora}
        aria-label={`Atribuir ${c.claquete} a um designer`}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setAncora((a) => (a ? null : r));
        }}
      >
        Atribuir
      </button>
      {ancora && (
        <BalaoDeEscolha
          className="cu-balao-designer"
          titulo="Atribuir um designer"
          largura={340}
          ancora={ancora}
          opcoes={designers.map((d) => ({ id: d, nome: d, nota: notaDoDesigner(d, equipe), desligada: false }))}
          candidatos={[]}
          atuais={[]}
          escolher={(d) => {
            setAncora(null);
            atribuir(d);
          }}
          fechar={() => setAncora(null)}
        />
      )}
    </>
  );
}

/* ---------- o Administrador e o Convidado (#276) ---------- */

/** Leva ao que resolve a linha do bloco Pendências: a aba da tela Pendências ou a página da Configuração. */
export type IrDoBlocoPendencias = (destino: DestinoDoBlocoPendencias) => void;

/** A linha do bloco Pendências na busca da lupa: o título e os nomes. */
const casaComALinha = (i: LinhaDoBlocoPendencias, termo: string) => {
  const t = nomeComparavel(termo);
  return !t || [i.titulo, ...i.nomes].some((x) => nomeComparavel(x).includes(t));
};

/**
 * Uma linha do bloco Pendências (#276, #595): o `ResumoNoHoje` (a bolinha, o título com quantos, os nomes ou desde
 * quando embaixo) com o `IrAoAtalho` "Ver →" para a aba da tela Pendências ou a página que resolve. Tudo vem da linha
 * (`blocoPendencias`): os nomes como claquete quando a linha diz, senão pelo nome.
 */
function LinhaDoBlocoPendenciasNoHoje({ i, hoje, ir }: { i: LinhaDoBlocoPendencias; hoje: string; ir?: IrDoBlocoPendencias }) {
  const desde = i.desde ? quandoDoAviso(i.desde, hoje) : '';
  return (
    <ResumoNoHoje
      id={i.id}
      titulo={i.titulo}
      estado={i.estado}
      // o título que já diz o que se conta ("Produções", "Novidades nas Pessoas") leva só o número
      etiqueta={i.unidade && <span className="hoje-chegou">{[i.unidade.um, i.unidade.varios].some((u) => nomeComparavel(i.titulo).split(' ').includes(nomeComparavel(u))) ? i.n : plural(i.n, i.unidade.um, i.unidade.varios)}</span>}
      botao={ir && <IrAoAtalho rotulo="Ver" descricao={i.ver} ir={() => ir(i.ir)} />}
    >
      {i.claquetes ? <ClaquetesDoResumo nomes={i.nomes} /> : i.nomes.length > 0 ? <span className="hoje-pendencias-nomes">{i.nomes.slice(0, 3).join(', ')}{i.nomes.length > 3 ? ` e mais ${i.nomes.length - 3}` : ''}</span> : desde ? <span className="hoje-chegou">desde {desde}</span> : null}
    </ResumoNoHoje>
  );
}

/* ---------- os blocos do Produtor da edição (#275) ---------- */

/**
 * Uma linha de resumo no bloco do Hoje (#275: o que sobrou sem editor, a pauta de amanhã, as claquetes sem Produção):
 * o mesmo desenho do item do `CardDaTela` (a bolinha à esquerda, o título com a etiqueta numa linha, os números
 * embaixo e o botão à direita), para o que não é um card.
 */
export function ResumoNoHoje({ id, titulo, estado, etiqueta, children, botao }: { id: string; titulo: ReactNode; estado: string; etiqueta?: ReactNode; children?: ReactNode; botao?: ReactNode }) {
  return (
    <div className="prod-card item hoje-resumo-item" data-resumo={id}>
      <BolinhaDeEstado estado={estado} />
      <span className="prod-identidade">
        <span className="prod-identidade-texto">
          <span className="hoje-resumo-titulo">{titulo}</span>
          {etiqueta}
        </span>
      </span>
      {children && <span className="prod-linha">{children}</span>}
      {botao && <span className="prod-acoes">{botao}</span>}
    </div>
  );
}

/** As claquetes de um resumo, numa linha: as duas primeiras e quantas mais (do `total`, quando nem todas vêm com o nome). */
function ClaquetesDoResumo({ nomes, total = nomes.length, versoesDe }: { nomes: readonly string[]; total?: number; versoesDe?: (nome: string) => VersoesDaChamada | undefined }) {
  if (!nomes.length) return null;
  const aVista = nomes.slice(0, 2);
  return (
    <span className="hoje-resumo-claquetes">
      {aVista.map((n, i) => (
        <span key={i} className="prod-claquete">
          <NomeDaClaquete naPauta nome={n} versoes={versoesDe?.(n)} />
        </span>
      ))}
      {total > aVista.length && <span className="hoje-chegou">e mais {total - aVista.length}</span>}
    </span>
  );
}

/** O estado da pauta de amanhã, como as abas do Montar dizem. */
const ESTADO_DA_PAUTA: Record<PautaDeAmanha['estado'], string> = { vazio: 'nada montado', rascunho: 'rascunho', publicado: 'publicada', alterado: 'alterada depois de publicar' };

/** O botão "→" que leva da linha de resumo a outra tela: o Montar a pauta (#275, #286: só de quem monta; o mesmo "→" da
    cabeça da Pauta) e as linhas do bloco Pendências (#276, #595: as abas das Pendências, as Pessoas, o Sistema). */
function IrAoAtalho({ rotulo, descricao, ir }: { rotulo: string; descricao: string; ir: () => void }) {
  return (
    <button type="button" className="botao hoje-ir-montar" aria-label={descricao} onClick={ir}>
      {rotulo} <span aria-hidden="true">→</span>
    </button>
  );
}

/** O período da ausência: "amanhã", "qua 2/12", "hoje a sex 11/12". */
const periodoDaAusencia = (a: Pick<AusenciaMarcada, 'de' | 'ate'>, hoje: string) => (a.de === a.ate ? diaEscrito(a.de, hoje) : `${a.de < hoje ? 'até' : `${diaEscrito(a.de, hoje)} a`} ${diaEscrito(a.ate, hoje)}`);

/** A ausência na busca da lupa: quem está ausente, o tipo, a observação e quem marcou. */
const casaAAusencia = (a: AusenciaMarcada, termo: string) => {
  const t = nomeComparavel(termo);
  return !t || [a.editor, nomeDoTipo(a.tipo), a.observacao, a.por ?? ''].some((x) => nomeComparavel(x).includes(t));
};

/** Uma ausência que chegou (#275), no desenho do aviso: a bolinha de quem está ausente, "Lia Moraes folga · amanhã", a
    observação e quem marcou e quando. */
function AusenciaNoHoje({ a, hoje }: { a: AusenciaMarcada; hoje: string }) {
  const quando = quandoDoAviso(a.em, hoje);
  return (
    <div className="hoje-ausencia" data-ausencia={a.id}>
      <Bolinha p={{ nome: a.editor, email: '', papel: 'Editor' }} />
      <span className="hoje-aviso-texto">
        <span className="hoje-aviso-quem">
          <b>{a.editor}</b> {nomeDoTipo(a.tipo)} · {periodoDaAusencia(a, hoje)}
        </span>
        {a.observacao && <span className="hoje-aviso-frase">“{a.observacao}”</span>}
        <span className="hoje-chegou">
          marcada{a.por ? ` por ${a.por}` : ''}
          {quando && ` · ${quando}`}
        </span>
      </span>
    </div>
  );
}

/** O aviso na busca da lupa: a claquete, quem e o que disse. */
const casaOAviso = (a: AvisoDoHoje, termo: string) => {
  const t = nomeComparavel(termo);
  return !t || [a.claquete, a.quem.nome, a.texto].some((x) => nomeComparavel(x).includes(t));
};

/**
 * Os Avisos do Hoje (#270): as menções e as alterações pedidas, lidos ao abrir, a cada minuto com a aba à vista, quando
 * a aba volta e a cada comentário ao vivo. O × tira na hora (a vaga fecha) e vai ao servidor, lembrado por pessoa; o
 * desfazer devolve. O tirado que ainda vai ao servidor não volta numa releitura do meio.
 */
function useAvisosDoHoje() {
  const [avisos, setAvisos] = useState<AvisoDoHoje[] | null>(null);
  const [recusa, setRecusa] = useState('');
  const indo = useRef(new Set<string>());
  useEffect(() => {
    let vivo = true;
    const ler = () => void lerAvisosDoHoje().then((l) => vivo && setAvisos(l.filter((a) => !indo.current.has(a.id))), () => {});
    ler();
    const deNovo = () => document.visibilityState === 'visible' && ler();
    const t = setInterval(deNovo, LER_ANDAMENTO_MS);
    document.addEventListener('visibilitychange', deNovo);
    const parar = ouvirComentarios(ler);
    return () => {
      vivo = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', deNovo);
      parar();
    };
  }, []);
  const mudar = (a: AvisoDoHoje, voltar: boolean) => {
    setRecusa('');
    indo.current.add(a.id);
    const comEle = (l: AvisoDoHoje[] | null) => [...(l ?? []).filter((x) => x.id !== a.id), a].sort((x, y) => y.quando.localeCompare(x.quando));
    setAvisos((l) => (voltar ? comEle(l) : (l ?? []).filter((x) => x.id !== a.id)));
    tirarAvisoDoHoje(a.id, voltar).then(
      () => indo.current.delete(a.id),
      (e) => {
        indo.current.delete(a.id);
        setAvisos((l) => (voltar ? (l ?? []).filter((x) => x.id !== a.id) : comEle(l)));
        setRecusa(`Não ${voltar ? 'devolveu' : 'tirou'} o aviso: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
      },
    );
  };
  return { avisos, recusa, recusar: setRecusa, limparRecusa: () => setRecusa(''), tirar: (a: AvisoDoHoje) => mudar(a, false), voltar: (a: AvisoDoHoje) => mudar(a, true) };
}

/** Um aviso: a bolinha de quem, "Fulano citou você · 9h58", o que disse e o card. O clique leva ao card; o × tira. Com
    `curto` (#561, a linha de cabeças): o primeiro nome, o que fez, quando e em qual card numa linha e, embaixo, o que
    disse numa linha só, cortado. */
export function AvisoNoHoje({ a, hoje, abrir, tirar, curto = false }: { a: AvisoDoHoje; hoje: string; abrir: (origem: HTMLElement) => void; tirar: () => void; curto?: boolean }) {
  const quando = quandoDoAviso(a.quando, hoje);
  // a versão nova do roteiro (#572) já está no que a pessoa fez ("passou o roteiro para a V2"): sem a frase entre aspas
  const frase = a.tipo !== 'versao' && (!!a.texto || !!a.arquivos);
  const oTirar = (
    <button type="button" className="botao-icone pequeno hoje-aviso-tirar" aria-label={`Tirar o aviso de ${a.quem.nome}`} title="Tirar o aviso" onClick={tirar}>
      <Icone nome="fechar" tam={curto ? 13 : 14} traco={2} />
    </button>
  );
  if (curto)
    return (
      <div className="aviso-curto" data-aviso={a.id} data-tipo={a.tipo}>
        <Bolinha p={{ nome: a.quem.nome, email: a.quem.email, papel: '' }} />
        <button type="button" className="aviso-curto-abre" title={(frase && a.texto) || undefined} onClick={(e) => abrir(e.currentTarget.closest<HTMLElement>('.aviso-curto') ?? e.currentTarget)}>
          <span className="aviso-curto-quem">
            <b>{a.quem.nome.split(' ')[0]}</b> {oQueFez(a)}
            {quando && ` · ${quando}`}
            {a.claquete && ` em ${a.claquete}`}
          </span>
          {frase && (
            <span className="aviso-curto-frase">
              {a.texto && `“${a.texto}”`}
              {a.arquivos && (a.texto ? ` · ${a.arquivos}` : a.arquivos)}
            </span>
          )}
        </button>
        {oTirar}
      </div>
    );
  return (
    <div className="hoje-aviso" data-aviso={a.id} data-tipo={a.tipo}>
      <button type="button" className="hoje-aviso-abre" onClick={(e) => abrir(e.currentTarget.closest<HTMLElement>('.hoje-aviso') ?? e.currentTarget)}>
        <Bolinha p={{ nome: a.quem.nome, email: a.quem.email, papel: '' }} />
        <span className="hoje-aviso-texto">
          <span className="hoje-aviso-quem">
            <b>{a.quem.nome}</b> {oQueFez(a)}
            {quando && <span className="hoje-aviso-quando"> · {quando}</span>}
          </span>
          {frase && (
            <span className="hoje-aviso-frase">
              {a.texto && `“${a.texto}”`}
              {a.arquivos && <span className="hoje-aviso-arquivos">{a.texto ? ` · ${a.arquivos}` : a.arquivos}</span>}
            </span>
          )}
          <span className="prod-claquete">{a.claquete}</span>
        </span>
      </button>
      {oTirar}
    </div>
  );
}

/** Os caminhos do Redator a partir do Hoje (#273): a folha de escrita (o Continuar, o Novo roteiro e o escrito que
    voltou) e o roteiro aberto para ler (o que chegou de fora). */
export interface RoteirosNoHoje {
  abrirEscrito: (id: string) => void;
  /** o Novo roteiro: a etapa da claquete */
  comecarNovo: () => void;
  abrirRoteiro: (id: string) => void;
}

/** As claquetes editadas do dia da pauta, pelo card: a leitura e a regra da Pauta (#407: com versões, só com todas
    montadas). Desligado, não lê nada. */
function useEditadasDoDia(dia: string, ligado: boolean) {
  const [linhas, setLinhas] = useState<LinhaDaPauta[]>([]);
  const ler = useCallback(() => {
    if (!ligado) return;
    // sem a pauta, o item fica sem a marca; a próxima releitura tenta de novo
    void lerSemanaDaPauta(segundaDaSemana(dia, dia)).then((s) => setLinhas(s.linhas.filter((l) => l.dia === dia)), () => {});
  }, [dia, ligado]);
  useEffect(() => ler(), [ler]);
  useReleitura(ler);
  useAoMudar(ligado ? { producoes: true, pautas: true } : null, ler);
  return new Map(linhas.map(comAEditadaPelasVersoes).flatMap((l) => (l.editada && l.producoes?.[0] ? [[l.producoes[0].id, l] as const] : [])));
}

const A_MAO: ReaparicaoNaPauta = { tipo: 'editada', aMao: true };

/** A "editada" da Pauta (a `ReaparicaoDaClaquete`) no item do Hoje. */
function EditadaNoHoje({ linha }: { linha: LinhaDaPauta | undefined }) {
  if (!linha) return null;
  return (
    <ReaparicoesDaPauta.Provider value={new Map([[linha.id, A_MAO]])}>
      <ReaparicaoDaClaquete linha={linha} />
    </ReaparicoesDaPauta.Provider>
  );
}

/** A largura em que o arranjo fica numa coluna só (hoje.css). */
const NUMA_COLUNA = '(max-width: 767px)';

export function Hoje({ topo, volta = null, roteiros: caminhosDosRoteiros, montar, irDoBlocoPendencias, producoes }: { topo: ReactNode; /** a volta da tela do roteiro aberta pelo card (#228, #252): a rolagem e o card aberto de novo */ volta?: Volta | null; roteiros?: RoteirosNoHoje; /** o Montar a pauta no dia (#275, #286): só para quem monta a pauta; sem ele, nenhum atalho */ montar?: (dia: string) => void; /** as linhas do bloco Pendências (#276, #595): a aba da tela Pendências, as Pessoas, o Sistema */ irDoBlocoPendencias?: IrDoBlocoPendencias; /** #573: as Produções com os filtros ligados (o número do Panorama) */ producoes?: (filtros: FiltrosDasProducoes) => void }) {
  const numaColuna = useMedia(NUMA_COLUNA);
  const permissoes = permissoesDeQuemUsa();
  const blocos = blocosDoHoje(permissoes);
  const doTrabalho = [...blocos.colunas[0], ...blocos.colunas[1]];
  const temOsDoDesigner = doTrabalho.some((b) => b === 'meus' || b === 'chegou' || b === 'semdesigner');
  // os do Produtor do design (#274): o Panorama, A equipe hoje e o Sem designer
  const coordena = doTrabalho.includes('panorama');
  const temOsDoEditor = doTrabalho.some((b) => b === 'pauta' || b === 'proximos');
  const temOsDoRedator = doTrabalho.some((b) => b === 'escrevendo' || b === 'voltou' || b === 'ciclo');
  // os do Produtor da edição (#275): Hoje na edição, Amanhã e as Ausências (estas também da Escala da edição, #380)
  const temOsDaEdicao = doTrabalho.includes('edicao');
  const temAsAusencias = doTrabalho.includes('ausencias');
  // o do Administrador (#276, #595): o bloco Pendências; o do Convidado liberado: o No ar hoje
  const temOBlocoPendencias = doTrabalho.includes('pendencias');
  const temONoAr = doTrabalho.includes('noar');
  // o do aprovador (#425): o Para aprovar
  const temOAprovar = doTrabalho.includes('aprovar');
  const temBlocos = temOsDoDesigner || temOsDoEditor || temOsDoRedator || temOsDaEdicao || temAsAusencias || temOBlocoPendencias || temONoAr || temOAprovar;
  const [recusaDoRoteiro, setRecusaDoRoteiro] = useState('');
  const pagina = useRef<HTMLElement>(null);
  useFocoDepoisDaAcao(pagina);
  const [hoje, setHoje] = useState(hojeEmSaoPaulo);
  // o que é da pauta segue o dia dela, que vira às 6h; a data do alto, os prazos e a exibição, o calendário
  const [hojeDaPauta, setHojeDaPauta] = useState(() => diaDaPautaAgora());
  // o Para escalar (#585), de quem monta a pauta, só na demonstração: o "para escalar" da Pauta, o "Pôr em…" e o que
  // espera publicar
  const comOEscalar = doTrabalho.includes('escalar') && ehDemonstracao();
  const paraEscalar = useParaEscalarNoHoje(hojeDaPauta, comOEscalar);
  // B3: a "editada" da Minha pauta é a mesma da Pauta, pela mesma regra
  const editadas = useEditadasDoDia(hojeDaPauta, temOsDoEditor);
  const [lido, setLido] = useState<LeituraDoHoje | null>(null);
  const [cardsDoServidor, setCards] = useState<CardsDoHoje>({ meus: [], chegou: [] });
  // #297: o card apagado no card aberto sai na hora (e das contagens), antes da releitura
  const apagadas = useApagadas();
  const cards = useMemo(() => (apagadas.size ? { meus: cardsDoServidor.meus.filter((c) => !apagadas.has(c.id)), chegou: cardsDoServidor.chegou.filter((c) => !apagadas.has(c.id)) } : cardsDoServidor), [cardsDoServidor, apagadas]);
  const [extras, setExtras] = useState<Record<string, ExtrasDoCardNoHoje>>({});
  // a pauta do Editor (#272): o hoje dele e os próximos dias, sem o card apagado no card aberto
  const [pautaDoServidor, setPauta] = useState<PautaDoEditorNoHoje | null>(null);
  const pauta = useMemo(() => (pautaDoServidor && apagadas.size ? { ...pautaDoServidor, hoje: pautaDoServidor.hoje.filter((i) => !apagadas.has(i.card.id)), proximos: pautaDoServidor.proximos.filter((i) => !apagadas.has(i.card.id)) } : pautaDoServidor), [pautaDoServidor, apagadas]);
  // a marca "mudou" (#271): os cards que outra pessoa mudou depois da última vez que a pessoa os abriu
  const [mudou, setMudou] = useState<ReadonlySet<string>>(new Set());
  const [erro, setErro] = useState('');
  const [recusaDaArte, setRecusaDaArte] = useState('');
  const [aberta, setAberta] = useState<{ card: CardDaProducao; origem: HTMLElement | null; inicial: ProducaoLida | null } | null>(null);
  const [busca, setBusca] = useBuscaDaTela();
  // a escala da equipe (#320), por cima do Hoje: de onde abriu e em que equipe
  const [escalaAberta, setEscalaAberta] = useState<{ origem: HTMLElement; equipe: EquipeDaEscala } | null>(null);
  // a Sua semana (#561), que abre pela data do título
  // (abre também pelo endereço #/semana, o link das mensagens do Teams)
  const [semanaAberta, setSemanaAberta] = useState(() => pedeASuaSemana(location.hash));
  useEffect(() => {
    const noEndereco = () => pedeASuaSemana(location.hash) && setSemanaAberta(true);
    window.addEventListener('hashchange', noEndereco);
    return () => window.removeEventListener('hashchange', noEndereco);
  }, []);
  const avisos = useAvisosDoHoje();
  const enfeite = useEnfeite();
  // a caixinha do × do aviso e do Atribuir (#274); a das outras ações (a etapa, o prazo) vem dos hooks delas
  const [caixinhaDoAviso, setCaixinhaDoAviso] = useState<Desfazivel | null>(null);
  const designer = lido?.voce.designer ?? null;
  // #651: o que a primeira leitura abre já terminou de abrir
  const [assentado, setAssentado] = useState(false);
  const leu = !!lido;
  useEffect(() => {
    if (!leu) return;
    const t = setTimeout(() => setAssentado(true), semMovimento() ? 0 : DURACAO_VAGA + 40);
    return () => clearTimeout(t);
  }, [leu]);
  const roteiros = lido?.roteiros ?? null;
  const reler = useRef<() => unknown>(() => {});
  useRelerQuandoMudar(useCallback(() => reler.current(), []), { aoVoltar: true });
  // #411: as mudanças feitas na hora vão por cima da releitura que ainda não as traz (a mesma peça das Produções)
  const mudancasNaHora = useRef(criarMudancasNaHora<CardDaProducao>());
  const porNaTela = useRef<(c: CardDaProducao) => void>(() => {});
  useEffect(() => {
    if (!temBlocos) return;
    let vivo = true;
    const ler = (primeira: boolean) => {
      const vez = mudancasNaHora.current.comecarLeitura();
      // #481: as artes lidas chegam às Artes do card dos itens na tela, se nenhum pedido no card começou depois
      const chegou = artesDosCards.releitura();
      return lerHoje().then(
        (d) => {
          if (!vivo) return;
          const porCima = mudancasNaHora.current.porCima(vez);
          if (!porCima) return;
          setLido(d);
          setCards({ meus: d.meus, chegou: d.chegou });
          setExtras(d.extras);
          for (const [id, x] of Object.entries(d.extras)) if (x.artesDoCard) chegou(id, x);
          setPauta(d.pauta ?? null);
          setMudou(new Set(d.mudou ?? []));
          setErro('');
          setHoje(hojeEmSaoPaulo());
          setHojeDaPauta(diaDaPautaAgora());
          porCima.forEach((c) => porNaTela.current(c));
        },
        // na releitura, o erro não apaga os blocos que já estão à vista
        (e) => vivo && primeira && setErro(e instanceof Error ? e.message : 'Não deu para ler o Hoje.'),
      );
    };
    void ler(true);
    reler.current = () => ler(false);
    // como as Produções: a cada minuto com a aba à vista, e de novo quando a aba volta à vista
    const deNovo = () => document.visibilityState === 'visible' && void ler(false);
    const t = setInterval(deNovo, LER_ANDAMENTO_MS);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, [temBlocos]);

  // o Panorama e A equipe hoje (#274) contam a equipe inteira, que só o servidor tem: depois de uma mudança (o Produzir,
  // o Entregar, o Atribuir, o prazo), uma releitura logo depois da resposta acerta os números e a carga
  const releituraDaCoordenacao = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimeout(releituraDaCoordenacao.current ?? undefined), []);
  /** O card que mudou (a etapa, o card aberto, o prazo) vai para o bloco certo, na hora. */
  porNaTela.current = (c: CardDaProducao) => {
    if (designer) setCards((h) => comOCardNoHoje(h, c, designer));
    setPauta((p) => comOCardNaPauta(p, c));
    // #562: o card aberto que saiu dos blocos (o entregue, o devolvido à Entrada) mostra o card novo, não o de quando abriu
    setAberta((a) => (a?.card.id === c.id ? { ...a, card: c } : a));
    // no Panorama, o card inteiro muda no lugar (o prazo, a etapa) até a releitura
    setLido((l) => (l?.panorama ? { ...l, panorama: { ...l.panorama, atrasadas: l.panorama.atrasadas.map((a) => (a.card.id === c.id ? { ...a, card: c } : a)) } } : l));
    // em Hoje na edição (#275), também
    setLido((l) => (l?.edicao ? { ...l, edicao: { ...l.edicao, atrasadas: l.edicao.atrasadas.map((a) => (a.card.id === c.id ? { ...a, card: c } : a)) } } : l));
  };
  const aplicar = useCallback(
    (c: CardDaProducao, aCaminho = false) => {
      mudancasNaHora.current.mudou(c, aCaminho);
      porNaTela.current(c);
      if (coordena) {
        clearTimeout(releituraDaCoordenacao.current ?? undefined);
        releituraDaCoordenacao.current = setTimeout(() => reler.current(), 800);
      }
    },
    [designer, coordena],
  );
  const etapa = useEtapaDoCard({ designer, aplicar, reler: () => reler.current() });
  const prazo = useDefinirPrazo(aplicar);
  // o tom de cada etiqueta na pílula só de cor do card leve, o mesmo das Produções
  const tomDe = useTomDasEtiquetas();
  // no Hoje, o card seu só se entrega (o Sair do card e o Reabrir, #567, ficam nas Produções e no card aberto)
  const acoes = (c: CardDaProducao, noCardAberto = false) => (designer ? etapa.acoes(c, { voltas: noCardAberto }) : null);
  /** As ações do card das Demandas (#561), as do card leve das Produções: sem os botões da etapa (entrega-se no card
      aberto), com o "+" e o clique na sua bolinha que tira você. */
  const acoesDaDemanda = (c: CardDaProducao) => {
    if (!designer) return null;
    const mais = maisDoCard({ etapa: c.etapa, designers: c.designers, voce: designer, mexe: true });
    return { ...etapa.acoes(c), botoes: false, mais, juntar: () => etapa.juntar(c), sair: () => etapa.sairDoCard(c) };
  };

  /** Abrir o card limpa a marca "mudou" na hora (#271); o card aberto guarda no servidor que a pessoa o viu. */
  const tirarAMarca = (id: string) => setMudou((m) => (m.has(id) ? new Set([...m].filter((x) => x !== id)) : m));
  /** Abrir o card (o mesmo card aberto das Produções): #497, na hora, com a leitura que começou no toque, se já chegou. */
  const abrir = (card: CardDaProducao, origem: HTMLElement) => {
    tirarAMarca(card.id);
    setAberta({ card, origem, inicial: lidaParaAbrir(card.id) });
  };
  const fechar = useCallback(() => {
    setAberta(null);
    // o que mudou lá dentro (as artes, os caminhos) volta para os blocos; depois de o card aberto sair, para a leitura
    // esperar o "fechou o card" (#271) e a marca não voltar
    setTimeout(() => reler.current(), 0);
  }, []);
  // a volta da tela do roteiro (a regra do #228, como nas Produções): o card aberto fica anunciado para a saída e, na
  // volta, a rolagem de antes e o card de novo
  useFichaParaAVolta(aberta?.card.id);
  const voltou = useRef(!volta?.ficha);
  useEffect(() => {
    if (voltou.current || !volta?.ficha || !lido) return;
    voltou.current = true;
    const id = volta.ficha;
    rolarQuandoCouber(volta.rolagem, () => {
      const origem = document.querySelector<HTMLElement>(`[data-bloco] .prod-card[data-producao="${CSS.escape(id)}"]`);
      tirarAMarca(id);
      void lerProducaoAberta(id, { rapida: true }).then(
        (l) => l.card && setAberta({ card: l.card, origem, inicial: l }),
        () => {},
      );
    });
  }, [volta, lido]);
  // o card aberto volta para o card da tela: o que mudou de bloco (o Produzir no card aberto) é outro elemento, achado de novo
  useLayoutEffect(() => {
    if (!aberta || aberta.origem?.isConnected) return;
    const el = document.querySelector<HTMLElement>(`[data-bloco] .prod-card[data-producao="${CSS.escape(aberta.card.id)}"]`);
    if (el) setAberta((a) => a && { ...a, origem: el });
  });
  /** O clique no aviso leva ao card (o card aberto universal, crescendo do aviso); a menção abre a conversa junto. */
  const abrirDoAviso = (a: AvisoDoHoje, origem: HTMLElement) => {
    if (a.tipo === 'mencao') pedirConversa(a.producao);
    tirarAMarca(a.producao);
    // #441: a leitura rápida abre o card na hora; ele relê por inteiro
    void lerProducaoAberta(a.producao, { rapida: true }).then(
      (l) => l.card && setAberta({ card: l.card, origem, inicial: l }),
      (e) => avisos.recusar(`Não abriu o card: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`),
    );
  };
  /**
   * O Atribuir do Sem designer (#274), como o "+" dos designers do card aberto: o card sai do bloco na hora (ou vai aos
   * Meus cards, quando é você), com a caixinha do desfazer de sempre; o desfazer tira o designer de novo.
   */
  const atribuir = (c: CardDaProducao, nome: string) => {
    setRecusaDaArte('');
    aplicar({ ...c, designers: [...c.designers, nome] });
    const voltar = () => aplicar(c);
    mudarDesignerDaProducao(c.id, nome, true).then(
      (r) => {
        if (r.producao) aplicar(r.producao);
        if (r.aviso) setRecusaDaArte(r.aviso);
      },
      (e) => {
        voltar();
        setCaixinhaDoAviso(null);
        setRecusaDaArte(`Não atribuiu ${nome}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
      },
    );
    const id = `atribuir:${c.id}:${Date.now()}`;
    const claquete = apelidoDaProducao(c.id) || c.claquete;
    setCaixinhaDoAviso({
      id,
      texto: (
        <>
          Você atribuiu <b>{nome}</b> a {claquete}.
        </>
      ),
      desfazer: () => {
        setCaixinhaDoAviso(null);
        voltar();
        mudarDesignerDaProducao(c.id, nome, false).then(
          (r) => r.producao && aplicar(r.producao),
          (e) => {
            reler.current();
            setRecusaDaArte(`Não desfez: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
          },
        );
      },
      fechar: () => setCaixinhaDoAviso((x) => (x?.id === id ? null : x)),
    });
  };
  /** A linha curta do Panorama leva ao card no bloco dele: a rolagem até ele e o foco. */
  const irAoCard = (id: string, bloco: IdDoBloco) => {
    const el = document.querySelector<HTMLElement>(`.hoje-grupo[data-bloco="${bloco}"] .prod-card[data-producao="${CSS.escape(id)}"]`);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: semMovimento() ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  };

  /** O × do aviso, com a caixinha do desfazer de sempre. */
  const tirarOAviso = (a: AvisoDoHoje) => {
    avisos.tirar(a);
    const id = `aviso:${a.id}:${Date.now()}`;
    setCaixinhaDoAviso({ id, texto: <>Você tirou o aviso de {a.quem.nome}.</>, desfazer: () => (setCaixinhaDoAviso(null), avisos.voltar(a)), fechar: () => setCaixinhaDoAviso((c) => (c?.id === id ? null : c)) });
  };
  // #570: de folga hoje (pela escala da arte), o Chegou começa recolhido e o Produzir diz a folga ao lado do Desfazer,
  // sem perguntar antes
  const deFolga = deFolgaHoje(lido?.escala?.minhas, hoje);
  const produziu = etapa.desfazivel?.antes.etapa === 'entrada' && etapa.desfazivel.depois.etapa === 'produzindo';
  // a caixinha é uma só: a ação nova (a etapa, o prazo) toma o lugar da do aviso
  const caixinhaDaEtapa = deFolga && produziu && etapa.caixinha ? { ...etapa.caixinha, texto: <>{etapa.caixinha.texto} Você está de folga hoje.</> } : etapa.caixinha;
  const outraCaixinha = prazo.desfazivel ?? caixinhaDaEtapa;
  useEffect(() => {
    if (outraCaixinha) setCaixinhaDoAviso(null);
  }, [outraCaixinha?.id]);
  const daPauta = pauta ? [...pauta.hoje, ...pauta.proximos].map((i) => i.card) : [];
  const doPanorama = (lido?.panorama?.atrasadas ?? []).filter((a) => !apagadas.has(a.card.id));
  const daEdicao = (lido?.edicao?.atrasadas ?? []).filter((a) => !apagadas.has(a.card.id));
  const cardAberto = aberta && ([...cards.meus, ...cards.chegou, ...daPauta, ...doPanorama.map((a) => a.card), ...daEdicao.map((a) => a.card), ...(lido?.noAr ?? [])].find((c) => c.id === aberta.card.id) ?? aberta.card);

  const meus = cards.meus.filter((c) => casa(c, busca));
  const chegou = cards.chegou.filter((c) => casa(c, busca));
  const buscando = !!busca.trim();
  // todo bloco recolhe (#333), lembrado por pessoa; O resto do ciclo (#273) começa recolhido; a busca abre todos
  const recolheDoBloco = useBlocosRecolhidos(buscando, deFolga);
  const minhaPauta = (pauta?.hoje ?? []).filter((i) => casa(i.card, busca));
  const proximos = (pauta?.proximos ?? []).filter((i) => casa(i.card, busca));
  // os do Redator (#273)
  const escrevendo = (roteiros?.escrevendo ?? []).filter((r) => casaORoteiro(r, busca));
  const voltouParaVoce = (roteiros?.voltou ?? []).filter((r) => casaORoteiro(r, busca));
  const restoDoCiclo = (roteiros?.ciclo ?? []).filter((r) => casaORoteiro(r, busca));
  // o Para aprovar (#425): os roteiros em aprovação, do que espera há mais tempo ao mais novo
  const paraAprovar = (lido?.paraAprovar ?? []).map(paraAprovarNoItem).filter(({ r, mandou }) => casaORoteiro(r, busca) || (!!mandou && nomeComparavel(mandou).includes(nomeComparavel(busca))));
  /** Abrir o roteiro: o escrito na folha de escrita, o que chegou de fora para ler; a Produção dele conta como vista. */
  const abrirORoteiro = (r: RoteiroNoHoje) => {
    if (r.producao) {
      tirarAMarca(r.producao);
      marcarCardAberto(r.producao);
    }
    if (r.escrito) caminhosDosRoteiros?.abrirEscrito(r.escrito);
    else caminhosDosRoteiros?.abrirRoteiro(r.id);
  };
  const itemDoRoteiro = (r: RoteiroNoHoje) => (
    <ItemDoRoteiro
      r={r}
      hoje={hoje}
      mudou={!!r.producao && mudou.has(r.producao)}
      abrir={() => abrirORoteiro(r)}
      botao={
        r.estado === 'escrevendo' && r.escrito ? (
          <button type="button" className="botao hoje-continuar" onClick={() => abrirORoteiro(r)}>
            Continuar
          </button>
        ) : undefined
      }
    />
  );

  // os do Produtor do design (#274)
  const equipe = lido?.equipe ?? [];
  // a escala das barrinhas é a da equipe inteira, a mesma com a busca ligada
  const maiorCarga = Math.max(0, ...equipe.map((p) => p.carga.andamento));
  const atrasadas = doPanorama.filter((a) => casa(a.card, busca));
  const daEquipe = equipe.filter((p) => !buscando || nomeComparavel(p.nome).includes(nomeComparavel(busca)));
  /** O item inteiro do Panorama: o card da equipe, sem os botões (é de outra pessoa), com quem está de folga. */
  const itemDoPanorama = (c: CardDaProducao) => {
    const fora = c.designers.filter((d) => equipe.some((p) => nomeComparavel(p.nome) === nomeComparavel(d) && foraHoje(p.hoje)));
    return (
      <CardDaTela
        como="div"
        c={c}
        hoje={hoje}
        acoes={null}
        abrir={(el) => abrir(c, el)}
        forma={{ forma: 'item', mudou: mudou.has(c.id) && aberta?.card.id !== c.id, depoisDoPrazo: fora.length > 0 && <span className="hoje-fora">{fora.map((d) => d.split(' ')[0]).join(', ')} {fora.length === 1 ? 'ausente' : 'ausentes'} hoje</span> }}
      />
    );
  };
  // #573: a linha curta do Panorama abre o card, como o item inteiro
  const atrasadaNoPanorama = (a: AtrasadaNoPanorama) => (a.curta ? <LinhaCurta c={a.card} onde={a.curta} abre ir={(el) => abrir(a.card, el)} /> : itemDoPanorama(a.card));

  // os do Produtor da edição (#275)
  const atrasadasNaEdicao = daEdicao.filter((a) => casa(a.card, busca));
  const sobrou = (lido?.edicao?.sobrou ?? []).filter((x) => !apagadas.has(x.producao));
  // a atrasada que já diz "sem editor" na linha dela entra só na conta do Sobrou, sem o nome de novo (#645)
  const jaDizSemEditor = new Set(daEdicao.filter((a) => !a.curta && !a.editor).map((a) => a.card.id));
  const sobrouSemLinha = sobrou.filter((x) => !jaDizSemEditor.has(x.producao));
  const amanha = lido?.amanha ?? null;
  const ausencias = (lido?.ausencias ?? []).filter((a) => casaAAusencia(a, busca));
  // o No ar hoje do Convidado liberado (#276), sem o card apagado no card aberto
  const todasNoAr = (lido?.noAr ?? []).filter((c) => !apagadas.has(c.id));
  const noAr = todasNoAr.filter((c) => casa(c, busca));
  /** O item inteiro de Hoje na edição: o card sem os botões da etapa (é da arte), a etapa como a Pauta escreve, quem
      edita hoje (ou "sem editor") e "no ar hoje". */
  const itemDaEdicao = (a: AtrasadaNaEdicao) => (
    <CardDaTela
      como="div"
      c={a.card}
      hoje={hoje}
      acoes={null}
      abrir={(el) => abrir(a.card, el)}
      forma={{
        forma: 'item',
        mudou: mudou.has(a.card.id) && aberta?.card.id !== a.card.id,
        depoisDoPrazo: (
          <>
            <span className="pauta-producao" data-etapa={a.card.etapa}>
              <span className="pauta-etapa">{ROTULO_DA_ETAPA_NA_PAUTA[a.card.etapa]}</span>
            </span>
            {a.editor ? <span className="hoje-dia">com {a.editor}</span> : <span className="hoje-fora">sem editor</span>}
            {a.noAr && <span className="hoje-noar">no ar hoje</span>}
          </>
        ),
      }}
    />
  );
  const atrasadaNaEdicao = (a: AtrasadaNaEdicao) => (a.curta ? <LinhaCurta c={a.card} onde={a.curta} ir={() => irAoCard(a.card.id, a.curta!)} /> : itemDaEdicao(a));

  const chegouEm = (c: CardDaProducao) => quandoChegou(extras[c.id]?.entradaEm, hoje);
  const item = (c: CardDaProducao) => (
    <CardDaTela
      como="div"
      c={c}
      hoje={hoje}
      acoes={acoes(c)}
      abrir={(el) => abrir(c, el)}
      forma={{
        forma: 'item',
        mudou: mudou.has(c.id) && aberta?.card.id !== c.id,
        // #571: o card cujo roteiro espera a revisão diz "falta revisar", com o caminho para ela
        depoisDoPrazo: (chegouEm(c) || c.faltaRevisar) && (
          <>
            {chegouEm(c) && <span className="hoje-chegou">{chegouEm(c)}</span>}
            {c.faltaRevisar && <FaltaRevisar roteiro={c.faltaRevisar} />}
          </>
        ),
        // no Sem designer (#274), o Atribuir ao lado do Produzir
        antesDosBotoes: coordena && lido?.designers && <AtribuirNoItem c={c} designers={lido.designers} equipe={equipe} atribuir={(nome) => atribuir(c, nome)} />,
      }}
    />
  );

  /** O item da pauta do Editor (#272): o card sem os botões da etapa (a edição se entrega no card aberto), a etapa da
      arte escrita como na Pauta ("Arte OK") e, nos Próximos dias, o dia; na arte pronta, o copiar do output (de
      onde a edição pega as artes para importar). */
  const itemDaPauta = (c: CardDaProducao, dia?: { dia: string; de: 'pauta' | 'exibe' }) => (
    <CardDaTela
      como="div"
      c={c}
      hoje={hoje}
      acoes={null}
      abrir={(el) => abrir(c, el)}
      forma={{
        forma: 'item',
        mudou: mudou.has(c.id) && aberta?.card.id !== c.id,
        depoisDoPrazo: (
          <>
            <span className="pauta-producao" data-etapa={c.etapa}>
              <span className="pauta-etapa">{ROTULO_DA_ETAPA_NA_PAUTA[c.etapa]}</span>
            </span>
            {!dia && <EditadaNoHoje linha={editadas.get(c.id)} />}
            {dia && <span className="hoje-dia">{dia.de === 'pauta' ? `na pauta ${diaEscrito(dia.dia, hojeDaPauta)}` : `vai ao ar ${diaEscrito(dia.dia, hoje)}`}</span>}
          </>
        ),
        antesDosBotoes: lido && c.etapa === 'entregue' && <CopiarASaida c={c} extras={extras[c.id]} raizes={lido.raizes} caminhosDeRede={lido.caminhosDeRede} />,
      }}
    />
  );

  const listaDoChegou = (
    <ul className="hoje-lista">
      <Vagas itens={chegou} chave={(c) => c.id} como="li" vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>nada sem designer</Vazio>}>
        {item}
      </Vagas>
    </ul>
  );
  // os Avisos (#270): o grupo abre a vaga dele quando chega o primeiro e fecha quando sai o último
  const todosOsAvisos = avisos.avisos ?? [];
  const osAvisos = (
    <Vagas itens={todosOsAvisos.filter((a) => casaOAviso(a, busca))} chave={(a) => a.id} como="li" vazio={buscando ? <NadaNaBusca termo={busca} /> : null}>
      {(a) => <AvisoNoHoje a={a} hoje={hoje} curto abrir={(origem) => abrirDoAviso(a, origem)} tirar={() => tirarOAviso(a)} />}
    </Vagas>
  );
  // as Demandas (#561): o card leve das Produções, sem o Entregar (marcar as artes, copiar o output e entregar ficam no card aberto)
  const demanda = (c: CardDaProducao) => <CardDaTela como="div" c={c} hoje={hoje} acoes={acoesDaDemanda(c)} abrir={(el) => abrir(c, el)} forma={{ forma: 'leve', sigla: true, tomDe, mudou: mudou.has(c.id) && aberta?.card.id !== c.id }} />;

  // #624: sem a leitura (carregando ou com erro), o bloco não tem contador: o 0 diria que não há nada. O Panorama, A
  // equipe hoje e o Sem designer só contam com o que o servidor contou (o `panorama`); sem ele, dizem que não deu
  const conta = (n: number) => (lido ? n : undefined);
  const contouAEquipe = !!lido?.panorama;
  const naoContou = <Vazio pequeno>não deu para contar</Vazio>;
  // #630 (A-S1): o bloco lido sem nada vira uma linha só, recolhida, com a frase do vazio; carregando ou com a leitura
  // que falhou, fica como é. #638: na busca, o bloco sem achado também é uma linha só, com o "nada com …" (sem o 0);
  // `nadaNaBusca` é para o bloco que conta tudo mas mostra só o que a busca acha
  const vazioSe = (nada: boolean, frase: string, nadaNaBusca = nada) => (lido && (buscando ? nadaNaBusca : nada) ? (buscando ? `nada com “${busca.trim()}”` : frase) : undefined);
  const bloco = (id: IdDoBloco): ReactNode => {
    if (id === 'aprovar')
      return (
        <GrupoDoHoje key={id} id={id} icone="folha" titulo="Para aprovar" n={conta(paraAprovar.length)} rotulo={`${paraAprovar.length} ${paraAprovar.length === 1 ? 'roteiro para aprovar' : 'roteiros para aprovar'}`} recolhe={recolheDoBloco(id)} vazio={vazioSe(!paraAprovar.length, 'nenhum roteiro esperando aprovação')} corpo="linhas">
          <ul className="hoje-lista">
            <Vagas itens={paraAprovar} chave={(x) => x.r.id} como="li" vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>nenhum roteiro esperando aprovação</Vazio>}>
              {({ r, pedido }) => <ItemDoRoteiro r={r} hoje={hoje} mudou={false} abrir={() => caminhosDosRoteiros?.abrirEscrito(r.id)} pedido={pedido} />}
            </Vagas>
          </ul>
        </GrupoDoHoje>
      );
    if (id === 'escrevendo')
      return (
        <GrupoDoHoje key={id} id={id} icone="lapis" titulo="Escrevendo" n={conta(escrevendo.length)} rotulo={`${escrevendo.length} ${escrevendo.length === 1 ? 'roteiro sendo escrito' : 'roteiros sendo escritos'}`} recolhe={recolheDoBloco(id)} vazio={caminhosDosRoteiros ? undefined : vazioSe(!escrevendo.length, 'nenhum roteiro sendo escrito')} corpo="linhas">
          <ul className="hoje-lista">
            <Vagas itens={escrevendo} chave={(r) => r.id} como="li" vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>nenhum roteiro sendo escrito</Vazio>}>
              {itemDoRoteiro}
            </Vagas>
          </ul>
          {/* #651: o lugar do botão é reservado desde o começo, e ele só aparece quando as vagas da primeira leitura
              pararam de empurrá-lo (ou quando ela falha) */}
          {caminhosDosRoteiros && (
            <div className={`hoje-bloco-pe${assentado || erro ? '' : ' esperando'}`}>
              <BotaoNovoRoteiro comecar={caminhosDosRoteiros.comecarNovo} />
            </div>
          )}
        </GrupoDoHoje>
      );
    if (id === 'voltou')
      return (
        <GrupoDoHoje key={id} id={id} icone="desfazer" titulo="Voltou para você" n={conta(voltouParaVoce.length)} rotulo={`${voltouParaVoce.length} ${voltouParaVoce.length === 1 ? 'roteiro voltou' : 'roteiros voltaram'}`} recolhe={recolheDoBloco(id)} vazio={vazioSe(!voltouParaVoce.length, 'nada voltou para você')} corpo="linhas">
          <ul className="hoje-lista">
            <Vagas itens={voltouParaVoce} chave={(r) => r.id} como="li" vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>nada voltou para você</Vazio>}>
              {itemDoRoteiro}
            </Vagas>
          </ul>
        </GrupoDoHoje>
      );
    if (id === 'ciclo')
      return (
        <GrupoDoHoje key={id} id={id} icone="etapas" titulo="O resto do ciclo" n={conta(restoDoCiclo.length)} rotulo={plural(restoDoCiclo.length, 'roteiro no ciclo', 'roteiros no ciclo')} recolhe={recolheDoBloco(id)} vazio={vazioSe(!restoDoCiclo.length, 'nenhum roteiro seu no ciclo')} corpo="linhas">
          <ul className="hoje-lista">
            <Vagas itens={restoDoCiclo} chave={(r) => r.id} como="li" vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>nenhum roteiro seu no ciclo</Vazio>}>
              {itemDoRoteiro}
            </Vagas>
          </ul>
        </GrupoDoHoje>
      );
    if (id === 'recado') {
      // o recado do dia da coordenação (a peça da Pauta), abrindo a vaga quando chega e fechando quando sai
      const recado = pauta?.recado ?? [];
      return (
        <Vagas key={id} itens={recado.length ? [id] : []} chave={(k) => k}>
          {() => <RecadoDoDia linhas={recado} dia={hojeDaPauta} hoje={hojeDaPauta} assinado />}
        </Vagas>
      );
    }
    if (id === 'pauta') {
      const sub = [turnoEscrito(pauta?.turno ?? null), pauta?.ilha ?? ''].filter(Boolean).join(' · ');
      return (
        <GrupoDoHoje key={id} id={id} icone="edicao" titulo="Minha pauta" sub={sub || undefined} n={conta(minhaPauta.length)} rotulo={`${minhaPauta.length} ${minhaPauta.length === 1 ? 'claquete sua hoje' : 'claquetes suas hoje'}`} recolhe={recolheDoBloco(id)} vazio={vazioSe(!minhaPauta.length && !pauta?.erro, 'nada na sua pauta hoje')} corpo="linhas">
          <ul className="hoje-lista">
            <Vagas itens={minhaPauta} chave={(i) => i.card.id} como="li" vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>{pauta?.erro ? 'a Pauta não respondeu' : 'nada na sua pauta hoje'}</Vazio>}>
              {(i) => itemDaPauta(i.card)}
            </Vagas>
          </ul>
        </GrupoDoHoje>
      );
    }
    if (id === 'proximos')
      return (
        <GrupoDoHoje key={id} id={id} icone="semana" titulo="Próximos dias" n={conta(proximos.length)} rotulo={`${proximos.length} ${proximos.length === 1 ? 'claquete nos próximos dias' : 'claquetes nos próximos dias'}`} recolhe={recolheDoBloco(id)} vazio={vazioSe(!proximos.length && !pauta?.erro, 'nada nos próximos dias')} corpo="linhas">
          <ul className="hoje-lista">
            <Vagas itens={proximos} chave={(i) => i.card.id} como="li" vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>nada nos próximos dias</Vazio>}>
              {(i) => itemDaPauta(i.card, i)}
            </Vagas>
          </ul>
        </GrupoDoHoje>
      );
    if (id === 'escalar') {
      if (!comOEscalar) return null;
      // #585: as chamadas sem dia, com o que cada uma espera e o "Pôr em…" os editores de hoje; e, por dia, as que
      // ficaram no rascunho, com o Publicar no Montar a pauta daquele dia. Sem nada esperando, o bloco fecha a vaga
      const { vistas, destinos, noRascunho, porEm, erro, aviso } = paraEscalar;
      const casa = (texto: string) => !buscando || nomeComparavel(texto).includes(nomeComparavel(busca));
      const linhas: ({ k: 'claquete'; c: NonNullable<typeof vistas>[number] } | { k: 'rascunho'; dia: string; claquetes: string[] })[] = [
        ...(vistas ?? []).filter((c) => casa(c.claquete)).map((c) => ({ k: 'claquete' as const, c })),
        ...noRascunho.map((r) => ({ k: 'rascunho' as const, dia: r.dia, claquetes: r.claquetes.filter(casa) })).filter((r) => r.claquetes.length),
      ];
      const n = vistas?.length ?? 0;
      const tem = n > 0 || noRascunho.length > 0 || !!erro || !!aviso;
      return (
        <Vagas key={id} itens={tem ? [id] : []} chave={(k) => k}>
          {() => (
            <GrupoDoHoje id={id} icone="lista" titulo="Para escalar" n={n} rotulo={`${n} ${n === 1 ? 'chamada sem dia' : 'chamadas sem dia'}`} recolhe={recolheDoBloco(id)} corpo="linhas">
              <ul className="hoje-lista">
                <Vagas itens={linhas} chave={(l) => (l.k === 'claquete' ? l.c.chave : `rascunho-${l.dia}`)} como="li" vazio={buscando ? <NadaNaBusca termo={busca} /> : null}>
                  {(l) =>
                    l.k === 'claquete' ? (
                      <ResumoNoHoje
                        id={`escalar-${l.c.chave}`}
                        titulo={<span className="prod-claquete"><NomeDaClaquete naPauta daProducao nome={l.c.claquete} versoes={versoesDaClaqueteParaEscolher(l.c)} /></span>}
                        estado={l.c.etapa}
                        botao={destinos.length > 0 && <EscolherDestino titulo={`Pôr ${l.c.claquete} em…`} nota={diaCurto(hoje)} destinos={destinos} escolher={(v) => porEm(l.c, v)} />}
                      >
                        <span className="hoje-resumo-n">
                          {ROTULO_DA_ETAPA_NA_PAUTA[l.c.etapa]}
                          {l.c.pracas.length > 0 && <> · {l.c.pracas.join(', ')}</>}
                        </span>
                      </ResumoNoHoje>
                    ) : (
                      <ResumoNoHoje
                        id={`rascunho-${l.dia}`}
                        titulo={`No rascunho de ${diaEscrito(l.dia, hojeDaPauta)}`}
                        estado="escrevendo"
                        botao={montar && <IrAoAtalho rotulo="Publicar" descricao={`Publicar a pauta de ${diaEscrito(l.dia, hojeDaPauta)} no Montar a pauta`} ir={() => montar(l.dia)} />}
                      >
                        <span className="hoje-resumo-n">
                          <NumeroQueConta valor={l.claquetes.length} um="esperando publicar" varios="esperando publicar" />
                        </span>
                        <ClaquetesDoResumo nomes={l.claquetes} versoesDe={(n) => paraEscalar.versoesNoRascunho(l.dia, n)} />
                      </ResumoNoHoje>
                    )
                  }
                </Vagas>
              </ul>
              {(erro || aviso) && (
                <p className="hoje-escalar-aviso" role="status">
                  {erro || aviso}
                </p>
              )}
            </GrupoDoHoje>
          )}
        </Vagas>
      );
    }
    if (id === 'edicao') {
      const nomesQueSobraram = sobrouSemLinha.map((x) => apelidoDaProducao(x.producao) || x.claquete);
      const sobrouNaBusca = buscando ? sobrouSemLinha.filter((x) => nomeComparavel(x.claquete).includes(nomeComparavel(busca))) : sobrou;
      // a linha do que sobrou abre e fecha a vaga dela junto com as atrasadas
      const linhas: ({ k: 'sobrou' } | { k: 'card'; a: AtrasadaNaEdicao })[] = [...atrasadasNaEdicao.map((a) => ({ k: 'card' as const, a })), ...(sobrouNaBusca.length ? [{ k: 'sobrou' as const }] : [])];
      // o número do bloco conta claquetes: a atrasada que também sobrou conta uma vez
      const n = new Set([...daEdicao.map((a) => a.card.id), ...sobrou.map((x) => x.producao)]).size;
      return (
        <GrupoDoHoje key={id} id={id} icone="relogio" titulo="Hoje na edição" n={conta(n)} rotulo={`${daEdicao.length} ${daEdicao.length === 1 ? 'arte atrasada' : 'artes atrasadas'}${sobrou.length ? `, ${sobrou.length} sem editor` : ''}`} recolhe={recolheDoBloco(id)} vazio={vazioSe(!linhas.length && !lido?.edicao?.erro, 'nada atrasado na edição hoje')} corpo="linhas">
          <ul className="hoje-lista">
            <Vagas
              itens={linhas}
              chave={(l) => (l.k === 'card' ? l.a.card.id : 'sobrou')}
              como="li"
              vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>{lido.edicao?.erro ? 'a Pauta não respondeu' : 'nada atrasado na edição hoje'}</Vazio>}
            >
              {(l) =>
                l.k === 'card' ? (
                  atrasadaNaEdicao(l.a)
                ) : (
                  <ResumoNoHoje
                    id="sobrou"
                    titulo="Sobrou · sem editor"
                    estado="falta"
                    botao={montar && <IrAoAtalho rotulo="Distribuir" descricao="Distribuir o que sobrou no Montar a pauta de hoje" ir={() => montar(hojeDaPauta)} />}
                  >
                    <span className="hoje-resumo-n">
                      <NumeroQueConta valor={sobrou.length} um="hoje" varios="hoje" />
                    </span>
                    <ClaquetesDoResumo nomes={nomesQueSobraram} total={sobrou.length} />
                  </ResumoNoHoje>
                )
              }
            </Vagas>
          </ul>
        </GrupoDoHoje>
      );
    }
    if (id === 'amanha') {
      const sem = amanha?.semProducao ?? [];
      const semNaBusca = buscando ? sem.filter((t) => nomeComparavel(t).includes(nomeComparavel(busca))) : sem;
      const linhas = amanha ? [...(!buscando ? ['pauta'] : []), ...(semNaBusca.length ? ['sem-producao'] : [])] : [];
      return (
        <GrupoDoHoje key={id} id={id} icone="calendario" titulo="Amanhã" sub={amanha ? diaComASemana(amanha.dia) : undefined} recolhe={recolheDoBloco(id)} vazio={vazioSe(false, '', !linhas.length)} corpo="linhas">
          <ul className="hoje-lista">
            <Vagas itens={linhas} chave={(k) => k} como="li" vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : null}>
              {(k) =>
                k === 'pauta' && amanha ? (
                  <ResumoNoHoje
                    id="pauta-amanha"
                    titulo="A pauta de amanhã"
                    estado={amanha.estado === 'publicado' ? 'ok' : amanha.estado === 'vazio' ? 'entrada' : 'escrevendo'}
                    etiqueta={
                      <span className="hoje-estado-da-pauta" data-estado={amanha.estado}>
                        {ESTADO_DA_PAUTA[amanha.estado]}
                      </span>
                    }
                    botao={montar && <IrAoAtalho rotulo="Montar" descricao="Montar a pauta de amanhã" ir={() => montar(amanha.dia)} />}
                  >
                    <span className="hoje-resumo-n">
                      <NumeroQueConta valor={amanha.claquetes} um="claquete" varios="claquetes" />
                    </span>
                    <span className={`hoje-resumo-n${amanha.semEditor ? ' tarde' : ''}`}>
                      <NumeroQueConta valor={amanha.semEditor} um="sem editor" varios="sem editor" />
                    </span>
                    <span className="hoje-resumo-n">
                      <NumeroQueConta valor={amanha.ausencias} um="ausência" varios="ausências" />
                    </span>
                  </ResumoNoHoje>
                ) : (
                  <ResumoNoHoje
                    id="sem-producao"
                    titulo="Claquetes sem Produção"
                    estado="entrada"
                    botao={montar && amanha && <IrAoAtalho rotulo="Ver" descricao="Ver as claquetes sem Produção no Montar a pauta de amanhã" ir={() => montar(amanha.dia)} />}
                  >
                    <span className="hoje-resumo-n">
                      <NumeroQueConta valor={sem.length} um="amanhã" varios="amanhã" />
                    </span>
                    <ClaquetesDoResumo nomes={semNaBusca} />
                  </ResumoNoHoje>
                )
              }
            </Vagas>
          </ul>
        </GrupoDoHoje>
      );
    }
    if (id === 'pendencias') {
      const todos = lido?.pendencias ?? [];
      const itens = todos.filter((i) => casaComALinha(i, busca));
      return (
        <GrupoDoHoje key={id} id={id} icone="atencao" titulo="Pendências" n={conta(todos.length)} rotulo={`${todos.length} ${todos.length === 1 ? 'assunto' : 'assuntos'}`} recolhe={recolheDoBloco(id)} vazio={vazioSe(!todos.length, 'nada a resolver', !itens.length)} corpo="linhas">
          <ul className="hoje-lista">
            <Vagas itens={itens} chave={(i) => i.id} como="li" vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>nada a resolver</Vazio>}>
              {(i) => <LinhaDoBlocoPendenciasNoHoje i={i} hoje={hoje} ir={irDoBlocoPendencias} />}
            </Vagas>
          </ul>
        </GrupoDoHoje>
      );
    }
    if (id === 'noar')
      return (
        <GrupoDoHoje key={id} id={id} icone="tela" titulo="No ar hoje" n={conta(todasNoAr.length)} rotulo={`${todasNoAr.length} no ar hoje`} recolhe={recolheDoBloco(id)} vazio={vazioSe(!todasNoAr.length, 'nada vai ao ar hoje', !noAr.length)} corpo="linhas">
          <ul className="hoje-lista">
            <Vagas itens={noAr} chave={(c) => c.id} como="li" vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>nada vai ao ar hoje</Vazio>}>
              {(c) => <CardDaTela como="div" c={c} hoje={hoje} acoes={null} abrir={(el) => abrir(c, el)} forma={{ forma: 'item' }} />}
            </Vagas>
          </ul>
        </GrupoDoHoje>
      );
    if (id === 'ausencias') {
      const todas = lido?.ausencias ?? [];
      return (
        <GrupoDoHoje key={id} id={id} icone="pessoa" titulo="Ausências" n={conta(todas.length)} rotulo={`${todas.length} ${todas.length === 1 ? 'ausência nova' : 'ausências novas'}`} recolhe={recolheDoBloco(id)} vazio={vazioSe(!todas.length, 'nenhuma ausência nova', !ausencias.length)} corpo="linhas">
          <ul className="hoje-lista">
            <Vagas itens={ausencias} chave={(a) => a.id} como="li" vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>nenhuma ausência nova</Vazio>}>
              {(a) => <AusenciaNoHoje a={a} hoje={hoje} />}
            </Vagas>
          </ul>
        </GrupoDoHoje>
      );
    }
    if (id === 'meus')
      return (
        <GrupoDoHoje key={id} id={id} icone="colunas" titulo="Demandas" n={conta(meus.length)} rotulo={plural(meus.length, 'card seu', 'cards seus')} recolhe={recolheDoBloco(id)} vazio={vazioSe(!meus.length, 'nenhum card seu')} corpo="cards">
          <GradeDeCards rotulo="Demandas">
            <Vagas itens={meus} chave={(c) => c.id} como="li" vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>nenhum card seu</Vazio>}>
              {demanda}
            </Vagas>
          </GradeDeCards>
        </GrupoDoHoje>
      );
    if (id === 'chegou')
      return (
        <GrupoDoHoje key={id} id={id} icone="baixar" titulo="Chegou" n={conta(chegou.length)} rotulo={plural(chegou.length, 'card sem designer', 'cards sem designer')} recolhe={recolheDoBloco(id)} vazio={vazioSe(!chegou.length, 'nada sem designer')} corpo="linhas">
          {listaDoChegou}
        </GrupoDoHoje>
      );
    if (id === 'semdesigner')
      return (
        <GrupoDoHoje key={id} id={id} icone="pessoas" titulo="Sem designer" n={contouAEquipe ? chegou.length : undefined} rotulo={`${chegou.length} sem designer`} recolhe={recolheDoBloco(id)} vazio={vazioSe(contouAEquipe && !chegou.length, 'nada sem designer')} corpo="linhas">
          <ul className="hoje-lista">
            <Vagas itens={chegou} chave={(c) => c.id} como="li" vazio={!lido ? null : !contouAEquipe ? naoContou : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>nada sem designer</Vazio>}>
              {item}
            </Vagas>
          </ul>
        </GrupoDoHoje>
      );
    if (id === 'panorama') {
      const n = lido?.panorama?.numeros;
      return (
        <GrupoDoHoje key={id} id={id} icone="andamento" titulo="Panorama" recolhe={recolheDoBloco(id)} vazio={vazioSe(contouAEquipe && !atrasadas.length && (!n || !(n.atrasadas || n.semDesigner || n.produzindo || n.entreguesHoje)), 'nada atrasado')} corpo="linhas">
          {n && (
            <div className="hoje-numeros" role="group" aria-label="Os números da equipe hoje">
              <span className={`hoje-numero${n.atrasadas ? ' tarde' : ''}`} data-numero="atrasadas">
                <NumeroQueConta valor={n.atrasadas} um="atrasada" varios="atrasadas" />
              </span>
              {/* #573: o número que tem filtro nas Produções leva a elas, com o filtro ligado */}
              {producoes ? (
                <button type="button" className="hoje-numero hoje-numero-leva" data-numero="sem-designer" title="Ver nas Produções, só as sem designer" onClick={() => producoes({ semDesigner: true, meus: false })}>
                  <NumeroQueConta valor={n.semDesigner} um="sem designer" varios="sem designer" />
                </button>
              ) : (
                <span className="hoje-numero" data-numero="sem-designer">
                  <NumeroQueConta valor={n.semDesigner} um="sem designer" varios="sem designer" />
                </span>
              )}
              <span className="hoje-numero" data-numero="produzindo">
                <NumeroQueConta valor={n.produzindo} um="produzindo" varios="produzindo" />
              </span>
              <span className="hoje-numero" data-numero="entregues-hoje">
                <NumeroQueConta valor={n.entreguesHoje} um="entregue hoje" varios="entregues hoje" />
              </span>
            </div>
          )}
          <ul className="hoje-lista" aria-label="As atrasadas">
            <Vagas itens={atrasadas} chave={(a) => a.card.id} como="li" vazio={!lido ? null : !contouAEquipe ? naoContou : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>nada atrasado</Vazio>}>
              {atrasadaNoPanorama}
            </Vagas>
          </ul>
        </GrupoDoHoje>
      );
    }
    if (id === 'equipe')
      return (
        <GrupoDoHoje key={id} id={id} icone="arte" titulo="A equipe hoje" n={contouAEquipe ? equipe.length : undefined} rotulo={`${equipe.length} ${equipe.length === 1 ? 'pessoa da arte' : 'pessoas da arte'}`} recolhe={recolheDoBloco(id)} vazio={vazioSe(contouAEquipe && !equipe.length && !lido?.totalDaEquipe, 'ninguém na escala da arte', contouAEquipe && !daEquipe.length)} corpo="linhas">
          {/* #573: o total, com cada card uma vez (o dividido entre duas pessoas conta para cada uma, embaixo) */}
          {lido?.totalDaEquipe && (
            <p className="hoje-equipe-total" aria-label="O total da equipe">
              <span className="hoje-equipe-total-rotulo">Na equipe</span>
              <CargaNaBarra trabalho={lido.totalDaEquipe} />
              {lido.totalDaEquipe.divididos > 0 && <small className="hoje-equipe-total-nota">{lido.totalDaEquipe.divididos === 1 ? 'o card dividido conta uma vez' : `os ${lido.totalDaEquipe.divididos} cards divididos contam uma vez`}</small>}
            </p>
          )}
          <ul className="hoje-lista">
            <Vagas itens={daEquipe} chave={(p) => p.email} como="li" vazio={!lido ? null : !contouAEquipe ? naoContou : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>ninguém na escala da arte</Vazio>}>
              {(p) => <PessoaNaEquipe p={p} escala={maiorCarga} />}
            </Vagas>
          </ul>
        </GrupoDoHoje>
      );
    // os Avisos (#270): o grupo abre a vaga dele quando chega o primeiro e fecha quando sai o último
    return (
      <Vagas key={id} itens={todosOsAvisos.length ? [id] : []} chave={(k) => k}>
        {() => (
          <GrupoDoHoje id={id} icone="comentario" titulo="Avisos" n={todosOsAvisos.length} rotulo={plural(todosOsAvisos.length, 'aviso', 'avisos')} recolhe={recolheDoBloco(id)} corpo="linhas">
            <ul className="hoje-lista">{osAvisos}</ul>
          </GrupoDoHoje>
        )}
      </Vagas>
    );
  };

  /* as colunas (hoje-colunas): o trabalho da pessoa | o que chega para ela | os Avisos */
  // #630 (A-S1), #636: o bloco de designer ou de editor é de quem tem o papel ou o nome ligado, já desde o carregamento;
  // no "ver como" (#276), o Administrador vê os blocos do papel inteiro, como o papel os vê
  const doPapel = vendoComo() ? blocos : blocosQueAparecem(permissoes, lido?.voce ?? null);
  const naTela = numaColuna ? doPapel : comAEquipeNaPrimeira(doPapel);
  // o recado e o Para escalar só aparecem com o que mostrar: sem nada, nem a vaga (o intervalo da coluna não sobra)
  const temOQueMostrar = (id: IdDoBloco) => {
    if (id === 'recado') return !!pauta?.recado?.length;
    if (id === 'escalar') return comOEscalar && ((paraEscalar.vistas?.length ?? 0) > 0 || paraEscalar.noRascunho.length > 0 || !!paraEscalar.erro || !!paraEscalar.aviso);
    return true;
  };
  const coluna = (ids: IdDoBloco[]) => (
    <Vagas itens={ids.filter(temOQueMostrar)} chave={(id) => id}>
      {bloco}
    </Vagas>
  );
  const arranjo = <ArranjoDoHoje demandas={coluna(naTela.colunas[0])} chegou={coluna(naTela.colunas[1])} lado={bloco('avisos')} lendoOLado={avisos.avisos === null} />;
  // a Sua semana (#561) na data do título, no lugar da Minha escala: a da primeira equipe da pessoa (a outra, de quem
  // está nas duas, abre no Escala da equipe)
  const minhaSemana = lido?.escala?.minhas[0] ?? null;
  const equipeDaSemana = useEquipeNosDias(minhaSemana?.equipe ?? null, minhaSemana ? diasDaSuaSemana(minhaSemana, hoje) : []);

  return (
    <VoceNasProducoes.Provider value={designer ? { nome: designer, papel: 'designer' } : null}>
      {/* #402: a cor das bolinhas, a mesma das Produções (os designers com o e-mail, do servidor) */}
      <PessoasNasProducoes.Provider value={lido?.pessoas ?? SEM_PESSOAS}>
      <PrazoNaTela.Provider value={prazo.definir}>
        <div className="pagina hoje">
          {topo}
          <main className="hoje-pagina" ref={pagina}>
            <div className="hoje-cabeca">
              <TituloDaPagina aoLado={minhaSemana ? <DataDaSuaSemana data={dataPorExtenso(hoje)} dia={minhaSemana.dias.find((d) => d.dia === hoje) ?? null} aberta={semanaAberta} alternar={() => setSemanaAberta((a) => !a)} /> : <small>{dataPorExtenso(hoje)}</small>}>
                Hoje
              </TituloDaPagina>
              <BuscaDaTela valor={busca} mudar={setBusca} ativa={!aberta && !escalaAberta} dica="Buscar claquete, atração ou pessoa" rotulo="Buscar no Hoje" />
            </div>
            {minhaSemana && <SuaSemana escala={minhaSemana} hoje={hoje} aberta={semanaAberta} equipe={equipeDaSemana} abrirAEscala={(origem) => setEscalaAberta({ origem, equipe: minhaSemana.equipe })} />}
            {erro && (
              <FalhaDaLeitura className="hoje-falha" tentar={() => reler.current()}>
                {erro}
              </FalhaDaLeitura>
            )}
            {(etapa.recusa || prazo.recusa || recusaDaArte || avisos.recusa || recusaDoRoteiro) && (
              <p className="prod-recusa" role="alert">
                <span>{etapa.recusa || prazo.recusa || recusaDaArte || avisos.recusa || recusaDoRoteiro}</span>
                <button
                  type="button"
                  className="botao-texto"
                  onClick={() => {
                    etapa.setRecusa('');
                    prazo.limparRecusa();
                    setRecusaDaArte('');
                    setRecusaDoRoteiro('');
                    avisos.limparRecusa();
                  }}
                >
                  Fechar
                </button>
              </p>
            )}
            {arranjo}
            {cardAberto && aberta && (
              <ProducaoAberta
                producao={cardAberto.id}
                card={cardAberto}
                origem={aberta.origem}
                inicial={aberta.inicial}
                hoje={hoje}
                voce={designer}
                recusa={etapa.recusa}
                etapa={<BotoesDaEtapa acoes={acoes(cardAberto, true)} />}
                mudou={aplicar}
                fechar={fechar}
              />
            )}
            {escalaAberta && lido?.escala && (
              <EscalaDaEquipeAberta origem={escalaAberta.origem} equipes={lido.escala.equipes} inicial={escalaAberta.equipe} hoje={hoje} busca={busca} mudarBusca={setBusca} fechar={() => setEscalaAberta(null)} />
            )}
            <CaixinhaDoDesfazer caixinha={caixinhaDoAviso ?? paraEscalar.caixinha ?? outraCaixinha} />
          </main>
          {/* os enfeites de fim de ano (#310, #319): só na cabeça do Hoje (as bolas do logo vêm com a MarcaDoTopo); #335: só
              depois da leitura, com o resumo no lugar, para o varal não nascer antes da cabeça e pular */}
          {enfeite && lido && <Enfeites tema={enfeite} />}
        </div>
      </PrazoNaTela.Provider>
      </PessoasNasProducoes.Provider>
    </VoceNasProducoes.Provider>
  );
}
