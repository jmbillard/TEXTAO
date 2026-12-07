import { trocarDePessoaNaDemo } from '../dados/demonstracao';
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { TourDestaTela } from '../tour/useTourDasTelas';
import { Riscado } from './Riscado';
import { useAoMudar } from './aoVivo';
import type { Falha } from '../App';
import { apagarAoSair, armazenamento, escolherMinhaCor, lembrarCodigoDasVersoes, mandarParaTrello, minhasAreasDeTrabalho, minhasPaginasDaConfiguracao, novidadesNoQuadro, papelDeQuemUsa, pode, roteiroDa, souAdministrador, temCadastros, temFilmes, temTrello, type Andamento, type Resumo, type TipoCadastro, versaoNova } from '../dados/armazenamento';
import { manutencaoDosCadastros } from './manutencaoDosCadastros';
import { corDe, iniciais, nomesCurtos as nomes, PALETA, primeiroNome as primeiro, registrarCores } from '../dados/cores';
import { ouvirFila, type Fila } from '../dados/eventos';
import { exportar, pendencias, TEXTO_SEM_REDATOR, travamTrello } from '../modelo/exportar';
import { estadoDoRedator, recusarPalpite, sugeridosDoMenu } from '../modelo/redator';
import type { Meta, Roteiro } from '../modelo/tipos';
import { useDeslize, Vagas } from './vagas';
import { useGestoDaSemana } from './gestoDaSemana';
import { BalaoLigar } from './BalaoLigar';
import type { AtracaoNova } from './pecasDosCadastros';
import { SeloDaVersao, SufixoDaClaquete, versoesDoResumo } from './Apelido';
import { useCodigoDasVersoes } from './CodigoDasVersoes';
import { nomeESeloNaTela } from '../modelo/versoesDoRoteiro';
import { apelidoDaProducao, apelidoDoRoteiro, relerApelidos, useApelidos } from '../dados/apelidos';
import { agruparPorDia, artesParaMostrar, LER_ANDAMENTO_MS, claqueteParaMostrar, CRITERIOS, eixoDaSemana, filaVisivel, inicioDaSemana, isoLocal, montarSemana, mudancasDaSemana, noTrello, nomeDaEtiqueta, pedeRevisao, peDoCard, pendentes, periodoNaContagem, proximoParaRevisar as proximoDaFila, soAsPrioridades, type CardDaSemana, type CriterioDaAgenda, type EtapaDoCard, type GrupoDia, type PeDoCard } from './fila';
import { diaDeBrasilia, hojeEmSaoPaulo } from '../modelo/prazo';
import { ProducaoAberta } from './ProducaoAberta';
import { CardDaTela } from './Producoes';
import { useTelaDeCelular } from './faixa';
import { SanfonaDaSemana } from './SanfonaDaSemana';
import { diaEscolhidoNaSanfona } from '../modelo/sanfona';
import { contaDoDiaDaAgenda } from '../modelo/agendaNaSanfona';
import { DesignerNoMinicard, DiaAbertoDaAgenda, type CardDaAgenda } from './AgendaNaSanfona';
import { AbasDoCriterio, ItemQueAbre, Periodo, ResumoQueConta, useContagemDoPeriodo, useFiltroDasPrioridades, VoltarParaHoje, type PalavrasDoResumo } from './topoDaAgenda';
import { useTrocaDeCriterio, useTrocaDeSemana } from './trocaDeSemana';
import { Ponteiros, useMeuPonteiro, type PonteiroDeAlguem, type PosicaoPonteiro } from './ponteiros';
import { avisarCursorMudou, CURSORES, Cursor, cursorNoMouse, escolherCursor, meuCursor, usarCursorNoMouse, usarVerPonteiros, verPonteiros } from './cursores';
import { aplicarTema, temaSalvo, type Tema } from './tema';
import { EscolhaDaTextura } from './TexturaDoPapel';
import { EscolhaDoEstilo } from './EstiloVisual';
import { useEnfeitesLigados, useTemaDaData } from './Enfeites';
import { ligarEnfeites, type TemaDeFimDeAno } from './regrasDosEnfeites';
import { sair, type Identidade } from '../dados/identidade';
import type { Pessoa } from '../modelo/tipos';
import { avisoDaSubstituicao, PerguntaDaLiberacao } from './Comparar';
import { hashDaVitrine, podeVerAVitrine } from '../modelo/vitrine';
import { Icone } from './icones';
import { SeletorComIcones, type OpcaoDoSeletor } from './IconeDoSeletor';
import { emCampo } from './BuscaNaLupa';
import { BuscaDaTela, LupaDoTopo, useBuscaDaTela } from './BuscaDaTela';
import { bateNoCardDaTela, bateNoRoteiroDaTela } from './buscaDoCardNaTela';
import { AREAS } from '../modelo/areas';
import { CaminhosDoTopo } from './SeletorDeArea';
import { CenaDaFilaZerada, TituloEmDia, useFilaZerada } from './FilaZerada';
import { AteDoPeriodo, BolinhaDeEstado, BotaoColarDoWord, CONVITES_FILA_VAZIA, PilulaDeFiltro, ConviteCompacto, ConviteDeArrastar, Duvida, EscolhaDeNome, MarcaDoTopo, NadaNaBusca, NadaNoFiltro, NumeroCirculado, TextoDaClaquete, tracoDe, useSaida, Vazio } from './pecas';
import { fraseDoFiltroQueEsconde } from '../modelo/filmesEVts';
import { redatoresConhecidos, semAcento } from '../modelo/vocabularios';
import { dataCurtaComDia, ehCelular, plural, textoDaExibicao } from './util';
import { CaixinhaDoDesfazer } from './desfazer';
import { useCadastroDeAtracao } from './cadastroDeAtracao';
import { BancoDeAtracoes } from './BancoDeAtracoes';
import { ehDoTour } from '../tour/exemplo';
import { CardResumido } from './CardResumido';
import { EtiquetaDaCampanha } from './EtiquetaDaCampanha';
import { MenuDeContexto } from './MenuDeContexto';
import { GrifoDaPrioridade, PRIORIDADE_MUDOU } from './GrifoDaPrioridade';
import { corrigirLiberacao, letraEVersaoDoRoteiro, marcaDaLetraEVersao } from '../modelo/letraEVersao';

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
  abrir: (id: string) => void;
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
  /** Sem nada, abre as Duplicadas e os Padeiros; com a claquete (ou o nome e a key), a atração nova na Configuração › Atrações (#220). */
  cadastros: (inicio?: { aba?: TipoCadastro; claquete?: string } & Partial<AtracaoNova>) => void;
  /** Abre a aba Filmes (as prévias de filmes). */
  filmes?: () => void;
  /** A Configuração (só administradores): o item no menu do perfil. */
  configuracao?: () => void;
  /** A Correção de grafia (#114, só administradores): o item no menu do perfil, junto de Cadastros e Configuração. */
  correcoes?: () => void;
  /** Abre a Pauta da edição (#94): no topo, para qualquer pessoa logada. */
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


