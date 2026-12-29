import { TituloDaPagina } from './TituloDaPagina';
import { Perfil } from './MenuDoPerfil';
import type { IdDaPagina } from '../modelo/paginasDaConfiguracao';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { Riscado } from './Riscado';
import { useAoMudar } from './aoVivo';
import type { Falha } from '../App';
import { apagarAoSair, armazenamento, mandarParaTrello, minhasPaginasDaConfiguracao, pode, roteiroDa, temCadastros, temFilmes, temTrello, type Andamento, type Resumo, versaoNova } from '../dados/armazenamento';
import { corDe, nomesCurtos as nomes, primeiroNome as primeiro, registrarCores } from '../dados/cores';
import { ouvirFila, type Fila } from '../dados/eventos';
import { exportar, pendencias, pendenciasGuardadas, TEXTO_SEM_REDATOR, travamTrello } from '../modelo/exportar';
import { estadoDoRedator, recusarPalpite, sugeridosDoMenu } from '../modelo/redator';
import type { Meta, Roteiro } from '../modelo/tipos';
import { useDeslize, Vagas } from './vagas';
import { useGestoDaSemana } from './gestoDaSemana';
import { BalaoLigar } from './BalaoLigar';
import type { AtracaoNova } from './pecasDosCadastros';
import { ehAClaquete, SeloDaVersao, SufixoDaClaquete, versoesDoResumo } from './Apelido';
import { nomeESeloNaTela, nomeSemOCodigoSolto } from '../modelo/versoesDoRoteiro';
import { apelidoDaProducao, apelidoDoRoteiro, relerApelidos, useApelidos } from '../dados/apelidos';
import { SemSaberSeValeu } from '../dados/semResposta';
import { enviarEConfirmar, type Mandado } from './desfazerOMandar';
import { agruparPorDia, contaNaFila, LER_ANDAMENTO_MS, claqueteParaMostrar, eixoDaSemana, filaVisivel, inicioDaSemana, isoLocal, montarSemana, mudancasDaSemana, comAsProducoes, ehSoProducao, noTrello, cardDaAgenda, semDataAVista, nomeDaEtiqueta, pedeRevisao, peDoCard, pendentes, proximoParaRevisar as proximoDaFila, soAsPrioridades, type CardDaSemana, type RecorteDaFila, type CriterioDaAgenda, type EtapaDoCard, type GrupoDia, type PeDoCard } from './fila';
import type { ContaDasArtes } from '../modelo/alteracoes';
import { diaDeBrasilia, hojeEmSaoPaulo } from '../modelo/prazo';
import { ProducaoAberta } from './ProducaoAberta';
import { CardDaTela } from './Producoes';
import { useTelaDeCelular } from './faixa';
import { SanfonaDaSemana } from './SanfonaDaSemana';
import { diaEscolhidoNaSanfona } from '../modelo/sanfona';
import { contaDoDiaDaAgenda } from '../modelo/agendaNaSanfona';
import { DesignerNoMinicard, DiaAbertoDaAgenda, NomeNaAgenda, type CardDaAgenda } from './AgendaNaSanfona';
import { AbasDoCriterio, ItemQueAbre, PeriodoQueConta, ResumoQueConta, SetasDoPeriodo, TopoDaAgenda, useFiltroDasPrioridades, VoltarParaHoje } from './topoDaAgenda';
import { useAbaDaAgenda } from './useAbaDaAgenda';
import { useProducoesNaAgenda } from './useProducoesNaAgenda';
import { LugarGuardado } from './LugarGuardado';
import { diaVizinho } from '../modelo/pauta';
import { useDiaNaTroca, useSemanaPedida, useTrocaDeCriterio } from './trocaDeSemana';
import { Ponteiros, useMeuPonteiro, type PonteiroDeAlguem, type PosicaoPonteiro } from './ponteiros';
import { meuCursor } from './cursores';
import type { Identidade } from '../dados/identidade';
import type { Pessoa } from '../modelo/tipos';
import { avisoDaSubstituicao, PerguntaDaLiberacao } from './PerguntaDaLiberacao';
import { Icone, LogoDoTrello } from './icones';
import { emCampo } from './BuscaNaLupa';
import { BuscaDaTela, LupaDoTopo, useBuscaDaTela } from './BuscaDaTela';
import { bateNaAgenda, bateNoCardDaTela, bateNoRoteiroDaTela } from './buscaDoCardNaTela';
import { CaminhosDoTopo, LUGAR_NA_BARRA_DO_TOPO } from './SeletorDeArea';
import { CenaDaFilaZerada, TituloEmDia, useFilaZerada } from './FilaZerada';
import { RoteiroDaDemonstracao } from './RoteiroDaDemonstracao';
import { AteDoPeriodo, BolinhaDeEstado, BotaoColarDoWord, CONVITES_FILA_VAZIA, PilulaDeFiltro, ConviteCompacto, ConviteDeArrastar, Duvida, EscolhaDeNome, FalhaDaLeitura, MarcaDoTopo, NadaNaBusca, NadaNoFiltro, NumeroCirculado, TextoDaClaquete, tracoDe, useSaida, Vazio, Interruptor } from './pecas';
import { fraseDoFiltroQueEsconde } from '../modelo/filmesEVts';
import { editorDoRoteiro, redatoresConhecidos, semAcento } from '../modelo/vocabularios';
import { useFocoDeQuemAbriu } from './porCima';
import { dataCurtaComDia, ehCelular, plural, textoDaExibicao } from './util';
import { CaixinhaDoDesfazer } from './desfazer';
import { useCadastroDeAtracao } from './cadastroDeAtracao';
import { BancoNaAgenda } from './BancoDeAtracoes';
import { ehDoTour } from '../tour/exemplo';
import { CardResumido } from './CardResumido';
import { EtiquetaDaCampanha } from './EtiquetaDaCampanha';
import { MenuDeContexto } from './MenuDeContexto';
import { GrifoDaPrioridade, PRIORIDADE_MUDOU } from './GrifoDaPrioridade';
import { corrigirLiberacao, letraEVersaoDoRoteiro, marcaDaLetraEVersao } from '../modelo/letraEVersao';
import { Presentes } from './Presentes';

/** Roteiros de demonstração, lidos de ./exemplos.json (arquivo → base64) quando o build é feito com VITE_EXEMPLOS=1.
    #437: os nomes são fictícios, no estilo dos da instância de demonstração; o exemplos.json usa os mesmos nomes de
    arquivo. */
const EXEMPLOS: [string, string][] = import.meta.env.VITE_EXEMPLOS
  ? [
      ['Flor de Sal (colunas)', 'Flor_De_SalPrologo26_10_Rede.docx'],
      ['Domingo de Festa (.rtf)', 'Domingo_De_Festa_20_9.rtf'],
      ['Café com Prosa', 'Cafe_Com_Prosa_27_10.docx'],
      ['Vento Norte', 'Vento_Norte_27_10.docx'],
      ['Arena Total', 'Arena_Total28_10_Sp.docx'],
    ]
  : [];

interface Props {
  /** com o que a pessoa via na Fila (null sem busca nem filtro), para o Enviar abrir o próximo dali (#645) */
  abrir: (id: string, recorte: RecorteDaFila | null) => void;
  /** #645: mandou pela ficha: o App oferece o Desfazer */
  mandou?: (m: Mandado) => void;
  /** Coberta pela comparação: continua à vista, borrada, mas não responde. */
  aoFundo?: boolean;
  /** Roteiro cuja claquete já está na produção da arte: compara e decide antes da revisão. */
  comparar: (id: string) => void;
  abrirArquivo: (arquivo: File) => void;
  /** Arquivos escolhidos no seletor (clique na área de importação). */
  receberArquivos: (arquivos: File[]) => void;
  /** Folha nova para colar do Word, a partir da claquete. */
  criar: (claquete: string) => void;
  avisar: (texto: string) => void;
  identidade: Identidade | null;
  definirPerfil: (p: Pessoa) => void;
  /** Roteiros que acabaram de chegar: a ficha deles se monta com animação. */
  novos: string[];
  /** Arquivos soltos que não deu para ler. */
  falhas: Falha[];
  tirarFalha: (nome: string) => void;
  /** Muda a cada arquivo processado, para a fila se atualizar. */
  chegou: number;
  /** Arquivo sendo lido agora, quando a leitura demora (OCR). */
  lendo: { nome: string; detalhe: string } | null;
  /** A atração nova no Banco de atrações (#220), com a claquete (ou o nome e a key). */
  cadastrarAtracao: (inicio: { claquete?: string } & Partial<AtracaoNova>) => void;
  /** Chega com o Banco de atrações aberto na Agenda (o "Abrir o banco" da Configuração) e, com o nome, a key ou a
      claquete, com a atração nova aberta nele. */
  banco?: { claquete?: string } & Partial<AtracaoNova>;
  /** Abre a aba Filmes (as prévias de filmes). */
  filmes?: () => void;
  /** A Configuração (sem página, a primeira; com ela, a pedida): a Configuração (ou as Preferências) do menu do perfil. */
  configuracao: (pagina?: IdDaPagina) => void;
  /** Abre a Pauta (#94): no topo, para qualquer pessoa logada. */
  pauta?: () => void;
  /** montar a pauta (#123): só para a coordenação */
  /** abre a tela de produções (#109), ao lado da agenda */
  producoes?: () => void;
  /** a lista das campanhas (#180), o caminho logo depois das Produções */
  campanhas?: () => void;
  /** os Roteiros escritos no PROMeiro (#189), o último caminho da Designer */
  roteiros?: () => void;
  /** A fila abre já buscando isto (o "Buscar na fila" do link quebrado). */
  buscaInicial?: string;
  /** O caminho "PROMeiro / designer ▾" das áreas de trabalho (#101), logo depois do logo. */
  seletorDeArea?: React.ReactNode;
  /** o Hoje (#269), a tela inicial: o primeiro caminho e o logo */
  hoje?: () => void;
}


/* ---------- ficha da fila ---------- */


/** A conta das artes da ficha, "1 de 7 artes" (#569, a de toda tela, `contaNaFila`), no número do app (#264: sem a
    serifa itálica). O círculo à caneta é o um por tela (o `NumeroCirculado`): só a primeira ficha da fila, quando pede
    revisão; na ficha nova, ele é desenhado por último. */
function Contagem({ conta, traco, desenhar, circular }: { conta: ContaDasArtes; traco: number; desenhar: boolean; circular: boolean }) {
  if (!conta.numero) return null;
  return (
    <span className={`contagem ${desenhar ? 'desenhar' : ''}`}>
      {circular ? <NumeroCirculado traco={traco}>{conta.numero}</NumeroCirculado> : <b>{conta.numero}</b>} <em>{conta.palavra}</em>
    </span>
  );
}