/** O desenho do meu ponteiro, como os colegas o veem. Times só por escolha. */
function EscolhaDeCursor({ email, cor }: { email: string; cor: string }) {
  const [atual, setAtual] = useState(() => meuCursor(email));
  useEffect(() => setAtual(meuCursor(email)), [email]);
  const [noMouse, setNoMouse] = useState(cursorNoMouse);
  const [ver, setVer] = useState(verPonteiros);
  return (
    <div className="escolha-cursor">
      <div className="rotulo">Seu cursor, para os colegas</div>
      <div className="escolha-cursor-grade" role="radiogroup" aria-label="Seu cursor">
        {CURSORES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={atual === c.id}
            onClick={() => {
              escolherCursor(c.id);
              setAtual(c.id);
              avisarCursorMudou();
            }}
          >
            <Cursor id={c.id} cor={cor} tamanho={18} />
            <span className="cursor-nome">{c.nome}</span>
          </button>
        ))}
      </div>
      <label className="no-mouse">
        <input type="checkbox" checked={noMouse} onChange={(e) => { setNoMouse(e.target.checked); usarCursorNoMouse(e.target.checked); }} />
        <span>Usar também no meu mouse</span>
      </label>
      <label className="no-mouse">
        <input type="checkbox" checked={ver} onChange={(e) => { setVer(e.target.checked); usarVerPonteiros(e.target.checked); }} />
        <span>Ver os ponteiros dos colegas</span>
      </label>
    </div>
  );
}

/** A minha cor de destaque: o grifo na claquete, a orelha, o "tá vendo", o cursor e a edição junto. */
function EscolhaDeCor({ email, cor, mudar }: { email: string; cor: string; mudar: (cor: string) => void }) {
  const primeiroNome = (email.split('@')[0].split(/[._-]/)[0] || 'você').replace(/^./, (c) => c.toUpperCase());
  return (
    <div className="escolha-cor">
      <div className="rotulo">Sua cor de destaque</div>
      <div className="amostra-cor" style={{ '--cor': cor } as React.CSSProperties} aria-hidden="true">
        <b>FESTA 19/11</b>
        <span>{primeiroNome} tá vendo</span>
      </div>
      <div className="escolha-cor-grade" role="radiogroup" aria-label="Sua cor de destaque">
        {PALETA.map((p) => (
          <button key={p.cor} type="button" role="radio" aria-checked={cor === p.cor} title={p.nome} aria-label={p.nome} style={{ '--cor': p.cor } as React.CSSProperties} onClick={() => mudar(p.cor)}>
            <Icone nome="certo" tam={13} traco={3} />
          </button>
        ))}
      </div>
    </div>
  );
}

/* #329: o Tema segue a regra do seletor com ícone, na mesma peça do Estilo e da textura: a tela (Sistema), o sol e a lua */
const TEMAS: OpcaoDoSeletor<Tema>[] = [
  { id: 'sistema', nome: 'Sistema', icone: <Icone nome="tela" tam={16} /> },
  { id: 'claro', nome: 'Claro', icone: <Icone nome="sol" tam={16} /> },
  { id: 'escuro', nome: 'Escuro', icone: <Icone nome="lua" tam={16} /> },
];

function EscolhaDeTema() {
  const [atual, setAtual] = useState<Tema>(temaSalvo);
  return (
    <div className="escolha-tema">
      <div className="rotulo">Tema</div>
      <SeletorComIcones
        rotulo="Tema"
        dado="tema"
        opcoes={TEMAS}
        escolhida={atual}
        escolher={(t) => {
          aplicarTema(t);
          setAtual(t);
        }}
      />
    </div>
  );
}

/** Os enfeites de fim de ano (só aparece quando a data tem tema): ligados (de fábrica, #310) ou não, guardado neste
    navegador. No perfil de toda tela. */
function EscolhaDeEnfeites() {
  const data = useTemaDaData();
  const ligados = useEnfeitesLigados();
  if (!data) return null;
  const tema: TemaDeFimDeAno = data.tema;
  return (
    <div className="escolha-tema escolha-enfeites">
      <div className="rotulo">Enfeites {tema === 'natal' ? 'de Natal' : 'de Ano Novo'}</div>
      <div className="escolha-tema-opcoes" role="radiogroup" aria-label="Enfeites">
        {[true, false].map((v) => (
          <button key={String(v)} type="button" role="radio" aria-checked={ligados === v} onClick={() => ligarEnfeites(v)}>
            {v ? 'Ligados' : 'Desligados'}
          </button>
        ))}
      </div>
    </div>
  );
}

/** "Mostrar o código das versões" (#152): o sufixo das versões no fim do nome da claquete, em todo o PROMeiro. A
    escolha é de cada pessoa, lembrada no servidor; começa ligada. */
function EscolhaDoCodigoDasVersoes() {
  const ligado = useCodigoDasVersoes();
  return (
    <div className="escolha-tema escolha-codigo-versoes">
      <div className="rotulo">Mostrar o código das versões</div>
      <div className="escolha-tema-opcoes" role="radiogroup" aria-label="Mostrar o código das versões">
        {[true, false].map((v) => (
          <button key={String(v)} type="button" role="radio" aria-checked={ligado === v} title={v ? 'O código no fim do nome, como "(AH)"' : 'Só o nome'} onClick={() => void lembrarCodigoDasVersoes(v)}>
            {v ? 'Ligado' : 'Desligado'}
          </button>
        ))}
      </div>
    </div>
  );
}

/** As áreas de trabalho da pessoa (#105), em etiquetas, e o papel dela (#203). Com uma área só, só o papel. */
function AreasDoPerfil() {
  const minhas = minhasAreasDeTrabalho();
  const papel = papelDeQuemUsa();
  if (minhas.length < 2 && !papel) return null;
  return (
    <span className="perfil-areas" aria-label="Suas áreas e o seu papel">
      {minhas.length > 1 &&
        AREAS.filter((a) => minhas.includes(a.id)).map((a) => (
          <span key={a.id}>{a.nome}</span>
        ))}
      {papel && <span className="adm">{papel.id === 'convidado' ? 'Convidado · só vê' : papel.nome}</span>}
    </span>
  );
}