/** A claquete aparece como se fosse digitada; quando termina, o resto da ficha surge. */
function useDigitacao(texto: string, ligar: boolean): [string, boolean] {
  const [n, setN] = useState(ligar ? 0 : texto.length);
  useEffect(() => {
    if (!ligar) return setN(texto.length);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return setN(texto.length);
    setN(0);
    const passo = Math.max(14, Math.min(42, 900 / Math.max(1, texto.length)));
    const t = setInterval(() => setN((v) => (v >= texto.length ? (clearInterval(t), v) : v + 1)), passo);
    return () => clearInterval(t);
  }, [texto, ligar]);
  return [texto.slice(0, n), n >= texto.length];
}

/** O envio ao Trello na ficha: só quando está indo, deu erro ou parou no meio, como uma pendência (com o botão para tentar de novo).
    Antes de ir não há aviso (o caminho é a revisão); depois de ir, a ficha vira card e a marca leva até ele. */
function AvisoTrello({ r, mandar }: { r: Resumo; mandar?: () => Promise<void> }) {
  const e = r.trello;
  if (e?.estado === 'enviando')
    return (
      <span className="pendencia trello-indo">
        <LogoDoTrello tam={12} /> Mandando para o Trello…
      </span>
    );
  if (e?.estado === 'erro')
    return (
      <span className="pendencia erro" title={e.erro || undefined}>
        Não foi para o Trello
        {mandar && (
          <button type="button" className="tentar-trello" onClick={() => void mandar()}>
            Tentar de novo
          </button>
        )}
      </span>
    );
  if (e?.incompleto)
    return (
      <span className="pendencia erro">
        O envio parou no meio, confira o card
        {e.url && (
          <a className="tentar-trello" href={e.url} target="_blank" rel="noreferrer">
            Abrir o card
          </a>
        )}
        {mandar && (
          <button type="button" className="tentar-trello" onClick={() => void mandar()}>
            Completar
          </button>
        )}
      </span>
    );
  return null;
}

/** Versão nova de um roteiro que já está na fila. No computador, o Revisar abre a comparação com a anterior e a
 *  decisão fica lá; no celular, que não comporta os dois lado a lado, o aviso da ficha traz os dois botões. */
interface VersaoNova {
  anterior: Resumo;
  comparar: () => void;
  /** a resposta de "Essa chamada já foi liberada para exibição?" (#166) */
  substituir: (liberada: boolean) => void;
  manter: () => void;
}

/** A claquete já está na produção da arte: antes de revisar, comparar com o que está lá e decidir. */
interface JaNaProducao {
  comparar: () => void;
}

/** O palpite do redator na ficha: aceitar (um toque no nome, ou o Escolher) e recusar (o ×). */
interface RedatorNaFicha {
  mudar: (parte: Partial<Meta>) => void;
}

function Ficha({ r, andamento, nova, ordem, prioridade, abrir, acoes, agora, eu, versao, producao, mandar, cadastrarAtracao, avisar, ligou, redator }: { r: Resumo; /** o andamento do roteiro: a conta das artes da Produção dele (#569) */ andamento?: Andamento; nova: boolean; ordem: number; prioridade?: boolean; abrir: () => void; acoes: React.ReactNode; agora: { nome: string; email: string }[]; eu?: string; versao?: VersaoNova; producao?: JaNaProducao; mandar?: () => Promise<void>; cadastrarAtracao?: (nova?: AtracaoNova) => void; avisar?: (t: string) => void; ligou?: () => void; redator?: RedatorNaFicha }) {
  const [ligando, setLigando] = useState(false);
  // #281: o "Cadastrar «nome»" do ligar (o mesmo seletor do card), com a caixinha do desfazer
  const cadastroDaAtracao = useCadastroDeAtracao(avisar ?? (() => {}));
  // "Substituir a anterior" (no celular) pergunta antes se a chamada já foi liberada para exibição (#166)
  const [perguntando, setPerguntando] = useState(false);
  // no padrão da casa, mesmo o roteiro guardado antes dele (só a exibição; o nome guardado fica)
  // o código de versão sai do nome e volta, uma vez só e no padrão, como o sufixo das versões (#152), se a pessoa liga
  // #508: a letra e a versão do roteiro escritas no fim do nome vão só no selo da versão
  const naTela = nomeESeloNaTela(claqueteParaMostrar(r.meta, null, r.id), marcaDaLetraEVersao(letraEVersaoDoRoteiro(r.meta)));
  const claquete = naTela.nome || r.meta.titulo || r.meta.programa || 'Sem claquete';
  const [digitado, terminou] = useDigitacao(claquete, nova);
  // as versões que a claquete sabe (#152): à mão no apelido, as da planilha ou as do roteiro (#334)
  const versoes = versoesDoResumo(r);
  // o que já está no Trello não vira ficha: vai para a seção No Trello
  // #564: o editor lido de onde a revisão e o card leem (o roteiro ou a Pauta)
  const editor = editorDoRoteiro(r.meta);
  const revisarAgora = pendenciasGuardadas(r.meta.revisar);
  // aceito o palpite do redator, a etiqueta "Sem redator" recolhe no lugar antes de sair
  const semRedator = revisarAgora.includes(TEXTO_SEM_REDATOR);
  const lugarDoRedator = useRef(0);
  if (semRedator) lugarDoRedator.current = revisarAgora.indexOf(TEXTO_SEM_REDATOR);
  const redatorSaindo = useSaida(semRedator, 1000);
  const revisar = redatorSaindo ? [...revisarAgora.slice(0, lugarDoRedator.current), TEXTO_SEM_REDATOR, ...revisarAgora.slice(lugarDoRedator.current)] : revisarAgora;
  const palpite = redator ? estadoDoRedator(r.meta) : null;
  // a pergunta da v2 e a da versão nova também pedem atenção
  const np = producao ? r.meta.naProducao : undefined;
  const alerta = revisar.length > 0 || !!np || !!versao || !!r.trello?.incompleto;
  // o que o Revisar (e a claquete) abre: a comparação com a versão anterior ou com a produção, ou a revisão
  const entrar = () => (versao && !ehCelular() ? versao.comparar() : np && producao ? producao.comparar() : abrir());
  const semEditor = !editor;
  // alguém com o roteiro aberto: a orelha dobra, a claquete é selecionada e o nome é anotado à mão.
  // Depois que a pessoa sai, ficam a orelha pequena, um grifo e a rubrica.
  const ocupada = agora.length > 0;
  const revisada = !ocupada && !!r.revisadoPor;
  const quem = ocupada ? agora[0] : r.revisadoPor;
  // a folha de quem está revisando cobre só as linhas de cima (sem a do Trello): a principal, a versão, a produção e as pendências
  const avisoTrello = r.trello?.estado === 'enviando' || r.trello?.estado === 'erro' || !!r.trello?.incompleto;
  // no celular (#631), a conta das artes vai na linha do programa, e a claquete fica com a largura toda
  const celular = useTelaDeCelular();
  const conta = <Contagem conta={contaNaFila(r, andamento)} traco={ordem} desenhar={nova && terminou} circular={ordem === 0 && revisar.length > 0} />;
  const comPendencias = revisar.length > 0 || (!r.meta.programa && !!cadastrarAtracao) || avisoTrello;
  const linhasDaFolha = 1 + (versao ? 1 : 0) + (np && producao && !versao ? 1 : 0) + (comPendencias ? 1 : 0);
  return (
    <div
      className={`ficha ${alerta ? 'revisar' : 'pronta'} ${nova ? 'nova' : ''} ${terminou ? 'montada' : 'digitando'} ${ocupada ? 'ocupada' : ''} ${revisada ? 'revisada' : ''}`}
      data-ancora={`ficha:${r.id}`}
      style={quem ? ({ '--cor': corDe(quem.email), '--fim-folha': linhasDaFolha + 1 } as React.CSSProperties) : undefined}
    >
      {(ocupada || revisada) && (
        <span className="orelha" aria-hidden="true">
          <i>{ocupada ? primeiro(agora[0].nome)[0] : ''}</i>
        </span>
      )}
      <span className={`ficha-marca ${alerta ? 'revisar' : 'ok'}`} aria-hidden="true">
        {alerta ? <Icone nome="atencao" tam={12} traco={3} /> : <BolinhaDeEstado estado="ok" tam="ficha" />}
      </span>
      <button className="ficha-claquete" onClick={entrar} aria-label={`Abrir ${claquete}`}>
        <b>
          <span className="claquete-alvo" title={apelidoDoRoteiro(r.id) ? `Claquete: ${r.meta.claquete}` : undefined}>
            {/* a prioridade (#247): o grifo e o menu do clique direito, a peça única; enquanto digita, sem o grifo */}
            {terminou ? (
              <GrifoDaPrioridade alvo={{ roteiro: r.id }} alta={!!prioridade} praca={r.meta.praca} traco={tracoDe(r.id)} nome={claquete} ehClaquete={ehAClaquete(naTela.nome, apelidoDoRoteiro(r.id))}>
                <span className="claquete-texto"><TextoDaClaquete texto={digitado} /></span>
              </GrifoDaPrioridade>
            ) : (
              <span className="claquete-texto"><TextoDaClaquete texto={digitado} /></span>
            )}
            {terminou && <SufixoDaClaquete versoes={versoes} />}
            {/* o selo da versão (#166, #508), só o que não é o início */}
            {terminou && <SeloDaVersao marca={naTela.selo} />}
            {ocupada && <svg className="ibeam" viewBox="0 0 12 28" aria-hidden="true"><path d="M2 2 Q6 2 6 6 V22 Q6 26 2 26 M10 2 Q6 2 6 6 M10 26 Q6 26 6 22 M3.5 14 H8.5" /></svg>}
          </span>
          {nova && !terminou && <i className="cursor" />}
          {ocupada ? (
            <span className="rubrica agora" title={`${agora.map((p) => p.nome).join(', ')} com o roteiro aberto agora`}>
              {nomes(agora)} {agora.length === 1 ? 'tá vendo' : 'tão vendo'}
            </span>
          ) : (
            // quem revisou, só no texto, como no card resumido: o estado vai na bolinha da ficha, nunca num ✓
            r.revisadoPor && (
              <span className="rubrica some" title={`Revisado por ${r.revisadoPor.nome}`}>
                rev. {r.revisadoPor.email === eu ? 'você' : primeiro(r.revisadoPor.nome)}
              </span>
            )
          )}
        </b>
        <span className="some">
          {celular && <span className="ficha-conta-na-linha">{conta}</span>}
          {r.meta.programa || 'atração não reconhecida'}
          {r.meta.praca && <span className="ficha-praca">{r.meta.praca}</span>}
          {/* #643: o "·" é o fundo de um espaço, que o navegador tira quando a data cai na linha de baixo */}
          <span className="ficha-ponto"> </span>
          {r.meta.dataExibicao ? textoDaExibicao(r.meta.claquete, r.meta.dataExibicao).replaceAll(', ', ',\u00a0') : r.meta.dataAConfirmar ? 'data a confirmar' : 'sem data'}
          {/* o roteiro que saiu do Enviar da folha de escrita (#194) */}
          {r.escritoDe && <span className="ficha-escrito">escrito no PROMeiro</span>}
        </span>
      </button>
      <span className="ficha-gente some">
        {palpite && redator ? (
          <span className="redator-palpite">
            <small className="rotulo-gente">redator:</small>{' '}
            <EscolhaDeNome
              rotulo="Redator"
              valor={r.meta.redator}
              opcoes={redatoresConhecidos}
              mudar={(nome) => redator.mudar({ redator: nome })}
              semente={r.id + 'r'}
              soLeitura
              palpite={{ ...palpite, sugeridos: sugeridosDoMenu(r.meta), recusar: () => redator.mudar(recusarPalpite(r.meta)) }}
            />
          </span>
        ) : r.meta.redator ? (
          <span><small className="rotulo-gente">redator:</small> {r.meta.redator}</span>
        ) : (
          <span className="falta">redator: <Duvida semente={r.id + 'r'} rotulo="sem redator" /></span>
        )}
        {!semEditor ? (
          <span><small className="rotulo-gente">editor:</small> {editor}</span>
        ) : (
          <span className="falta">editor: <Duvida semente={r.id + 'e'} rotulo="o editor não está na pauta" /></span>
        )}
      </span>
      {!celular && <span className="ficha-artes some">{conta}</span>}
      <span className="ficha-acoes some">
        {acoes}
        {versao ? (
          <button className="botao primario" onClick={entrar} title="Comparar com a versão anterior e decidir antes de revisar">Revisar</button>
        ) : np && producao ? (
          <button className="botao primario" onClick={producao.comparar} title="Comparar com o que já está no Trello e decidir antes de revisar">Comparar</button>
        ) : (
          <button className={`botao ${alerta ? 'primario' : ''}`} onClick={abrir}>{alerta ? 'Revisar' : 'Abrir'}</button>
        )}
      </span>
      {versao && (
        <span className="ficha-versao some">
          <span>
            <Icone nome="duplicar" tam={14} /> Versão nova de <b>{versao.anterior.meta.claquete || 'um roteiro'}</b>, que já está na fila.
          </span>
          {/* só no celular: no computador, a decisão fica na comparação */}
          {perguntando ? (
            <span className="so-celular">
              <PerguntaDaLiberacao anterior={versao.anterior.meta} responder={(liberada) => (setPerguntando(false), versao.substituir(liberada))} cancelar={() => setPerguntando(false)} />
            </span>
          ) : (
            <>
              <button className="botao-texto so-celular" onClick={versao.manter}>Manter as duas</button>
              <button className="botao primario so-celular" onClick={() => setPerguntando(true)}>Substituir a anterior</button>
            </>
          )}
        </span>
      )}
      {np && producao && !versao && (
        <span className="ficha-producao some">
          <span className="rotulo-gente">já no Trello</span>
          <a className="card-existente" href={np.url} target="_blank" rel="noreferrer" title={np.status.length ? np.status.map(nomeDaEtiqueta).join(', ') : undefined}>
            <LogoDoTrello tam={14} />
            <b>{np.claquete}</b>
            {np.entrada && <small>{dataCurtaComDia(new Date(np.entrada).toLocaleDateString('sv', { timeZone: 'America/Sao_Paulo' }))}</small>}
          </a>
        </span>
      )}
      {comPendencias && (
        <span className="ficha-pendencias some">
          <AvisoTrello r={r} mandar={mandar} />
          {revisar.map((m) => (
            <span key={m} className={`pendencia ${m === TEXTO_SEM_REDATOR ? `de-redator ${redatorSaindo ? 'saindo' : ''}` : ''}`} aria-hidden={(m === TEXTO_SEM_REDATOR && redatorSaindo) || undefined}>
              {m}
            </span>
          ))}
          {ehDoTour(r.id) && <span className="nota-exemplo">exemplo do tour</span>}
          {!r.meta.programa && cadastrarAtracao && (
            <span className="ancora-balao">
              <button type="button" className="atalho-cadastro" aria-expanded={ligando} onClick={() => (avisar ? setLigando((x) => !x) : cadastrarAtracao())}>
                <Icone nome="mais" tam={12} traco={2.4} /> cadastrar a atração
              </button>
              {ligando && avisar && r.meta.claquete && (
                <BalaoLigar
                  claquete={r.meta.claquete}
                  avisar={avisar}
                  fechar={() => setLigando(false)}
                  nova={(n) => (setLigando(false), cadastrarAtracao(n))}
                  cadastrar={cadastroDaAtracao.cadastrar}
                  ligado={() => {
                    setLigando(false);
                    ligou?.();
                    return () => ligou?.();
                  }}
                />
              )}
            </span>
          )}
        </span>
      )}
      <CaixinhaDoDesfazer caixinha={cadastroDaAtracao.caixinha} />
    </div>
  );
}

/* ---------- No Trello: a semana de agenda ---------- */

const ETAPA_NO_CARD: Record<NonNullable<EtapaDoCard>, string> = { produzindo: 'produzindo', aprovacao: 'em aprovação', entregue: 'entregue', caiu: 'caiu' };

/** A resposta de "Essa chamada já foi liberada para exibição?" (#166), corrigida no detalhe do card: o roteiro que
    substituiu outro na fila refaz a letra e a versão a partir das da anterior. */
function CorrigirLiberacao({ liberada, mudar }: { liberada: boolean; mudar: (liberada: boolean) => void }) {
  return (
    <div className="card-semana-liberacao">
      <Interruptor
        ligado={liberada}
        mudar={mudar}
        dica={liberada ? 'Um ajuste depois de liberada: a letra seguinte, de volta ao início' : 'Um ajuste antes de liberar: a versão seguinte, na mesma letra'}
      >
        A versão anterior já foi liberada para exibição
      </Interruptor>
    </div>
  );
}

/** A outra data no pé do card (peDoCard): "entrou ter 24", "21h59 · ao ar dom 29", "22h09 · ao ar ter 1 depois do ar". */
function OutraData({ pe }: { pe: PeDoCard }) {
  // cada pedaço traz o "·" antes dele; o do começo de cada linha fica escondido (estilos.css), e a linha que quebra
  // não termina nem começa num separador
  return (
    <span className="card-outra">
      <span className="card-outra-dentro">
        {pe.hora && <span className="pd hr">{pe.hora}</span>}
        <span className="pd">
          {pe.rotulo}
          {pe.dia && <> <b>{pe.dia}</b></>}
        </span>
        {pe.depoisDoAr && <span className="mao">depois do ar</span>}
      </span>
    </span>
  );
}

/** O que o minicard e o card aberto da agenda dizem do mesmo jeito. */
function dadosDoCard(c: CardDaSemana) {
  const { r, andamento } = c;
  // o nome de hoje na produção da arte (o card no Trello); sem ele, o guardado no padrão da casa
  // #508: a letra e a versão do roteiro escritas no fim do nome vão só no selo da versão
  const versoes = versoesDoResumo(r);
  const naTela = nomeESeloNaTela(nomeSemOCodigoSolto(claqueteParaMostrar(r.meta, andamento, r.id), versoes.lista, true), marcaDaLetraEVersao(letraEVersaoDoRoteiro(r.meta)));
  // o card simulado do roteiro de exemplo, no fim do tour: não é um card do Trello
  const doTour = ehDoTour(r.id);
  return {
    naTela,
    claquete: naTela.nome || r.meta.titulo || 'Sem claquete',
    versoes,
    doTour,
    // #455: a Produção do card, que o clique abre direto no card completo
    producao: doTour ? null : (andamento?.producao ?? null),
    daProducao: doTour ? null : (andamento?.card ?? null),
    // o apelido pelo lápis e pelo clique direito (#156)
    podeApelidar: !doTour && !!r.meta.claquete.trim(),
    nomeDoLapis: apelidoDoRoteiro(r.id) || (andamento?.card && apelidoDaProducao(andamento.card.producao ?? andamento.card.id)) ? 'Editar o apelido' : 'Dar um apelido',
  };
}

/** O card da semana (formato A). Na agenda: a claquete em cima; embaixo, discretas, a praça e as artes à mão; à
    direita, a etapa (se não couber, ela desce); no pé, a outra data do critério (OutraData). Por entrega, o card que
    ainda não saiu fica tracejado, como um prazo. A letra e a versão do roteiro (#156, #166) vão no fim da claquete, só o
    que não é o início ("B", "V2", "B V2"). O apelido se dá pelo menu do clique direito e pelo clique no título do card
    resumido: os dois abrem o título no campo. O minicard não tem o lápis (#336): editar fica no card resumido. O card
    aberto (`CardAbertoDaAgenda`) fica fora daqui: o minicard muda de dia ou de lista sem que ele feche. */