/** Quem está usando. Com login na porta, só mostra; sem ele, deixa a pessoa se identificar. */
export function Perfil({ identidade, definirPerfil, cadastros, filmes, configuracao, correcoes, aoMudarCor }: Pick<Props, 'identidade' | 'definirPerfil'> & { cadastros?: () => void; filmes?: () => void; configuracao?: () => void; correcoes?: () => void; aoMudarCor?: () => void }) {
  const meuEmail = identidade?.email ?? '';
  const [minhaCor, setMinhaCor] = useState(() => corDe(meuEmail));
  useEffect(() => setMinhaCor(corDe(meuEmail)), [meuEmail]);
  const [aberto, setAberto] = useState(false);
  const tourDestaTela = useContext(TourDestaTela);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const caixa = useRef<HTMLDivElement>(null);
  const vitrine = podeVerAVitrine({ admin: souAdministrador(), dev: import.meta.env.DEV });
  // o pontinho: há novidade no quadro (quem entrou, quem saiu), só para administradores (#77)
  const novidade = configuracao ? novidadesNoQuadro() : 0;
  useEffect(() => {
    setNome(identidade?.nome ?? '');
    setEmail(identidade?.email ?? '');
  }, [identidade]);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => !caixa.current?.contains(e.target as Node) && setAberto(false);
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false);
    window.addEventListener('pointerdown', fora, true);
    window.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('pointerdown', fora, true);
      window.removeEventListener('keydown', tecla);
    };
  }, [aberto]);

  return (
    <div className="perfil" ref={caixa}>
      <button
        className={`perfil-botao ${identidade ? '' : 'falta'} ${novidade ? 'com-novidade' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        title="Seu perfil"
        aria-label={novidade ? `${identidade?.nome ?? 'Perfil'} · ${novidade === 1 ? 'uma novidade' : `${novidade} novidades`} nas Pessoas` : undefined}
        onClick={() => setAberto((v) => !v)}
      >
        {identidade ? (
          <>
            <span className="perfil-avatar">{iniciais(identidade.nome)}</span>
            <span className="perfil-nome">{identidade.nome}</span>
          </>
        ) : (
          'Quem é você?'
        )}
      </button>
      {aberto && (
        <div className="perfil-painel" role="dialog" aria-label="Seu perfil">
          {/* a área que rola fica dentro do raio do painel (#254) */}
          <div className="perfil-painel-rolar">
          {identidade?.origem === 'acesso' || identidade?.origem === 'senha' || identidade?.origem === 'demo' ? (
            <>
              <strong>{identidade.nome}</strong>
              <span className="suave">{identidade.email}</span>
              <AreasDoPerfil />
              <p className="suave pequeno">{identidade.origem === 'demo' ? 'Uma pessoa fictícia da demonstração.' : identidade.origem === 'senha' ? 'Você entrou pela rede local, com a sua senha de administrador.' : 'Você entrou com a conta da empresa.'} Seus roteiros saem assinados com este nome.</p>
              {identidade.origem === 'demo' && (
                <button type="button" className="botao-texto perfil-trocar-de-pessoa" onClick={() => void trocarDePessoaNaDemo().then(() => location.assign('#/')).then(() => location.reload())}>
                  Trocar de pessoa
                </button>
              )}
              <button type="button" className="botao-texto" onClick={() => void sair(identidade.origem)}>
                Sair
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!nome.trim()) return;
                definirPerfil({ nome, email });
                setAberto(false);
              }}
            >
              <label htmlFor="perfil-nome">Seu nome</label>
              <input id="perfil-nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Como assina os roteiros" autoFocus autoComplete="name" />
              <label htmlFor="perfil-email">E-mail da empresa</label>
              <input id="perfil-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="opcional" autoComplete="email" />
              <p className="suave pequeno">Fica só neste navegador e assina os roteiros que você escrever.</p>
              <button className="botao primario" disabled={!nome.trim()}>Salvar</button>
            </form>
          )}
          {/* #436: o "Tour desta tela" também aqui, o mesmo do "?" (que não aparece no celular) */}
          {tourDestaTela && (
            <button
              type="button"
              className="perfil-link"
              data-tour="desta-tela"
              onClick={() => {
                setAberto(false);
                tourDestaTela();
              }}
            >
              <Icone nome="etapas" tam={16} /> Tour desta tela
            </button>
          )}
          {filmes && (
            <button type="button" className="perfil-link" onClick={filmes}>
              <Icone nome="quadro" tam={16} /> Filmes <small>as prévias de filmes</small>
            </button>
          )}
          {/* Cadastros e Configuração saem da navegação (#105): ficam aqui, fora das áreas de trabalho */}
          {(cadastros || configuracao || correcoes || vitrine) && (
            <div className="perfil-fora" role="group" aria-label="Fora das áreas">
              <span className="rotulo">Fora das áreas</span>
              {cadastros && (
                <button type="button" className="perfil-link" onClick={cadastros}>
                  <Icone nome="duplicar" tam={16} /> Duplicadas e Padeiros <small>a manutenção dos cadastros</small>
                </button>
              )}
              {configuracao && (
                <button type="button" className="perfil-link" onClick={configuracao}>
                  <Icone nome="ajustes" tam={16} /> Configuração{novidade > 0 && <i className="ponto tem perfil-ponto" role="img" aria-label="há novidade nas Pessoas" />} <small>{novidade ? (novidade === 1 ? 'uma novidade nas Pessoas' : `${novidade} novidades nas Pessoas`) : souAdministrador() ? 'atrações, praças e ligações' : 'atrações e pauta'}</small>
                </button>
              )}
              {correcoes && (
                <button type="button" className="perfil-link" onClick={correcoes}>
                  <Icone nome="borracha" tam={16} /> Correção de grafia <small>a pauta no padrão</small>
                </button>
              )}
              {/* #445: a Vitrine, o catálogo das peças com as variações: só o administrador (e no desenvolvimento) */}
              {vitrine && (
                <a className="perfil-link" href={hashDaVitrine()} onClick={() => setAberto(false)}>
                  <Icone nome="paginas" tam={16} /> Vitrine <small>as peças do app</small>
                </a>
              )}
            </div>
          )}
          <EscolhaDeTema />
          <EscolhaDaTextura />
          <EscolhaDoEstilo />
          <EscolhaDoCodigoDasVersoes />
          <EscolhaDeEnfeites />
          {meuEmail && (
            <EscolhaDeCor
              email={meuEmail}
              cor={minhaCor}
              mudar={(c) => {
                setMinhaCor(c);
                aoMudarCor?.();
                avisarCursorMudou();
                void escolherMinhaCor(meuEmail, c).catch(() => {});
              }}
            />
          )}
          <EscolhaDeCursor email={meuEmail} cor={minhaCor} />
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- ficha da fila ---------- */


/** "#7 artes" no número do app (#264: sem a serifa itálica). O círculo à caneta é o um por tela (o `NumeroCirculado`):
    só a primeira ficha da fila, quando pede revisão; na ficha nova, ele é desenhado por último. */
function Contagem({ n, traco, desenhar, circular }: { n: number; traco: number; desenhar: boolean; circular: boolean }) {
  return (
    <span className={`contagem ${desenhar ? 'desenhar' : ''}`}>
      #{circular ? <NumeroCirculado traco={traco}>{n}</NumeroCirculado> : <b>{n}</b>} <em>{n === 1 ? 'arte' : 'artes'}</em>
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

/** O envio ao Trello na ficha: só quando está indo ou deu erro, como uma pendência (com o botão para tentar de novo).
    Antes de ir não há aviso (o caminho é a revisão); depois de ir, a ficha vira card e a marca leva até ele. */
function AvisoTrello({ r, mandar }: { r: Resumo; mandar?: () => Promise<void> }) {
  const e = r.trello;
  if (e?.estado === 'enviando')
    return (
      <span className="pendencia trello-indo">
        <Icone nome="quadro" tam={12} /> Mandando para o Trello…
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

function Ficha({ r, nova, ordem, prioridade, abrir, acoes, agora, eu, versao, producao, mandar, cadastrarAtracao, avisar, ligou, redator }: { r: Resumo; nova: boolean; ordem: number; prioridade?: boolean; abrir: () => void; acoes: React.ReactNode; agora: { nome: string; email: string }[]; eu?: string; versao?: VersaoNova; producao?: JaNaProducao; mandar?: () => Promise<void>; cadastrarAtracao?: (nova?: AtracaoNova) => void; avisar?: (t: string) => void; ligou?: () => void; redator?: RedatorNaFicha }) {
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
  const revisarAgora = r.meta.revisar ?? [];
  // aceito o palpite do redator, a etiqueta "Sem redator" recolhe no lugar antes de sair
  const semRedator = revisarAgora.includes(TEXTO_SEM_REDATOR);
  const lugarDoRedator = useRef(0);
  if (semRedator) lugarDoRedator.current = revisarAgora.indexOf(TEXTO_SEM_REDATOR);
  const redatorSaindo = useSaida(semRedator, 1000);
  const revisar = redatorSaindo ? [...revisarAgora.slice(0, lugarDoRedator.current), TEXTO_SEM_REDATOR, ...revisarAgora.slice(lugarDoRedator.current)] : revisarAgora;
  const palpite = redator ? estadoDoRedator(r.meta) : null;
  // a pergunta da v2 e a da versão nova também pedem atenção
  const np = producao ? r.meta.naProducao : undefined;
  const alerta = revisar.length > 0 || !!np || !!versao;
  // o que o Revisar (e a claquete) abre: a comparação com a versão anterior ou com a produção, ou a revisão
  const entrar = () => (versao && !ehCelular() ? versao.comparar() : np && producao ? producao.comparar() : abrir());
  const semEditor = !r.meta.editor;
  // alguém com o roteiro aberto: a orelha dobra, a claquete é selecionada e o nome é anotado à mão.
  // Depois que a pessoa sai, ficam a orelha pequena, um grifo e a rubrica.
  const ocupada = agora.length > 0;
  const revisada = !ocupada && !!r.revisadoPor;
  const quem = ocupada ? agora[0] : r.revisadoPor;
  // a folha de quem está revisando cobre só as linhas de cima (sem a do Trello): a principal, a versão, a produção e as pendências
  const avisoTrello = r.trello?.estado === 'enviando' || r.trello?.estado === 'erro';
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
              <GrifoDaPrioridade alvo={{ roteiro: r.id }} alta={!!prioridade} praca={r.meta.praca} traco={tracoDe(r.id)} nome={claquete}>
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
          {r.meta.programa || 'atração não reconhecida'}
          {r.meta.praca && <span className="ficha-praca">{r.meta.praca}</span>}
          {r.meta.dataExibicao ? ` · ${textoDaExibicao(r.meta.claquete, r.meta.dataExibicao)}` : r.meta.dataAConfirmar ? ' · data a confirmar' : ' · sem data'}
          {/* o roteiro que saiu do Enviar da folha de escrita (#194) */}
          {r.escritoDe && <span className="ficha-escrito" title="Escrito no PROMeiro: o último envio do roteiro">escrito no PROMeiro</span>}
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
        <small className={semEditor ? 'falta' : ''}>
          editor: {!semEditor ? r.meta.editor : <Duvida semente={r.id + 'e'} rotulo="o editor não está na pauta" />}
        </small>
      </span>
      <span className="ficha-artes some">
        <Contagem n={r.nArtes} traco={ordem} desenhar={nova && terminou} circular={ordem === 0 && revisar.length > 0} />
      </span>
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
            <Icone nome="quadro" tam={14} traco={2.2} />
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
      <span>Já tinha sido liberada para exibição?</span>
      <div className="segmento" role="radiogroup" aria-label="A versão anterior já tinha sido liberada para exibição?">
        <button type="button" role="radio" aria-checked={!liberada} title="Um ajuste antes de liberar: a versão seguinte, na mesma letra" onClick={() => liberada && mudar(false)}>
          Não
        </button>
        <button type="button" role="radio" aria-checked={liberada} title="Um ajuste depois de liberada: a letra seguinte, de volta à V1" onClick={() => !liberada && mudar(true)}>
          Sim
        </button>
      </div>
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

/** O card da semana (formato A). Na agenda: a claquete em cima; embaixo, discretas, a praça e as artes à mão; à
    direita, a etapa (se não couber, ela desce); no pé, a outra data do critério (OutraData). Por entrega, o card que
    ainda não saiu fica tracejado, como um prazo. #455: com a Produção, um clique abre direto o card completo dela (a
    `ProducaoAberta`, o mesmo das Produções, com o apelido do roteiro). Sem ela, o card resumido no centro (CardResumido, #241: o card
    aberto universal reduzido, no CardAberto, que cresce do card e volta para ele): o estado, a claquete com a rubrica
    de quem revisou, as datas, as pessoas por papel (o redator com o roteiro), o Trello e o "abrir o card completo",
    que alarga o card até o da Produção. A letra e a versão do roteiro (#156, #166) vão no fim da claquete, só o que
    não é o início ("B", "V2", "B V2"), e o card resumido deixa corrigir a resposta da liberação para exibição. O
    apelido se dá pelo menu do clique direito e pelo clique no título do card resumido: os dois abrem o título no
    campo. O minicard não tem o lápis (#336): editar fica no card resumido. */
function CardNoTrello({ c, pe, aberto, abrirCard, fecharCard, abrir, tirar, corrigirLiberacao, meuEmail = '', noDiaDaExibicao = false }: { c: CardDaSemana; pe: PeDoCard | null; aberto: boolean; /** o card está no dia da exibição (o critério de exibição): o "até 20/9" do período vai junto (#346) */ noDiaDaExibicao?: boolean; /** o e-mail de quem olha: o "rev. você" do card resumido (#241) */ meuEmail?: string; abrirCard: () => void; fecharCard: () => void; abrir: () => void; tirar?: () => void; corrigirLiberacao?: (liberada: boolean) => void }) {
  const { r, etapa, andamento } = c;
  // o nome de hoje na produção da arte (o card no Trello); sem ele, o guardado no padrão da casa
  // #508: a letra e a versão do roteiro escritas no fim do nome vão só no selo da versão
  const naTela = nomeESeloNaTela(claqueteParaMostrar(r.meta, andamento, r.id), marcaDaLetraEVersao(letraEVersaoDoRoteiro(r.meta)));
  const claquete = naTela.nome || r.meta.titulo || 'Sem claquete';
  const versoes = versoesDoResumo(r);
  const idTitulo = `card-trello-titulo-${r.id}`;
  const eu = useRef<HTMLDivElement>(null);
  // o card simulado do roteiro de exemplo, no fim do tour: não é um card do Trello
  const doTour = ehDoTour(r.id);
  // #455: a Produção do card, que o clique abre direto no card completo
  const producao = doTour ? null : (andamento?.producao ?? null);
  // o apelido pelo lápis e pelo clique direito (#156): cada pedido abre o card, se fechado, e o campo do apelido
  const podeApelidar = !doTour && !!r.meta.claquete.trim();
  const [pedidoDoLapis, setPedidoDoLapis] = useState(0);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const fecharMenu = useCallback(() => setMenu(null), []);
  // o card que fecha esquece o pedido: ao abrir de novo, o campo não abre sozinho
  useEffect(() => {
    if (!aberto) setPedidoDoLapis(0);
  }, [aberto]);
  const nomeDoLapis = apelidoDoRoteiro(r.id) || (andamento?.card && apelidoDaProducao(andamento.card.producao ?? andamento.card.id)) ? 'Editar o apelido' : 'Dar um apelido';
  const darApelido = () => {
    if (!aberto) abrirCard();
    setPedidoDoLapis((n) => n + 1);
  };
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
      <GrifoDaPrioridade alvo={{ roteiro: r.id }} alta={c.prioridade} praca={r.meta.praca} traco={tracoDe(r.id)} nome={claquete} itens={podeApelidar ? [{ nome: nomeDoLapis, icone: 'lapis', fazer: darApelido }] : []}>
        <TextoDaClaquete texto={claquete} quebras />
      </GrifoDaPrioridade>
      {/* as versões que a claquete sabe (#121, #152): o sufixo colado no fim do nome, se a pessoa liga */}
      <SufixoDaClaquete versoes={versoes} />
      {/* o selo da versão (#156, #166, #508), só o que não é o início */}
      <SeloDaVersao marca={naTela.selo} />
    </>
  );
  const rosto = (
    <>
      <span className="card-semana-claquete" title={apelidoDoRoteiro(r.id) ? `Claquete: ${r.meta.claquete}` : undefined}>
        {etapa === 'caiu' ? <Riscado className="apagado">{nomeDaClaquete}</Riscado> : nomeDaClaquete}
      </span>
      {/* o fim do período da claquete, junto do dia (#346): a claquete corta em reticências na agenda */}
      {noDiaDaExibicao && <AteDoPeriodo claquete={r.meta.claquete} iso={r.meta.dataExibicao} className="card-semana-ate" />}
      {/* #379: o designer no minicard, antes da bolinha (sem designer, nada) */}
      <DesignerNoMinicard designers={andamento?.designers} />
    </>
  );
  // #455: o card com Produção é o card compacto das Produções (a mesma peça, `CardDaTela`): o nome, a prioridade e a
  // atração vêm da Produção, o título numa linha (o inteiro no title); a etapa da Agenda na bolinha, no fim. O clique
  // abre o card completo dela. A correção da liberação (#166) fica só no card sem Produção (o resumido)
  const daProducao = doTour ? null : (andamento?.card ?? null);
  if (daProducao) {
    return (
      <div ref={eu} className={`card-semana-producao${etapa === 'caiu' ? ' caiu' : ''}${c.aEntregar ? ' a-entregar' : ''}`} data-card={r.id} onContextMenu={aoClicarComODireito}>
        <CardDaTela
          c={daProducao}
          hoje={hojeEmSaoPaulo()}
          acoes={null}
          como="div"
          forma={{ tamanho: 'compacto', itensDoMenu: podeApelidar ? [{ nome: nomeDoLapis, icone: 'lapis', fazer: darApelido }] : undefined }}
          abrir={abrirCard}
          extra={etapa && etapa !== 'caiu' && <BolinhaDeEstado key={etapa} estado={etapa} className="card-semana-sinal" />}
        />
        {/* #513: o card que a tela já tem vai junto, e o card abre na hora, como nas Produções (a leitura só atualiza por cima) */}
        {aberto && <ProducaoAberta producao={daProducao.id} card={daProducao} origem={eu.current} hoje={hojeEmSaoPaulo()} fechar={fecharCard} editarApelido={pedidoDoLapis > 0} />}
        {menuDoApelido}
        {tirar && (
          <button type="button" className="card-lixo" title="Tirar da fila (o card no Trello continua lá)" aria-label={`Tirar ${claquete} da fila`} onClick={tirar}>
            <Icone nome="fechar" tam={11} traco={2.4} />
          </button>
        )}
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
      <button type="button" className="card-semana-abrir" onClick={abrirCard} aria-haspopup="dialog">
        {rosto}
        <span className="card-semana-linha">
          <span className="card-quem">
            {r.meta.praca && <><span>{r.meta.praca}</span><span className="sep" aria-hidden="true">·</span></>}
            <span className="card-semana-artes">{plural(artesParaMostrar(r, andamento), 'arte', 'artes')}</span>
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
      {/* #455: com a Produção, o clique abre direto o card completo (o mesmo das Produções), sem o resumido; o apelido é
          o do roteiro, como no resumido. Sem a Produção (o card do tour, o que ainda não tem), o resumido */}
      {aberto && producao && (
        <ProducaoAberta producao={producao} origem={eu.current} hoje={hojeEmSaoPaulo()} fechar={fecharCard} alvoDoApelido={{ roteiro: r.id }} editarApelido={pedidoDoLapis > 0} />
      )}
      {aberto && !producao && (
        <CardResumido
          c={c}
          origem={eu.current}
          titulo={idTitulo}
          fechar={fecharCard}
          nome={
            <>
              {etapa === 'caiu' ? (
                <Riscado className="apagado"><TextoDaClaquete texto={claquete} /></Riscado>
              ) : (
                <GrifoDaPrioridade alvo={{ roteiro: r.id }} alta={c.prioridade} praca={r.meta.praca} traco={tracoDe(r.id)} nome={claquete}>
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
          pedidoDoLapis={pedidoDoLapis}
          eu={meuEmail}
          abrirRoteiro={abrir}
          liberacao={r.meta.substituiu && corrigirLiberacao && <CorrigirLiberacao liberada={r.meta.substituiu.liberada} mudar={corrigirLiberacao} />}
          extra={doTour && <span className="nota-exemplo">só de exemplo</span>}
        />
      )}
      {tirar && (
        <button type="button" className="card-lixo" title="Tirar da fila (o card no Trello continua lá)" aria-label={`Tirar ${claquete} da fila`} onClick={tirar}>
          <Icone nome="fechar" tam={11} traco={2.4} />
        </button>
      )}
      {menuDoApelido}
    </div>
  );
}

/** O caminho "No Trello" na própria fila: aberto e sem ida (#168). */
const naFila = () => {};

const CHAVE_CRITERIO = 'promeiro:criterio';

/** As abas da Agenda da Fila: o critério ou, para quem vê o banco de atrações (#510), o banco. */
type AbaDaAgenda = CriterioDaAgenda | 'banco';

/** A aba da Agenda que a pessoa escolheu por último, guardada no navegador; sem escolha, a exibição. */
function abaLembrada(): AbaDaAgenda {
  try {
    const c = localStorage.getItem(CHAVE_CRITERIO);
    return c === 'banco' || CRITERIOS.includes(c as CriterioDaAgenda) ? (c as AbaDaAgenda) : 'exibicao';
  } catch {
    return 'exibicao';
  }
}

/** Os roteiros já enviados: uma seção só, abaixo da revisão, com a semana de agenda a partir de ontem, sempre na forma
    reduzida (#285: o card só com a claquete; o resto, no card aberto).
    #379: a semana é a sanfona da semana (`SanfonaDaSemana`, a mesma peça da Pauta, #378); #455: na forma em colunas
    (no tablet e no computador, cada dia do seletor com a sua coluna logo abaixo, as 7 da mesma largura, cada uma rolando
    sozinha; no celular, o seletor e só o dia escolhido). O dia é o da Agenda (AgendaNaSanfona.tsx). */
function NoTrello({ lista, andamento, abrir, tirar, corrigir, busca = '', eu = '', criterio, abas }: { /** o e-mail de quem olha (o "rev. você", #241) */ eu?: string; /** o critério da agenda (exibição, entrada ou entrega) e as abas dele */ criterio: CriterioDaAgenda; abas: React.ReactNode; lista: Resumo[]; andamento: Record<string, Andamento>; abrir: (id: string) => void; tirar: (r: Resumo) => void; corrigir?: (r: Resumo) => ((liberada: boolean) => void) | undefined; /** a busca da lupa (#171): a agenda fica, e diz quando nada bate */ busca?: string }) {
  const [deslocamento, setDeslocamento] = useState(0);
  const [verAnteriores, setVerAnteriores] = useState(false);
  // um card aberto por vez, no centro (CardAberto, #171): o Esc, o X e o véu fecham, e o foco volta ao card
  const [aberto, setAberto] = useState<string | null>(null);
  // o dia escolhido no seletor da sanfona (o celular, um dia por vez): o que a pessoa escolheu; fora da semana à vista,
  // hoje (ou o primeiro dia)
  const [pedido, setPedido] = useState<string | null>(null);
  // no celular, o topo em linhas (o título e as setas; as abas; o resumo, a pílula e o "voltar para hoje")
  const celular = useTelaDeCelular();
  // a semana na tela chega à que as setas pediram depois que a anterior sai (useTrocaDeSemana), em todas as larguras
  const grade = useRef<HTMLDivElement>(null);
  const troca = useTrocaDeSemana(grade, deslocamento, DA_SEMANA_NA_SANFONA, DA_SEMANA_NA_SANFONA, true);
  // #437: o hoje da Agenda é o de Brasília, como nas Produções, em qualquer fuso
  const agora = diaDeBrasilia();
  const hoje = isoLocal(agora);
  const s = montarSemana(lista, andamento, agora, troca.mostrada, criterio);
  // o período conta, pelas datas, até a semana na tela (também quando o critério muda o começo da semana: por entrada,
  // ela termina hoje)
  const eixo = eixoDaSemana(agora);
  const inicio = inicioDaSemana(troca.mostrada, criterio);
  const contagem = useContagemDoPeriodo(eixo, inicio);
  // o filtro das prioridades (#285, o mesmo das Produções): a pílula "prioridades N" (N conta a semana, em todas as
  // larguras) mostra só os cards de prioridade, de estalo (sem vaga nem deslize: a troca do filtro troca a `key` das
  // listas); não fica guardado. #317: sem prioridade na semana (o número em zero), continua ligado e a agenda mostra o
  // aviso com o desligar
  const filtro = useFiltroDasPrioridades();
  const doFiltro = filtro.ligado ? 'prioridades' : 'todos';
  const agenda = filtro.ligado ? soAsPrioridades(s) : s;
  const dias = agenda.dias.map((d) => d.iso);
  // o card de exemplo do tour (o último passo aponta para ele) abre o dia dele, enquanto ninguém escolheu outro
  const doTour = agenda.dias.find((d) => d.cards.some((c) => ehDoTour(c.r.id)))?.iso;
  const diaEscolhido = diaEscolhidoNaSanfona(dias, pedido ?? doTour, hoje);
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
  useGestoDaSemana(secao, (n) => setDeslocamento((d) => d + n), { ligado: !aberto, sinal: DA_SEMANA_NA_SANFONA });
  useLayoutEffect(() => {
    vista.current = { agenda, criterio, filtro: filtro.ligado };
  });
  const card: CardDaAgenda = (c) => (
    <CardNoTrello
      c={c}
      pe={peDoCard(c, criterio, agora)}
      noDiaDaExibicao={criterio === 'exibicao'}
      aberto={aberto === c.r.id}
      abrirCard={() => setAberto(c.r.id)}
      fecharCard={() => setAberto((a) => (a === c.r.id ? null : a))}
      abrir={() => abrir(c.r.id)}
      tirar={() => tirar(c.r)}
      corrigirLiberacao={corrigir?.(c.r)}
      meuEmail={eu}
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
  const titulo = (
    <h2>
      <Icone nome="quadro" tam={22} traco={1.7} />
      Agenda
    </h2>
  );
  const resumo = <ResumoQueConta total={s.total} entregues={s.entregues} aEntregar={s.aEntregar} criterio={criterio} />;
  // as setas e o período andam juntos: na agenda estreita, a linha quebra entre os links, nunca entre eles
  const setas = (
    <span className="semana-setas nav-do-tempo">
      <button type="button" className="botao-icone" aria-label="Semana anterior" title="Semana anterior" onClick={() => setDeslocamento((n) => n - 1)}>
        <Icone nome="voltar" tam={16} traco={2.2} />
      </button>
      <Periodo {...periodoNaContagem(eixo, contagem.de, contagem.para, contagem.p)} largura="suave" />
      <button type="button" className="botao-icone" aria-label="Próxima semana" title="Próxima semana" onClick={() => setDeslocamento((n) => n + 1)}>
        <Icone nome="direita" tam={16} traco={2.2} />
      </button>
    </span>
  );
  // no celular: o título e as setas na primeira linha; as abas; o resumo, a pílula e o "voltar para hoje" (com o lugar
  // guardado); os "dias anteriores" no pé
  const topoDoCelular = (
    <div className="secao-trello-topo">
      {titulo}
      <span className="semana-nav">{setas}</span>
      <span className="linha-criterio">{abas}</span>
      <span className="secao-trello-conta">
        {resumo}
        {pilulaDasPrioridades}
        <VoltarParaHoje ver={troca.mostrada !== 0} sentido={troca.sentido} voltar={() => setDeslocamento(0)} />
      </span>
    </div>
  );
  // no computador: o "voltar para hoje" abre a vaga entre os links
  const topoDoComputador = (
    <div className="secao-trello-topo">
      {titulo}
      <span className="linha-criterio">
        {abas}
        <span className="secao-trello-conta">
          {resumo}
          {pilulaDasPrioridades}
        </span>
      </span>
      <span className="semana-nav">
        <VoltarParaHoje ver={troca.mostrada !== 0} sentido={troca.sentido} voltar={() => setDeslocamento(0)} abreVaga />
        {/* os dias anteriores podem acabar (a semana muda): o link fecha a vaga, como o "voltar para hoje"; o filtro das
            prioridades troca de estalo (a `key`) */}
        <ItemQueAbre key={doFiltro} ver={!!verDiasAnteriores} classe="ct-anteriores">
          {verDiasAnteriores}
        </ItemQueAbre>
        {setas}
      </span>
    </div>
  );
  return (
    // a Agenda da fila fica sempre na forma reduzida (#285): o card só com a claquete, o designer e a bolinha da etapa;
    // o resto, no card aberto
    <section ref={secao} className={`secao-trello encolhida na-sanfona por-${criterio}`} aria-label="Agenda">
      {celular ? topoDoCelular : topoDoComputador}
      {/* a busca da lupa vale para a agenda (#171): sem nenhum card com o termo, a agenda fica e diz, à mão */}
      {!!busca.trim() && !lista.length && <NadaNaBusca termo={busca} onde="na agenda" className="nada-na-agenda" />}
      {/* #317: o filtro das prioridades sem nenhuma na semana: o aviso, no mesmo lugar, com o desligar */}
      {filtro.ligado && s.comPrioridade === 0 && <NadaNoFiltro className="nada-na-agenda" frase={fraseDoFiltroQueEsconde({ semDesigner: false, meus: false, prioridades: true })} varios={false} desligar={filtro.desligar} />}
      <div className="agenda-sanfona" ref={grade}>
        <SanfonaDaSemana
          dias={dias}
          aberto={diaEscolhido}
          hoje={hoje}
          rotulo="Dias da agenda"
          escolher={setPedido}
          conta={(d) => contaDoDiaDaAgenda(cardsDoDia(d).length)}
          colunas
          corpoAberto={(d) => <DiaAbertoDaAgenda dia={d} hoje={hoje} cards={cardsDoDia(d)} card={card} deslizam={deslizam} chave={`${d}:${doFiltro}`} />}
        />
      </div>
      {/* a faixa do sem data também fecha a vaga quando o último card dela sai (ou ganha data, ou o critério muda) */}
      <Vagas key={`sem-data:${doFiltro}`} itens={agenda.semData.length ? ['sem-data'] : []} chave={(k) => k}>{() => avulsa('sem data', agenda.semData, 'sem-data')}</Vagas>
      {/* no celular, os "dias anteriores" ficam no pé da agenda; o pé fecha a vaga quando fica vazio, mostrando o que tinha
          enquanto fecha (o filtro das prioridades, de estalo) */}
      <Vagas key={`pe:${doFiltro}`} itens={celular && verDiasAnteriores ? [{ k: 'pe', anteriores: verDiasAnteriores }] : []} chave={(x) => x.k}>
        {(x) => (
          <div className="pe-agenda">
            <ItemQueAbre key={doFiltro} ver={!!x.anteriores} classe="ct-anteriores">
              {x.anteriores}
            </ItemQueAbre>
          </div>
        )}
      </Vagas>
      {/* os dias anteriores abrem e fecham a vaga, como o "sem data" */}
      <Vagas key={`anteriores:${doFiltro}`} itens={verAnteriores ? agenda.anteriores : []} chave={(d) => d.iso}>{(d) => avulsa(d.titulo, d.cards, d.iso)}</Vagas>
      {/* os fantasmas dos cards que saem da agenda à vista na troca de critério */}
      <div className="camada-voo" ref={camadaDoVoo} aria-hidden="true" />
    </section>
  );
}

/** As palavras da contagem do banco de atrações: "N atrações". */
const PALAVRAS_DO_BANCO: PalavrasDoResumo = [
  ['atração', 'atrações'],
  ['', ''],
];

/** O banco de atrações na Agenda da Fila (#510), no modelo do banco de filmes: o topo da Agenda com o título "Banco de
    atrações", as abas e a contagem; a grade no lugar da semana. A lupa do topo busca nele. */
function BancoNaAgenda({ abas, ...banco }: { abas: React.ReactNode } & Omit<React.ComponentProps<typeof BancoDeAtracoes>, 'topo'>) {
  const { celular } = banco;
  return (
    <section className="secao-trello encolhida banco-na-agenda" aria-label="Banco de atrações">
      <BancoDeAtracoes
        {...banco}
        topo={(total) => {
          const conta = total !== null && (
            <span className="secao-trello-conta">
              <ResumoQueConta total={total} entregues={0} palavras={PALAVRAS_DO_BANCO} />
            </span>
          );
          return (
            <div className="secao-trello-topo">
              <h2>
                <Icone nome="quadro" tam={22} traco={1.7} />
                Banco de atrações
              </h2>
              <span className="linha-criterio">
                {abas}
                {!celular && conta}
              </span>
              {celular && conta}
            </div>
          );
        }}
      />
    </section>
  );
}

/** O que sai e o que entra na troca de semana da sanfona (e acompanha o gesto): os cards e o vazio dos dias. */
const DA_SEMANA_NA_SANFONA = '.agenda-dia-aberto > li';

/** As frases do convite ao lado do título: as de hoje, menos a que repetiria o título "Fila em dia". */

export function Biblioteca({ abrir, aoFundo = false, comparar, abrirArquivo, receberArquivos, criar, avisar, identidade, definirPerfil, novos, falhas, tirarFalha, chegou, lendo, cadastros, filmes, configuracao, correcoes, pauta, producoes, campanhas, roteiros: irAosRoteiros, buscaInicial = '', seletorDeArea, hoje }: Props) {
  const [roteiros, setRoteiros] = useState<Resumo[] | null>(null);
  const [busca, setBusca] = useBuscaDaTela(buscaInicial);
  // a aba da Agenda: o critério (exibição, entrada ou entrega) ou o banco de atrações (#510, como o banco na agenda de
  // filmes), para quem vê a Configuração › Atrações (as mesmas permissões da ficha); a escolha fica no navegador
  const verBanco = temCadastros() && minhasPaginasDaConfiguracao().some((p) => p.id === 'atracoes');
  const [abaDaAgenda, setAbaDaAgenda] = useState<AbaDaAgenda>(abaLembrada);
  const criterio = abaDaAgenda === 'banco' ? 'exibicao' : abaDaAgenda;
  const celular = useTelaDeCelular();
  const mudarAbaDaAgenda = (a: AbaDaAgenda) => {
    if (a === abaDaAgenda) return;
    setAbaDaAgenda(a);
    // a lupa troca de lugar: do banco para a fila e a agenda, e de volta
    if (a === 'banco' || abaDaAgenda === 'banco') setBusca('');
    try {
      localStorage.setItem(CHAVE_CRITERIO, a);
    } catch {
      /* sem armazenamento: vale só nesta sessão */
    }
  };
  // tirar da fila: some na hora, mas só é apagado depois de alguns segundos, para dar tempo de desfazer
  const [saindo, setSaindo] = useState<Resumo | null>(null);
  const [filtroEstado, setFiltroEstado] = useState<'prontos' | 'revisar' | null>(null);
  const [colando, setColando] = useState(false);
  const [claqueteNova, setClaqueteNova] = useState('');

  const carregar = () => armazenamento.listar().then(setRoteiros, () => setRoteiros([]));
  // o andamento dos cards (a etapa): junto com a fila, a cada minuto só com a aba à vista, e de novo quando a aba volta
  // à vista ou ganha o foco. Com o aviso do Trello ligado, vem das Produções, ao vivo (#352); sem ele, da produção da
  // arte, que o servidor guarda por 30 s
  const [andamento, setAndamento] = useState<Record<string, Andamento>>({});
  // a leitura mais nova vence (#352): a resposta de uma leitura antiga que chega depois não desfaz a mudança ao vivo
  const leituraDoAndamento = useRef(0);
  const lerOAndamento = useCallback(() => {
    const n = ++leituraDoAndamento.current;
    void armazenamento.andamento().then((a) => n === leituraDoAndamento.current && setAndamento(a));
  }, []);
  // vem também para a fila de revisão: quais roteiros estão na lista de prioridade
  const temRoteiros = !!roteiros?.length;
  useEffect(() => {
    if (!temRoteiros) return;
    const ler = () => {
      if (document.visibilityState === 'visible') lerOAndamento();
    };
    ler();
    const t = setInterval(ler, LER_ANDAMENTO_MS);
    document.addEventListener('visibilitychange', ler);
    window.addEventListener('focus', ler);
    // a prioridade mudada à mão (#247): o "N prioridades" e o filtro contam de novo
    window.addEventListener(PRIORIDADE_MUDOU, ler);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', ler);
      window.removeEventListener('focus', ler);
      window.removeEventListener(PRIORIDADE_MUDOU, ler);
    };
  }, [temRoteiros, roteiros, lerOAndamento]);
  useEffect(() => {
    void carregar();
  }, [chegou]);
  // ao vivo (#344): um roteiro ou uma Produção mudou no servidor (o Trello, outra pessoa, o Padeiro): a fila e a agenda
  // releem (o andamento vem junto)
  useAoMudar(armazenamento.tipo === 'servidor' ? { roteiros: true, producoes: true } : null, () => {
    void carregar();
    // o andamento junto, sem esperar a lista voltar (#352: com o aviso do Trello, vem das Produções, ao vivo)
    if (temRoteiros && document.visibilityState === 'visible') lerOAndamento();
  });

  // fila ao vivo: o que os colegas sobem aparece aqui na hora, com a mesma animação
  const [deOutros, setDeOutros] = useState<string[]>([]);
  const [colegas, setColegas] = useState<{ nome: string; email: string }[]>([]);
  const [noRoteiro, setNoRoteiro] = useState<Record<string, { nome: string; email: string }[]>>({});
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
      prazo = setTimeout(() => void carregar(), 350);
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

  /** Cria o card no Trello. A ficha mostra "mandando" na hora; o resultado chega pela fila ao vivo. */
  const mandar = async (r: Resumo | Roteiro) => {
    setRoteiros((l) => l?.map((x) => (x.id === r.id ? { ...x, trello: { estado: 'enviando', em: new Date().toISOString() } } : x)) ?? l);
    try {
      const completo = 'doc' in r ? r : roteiroDa(await armazenamento.ler(r.id));
      if (!completo) throw new Error('Roteiro não encontrado.');
      const res = await mandarParaTrello(completo);
      const nome = completo.meta.claquete || 'O roteiro';
      if (res.estado === 'duplicado') avisar(`${nome} já tinha entrado hoje pelo upload antigo. Não criei outro card.`);
      else if (res.avisos?.length) avisar(`${nome} foi para o Trello, mas: ${res.avisos[0]}${res.avisos.length > 1 ? ` (e mais ${res.avisos.length - 1})` : ''}.`);
    } catch (e) {
      avisar(`Não foi para o Trello: ${e instanceof Error ? e.message : 'o servidor não respondeu'}`);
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
  const comAgenda = !vazio && !!roteiros && todos.some(noTrello);
  const noBanco = comAgenda && verBanco && abaDaAgenda === 'banco';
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
  const achado = (r: Resumo) => !termo || bateNoRoteiroDaTela(busca, [r.meta.claquete, r.meta.titulo, r.meta.redator, r.meta.editor, apelidoDoRoteiro(r.id)], r.meta.programa) || (!!andamento[r.id]?.card && bateNoCardDaTela(andamento[r.id].card!, busca));
  const visiveis = todos
    .filter(achado)
    .filter((r) => !filtroEstado || (pendente.has(r.id) && (filtroEstado === 'revisar' ? pedeRevisao(r) : !pedeRevisao(r))));
  // a fila é a revisão dos roteiros: os filmes da grade não entram (os cards deles ficam no Trello e no FilmeBOT)
  const { proximos, exibidos } = agruparPorDia(visiveis.filter((r) => !noTrello(r)));
  // os enviados vão para a seção No Trello: a busca vale para eles, os filtros de revisão não
  const enviados = todos.filter((r) => noTrello(r) && achado(r));
  proximoParaRevisar.current = proximoDaFila(visiveis, { email: eu }, noRoteiro)?.id ?? null;
  const porId = new Map(todos.map((r) => [r.id, r]));
  // toda tela de lista ou agenda tem a lupa, no lugar de todas: a da barra do topo (#209). Ela busca na
  // fila e na Agenda, ou no banco de atrações aberto na Agenda
  const lupa = roteiros !== null && (todos.length > 0 || !!busca) && (noBanco ? <BuscaDaTela valor={busca} mudar={setBusca} ativa={!aoFundo} dica="Buscar atração, key ou categoria" rotulo="Buscar no banco de atrações" /> : <BuscaDaTela valor={busca} mudar={setBusca} ativa={!aoFundo} />);
  const abasDaAgenda = <AbasDoCriterio criterio={criterio} mudar={mudarAbaDaAgenda} banco={verBanco ? { aberto: noBanco, abrir: () => mudarAbaDaAgenda('banco') } : undefined} />;
  let ordem = 0;

  const ficha = (r: Resumo) => {
    const anterior = r.meta.substitui ? porId.get(r.meta.substitui) : undefined;
    return (
      <Ficha
        key={r.id}
        r={r}
        nova={(novos.includes(r.id) || deOutros.includes(r.id)) && !devolvidos.includes(r.id)}
        agora={noRoteiro[r.id] ?? []}
        eu={eu}
        ordem={ordem++}
        prioridade={!!andamento[r.id]?.prioridade}
        abrir={() => abrir(r.id)}
        versao={anterior ? { anterior, comparar: () => comparar(r.id), substituir: (liberada) => substituir(r, liberada), manter: () => manterAsDuas(r) } : undefined}
        producao={r.meta.naProducao && (r.podeEditar || r.meu || aberto) ? { comparar: () => comparar(r.id) } : undefined}
        mandar={temTrello() && (r.podeEditar || r.meu || aberto) ? () => mandar(r) : undefined}
        cadastrarAtracao={temCadastros() && r.meta.claquete ? (nova) => cadastros({ aba: 'atracoes', claquete: r.meta.claquete, ...nova }) : undefined}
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
    <button className="conta-filtro" aria-pressed={filtroEstado === id} onClick={() => setFiltroEstado((f) => (f === id ? null : id))} title={filtroEstado === id ? 'Mostrar todos' : 'Mostrar só estes'}>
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
        {/* os caminhos (#156, #168): a fila (aqui, o aberto), a tela de produções (#109), a aba Filmes e a Pauta da edição (#94) */}
        <CaminhosDoTopo atual="agenda" hoje={hoje} agenda={naFila} producoes={producoes} campanhas={campanhas} filmes={temFilmes() ? filmes : undefined} roteiros={irAosRoteiros} pauta={pauta} />
        <span className="espaco" />
        {colegas.length > 0 && (
          <div className="na-fila" title={`Também com a fila aberta: ${colegas.map((c) => c.nome).join(', ')}`}>
            {colegas.slice(0, 5).map((c) => (
              <span key={c.email} className="presente" style={{ background: corDe(c.email) }}>{iniciais(c.nome)}</span>
            ))}
            {colegas.length > 5 && <span className="presente mais">+{colegas.length - 5}</span>}
            <span className="na-fila-texto">{colegas.length === 1 ? `${colegas[0].nome.split(/\s+/)[0]} também está aqui` : `mais ${colegas.length} aqui`}</span>
          </div>
        )}
        {/* a lupa (#209): na barra do topo, à esquerda do perfil, a mesma de todas as telas */}
        <LupaDoTopo />
        <Perfil identidade={identidade} definirPerfil={definirPerfil} cadastros={temCadastros() && manutencaoDosCadastros() ? () => cadastros() : undefined} configuracao={minhasPaginasDaConfiguracao().length > 0 && configuracao ? configuracao : undefined} correcoes={pode('manutencao') && correcoes ? correcoes : undefined} aoMudarCor={() => setCores((n) => n + 1)} />
      </header>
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

        {vazio ? (
          <div className="entra-suave">
            {pode('revisar') ? <ConviteDeArrastar
              frases={CONVITES_FILA_VAZIA}
              escolher={colando ? undefined : receberArquivos}
              extra={colando ? colar : <button className="botao-texto" onClick={() => setColando(true)}>ou cole o texto copiado do Word</button>}
            /> : <Vazio>nada na fila</Vazio>}
          </div>
        ) : (
          roteiros && (
            <section className="lista">
              <div className="fila-topo">
                <div className="fila-titulo">
                  {/* #267: o cabeçalho das telas ("Fila", como "Roteiros"), com a contagem no subtítulo; zerada, o "Fila em dia"
                      da festa */}
                  <h2 className="titulo-serifa">{nPendentes || lendo ? 'Fila' : <TituloEmDia z={filaZerada} />}</h2>
                  <p className="fila-conta">
                    {nPendentes > 0 && <span className="fila-total">{plural(nPendentes, 'roteiro na fila', 'roteiros na fila')}</span>}
                    {nPendentes - paraRevisar > 0 && filtro('prontos', <><i className="ponto ok" />{plural(nPendentes - paraRevisar, 'pronto', 'prontos')}</>)}
                    {paraRevisar > 0 && filtro('revisar', <><i className="ponto revisar" />{paraRevisar} para revisar</>)}
                    {proximoParaRevisar.current && (
                      <button type="button" className="tecla-proximo" onClick={() => proximoParaRevisar.current && abrir(proximoParaRevisar.current)} title="Abre o próximo roteiro para revisar">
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
      {noBanco ? (
        <BancoNaAgenda abas={abasDaAgenda} busca={busca} setBusca={setBusca} avisar={avisar} celular={celular} />
      ) : (
        comAgenda && <NoTrello lista={enviados} busca={busca} eu={eu} criterio={criterio} abas={abasDaAgenda} andamento={andamento} abrir={abrir} tirar={tirar} corrigir={(r) => ((r.podeEditar || r.meu || aberto) && !ehDoTour(r.id) ? (liberada) => void corrigirALiberacao(r, liberada) : undefined)} />
      )}
      <CaixinhaDoDesfazer caixinha={saindo && { id: saindo.id, texto: <><b>{saindo.meta.claquete || saindo.meta.titulo || 'Roteiro'}</b> saiu da fila.</>, desfazer, fechar: concluirSaida }} />
      <Ponteiros lista={Object.values(ponteiros)} />
    </div>
  );
}