function CardNoTrello({ c, pe, aberto, abrirCard, tirar, noDiaDaExibicao = false }: { c: CardDaSemana; pe: PeDoCard | null; aberto: boolean; /** o card está no dia da exibição (o critério de exibição): o "até 20/9" do período vai junto (#346) */ noDiaDaExibicao?: boolean; abrirCard: (origem: HTMLElement | null, noApelido?: boolean) => void; tirar?: () => void }) {
  const { r, etapa, andamento } = c;
  const { naTela, claquete, versoes, doTour, daProducao, podeApelidar, nomeDoLapis } = dadosDoCard(c);
  const eu = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const fecharMenu = useCallback(() => setMenu(null), []);
  const abrir = () => abrirCard(eu.current);
  const darApelido = () => abrirCard(eu.current, true);
  // o clique direito no card (#491: o de minicard e o da Produção): o menu com o apelido, o mesmo item do grifo
  const aoClicarComODireito = podeApelidar
    ? (e: ReactMouseEvent) => {
        // dentro do campo do apelido, o menu do navegador (colar, corrigir)
        if ((e.target as HTMLElement).closest('input, textarea')) return;
        e.preventDefault();
        setMenu({ x: e.clientX, y: e.clientY });
      }
    : undefined;
  const menuDoApelido = menu && <MenuDeContexto x={menu.x} y={menu.y} rotulo={`O card ${claquete}`} itens={[{ nome: nomeDoLapis, icone: 'lapis', fazer: darApelido }]} fechar={fecharMenu} />;
  const nomeDaClaquete = (
    <>
      {/* a prioridade (#247): o grifo e o menu do clique direito (com o apelido, o mesmo menu do card) */}
      <GrifoDaPrioridade alvo={{ roteiro: r.id }} alta={c.prioridade} praca={r.meta.praca} traco={tracoDe(r.id)} nome={claquete} ehClaquete={ehAClaquete(naTela.nome, apelidoDoRoteiro(r.id))} itens={podeApelidar ? [{ nome: nomeDoLapis, icone: 'lapis', fazer: darApelido }] : []}>
        <NomeNaAgenda nome={claquete} praca={r.meta.praca} />
      </GrifoDaPrioridade>
      {/* as versões que a claquete sabe (#121, #152): o sufixo colado no fim do nome, se a pessoa liga */}
      <SufixoDaClaquete versoes={versoes} />
      {/* o selo da versão (#156, #166, #508), só o que não é o início */}
      <SeloDaVersao marca={naTela.selo} />
    </>
  );
  const rosto = (
    <>
      <span className="card-semana-claquete" title={apelidoDoRoteiro(r.id) ? `Claquete: ${r.meta.claquete}` : claquete}>
        {etapa === 'caiu' ? <Riscado className="apagado">{nomeDaClaquete}</Riscado> : nomeDaClaquete}
      </span>
      {/* o fim do período da claquete, junto do dia (#346): a claquete corta em reticências na agenda */}
      {noDiaDaExibicao && <AteDoPeriodo claquete={r.meta.claquete} iso={r.meta.dataExibicao} className="card-semana-ate" />}
      {/* #379: o designer no minicard, antes da bolinha (sem designer, nada) */}
      <DesignerNoMinicard designers={andamento?.designers} />
    </>
  );
  // #455: o card com Produção é o `CardDaTela` na forma da Agenda: o nome, a prioridade e a
  // atração vêm da Produção, o título numa linha (o inteiro no title); a etapa da Agenda na bolinha, no fim. O clique
  // abre o card completo dela. A correção da liberação (#166) fica só no card sem Produção (o resumido)
  if (daProducao) {
    return (
      <div ref={eu} className={`card-semana-producao${etapa === 'caiu' ? ' caiu' : ''}${c.aEntregar ? ' a-entregar' : ''}`} data-card={r.id} onContextMenu={aoClicarComODireito}>
        <CardDaTela
          c={daProducao}
          hoje={hojeEmSaoPaulo()}
          acoes={null}
          como="div"
          forma={{ forma: 'agenda', comoNome: (nome) => <NomeNaAgenda nome={nome} praca={daProducao.praca} />, itensDoMenu: podeApelidar ? [{ nome: nomeDoLapis, icone: 'lapis', fazer: darApelido }] : undefined }}
          abrir={abrir}
          extra={etapa && etapa !== 'caiu' && <BolinhaDeEstado key={etapa} estado={etapa} className="card-semana-sinal" />}
        />
        {menuDoApelido}
      </div>
    );
  }
  return (
    <div
      ref={eu}
      className={`card-semana ${etapa === 'caiu' ? 'caiu' : ''} ${aberto ? 'com-ficha' : ''} ${doTour ? 'exemplo' : ''} ${c.aEntregar ? 'a-entregar' : ''}`}
      data-card={r.id}
      // #502: no toque, segurar abre o menu do apelido (o clique direito do sistema), não a Dica
      data-segurar={podeApelidar ? '' : undefined}
      onContextMenu={aoClicarComODireito}
    >
      <button type="button" className="card-semana-abrir" onClick={abrir} aria-haspopup="dialog">
        {rosto}
        <span className="card-semana-linha">
          <span className="card-quem">
            {r.meta.praca && <><span>{r.meta.praca}</span><span className="sep" aria-hidden="true">·</span></>}
            <span className="card-semana-artes">{contaNaFila(r, andamento).texto}</span>
          </span>
          {etapa && (
            <span key={etapa} className={`card-semana-etapa ${etapa}`}>
              {etapa !== 'caiu' && <BolinhaDeEstado estado={etapa} />}
              <span className="etapa-nome">{ETAPA_NO_CARD[etapa]}</span>
            </span>
          )}
        </span>
        {pe && <OutraData pe={pe} />}
        {doTour && <span className="nota-exemplo">só de exemplo</span>}
        {/* na semana reduzida, a etapa vira só a bolinha de estado à direita da claquete (a mesma da linha de baixo) */}
        {etapa && etapa !== 'caiu' && <BolinhaDeEstado key={etapa} estado={etapa} className="card-semana-sinal" />}
      </button>
      {/* a etiqueta da campanha (#181), a mesma de Produções e da Pauta: a primeira e "+N"; fora do botão do card,
          porque abre a campanha */}
      {!doTour && <EtiquetaDaCampanha campanhas={andamento?.campanhas} />}
      {tirar && (
        <button type="button" className="card-lixo" title="Tirar da fila (o card no Trello continua lá)" aria-label={`Tirar ${claquete} da fila`} onClick={tirar}>
          <Icone nome="lixo" tam={11} traco={2.4} />
        </button>
      )}
      {menuDoApelido}
    </div>
  );
}

/** O card aberto da agenda, um por vez, fora das listas. #455: com a Produção, um clique abre direto o card completo
    dela (a `ProducaoAberta`, o mesmo das Produções, com o apelido do roteiro). Sem ela (o card do tour, o que ainda não
    tem), o card resumido no centro (CardResumido, #241: o card aberto universal reduzido, no CardAberto, que cresce do
    card e volta para ele), em que se corrige a resposta da liberação para exibição. */
function CardAbertoDaAgenda({ c, origem, noApelido, fechar, abrir, corrigirLiberacao, meuEmail }: { c: CardDaSemana; origem: HTMLElement | null; /** abre com o título no campo do apelido */ noApelido: boolean; fechar: () => void; abrir: () => void; corrigirLiberacao?: (liberada: boolean) => void; /** o e-mail de quem olha: o "rev. você" do card resumido (#241) */ meuEmail: string }) {
  const { r, etapa } = c;
  const { naTela, claquete, versoes, doTour, producao, daProducao, podeApelidar } = dadosDoCard(c);
  // #513: o card que a tela já tem vai junto, e o card abre na hora, como nas Produções (a leitura só atualiza por cima)
  if (daProducao) return <ProducaoAberta producao={daProducao.id} card={daProducao} origem={origem} hoje={hojeEmSaoPaulo()} fechar={fechar} editarApelido={noApelido} />;
  // sem o card da Produção, o apelido é o do roteiro, como no resumido
  if (producao) return <ProducaoAberta producao={producao} origem={origem} hoje={hojeEmSaoPaulo()} fechar={fechar} alvoDoApelido={{ roteiro: r.id }} editarApelido={noApelido} />;
  return (
    <CardResumido
      c={c}
      origem={origem}
      titulo={`card-trello-titulo-${r.id}`}
      fechar={fechar}
      nome={
        <>
          {etapa === 'caiu' ? (
            <Riscado className="apagado"><TextoDaClaquete texto={claquete} /></Riscado>
          ) : (
            <GrifoDaPrioridade alvo={{ roteiro: r.id }} alta={c.prioridade} praca={r.meta.praca} traco={tracoDe(r.id)} nome={claquete} ehClaquete={ehAClaquete(naTela.nome, apelidoDoRoteiro(r.id))}>
              <TextoDaClaquete texto={claquete} />
            </GrifoDaPrioridade>
          )}
          <SufixoDaClaquete versoes={versoes} />
        </>
      }
      claquete={r.meta.claquete}
      apelido={apelidoDoRoteiro(r.id)}
      marca={naTela.selo}
      podeApelidar={podeApelidar}
      pedidoDoLapis={noApelido ? 1 : 0}
      eu={meuEmail}
      abrirRoteiro={abrir}
      liberacao={r.meta.substituiu && corrigirLiberacao && <CorrigirLiberacao liberada={r.meta.substituiu.liberada} mudar={corrigirLiberacao} />}
      extra={doTour && <span className="nota-exemplo">só de exemplo</span>}
    />
  );
}

/** O caminho "No Trello" na própria fila: aberto e sem ida (#168). */
const naFila = () => {};

/** Os roteiros já enviados: uma seção só, abaixo da revisão, com a semana de agenda a partir de ontem, sempre na forma
    reduzida (#285: o card só com a claquete; o resto, no card aberto).
    #379: a semana é a sanfona da semana (`SanfonaDaSemana`, a mesma peça da Pauta, #378); #455: na forma em colunas
    (no tablet e no computador, cada dia do seletor com a sua coluna logo abaixo, as 7 da mesma largura, sem rolagem própria
    (a página rola); no celular, o seletor e só o dia escolhido). O dia é o da Agenda (AgendaNaSanfona.tsx). */
function NoTrello({ lista, todas, pedirSemana, andamento, abrir, tirar, corrigir, busca = '', eu = '', criterio, abas }: { /** o e-mail de quem olha (o "rev. você", #241) */ eu?: string; /** o critério da agenda (exibição, entrada ou entrega) e as abas dele */ criterio: CriterioDaAgenda; abas: React.ReactNode; lista: Resumo[]; /** lê as Produções da semana pedida */ pedirSemana: (criterio: CriterioDaAgenda, deslocamento: number) => void; /** os enviados sem o corte da busca: o card aberto não fecha quando deixa de bater */ todas: Resumo[]; andamento: Record<string, Andamento>; abrir: (id: string) => void; tirar: (r: Resumo) => void; corrigir?: (r: Resumo) => ((liberada: boolean) => void) | undefined; /** a busca da lupa (#171): a agenda fica, e diz quando nada bate */ busca?: string }) {
  const [deslocamento, setDeslocamento] = useState(0);
  const [verAnteriores, setVerAnteriores] = useState(false);
  // um card aberto por vez, no centro (CardAberto, #171): o Esc, o X e o véu fecham, e o foco volta ao card. Ele fica
  // aberto até a pessoa fechar, mude o minicard de dia ou de lista (e `origem` acompanha o minicard)
  const [aberto, setAberto] = useState<{ id: string; noApelido: boolean; origem: HTMLElement | null } | null>(null);
  const roteiroAberto = aberto && todas.find((r) => r.id === aberto.id);
  // o dia escolhido no seletor da sanfona (o celular, um dia por vez): o que a pessoa escolheu; fora da semana à vista,
  // hoje (ou o primeiro dia)
  const [pedido, setPedido] = useState<string | null>(null);
  // no celular, o topo em linhas (o título e as setas; as abas; o resumo, a pílula e o "voltar para hoje")
  const celular = useTelaDeCelular();
  // a semana na tela chega à que as setas pediram depois que a anterior sai (useSemanaPedida), em todas as larguras
  const grade = useRef<HTMLDivElement>(null);
  const troca = useSemanaPedida(grade, deslocamento, DA_SEMANA_NA_SANFONA);
  // #437: o hoje da Agenda é o de Brasília, como nas Produções, em qualquer fuso
  const agora = diaDeBrasilia();
  const hoje = isoLocal(agora);
  useEffect(() => pedirSemana(criterio, deslocamento), [pedirSemana, criterio, deslocamento]);
  // a conta passa por todas as Produções lidas: só quando muda o que entra nela, não a cada passo da troca de semana
  const semana = useMemo(() => montarSemana(lista, andamento, agora, troca.mostrada, criterio), [lista, andamento, hoje, troca.mostrada, criterio]); // eslint-disable-line react-hooks/exhaustive-deps
  // os "dias anteriores" são só os dos roteiros enviados daqui: as outras Produções são lidas semana a semana
  const s = { ...semana, anteriores: semana.anteriores.map((d) => ({ ...d, cards: d.cards.filter((c) => !ehSoProducao(c.r)) })).filter((d) => d.cards.length) };
  // o período conta, pelas datas, até a semana na tela (também quando o critério muda o começo da semana: por entrada,
  // ela termina hoje)
  const eixo = eixoDaSemana(agora);
  const inicio = inicioDaSemana(troca.mostrada, criterio);
  // o filtro das prioridades (#285, o mesmo das Produções): a pílula "prioridades N" (N conta a semana, em todas as
  // larguras) mostra só os cards de prioridade, de estalo (sem vaga nem deslize: a troca do filtro troca a `key` das
  // listas); não fica guardado. #317: sem prioridade na semana (o número em zero), continua ligado e a agenda mostra o
  // aviso com o desligar
  const filtro = useFiltroDasPrioridades();
  const doFiltro = filtro.ligado ? 'prioridades' : 'todos';
  const agenda = semDataAVista(filtro.ligado ? soAsPrioridades(s) : s, criterio, !!busca.trim(), aberto?.id);
  const dias = agenda.dias.map((d) => d.iso);
  // o card de exemplo do tour (o último passo aponta para ele) abre o dia dele, enquanto ninguém escolheu outro
  const doTour = agenda.dias.find((d) => d.cards.some((c) => ehDoTour(c.r.id)))?.iso;
  const chegou = troca.mostrada === deslocamento;
  const diaEscolhido = useDiaNaTroca(diaEscolhidoNaSanfona(dias, pedido ?? doTour, hoje), dias, chegou);
  // o dia escolhido no celular continua no mesmo lugar do seletor na outra semana
  const andar = (n: 1 | -1) => {
    setPedido((d) => diaVizinho(chegou || !d ? diaEscolhido : d, 7 * n));
    setDeslocamento((d) => d + n);
  };
  const voltarParaHoje = () => {
    setPedido(null);
    setDeslocamento(0);
  };
  // numa sequência de toques que passa por hoje, ele não some e volta
  const verVoltar = deslocamento !== 0 || troca.mostrada !== 0;
  const cardsDoDia = (iso: string) => agenda.dias.find((d) => d.iso === iso)?.cards ?? [];
  // ao vivo: o que sai fecha a vaga, o que entra abre a sua, e o que troca de coluna (o sem data que ganhou data)
  // desliza até o lugar novo. Outra semana (as setas, a virada do dia) não abre vagas: a troca de semana tem o
  // movimento dela (useTrocaDeSemana).
  const secao = useRef<HTMLElement>(null);
  const camadaDoVoo = useRef<HTMLDivElement>(null);
  // a troca de critério: os cards voam da coluna antiga para a nova (useTrocaDeCriterio); nela, nenhuma vaga abre ou
  // fecha e o deslize ao vivo não entra
  const trocandoCriterio = useTrocaDeCriterio(secao, camadaDoVoo, criterio, inicio);
  const vista = useRef<{ agenda: typeof agenda; criterio: CriterioDaAgenda; filtro: boolean } | null>(null);
  const antes = vista.current;
  const mesmaVista = !!antes && antes.agenda.dias.length === agenda.dias.length && antes.agenda.dias[0].iso === agenda.dias[0].iso && antes.criterio === criterio && antes.filtro === filtro.ligado;
  const todos = (a: typeof agenda) => [...a.dias.flatMap((d) => d.cards), ...a.semData, ...a.anteriores.flatMap((d) => d.cards)].map((c) => c.r.id);
  const deslizam = new Set(trocandoCriterio ? [...todos(agenda), ...(antes ? todos(antes.agenda) : [])] : mesmaVista ? mudancasDaSemana(antes.agenda, agenda).moveram.map((m) => m.id) : []);
  const disposicao = [...agenda.dias.map((d) => d.cards), agenda.semData].map((cs) => cs.map((c) => c.r.id).join(',')).join('|');
  useDeslize(secao, '.sanfona [data-card], .sem-data [data-card]', disposicao, mesmaVista);
  // dois dedos no trackpad (e o dedo, no celular) passam a semana, como as setas (#230)
  useGestoDaSemana(secao, andar, { ligado: !aberto, sinal: DA_SEMANA_NA_SANFONA });
  useLayoutEffect(() => {
    vista.current = { agenda, criterio, filtro: filtro.ligado };
  });
  // o minicard do card aberto, o que está na página (não o que fecha a vaga)
  const naPagina = (e: HTMLElement) => e.isConnected && !e.closest('[inert]');
  const minicard = (id: string) => [...(secao.current?.querySelectorAll<HTMLElement>(`[data-card="${id}"]`) ?? [])].find(naPagina) ?? null;
  const fechado = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (aberto) {
      // saiu da fila (tirado, apagado): o card aberto vai junto
      if (!roteiroAberto) return setAberto(null);
      // a origem fica enquanto está na página: o mesmo card pode estar na coluna e nos dias anteriores
      if (aberto.origem && naPagina(aberto.origem)) return;
      const origem = minicard(aberto.id);
      if (origem && origem !== aberto.origem) setAberto({ ...aberto, origem });
      return;
    }
    // fechado um card que sai da vista (o sem data por exibição), o foco não se perde: vai para a aba do critério
    if (fechado.current && !minicard(fechado.current)) secao.current?.querySelector<HTMLElement>('.abas-criterio [aria-selected="true"]')?.focus({ preventScroll: true });
    fechado.current = null;
  });
  const fecharCard = () => {
    fechado.current = aberto?.id ?? null;
    setAberto(null);
  };
  const card: CardDaAgenda = (c) => (
    <CardNoTrello
      c={c}
      pe={peDoCard(c, criterio, agora)}
      noDiaDaExibicao={criterio === 'exibicao'}
      aberto={aberto?.id === c.r.id}
      abrirCard={(origem, noApelido = false) => setAberto({ id: c.r.id, noApelido, origem })}
      // com Produção, tirar apagaria o roteiro e o card continuaria na Agenda
      tirar={c.andamento?.producao ? undefined : () => tirar(c.r)}
    />
  );
  // a pílula das prioridades (#285), a mesma de "sem designer" e "meus cards" das Produções
  const pilulaDasPrioridades = (
    <PilulaDeFiltro ligado={filtro.ligado} n={s.comPrioridade} alternar={filtro.alternar}>
      prioridades
    </PilulaDeFiltro>
  );
  const avulsa = (titulo: string, cards: CardDaSemana[], chave: string) => (
    <section key={chave} className={`semana-avulsa ${chave === 'sem-data' ? 'sem-data' : ''}`} aria-label={titulo}>
      <h3>{titulo}</h3>
      <ul data-grade="">
        <Vagas key={doFiltro} como="li" itens={cards} chave={(c) => c.r.id} deslizam={deslizam}>{(c) => card(c)}</Vagas>
      </ul>
    </section>
  );
  const verDiasAnteriores = agenda.anteriores.length > 0 && (
    <button type="button" className="botao-texto" aria-expanded={verAnteriores} onClick={() => setVerAnteriores((v) => !v)}>
      dias anteriores
    </button>
  );
  const resumo = <ResumoQueConta total={s.total} entregues={s.entregues} aEntregar={s.aEntregar} criterio={criterio} lugarFixo={celular ? 'duas-linhas' : 'largura'} />;
  // as setas e o período andam juntos: na agenda estreita, a linha quebra entre os links, nunca entre eles
  const setas = <SetasDoPeriodo periodo={<PeriodoQueConta eixo={eixo} inicio={inicioDaSemana(troca.periodo, criterio)} />} anterior={() => andar(-1)} proxima={() => andar(1)} />;
  // no celular: o título e as setas na primeira linha; as abas; o resumo, a pílula e o "voltar para hoje" (com o lugar
  // guardado); os "dias anteriores" no pé. No computador, o "voltar para hoje" guarda o lugar entre os links
  const topo = (
    <TopoDaAgenda
      titulo="Agenda"
      celular={celular}
      abas={abas}
      conta={
        <>
          {resumo}
          {pilulaDasPrioridades}
          {celular && <VoltarParaHoje ver={verVoltar} sentido={troca.sentido} voltar={voltarParaHoje} />}
        </>
      }
      nav={
        celular ? (
          setas
        ) : (
          <>
            <VoltarParaHoje ver={verVoltar} sentido={troca.sentido} voltar={voltarParaHoje} />
            {/* os dias anteriores podem acabar (a semana muda): o link fecha a vaga, como o "voltar para hoje"; o filtro
                das prioridades troca de estalo (a `key`) */}
            <ItemQueAbre key={doFiltro} ver={!!verDiasAnteriores} classe="ct-anteriores">
              {verDiasAnteriores}
            </ItemQueAbre>
            {setas}
          </>
        )
      }
    />
  );
  return (
    // a Agenda da fila fica sempre na forma reduzida (#285): o card só com a claquete, o designer e a bolinha da etapa;
    // o resto, no card aberto
    <section ref={secao} className={`secao-trello encolhida na-sanfona por-${criterio}`} aria-label="Agenda">
      {topo}
      {/* a busca da lupa vale para a agenda (#171): sem nenhum card com o termo, a agenda fica e diz, à mão */}
      {!!busca.trim() && !lista.length && <NadaNaBusca termo={busca} onde="na agenda" className="nada-na-agenda" />}
      {/* #317: o filtro das prioridades sem nenhuma na semana: o aviso, no mesmo lugar, com o desligar */}
      {filtro.ligado && s.comPrioridade === 0 && <NadaNoFiltro className="nada-na-agenda" frase={fraseDoFiltroQueEsconde({ semDesigner: false, meus: false, prioridades: true })} varios={false} desligar={filtro.desligar} />}
      {/* na troca de semana, o sem data e os dias anteriores, embaixo, andam uma vez só */}
      <div className="agenda-sanfona" ref={grade}>
        <LugarGuardado segura={!troca.assentou} vez={pedido ?? undefined}>
        <SanfonaDaSemana
          dias={dias}
          aberto={diaEscolhido}
          hoje={hoje}
          rotulo="Dias da agenda"
          escolher={setPedido}
          conta={(d) => contaDoDiaDaAgenda(cardsDoDia(d).length)}
          colunas
          semRolagemPropria
          corpoAberto={(d) => <DiaAbertoDaAgenda cards={cardsDoDia(d)} card={card} deslizam={deslizam} chave={`${d}:${doFiltro}`} />}
        />
        </LugarGuardado>
      </div>
      {/* a faixa do sem data também fecha a vaga quando o último card dela sai (ou ganha data). Na troca de critério
          ela, o pé e os dias anteriores entram e saem sem vaga (a `key`), que cortaria os cards no voo: quem anima a
          altura é o useTrocaDeCriterio */}
      <Vagas key={`sem-data:${doFiltro}:${criterio}`} itens={agenda.semData.length ? ['sem-data'] : []} chave={(k) => k}>{() => avulsa('sem data', agenda.semData, 'sem-data')}</Vagas>
      {/* no celular, os "dias anteriores" ficam no pé da agenda; o pé fecha a vaga quando fica vazio, mostrando o que tinha
          enquanto fecha (o filtro das prioridades, de estalo) */}
      <Vagas key={`pe:${doFiltro}:${criterio}`} itens={celular && verDiasAnteriores ? [{ k: 'pe', anteriores: verDiasAnteriores }] : []} chave={(x) => x.k}>
        {(x) => (
          <div className="pe-agenda">
            <ItemQueAbre key={doFiltro} ver={!!x.anteriores} classe="ct-anteriores">
              {x.anteriores}
            </ItemQueAbre>
          </div>
        )}
      </Vagas>
      {/* os dias anteriores abrem e fecham a vaga, como o "sem data" */}
      <Vagas key={`anteriores:${doFiltro}:${criterio}`} itens={verAnteriores ? agenda.anteriores : []} chave={(d) => d.iso}>{(d) => avulsa(d.titulo, d.cards, d.iso)}</Vagas>
      {/* os fantasmas dos cards que saem da agenda à vista na troca de critério */}
      <div className="camada-voo" ref={camadaDoVoo} aria-hidden="true" />
      {aberto && roteiroAberto && (
        <CardAbertoDaAgenda
          key={aberto.id}
          c={cardDaAgenda(roteiroAberto, andamento[aberto.id], criterio)}
          origem={aberto.origem}
          noApelido={aberto.noApelido}
          fechar={fecharCard}
          abrir={() => abrir(aberto.id)}
          corrigirLiberacao={corrigir?.(roteiroAberto)}
          meuEmail={eu}
        />
      )}
    </section>
  );
}

/** O que sai e o que entra na troca de semana da sanfona (e acompanha o gesto): os itens de cada dia. */
const DA_SEMANA_NA_SANFONA = '.agenda-dia-aberto > li';

/** As frases do convite ao lado do título: as de hoje, menos a que repetiria o título "Fila em dia". */

export function Biblioteca({ abrir: abrirRoteiro, mandou, aoFundo = false, comparar, abrirArquivo, receberArquivos, criar, avisar, identidade, definirPerfil, novos, falhas, tirarFalha, chegou, lendo, cadastrarAtracao, filmes, configuracao, pauta, producoes, campanhas, roteiros: irAosRoteiros, buscaInicial = '', seletorDeArea, hoje, banco }: Props) {
  const [roteiros, setRoteiros] = useState<Resumo[] | null>(null);
  const [busca, setBusca] = useBuscaDaTela(buscaInicial);
  // a aba da Agenda: o critério ou, para quem vê a Configuração › Atrações, o banco de atrações (#510)
  const aba = useAbaDaAgenda(temCadastros() && minhasPaginasDaConfiguracao().some((p) => p.id === 'atracoes'), () => setBusca(''), banco ? 'banco' : undefined);
  const celular = useTelaDeCelular();
  // tirar da fila: some na hora, mas só é apagado depois de alguns segundos, para dar tempo de desfazer
  const [saindo, setSaindo] = useState<Resumo | null>(null);
  const [filtroEstado, setFiltroEstado] = useState<'prontos' | 'revisar' | null>(null);
  const [colando, setColando] = useState(false);
  const [claqueteNova, setClaqueteNova] = useState('');

  // #624: a leitura que falhou não é a Fila vazia. Com a lista já à vista, a falha da releitura não apaga nada; sem ela,
  // a tela diz que não leu e oferece o "Tentar de novo"
  const [naoLeu, setNaoLeu] = useState(false);
  // o andamento dos cards (a etapa): junto com a fila, a cada minuto só com a aba à vista, e de novo quando a aba volta
  // à vista ou ganha o foco (o `useAoMudar`, abaixo). Com o aviso do Trello ligado, vem das Produções, ao vivo (#352);
  // sem ele, da produção da arte, que o servidor guarda por 30 s
  const [andamento, setAndamento] = useState<Record<string, Andamento>>({});
  const [andamentoLido, setAndamentoLido] = useState(false);
  // a Agenda mostra todas as Produções, não só as dos roteiros enviados daqui
  const criterioDaAgenda: CriterioDaAgenda = aba.atual === 'banco' ? 'exibicao' : aba.atual;
  const relerProducoes = useRef(() => {});
  // a leitura mais nova vence (#352): a resposta de uma leitura antiga que chega depois não desfaz a mudança ao vivo
  const leituraDoAndamento = useRef(0);
  const lerOAndamento = useCallback(() => {
    const n = ++leituraDoAndamento.current;
    return armazenamento.andamento().then((a) => n === leituraDoAndamento.current && (setAndamento(a), setAndamentoLido(true)));
  }, []);
  // vem também para a fila de revisão: quais roteiros estão na lista de prioridade
  const temRoteiros = !!roteiros?.length;
  const haRoteiros = useRef(false);
  haRoteiros.current = temRoteiros;
  const carregar = () => {
    // o andamento junto, sem esperar a lista voltar (#352); na primeira leitura, ele espera saber se há roteiro
    const comAndamento = haRoteiros.current && document.visibilityState === 'visible' ? lerOAndamento() : null;
    const lista = armazenamento.listar().then(
      (l) => {
        // a leitura igual à tela não redesenha a Fila
        setRoteiros((antes) => (antes && JSON.stringify(antes) === JSON.stringify(l) ? antes : l));
        setNaoLeu(false);
      },
      () => setNaoLeu(true),
    );
    if (document.visibilityState === 'visible') relerProducoes.current();
    return Promise.all([lista, comAndamento]);
  };
  useEffect(() => {
    if (!temRoteiros) return;
    const ler = () => {
      if (document.visibilityState === 'visible') void lerOAndamento();
    };
    ler();
    const t = setInterval(ler, LER_ANDAMENTO_MS);
    // a prioridade mudada à mão (#247): o "N prioridades" e o filtro contam de novo
    window.addEventListener(PRIORIDADE_MUDOU, ler);
    return () => {
      clearInterval(t);
      window.removeEventListener(PRIORIDADE_MUDOU, ler);
    };
  }, [temRoteiros, lerOAndamento]);
  // sem o andamento, não se sabe qual Produção cada enviado já mostra: as outras esperam por ele (e os primeiros cards,
  // que vêm com ele, não esperam por elas no servidor)
  const sabeOsRepetidos = roteiros !== null && (andamentoLido || !roteiros.some(noTrello));
  const producoesDaAgenda = useProducoesNaAgenda(criterioDaAgenda, sabeOsRepetidos);
  relerProducoes.current = producoesDaAgenda.reler;
  useEffect(() => {
    void carregar();
  }, [chegou]);
  // ao vivo (#344): um roteiro ou uma Produção mudou no servidor (o Trello, outra pessoa, o Padeiro): a fila e a agenda
  // releem (o andamento vem junto)
  useAoMudar(armazenamento.tipo === 'servidor' ? { roteiros: true, producoes: true } : null, carregar, { aoVoltar: true, aoFocar: true });

  // fila ao vivo: o que os colegas sobem aparece aqui na hora, com a mesma animação
  const [deOutros, setDeOutros] = useState<string[]>([]);
  const [colegas, setColegas] = useState<{ nome: string; email: string }[]>([]);
  const [noRoteiro, setNoRoteiro] = useState<Record<string, { nome: string; email: string }[]>>({});
  const recorte = useRef<RecorteDaFila | null>(null);
  const abrir = useCallback((id: string) => abrirRoteiro(id, recorte.current), [abrirRoteiro]);
  // R: abre o próximo roteiro que pede revisão, que ninguém revisou e que ninguém está vendo (o primeiro da fila, na
  // ordem da tela: proximoParaRevisar)
  const proximoParaRevisar = useRef<string | null>(null);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'r' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (emCampo(e)) return;
      if (!proximoParaRevisar.current) return;
      e.preventDefault();
      abrir(proximoParaRevisar.current);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [abrir]);
  // atrás do Comparar a Fila fica inerte e perde o foco: de volta, ele vai a quem o abriu
  useFocoDeQuemAbriu(aoFundo);
  // Ctrl/⌘+V fora dos campos: o mesmo que o botão "Colar do Word" (a folha começa pela claquete)
  useEffect(() => {
    if (aoFundo) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'v' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.repeat) return;
      if (emCampo(e)) return;
      setColando(true);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [aoFundo]);
  const [ponteiros, setPonteiros] = useState<Record<string, PonteiroDeAlguem>>({});
  const [fila, setFila] = useState<Fila | null>(null);
  // muda quando alguém troca a cor de destaque: as fichas e os ponteiros se redesenham
  const [, setCores] = useState(0);
  // o apelido da claquete (#120) aparece no lugar dela nas fichas e nos cards: redesenha quando ele muda
  useApelidos();
  const eu = identidade?.email;
  useEffect(() => {
    let prazo: ReturnType<typeof setTimeout> | undefined;
    const recarregar = () => {
      clearTimeout(prazo);
      // com a aba escondida, não: a volta à vista relê a Fila
      prazo = setTimeout(() => document.visibilityState === 'visible' && void carregar(), 350);
    };
    const f = ouvirFila((e) => {
      if (e.tipo === 'cor') {
        registrarCores([{ email: e.por, cor: e.cor }]);
        return setCores((n) => n + 1);
      }
      if (e.tipo === 'apelido') {
        // o apelido muda as versões do card da agenda (#121), que vêm prontas com a lista
        recarregar();
        return void relerApelidos();
      }
      if (e.tipo === 'ponteiro') {
        if (e.por === eu) return;
        return setPonteiros((atual) => {
          const novo = { ...atual };
          if (e.saiu || !e.ancora) delete novo[e.por];
          else novo[e.por] = { email: e.por, nome: e.nome, cor: corDe(e.por), cursor: e.cursor, p: { ancora: e.ancora, fx: e.fx ?? 0, fy: e.fy ?? 0, parado: !!e.parado } };
          return novo;
        });
      }
      if (e.tipo === 'no-roteiro') {
        setNoRoteiro((atual) => ({ ...atual, [e.id]: e.pessoas.filter((p) => p.email !== eu) }));
        // alguém saiu do roteiro: a ficha pode ter ganhado a rubrica de quem revisou
        if (!e.pessoas.length) recarregar();
        return;
      }
      if (e.tipo === 'reconectou') {
        // a conexão caiu: o que se sabia de quem estava onde pode estar velho; o servidor manda tudo de novo
        setNoRoteiro({});
        setPonteiros({}); // o servidor manda de novo onde cada um está
      }
      if (e.tipo === 'presenca') {
        return setColegas(e.pessoas.filter((p) => p.email !== eu));
      }
      if (e.tipo === 'criado' && e.por !== eu) setDeOutros((d) => [...d, e.id]);
      recarregar();
    });
    setFila(f);
    return () => {
      f.parar();
      clearTimeout(prazo);
      setFila(null);
    };
  }, [eu]); // eslint-disable-line react-hooks/exhaustive-deps
  const enviarPonteiro = useMemo(
    () => (fila ? (p: PosicaoPonteiro | null) => fila.enviar(p ? { tipo: 'ponteiro', ...p, cursor: meuCursor(eu ?? '') } : { tipo: 'ponteiro', saiu: true }) : null),
    [fila, eu],
  );
  useMeuPonteiro(enviarPonteiro);

  // o que já foi apagado sai da tela na hora, sem esperar o servidor (senão pisca de volta no fim do desfazer);
  // fica fora até o fim da sessão: uma leitura da fila que já estava a caminho ainda pode trazê-lo
  const [apagados, setApagados] = useState<ReadonlySet<string>>(() => new Set());
  const apagarDeVez = (r: Resumo) => {
    setApagados((a) => new Set(a).add(r.id));
    return armazenamento.apagar(r.id).then(
      () => void carregar(),
      () => {
        // o servidor não apagou: o roteiro volta para a fila
        setApagados((a) => {
          const sem = new Set(a);
          sem.delete(r.id);
          return sem;
        });
        avisar('Não consegui tirar esse roteiro da fila.');
        void carregar();
      },
    );
  };
  // tirar da fila: a ficha (ou o card da agenda) fecha a vaga na hora, esmaecendo junto. Antes, a ficha sumia
  // primeiro e só depois fechava a vaga: na virada ela piscava de volta por alguns quadros (#32)
  const tirar = (r: Resumo) => {
    if (saindo) void apagarDeVez(saindo);
    setSaindo(r);
  };
  /** O fim do prazo da caixinha (ou o ×): apaga de vez. */
  const concluirSaida = () => {
    const r = saindoRef.current;
    if (!r) return;
    saindoRef.current = null;
    setSaindo(null);
    void apagarDeVez(r);
  };
  // quem volta com "desfazer" não repete a animação de chegada
  const [devolvidos, setDevolvidos] = useState<string[]>([]);
  const desfazer = () => {
    if (saindo) setDevolvidos((d) => [...d, saindo.id]);
    setSaindo(null);
  };
  // saiu da tela com um "tirar" pendente: apaga de vez
  const saindoRef = useRef(saindo);
  saindoRef.current = saindo;
  useEffect(() => {
    // recarregar ou fechar a página durante o "desfazer" também apaga (antes, o roteiro voltava)
    const aoSair = () => {
      if (saindoRef.current) apagarAoSair(saindoRef.current.id);
      saindoRef.current = null;
    };
    window.addEventListener('pagehide', aoSair);
    return () => {
      window.removeEventListener('pagehide', aoSair);
      aoSair();
    };
  }, []);

  /** Manda, com o Desfazer (#645). A ficha mostra "mandando" na hora; o resultado chega pela fila ao vivo. */
  const mandar = async (r: Resumo | Roteiro) => {
    setRoteiros((l) => l?.map((x) => (x.id === r.id ? { ...x, trello: { estado: 'enviando', em: new Date().toISOString() } } : x)) ?? l);
    try {
      const completo = 'doc' in r ? r : roteiroDa(await armazenamento.ler(r.id));
      if (!completo) throw new Error('Roteiro não encontrado.');
      const nome = claqueteParaMostrar(completo.meta, null, r.id) || 'O roteiro';
      await enviarEConfirmar(r.id, nome, () => mandarParaTrello(completo, { segurar: true }), avisar);
      mandou?.({ id: r.id, nome, oque: 'envio', pelaFicha: true });
    } catch (e) {
      avisar(e instanceof SemSaberSeValeu ? e.message : `Não foi para o Trello: ${e instanceof Error ? e.message : 'o servidor não respondeu'}`);
    }
    void carregar();
  };

  /** O palpite do redator na ficha: aceitar (o nome) ou recusar (o ×). A ficha muda na hora; o roteiro é gravado com
      as pendências refeitas, e o servidor leva a mudança para quem está com ele aberto (edição simultânea). */
  const mudarRedator = async (r: Resumo, parte: Partial<Meta>) => {
    const sai = parte.redator ? (m: string) => m !== TEXTO_SEM_REDATOR : () => true;
    setRoteiros((l) => l?.map((x) => (x.id === r.id ? { ...x, meta: { ...x.meta, ...parte, revisar: (x.meta.revisar ?? []).filter(sai) } } : x)) ?? l);
    try {
      const completo = roteiroDa(await armazenamento.ler(r.id));
      if (!completo) throw new Error('Roteiro não encontrado.');
      const meta = { ...completo.meta, ...parte };
      meta.revisar = pendencias(exportar({ ...completo, meta }));
      await armazenamento.salvar({ ...completo, meta });
    } catch (e) {
      avisar(`Não consegui guardar o redator: ${e instanceof Error ? e.message : 'o servidor não respondeu'}`);
    }
    void carregar();
  };

  /** A resposta de "Essa chamada já foi liberada para exibição?" corrigida no detalhe do card da agenda (#166): o card
      muda na hora; o roteiro é gravado com a letra e a versão refeitas a partir das da anterior. */
  const corrigirALiberacao = async (r: Resumo, liberada: boolean) => {
    setRoteiros((l) => l?.map((x) => (x.id === r.id ? { ...x, meta: corrigirLiberacao(x.meta, liberada) } : x)) ?? l);
    try {
      const completo = roteiroDa(await armazenamento.ler(r.id));
      if (!completo) throw new Error('Roteiro não encontrado.');
      await armazenamento.salvar({ ...completo, meta: corrigirLiberacao(completo.meta, liberada) }, liberada ? 'a anterior já tinha sido liberada para exibição: letra nova' : 'a anterior ainda não tinha sido liberada para exibição: versão nova');
    } catch (e) {
      avisar(`Não consegui corrigir a letra e a versão: ${e instanceof Error ? e.message : 'o servidor não respondeu'}`);
    }
    void carregar();
  };

  /** Versão nova de uma claquete que já estava na fila (o aviso da ficha, no celular): fica a nova, com o trabalho da anterior. */
  const substituir = async (nova: Resumo, liberada: boolean) => {
    try {
      const feito = await versaoNova.substituir(nova.id, liberada);
      if (!feito) return;
      const { roteiro, cardHerdado } = feito;
      avisar(avisoDaSubstituicao(feito));
      // a anterior não tinha ido para o Trello: a nova vai, se não tiver pendência
      if (temTrello() && !cardHerdado && !travamTrello(roteiro.meta.revisar).length) void mandar(roteiro);
      else void carregar();
    } catch {
      avisar('Não consegui substituir a versão anterior.');
    }
  };
  const manterAsDuas = async (nova: Resumo) => {
    const rn = await versaoNova.manter(nova.id).catch(() => undefined);
    if (rn && temTrello() && !travamTrello(rn.meta.revisar).length) void mandar(rn);
    else void carregar();
  };

  const aberto = (roteiros ?? []).some((r) => r.aberto);
  const todos = filaVisivel(roteiros, saindo?.id, apagados);
  // durante o "desfazer" a fila já fica como vai ficar (sem trocar de tela de novo quando o prazo acaba)
  const vazio = roteiros !== null && !todos.length && !falhas.length && !lendo;
  // a Agenda aparece com algum roteiro no Trello; nela, o banco de atrações quando é a aba escolhida
  // quem chega pedindo o banco (o "Abrir o banco" da Configuração) o vê mesmo sem roteiro no Trello
  const comAgenda = roteiros !== null && ((!vazio && todos.some(noTrello)) || producoesDaAgenda.ha || (!!banco && aba.atual === 'banco'));
  const noBanco = comAgenda && aba.atual === 'banco';
  // quem chega pedindo o banco vai direto a ele, que fica embaixo da fila
  useEffect(() => {
    if (banco && noBanco) document.querySelector('.banco-na-agenda')?.scrollIntoView({ block: 'start' });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só na chegada
  }, [noBanco]);
  // com o banco aberto, a lupa busca nele: a fila fica inteira
  const termo = noBanco ? '' : semAcento(busca.trim());
  // a conta do topo e os filtros olham só o que ainda pede trabalho: o que foi ao ar ou já está no Trello fica de fora
  const pendente = new Set(pendentes(todos).map((r) => r.id));
  const nPendentes = pendente.size;
  // a fila zerou: comemora (a regra e a memória ficam em filaZerada.ts)
  const unico = nPendentes === 1 ? todos.find((r) => pendente.has(r.id)) : undefined;
  const filaZerada = useFilaZerada(nPendentes, { pronto: roteiros !== null && !lendo, saindo, aoFundo, ultima: unico && (unico.meta.claquete || unico.meta.titulo) });
  const paraRevisar = todos.filter((r) => pendente.has(r.id) && pedeRevisao(r)).length;
  // #458: a busca do card, uma regra só (a mesma das Produções e do Hoje): o roteiro pelo nome, a atração e as keys, as
  // pessoas; o card da Produção dele (a Agenda) também pelo apelido, as campanhas e os caminhos
  const agenda = comAsProducoes(todos.filter(noTrello), andamento, sabeOsRepetidos ? producoesDaAgenda.cards : []);
  const achado = (r: Resumo) => !termo || bateNoRoteiroDaTela(busca, [r.meta.claquete, r.meta.titulo, r.meta.redator, r.meta.editor, apelidoDoRoteiro(r.id)], r.meta.programa) || (!!agenda.andamento[r.id]?.card && bateNoCardDaTela(agenda.andamento[r.id].card!, busca));
  const visiveis = todos
    .filter(achado)
    .filter((r) => !filtroEstado || (pendente.has(r.id) && (filtroEstado === 'revisar' ? pedeRevisao(r) : !pedeRevisao(r))));
  // a fila é a revisão dos roteiros: os filmes da grade não entram (os cards deles ficam no Trello e no FilmeBOT)
  const { proximos, exibidos } = agruparPorDia(visiveis.filter((r) => !noTrello(r)));
  recorte.current = { ids: proximos.flatMap((g) => g.itens.map((r) => r.id)), soEles: !!termo || !!filtroEstado, prontos: filtroEstado === 'prontos' };
  // os enviados vão para a seção No Trello: a busca vale para eles, os filtros de revisão não
  const enviados = agenda.lista.filter((r) => achado(r) || bateNaAgenda(busca, r, agenda.andamento[r.id]));
  proximoParaRevisar.current = proximoDaFila(visiveis, { email: eu }, noRoteiro)?.id ?? null;
  const porId = new Map(todos.map((r) => [r.id, r]));
  // toda tela de lista ou agenda tem a lupa, no lugar de todas: a da barra do topo (#209). Ela busca na
  // fila e na Agenda, ou no banco de atrações aberto na Agenda
  const lupa = roteiros !== null && (todos.length > 0 || producoesDaAgenda.ha || !!busca) && (noBanco ? <BuscaDaTela valor={busca} mudar={setBusca} ativa={!aoFundo} dica="Buscar atração, key ou categoria" rotulo="Buscar no banco de atrações" /> : <BuscaDaTela valor={busca} mudar={setBusca} ativa={!aoFundo} />);
  const abasDaAgenda = <AbasDoCriterio atual={aba.atual} opcoes={aba.opcoes} mudar={aba.mudar} />;
  let ordem = 0;

  const ficha = (r: Resumo) => {
    const anterior = r.meta.substitui ? porId.get(r.meta.substitui) : undefined;
    return (
      <Ficha
        key={r.id}
        r={r}
        andamento={andamento[r.id]}
        nova={(novos.includes(r.id) || deOutros.includes(r.id)) && !devolvidos.includes(r.id)}
        agora={noRoteiro[r.id] ?? []}
        eu={eu}
        ordem={ordem++}
        prioridade={!!andamento[r.id]?.prioridade}
        abrir={() => abrir(r.id)}
        versao={anterior ? { anterior, comparar: () => comparar(r.id), substituir: (liberada) => substituir(r, liberada), manter: () => manterAsDuas(r) } : undefined}
        producao={r.meta.naProducao && (r.podeEditar || r.meu || aberto) ? { comparar: () => comparar(r.id) } : undefined}
        mandar={temTrello() && (r.podeEditar || r.meu || aberto) ? () => mandar(r) : undefined}
        cadastrarAtracao={temCadastros() && r.meta.claquete ? (nova) => cadastrarAtracao({ claquete: r.meta.claquete, ...nova }) : undefined}
        avisar={avisar}
        ligou={() => void carregar()}
        redator={(r.podeEditar || r.meu || aberto) && !ehDoTour(r.id) ? { mudar: (parte) => void mudarRedator(r, parte) } : undefined}
        acoes={
          // o exemplo do tour só sai da fila pelo próprio tour
          (r.meu || aberto) && !ehDoTour(r.id) && (
            <button className="botao-icone ficha-lixo" title="Tirar da fila" aria-label={`Tirar ${r.meta.claquete || r.meta.titulo} da fila`} onClick={() => tirar(r)}>
              <Icone nome="lixo" />
            </button>
          )
        }
      />
    );
  };
  const cabecalhoDoDia = (g: GrupoDia) => (
    <div className="dia-topo">
      <h3>
        {g.titulo}
        <span>{g.subtitulo}</span>
      </h3>
      <span className="dia-conta">
        {g.itens.length ? plural(g.itens.length, 'roteiro', 'roteiros') : ''}
      </span>
    </div>
  );
  const filtro = (id: 'prontos' | 'revisar', conteudo: React.ReactNode) => (
    <button className="conta-filtro" aria-pressed={filtroEstado === id} onClick={() => setFiltroEstado((f) => (f === id ? null : id))}>
      {conteudo}
    </button>
  );
  const colar = (
    <form
      className="colar-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!claqueteNova.trim()) return;
        criar(claqueteNova.trim());
        setColando(false);
        setClaqueteNova('');
      }}
    >
      <label>
        <span className="rotulo">Claquete do roteiro</span>
        <input autoFocus value={claqueteNova} onChange={(e) => setClaqueteNova(e.target.value)} placeholder="Flor de Sal(Prologo)26/10 Rede" aria-label="Claquete do roteiro" />
      </label>
      <small className="suave">É pela claquete que vêm o editor, a praça e a data. Depois é só colar o texto do Word na folha.</small>
      <div className="colar-acoes">
        <button type="button" className="botao-texto" onClick={() => setColando(false)}>Cancelar</button>
        <button className="botao primario" disabled={!claqueteNova.trim()}>Abrir a folha</button>
      </div>
    </form>
  );

  return (
    <div className="pagina" inert={aoFundo || undefined} aria-hidden={aoFundo || undefined}>
      <header className="barra-topo">
        <MarcaDoTopo hoje={hoje} />
        {seletorDeArea}
        {/* os caminhos (#156, #168): a fila (aqui, o aberto), a tela de produções (#109), a aba Filmes e a Pauta (#94) */}
        <CaminhosDoTopo atual="agenda" hoje={hoje} agenda={naFila} producoes={producoes} campanhas={campanhas} filmes={temFilmes() ? filmes : undefined} roteiros={irAosRoteiros} pauta={pauta} />
        <span className="espaco" />
        <Presentes pessoas={colegas} texto dica="Também com a fila aberta" lugar={LUGAR_NA_BARRA_DO_TOPO} />
        {/* a lupa (#209): na barra do topo, à esquerda do perfil, a mesma de todas as telas */}
        <LupaDoTopo />
        <Perfil identidade={identidade} definirPerfil={definirPerfil} configuracao={configuracao} />
      </header>
      <RoteiroDaDemonstracao />
      <main className="biblioteca fila" data-ancora="pagina">
        {EXEMPLOS.length > 0 && (
          <section className="exemplos">
            <span className="rotulo">Exemplos</span>
            {EXEMPLOS.map(([nome, arquivo]) => (
              <button
                key={arquivo}
                className="opcao"
                onClick={async () => {
                  try {
                    const resposta = await fetch('./exemplos.json');
                    if (!resposta.ok) throw new Error();
                    const b64 = ((await resposta.json()) as Record<string, string>)[arquivo];
                    abrirArquivo(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], arquivo));
                  } catch {
                    avisar('Não consegui abrir o exemplo.');
                  }
                }}
              >
                {nome}
              </button>
            ))}
          </section>
        )}

        {roteiros === null && naoLeu && (
          <>
            <FalhaDaLeitura tentar={() => void carregar()}>
              Não deu para ler a Fila.
            </FalhaDaLeitura>
            {/* #638: subir roteiro não depende da leitura: a falha fica no lugar da lista, e a área de soltar continua */}
            {pode('revisar') && <ConviteCompacto titulo="Chegou roteiro novo?" rotulo="Mandar roteiros" escolher={receberArquivos} extra={<BotaoColarDoWord colar={() => setColando(true)} colando={colando} />} />}
            {colando && colar}
          </>
        )}
        {vazio ? (
          <div className="entra-suave">
            {pode('revisar') ? <ConviteDeArrastar
              frases={CONVITES_FILA_VAZIA}
              escolher={colando ? undefined : receberArquivos}
              extra={colando ? colar : <button className="botao-texto" onClick={() => setColando(true)}>ou cole o texto copiado do Word</button>}
            /> : <Vazio>nada na fila</Vazio>}
            {lupa}
          </div>
        ) : (
          roteiros && (
            <section className="lista">
              <div className="fila-topo">
                <div className="fila-titulo">
                  {/* #267: o cabeçalho das telas ("Fila", como "Roteiros"), com a contagem no subtítulo; zerada, o "Fila em dia"
                      da festa */}
                  <TituloDaPagina>{nPendentes || lendo ? 'Fila' : <TituloEmDia z={filaZerada} />}</TituloDaPagina>
                  <p className="fila-conta">
                    {nPendentes > 0 && <span className="fila-total">{plural(nPendentes, 'roteiro na fila', 'roteiros na fila')}</span>}
                    {nPendentes - paraRevisar > 0 && filtro('prontos', <><i className="ponto ok" />{plural(nPendentes - paraRevisar, 'pronto', 'prontos')}</>)}
                    {paraRevisar > 0 && filtro('revisar', <><i className="ponto revisar" />{paraRevisar} para revisar</>)}
                    {proximoParaRevisar.current && (
                      <button type="button" className="tecla-proximo" onClick={() => proximoParaRevisar.current && abrir(proximoParaRevisar.current)}>
                        <kbd>R</kbd> revisar o próximo
                      </button>
                    )}
                    {falhas.length > 0 && <span><i className="ponto erro" />{plural(falhas.length, 'não lido', 'não lidos')}</span>}
                    {lendo && <span><i className="ponto lendo" />lendo 1</span>}
                  </p>
                </div>
                {pode('revisar') && <ConviteCompacto titulo="Chegou roteiro novo?" rotulo="Mandar roteiros" escolher={receberArquivos} extra={<BotaoColarDoWord colar={() => setColando(true)} colando={colando} />} />}
                {lupa}
              </div>
              {colando && colar}

              {/* o arquivo que está sendo lido e o que não deu para ler abrem a vaga no alto da fila, e fecham ao sair (#261);
                  a lista fica montada (vazia, some pelo CSS) para a última fechar a dela */}
              <ul className="fichas fichas-de-chegada">
                <Vagas como="li" itens={[...(lendo ? [{ lendo }] : []), ...falhas.map((f) => ({ f }))]} chave={(x) => ('lendo' in x ? 'lendo' : `falha:${x.f.nome}`)}>
                  {(x) =>
                    'lendo' in x ? (
                      <div className="ficha lendo" aria-live="polite">
                        <span className="ficha-marca lendo" aria-hidden="true" />
                        <span className="ficha-claquete">
                          <b>{x.lendo.nome.replace(/\.[^.]+$/, '')}</b>
                          <span>{x.lendo.detalhe}</span>
                        </span>
                      </div>
                    ) : (
                      <div className="ficha erro montada" data-ancora={`falha:${x.f.nome}`}>
                        <span className="ficha-marca erro" aria-hidden="true"><Icone nome="fechar" tam={11} traco={3} /></span>
                        <span className="ficha-claquete"><b>{x.f.nome.replace(/\.[^.]+$/, '')}</b><span>Não consegui ler este arquivo</span></span>
                        <span className="ficha-acoes"><button className="botao" onClick={() => tirarFalha(x.f.nome)}>Tirar da fila</button></span>
                        <span className="ficha-pendencias"><span className="pendencia erro">{x.f.motivo}</span></span>
                      </div>
                    )
                  }
                </Vagas>
              </ul>

              <div className="dias">
              <Vagas itens={proximos} chave={(g) => g.chave}>
                {(g) => (
                <section className="dia" aria-label={`${g.titulo}, ${g.subtitulo}`}>
                  {cabecalhoDoDia(g)}
                  <ul className="fichas">
                    <Vagas como="li" itens={g.itens} chave={(r) => r.id}>{ficha}</Vagas>
                  </ul>
                </section>
                )}
              </Vagas>
              </div>
              <CenaDaFilaZerada z={filaZerada} />

              {exibidos.length > 0 && (
                <details className="exibidos">
                  <summary>
                    Já foram ao ar <span>{plural(exibidos.reduce((n, g) => n + g.itens.length, 0), 'roteiro', 'roteiros')}</span>
                  </summary>
                  {exibidos.map((g) => (
                    <section key={g.chave} className="dia" aria-label={`${g.titulo}, ${g.subtitulo}`}>
                      {cabecalhoDoDia(g)}
                      <ul className="fichas">
                        <Vagas como="li" itens={g.itens} chave={(r) => r.id}>{ficha}</Vagas>
                      </ul>
                    </section>
                  ))}
                </details>
              )}

              {!visiveis.length && (termo || filtroEstado) && (termo ? <NadaNaBusca termo={busca} onde="na fila" className="vazio" /> : <Vazio className="vazio">{filtroEstado === 'revisar' ? 'nada para revisar' : 'nenhum roteiro pronto ainda'}</Vazio>)}
            </section>
          )
        )}
      </main>
      {comAgenda &&
        (aba.atual === 'banco' ? (
          <BancoNaAgenda abas={abasDaAgenda} busca={busca} setBusca={setBusca} avisar={avisar} celular={celular} inicio={banco} />
        ) : (
          <NoTrello lista={enviados} todas={agenda.lista} pedirSemana={producoesDaAgenda.pedir} busca={busca} eu={eu} criterio={aba.atual} abas={abasDaAgenda} andamento={agenda.andamento} abrir={abrir} tirar={tirar} corrigir={(r) => ((r.podeEditar || r.meu || aberto) && !ehDoTour(r.id) ? (liberada) => void corrigirALiberacao(r, liberada) : undefined)} />
        ))}
      <CaixinhaDoDesfazer caixinha={saindo && { id: saindo.id, texto: <><b className={saindo.meta.claquete ? 'mono' : undefined}>{saindo.meta.claquete || saindo.meta.titulo || 'Roteiro'}</b> saiu da fila.</>, desfazer, fechar: concluirSaida }} />
      <Ponteiros lista={Object.values(ponteiros)} />
    </div>
  );
}
