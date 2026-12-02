import { forwardRef, useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { useAoMudar } from './aoVivo';
import { armazenamento, desfazerPosterDoFilme, formaDaAgendaDeFilmes, lembrarFormaDaAgendaDeFilmes, lerAgendaDeFilmes, lerBancoDeFilmes, lerTodasAsExibicoes, lerCadastroDosFilmes, lerFichaDoFilme, mudarOFilmeDoCadastro, pode, posterDoFilme, trocarFilmeDaExibicao, trocarPosterDoFilme } from '../dados/armazenamento';
import { filmesParecidos, fraseDaMudanca, tituloComAno, type CampoDoFilme, type FilmeDoCadastro, type FilmeNaBusca, type MudancaDoFilme } from '../modelo/edicaoDoFilme';
import { FORMAS_DA_AGENDA, buscarNaAgenda, caminhoNoSistema, porSessao, quandoPassa, semanaDosFilmes, type AgendaDeFilmes as Agenda, type ExibicaoDoFilme, type FilmeDaAgenda, type FormaDaAgenda, type QuandoPassa } from '../modelo/agendaDeFilmes';
import { ROTULO_DA_ETAPA } from '../modelo/pauta';
import { PASTA_DOS_NUMEROS, SEM_PASTA, buscarNoBanco, exibicaoEmDestaque, pastasDoBanco } from '../modelo/bancoDeFilmes';
import { CabecaQueRecolhe, Dobra, MaisQueAbre } from './ArtesQueRecolhem';
import { eixoDaSemana, inicioDaSemana, isoLocal, periodoNaContagem, posicaoNaContagem, type DiaDaSemana } from './fila';
import { emCampo } from './BuscaNaLupa';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { usePresenca } from './BuscaDasProducoes';
import { CardAberto, FecharOCardAberto } from './CardAberto';
import { createPortal } from 'react-dom';
import { quando as quandoNoCard, useAnexarNaJanela } from './AnexosDoCard';
import { BalaoDeEscolha } from './BalaoDeEscolha';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';
import { TituloDoCard } from './pecasDoCard';
import { Icone } from './icones';
import { ListaDeAchados } from './ListaDeAchados';
import { AvisoDeSoltar, BolinhaDeEstado, BotaoDoTrello, BotaoQueSeExpande, Rabisco, Vazio, useSeletorDeArquivos } from './pecas';
import { relativoA } from './pecasDaPauta';
import { ItemQueAbre, Periodo, ResumoQueConta, TopoDoDia, VoltarParaHoje, useContagemDoPeriodo, type PalavrasDoResumo } from './topoDaAgenda';
import { useTrocaDeSemana } from './trocaDeSemana';
import { useGestoDaSemana } from './gestoDaSemana';
import { BotaoDeCopiar } from './CaminhosDaArte';
import { dataCurtaComDia, dataPorExtenso, ehMac, plural } from './util';
import { Vagas } from './vagas';
import './agendaDeFilmes.css';

/* A agenda de filmes da aba Filmes (#169), embaixo das prévias, no padrão da Agenda (as colunas dos dias, o
   card de borda fina e o mesmo hover). Duas formas de ver, lembradas por pessoa: por data de exibição e por sessão ou
   atração (uma faixa por sessão, de hoje em diante). Por data, é a semana da Agenda (#182), com as peças dela:
   as setas e o período que conta, o "voltar para hoje", o resumo que conta ("12 exibições · 3 inéditas"), o cabeçalho
   do dia com o hoje circulado à mão e a troca de semana (useTrocaDeSemana). Os dias que já passaram ficam, com o que
   passou esmaecido; o que passa hoje fica em destaque. A lupa (BuscaNaLupa) acha pelo título, pelo ano e pela sessão,
   em todas as semanas lidas, numa lista no lugar da agenda (ListaDeAchados, a mesma da busca de Produções). Os pôsteres
   chegam pelo caminho com login (/api/filmes/poster); um clique abre o card no centro (CardAberto), que cresce a partir
   do pôster. O filme sem pôster ganha uma capa com o título, nunca a imagem quebrada.
   O visual (#304): o pôster parado (o tema do papel e do muro saiu: nada de colagem, cascata, balanço ou sobe e desce),
   sem moldura, com o raio do tema; embaixo, o título (até duas linhas, o nome inteiro no `title`) e a linha, numa área
   de altura fixa: todos os cards da fila do mesmo tamanho. O "inédito" é a etiqueta do app, a sessão é o título na
   serifa e, por sessão, a data vai na linha embaixo do título ("hoje · 22:30"). No card aberto, o pôster normal.
   O banco de filmes (#420) é a terceira forma ("por data · por sessão · banco"): o cadastro inteiro numa grade compacta,
   uma seção por pasta do caminho gravado (modelo/bancoDeFilmes.ts) que recolhe (a CabecaQueRecolhe e a Dobra); a lupa
   busca no banco e o clique abre a mesma ficha, sem a exibição em destaque. */

const NOME_DA_FORMA: Record<FormaDaAgenda, string> = { data: 'por data', sessao: 'por sessão', banco: 'banco' };
const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
/** As palavras do resumo da agenda de filmes. */
const PALAVRAS: PalavrasDoResumo = [
  ['exibição', 'exibições'],
  ['inédita', 'inéditas'],
];
/** As palavras do resumo do banco de filmes (#420): "170 filmes" (o segundo item não aparece). */
const PALAVRAS_DO_BANCO: PalavrasDoResumo = [
  ['filme', 'filmes'],
  ['', ''],
];
/** Quanto a agenda leva voltando, depois que a busca fecha. */
const VOLTA_MS = 320;
/** O que sai da semana que troca (os pôsteres, o "nenhum filme", as marcas do dia) e o que entra (como No Trello). */
const SAI_DA_SEMANA = '.coluna-corpo > *, .coluna-topo .dia-num svg, .coluna-topo .dia-rel';
const ENTRA_NA_SEMANA = '.coluna-corpo > *';
/** Como a etiqueta diz o dia diante de hoje, na busca. */
const NOME_DO_QUANDO: Record<QuandoPassa | 'sem', string> = { passou: 'passou', hoje: 'hoje', 'vai-passar': 'vai passar', sem: 'sem exibição' };

/** "hoje", "amanhã", "ontem" ou '' (a marca à mão da agenda), como na Pauta. */
const marcaDoDia = (hoje: string, dia: string) => relativoA(hoje, dia) as DiaDaSemana['marca'];
/** O cabeçalho do dia da agenda (TopoDoDia) para um dia da agenda de filmes. */
function diaDaSemana(hoje: string, iso: string): DiaDaSemana {
  const d = new Date(`${iso}T12:00:00`);
  return { iso, diaDaSemana: DIAS_CURTOS[d.getDay()], numero: d.getDate(), marca: marcaDoDia(hoje, iso), fimDeSemana: d.getDay() === 0 || d.getDay() === 6, cards: [] };
}
/** O filme aberto no card do centro: a exibição clicada (null quando veio do banco de filmes, #420) e o pôster de
    onde o card cresce. */
interface FilmeAberto {
  filme: FilmeDaAgenda;
  exibicao: ExibicaoDoFilme | null;
  origem: HTMLElement | null;
}
/** O id da pasta do banco no DOM. */
const idDaPasta = (chave: string) => (chave === SEM_PASTA ? 'sem' : chave === PASTA_DOS_NUMEROS ? 'numeros' : chave);

export function AgendaDeFilmes({ avisar }: { avisar: (t: string) => void }) {
  const [agenda, setAgenda] = useState<Agenda | null>(null);
  const [falha, setFalha] = useState('');
  const [forma, setForma] = useState<FormaDaAgenda>(formaDaAgendaDeFilmes);
  const [aberto, setAberto] = useState<FilmeAberto | null>(null);
  useEffect(() => {
    lerAgendaDeFilmes().then(setAgenda, (e: Error) => setFalha(e.message));
  }, []);
  // o banco de filmes (#420): o cadastro inteiro, lido quando a pessoa escolhe o banco (uma vez; o ao vivo relê)
  const [banco, setBanco] = useState<Agenda | null>(null);
  const [falhaDoBanco, setFalhaDoBanco] = useState('');
  const noBanco = forma === 'banco';
  const leuOBanco = useRef(false);
  useEffect(() => {
    if (!noBanco || leuOBanco.current) return;
    leuOBanco.current = true;
    lerBancoDeFilmes().then(setBanco, (e: Error) => ((leuOBanco.current = false), setFalhaDoBanco(e.message)));
  }, [noBanco]);
  const [recolhidas, setRecolhidas] = useState<ReadonlySet<string>>(() => new Set());
  const alternarPasta = (chave: string) =>
    setRecolhidas((r) => {
      const n = new Set(r);
      if (!n.delete(chave)) n.add(chave);
      return n;
    });
  // ao vivo (#352): a Produção de um card de filme mudou (o aviso do Trello, outra pessoa, o Padeiro): a agenda (e o
  // banco, se já foi lido) relê, e o card aberto fica com o filme relido (a mesma exibição). Sem conseguir ler, fica o
  // que está à vista
  const comORelido = (lida: Agenda) =>
    setAberto((x) => {
      const filme = x && lida.filmes.find((f) => f.id === x.filme.id);
      if (!x || !filme) return x;
      if (!x.exibicao) return { ...x, filme };
      const exibicao = filme.exibicoes.find((e) => e.id === x.exibicao?.id);
      return exibicao ? { ...x, filme, exibicao } : x;
    });
  useAoMudar(armazenamento.tipo === 'servidor' ? { producoes: true } : null, () => {
    void lerAgendaDeFilmes().then((lida) => {
      setAgenda(lida);
      if (!noBanco) comORelido(lida);
    }, () => {});
    if (leuOBanco.current)
      void lerBancoDeFilmes().then((lido) => {
        setBanco(lido);
        if (noBanco) comORelido(lido);
      }, () => {});
  });
  const mudar = (f: FormaDaAgenda) => {
    if (f === forma) return;
    setForma(f);
    void lembrarFormaDaAgendaDeFilmes(f);
  };
  const abrir = useCallback((x: { filme: FilmeDaAgenda; exibicao: ExibicaoDoFilme | null }, origem: HTMLElement | null) => setAberto({ ...x, origem }), []);
  const fechar = useCallback(() => setAberto(null), []);
  // editar o filme pela ficha (#216): o que mudou vale na agenda e no card aberto, sem reler
  const mudouOFilme = useCallback((id: string, campos: Partial<FilmeDaAgenda>) => {
    const junto = (f: FilmeDaAgenda) => (f.id === id ? { ...f, ...campos } : f);
    setAgenda((a) => a && { ...a, filmes: a.filmes.map(junto) });
    setBanco((a) => a && { ...a, filmes: a.filmes.map(junto) });
    setAberto((x) => x && { ...x, filme: junto(x.filme) });
  }, []);
  // a exibição passou a outro filme: a agenda é relida e o card mostra o filme novo, com a mesma exibição
  const trocouAExibicao = useCallback(async (exibicao: string) => {
    const [lida, lido] = await Promise.all([lerAgendaDeFilmes(), leuOBanco.current ? lerBancoDeFilmes() : null]);
    setAgenda(lida);
    if (lido) setBanco(lido);
    const filme = (lido ?? lida).filmes.find((f) => f.exibicoes.some((e) => e.id === exibicao));
    const e = filme?.exibicoes.find((x) => x.id === exibicao);
    setAberto((x) => (x && filme && e ? { ...x, filme, exibicao: e } : x));
  }, []);

  // a busca (#182): com o termo, os achados ficam no lugar da agenda (e saem animando); fechada, a agenda volta subindo
  const [busca, setBusca] = useBuscaDaTela();
  const buscaAtiva = !!busca.trim();
  const presenca = usePresenca(buscaAtiva);
  const [voltando, setVoltando] = useState(false);
  const buscouAntes = useRef(false);
  useEffect(() => {
    if (presenca.montado) {
      buscouAntes.current = true;
      return;
    }
    if (!buscouAntes.current) return;
    buscouAntes.current = false;
    setVoltando(true);
    const t = setTimeout(() => setVoltando(false), VOLTA_MS);
    return () => clearTimeout(t);
  }, [presenca.montado]);
  // com a busca aberta, o Esc fora do campo também limpa (o do card aberto só fecha o card)
  useEffect(() => {
    if (!buscaAtiva || aberto) return;
    const tecla = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && !emCampo(e) && setBusca('');
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [buscaAtiva, aberto]);

  // a semana, como a Agenda: as setas pedem, e a semana na tela chega lá quando a anterior sai
  const hoje = agenda?.hoje ?? isoLocal(new Date());
  const [deslocamento, setDeslocamento] = useState(0);
  const grade = useRef<HTMLDivElement>(null);
  const troca = useTrocaDeSemana(grade, deslocamento, SAI_DA_SEMANA, ENTRA_NA_SEMANA, true);
  // o gesto de lado (dois dedos no trackpad, o dedo no celular) passa a semana, como as setas (#230)
  const secao = useRef<HTMLElement>(null);
  useGestoDaSemana(secao, (n) => setDeslocamento((d) => d + n), { ligado: forma === 'data' && !buscaAtiva && !aberto, sinal: ENTRA_NA_SEMANA });
  // os números dos dias e o período contam juntos, pelas datas, até a semana na tela
  const eixo = eixoDaSemana(new Date(`${hoje}T12:00:00`));
  const inicio = inicioDaSemana(troca.mostrada);
  const contagem = useContagemDoPeriodo(eixo, inicio);
  const contando = contagem.p < 1;
  const inicioNaContagem = posicaoNaContagem(eixo, contagem.de, contagem.para, contagem.p);
  // depois da primeira troca, os pôsteres que entram chegam com a troca, não com a cascata da primeira carga
  const [trocou, setTrocou] = useState(false);
  if (troca.mostrada !== 0 && !trocou) setTrocou(true);

  const filmes = agenda?.filmes ?? [];
  const semana = semanaDosFilmes(filmes, hoje, inicio);
  const sessoes = agenda ? porSessao(filmes, hoje) : [];
  const daquiEmDiante = sessoes.flatMap((s) => s.itens);
  const resumo = forma === 'data' ? { total: semana.exibicoes, entregues: semana.ineditas } : { total: daquiEmDiante.length, entregues: daquiEmDiante.filter((x) => x.exibicao.inedito).length };
  const temFilme = noBanco ? !!banco?.filmes.length : filmes.some((f) => f.exibicoes.length);
  const achados = noBanco ? [] : buscarNaAgenda(filmes, busca);
  const achadosNoBanco = noBanco && banco ? buscarNoBanco(banco.filmes, busca) : [];
  const porData = forma === 'data';
  const pastas = noBanco && banco ? pastasDoBanco(banco.filmes) : [];

  return (
    <section className="agenda-filmes" aria-label="Agenda" ref={secao}>
      <div className="secao-trello-topo agenda-filmes-topo">
        <h2>
          <Icone nome="filme" tam={22} traco={1.7} />
          {noBanco ? 'Banco de filmes' : 'Agenda'}
        </h2>
        <span className="linha-criterio">
          <AbasDaForma forma={forma} mudar={mudar} />
          {noBanco ? (
            banco && (
              <span className="secao-trello-conta agenda-filmes-conta">
                <span className="agenda-filmes-resumo">
                  <ResumoQueConta total={banco.filmes.length} entregues={0} palavras={PALAVRAS_DO_BANCO} />
                </span>
              </span>
            )
          ) : agenda && (
            <span className="secao-trello-conta agenda-filmes-conta">
              {/* o resumo e o "daqui em diante" numa linha de texto só (#314): o espaço entre eles não some no flex do
                  celular, e a linha quebra dentro da tela */}
              <span className="agenda-filmes-resumo">
                <ResumoQueConta total={resumo.total} entregues={resumo.entregues} palavras={PALAVRAS} />
                {!porData && <span className="agenda-filmes-daqui"> daqui em diante</span>}
              </span>
            </span>
          )}
        </span>
        <span className="semana-nav">
          {(noBanco ? banco : agenda) && temFilme && <BuscaDaTela valor={busca} mudar={setBusca} ativa={!aberto} dica="Buscar filme, ano ou sessão" rotulo={noBanco ? 'Buscar no banco de filmes' : 'Buscar na agenda de filmes'} />}
          <VoltarParaHoje ver={porData && !buscaAtiva && troca.mostrada !== 0} sentido={troca.sentido} voltar={() => setDeslocamento(0)} abreVaga />
          {/* as setas e o período só na semana (por data); por sessão, fecham a vaga */}
          <ItemQueAbre ver={porData && !buscaAtiva} classe="ct-setas nav-do-tempo">
            <span className="semana-setas">
              <button type="button" className="botao-icone" aria-label="Semana anterior" title="Semana anterior" onClick={() => setDeslocamento((n) => n - 1)}>
                <Icone nome="voltar" tam={16} traco={2.2} />
              </button>
              <Periodo {...periodoNaContagem(eixo, contagem.de, contagem.para, contagem.p)} largura="suave" />
              <button type="button" className="botao-icone" aria-label="Próxima semana" title="Próxima semana" onClick={() => setDeslocamento((n) => n + 1)}>
                <Icone nome="direita" tam={16} traco={2.2} />
              </button>
            </span>
          </ItemQueAbre>
        </span>
      </div>
      {presenca.montado && noBanco && (
        <ListaDeAchados
          classe="filmes-busca"
          itens={achadosNoBanco}
          chave={(f) => f.id}
          dados={(f) => {
            const e = exibicaoEmDestaque(f, hoje, busca);
            return { 'data-quando': e ? quandoPassa(e.dia, hoje) : 'sem' };
          }}
          saindo={presenca.saindo}
          titulo={
            achadosNoBanco.length ? (
              <>
                {plural(achadosNoBanco.length, 'filme', 'filmes')} com <q>{busca.trim()}</q>
              </>
            ) : (
              <>
                Nada com <q>{busca.trim()}</q>
              </>
            )
          }
          dica="no banco inteiro · Esc limpa"
          nada={achadosNoBanco.length ? null : 'nenhum filme com isso no banco'}
          linha={(f) => <AchadoDoFilme x={{ filme: f, exibicao: exibicaoEmDestaque(f, hoje, busca) }} hoje={hoje} abrir={abrir} />}
        />
      )}
      {presenca.montado && !noBanco && (
        <ListaDeAchados
          classe="filmes-busca"
          itens={achados}
          chave={(x) => x.exibicao.id}
          dados={(x) => ({ 'data-quando': quandoPassa(x.exibicao.dia, hoje) })}
          saindo={presenca.saindo}
          titulo={
            achados.length ? (
              <>
                {plural(achados.length, 'exibição', 'exibições')} com <q>{busca.trim()}</q>
              </>
            ) : (
              <>
                Nada com <q>{busca.trim()}</q>
              </>
            )
          }
          dica="em todas as semanas · Esc limpa"
          nada={achados.length ? null : 'nenhum filme com isso na agenda'}
          linha={(x) => <AchadoDoFilme x={x} hoje={hoje} abrir={abrir} />}
        />
      )}
      <div className={`agenda-filmes-corpo${voltando ? ' voltando' : ''}`} hidden={presenca.montado}>
        {noBanco ? (
          falhaDoBanco && !banco ? (
            <p className="agenda-filmes-falha">Não deu para ler o banco de filmes: {falhaDoBanco}</p>
          ) : !banco ? (
            <PosteresEsperando />
          ) : !pastas.length ? (
            <Vazio className="nada agenda-filmes-nada">nenhum filme no cadastro</Vazio>
          ) : (
            // o banco de filmes (#420): uma seção por pasta do caminho gravado, que recolhe (a cabeça dos blocos do
            // Hoje e a Dobra), com a grade compacta dos pôsteres
            <div className="banco-filmes" key="banco">
              {pastas.map((p) => {
                const id = idDaPasta(p.chave);
                const recolhida = recolhidas.has(p.chave);
                return (
                  <section key={p.chave} className="banco-pasta" data-pasta={id} aria-labelledby={`banco-pasta-${id}`}>
                    <CabecaQueRecolhe id={`banco-pasta-${id}`} corpo={`banco-pasta-corpo-${id}`} titulo={p.nome} n={p.filmes.length} rotuloDaConta={plural(p.filmes.length, 'filme', 'filmes')} recolhido={recolhida} alternar={() => alternarPasta(p.chave)} />
                    <Dobra dobrada={recolhida} id={`banco-pasta-corpo-${id}`}>
                      <ul className="banco-grade">
                        {p.filmes.map((f) => (
                          <li key={f.id}>
                            <PosterNaAgenda filme={f} exibicao={null} linha={f.ano !== null ? String(f.ano) : ''} hoje={hoje} abrir={(origem) => abrir({ filme: f, exibicao: null }, origem)} />
                          </li>
                        ))}
                      </ul>
                    </Dobra>
                  </section>
                );
              })}
            </div>
          )
        ) : falha ? (
          <p className="agenda-filmes-falha">Não deu para ler a agenda de filmes: {falha}</p>
        ) : !agenda ? (
          <PosteresEsperando />
        ) : porData ? (
          // as sete colunas ficam no lugar quando a semana troca: os números contam e as marcas do dia (o hoje
          // circulado) se escrevem quando a contagem termina, como na Agenda
          <div className={`semana filmes-dias${trocou ? ' trocou' : ''}`} ref={grade} key="data">
            {semana.dias.map((d, k) => {
              const dia = diaDaSemana(hoje, d.dia);
              const quando = contando ? '' : quandoPassa(d.dia, hoje);
              return (
                <section key={k} className={`coluna ${quando === 'hoje' ? 'hoje' : ''} ${quando === 'passou' ? 'passou' : ''} ${dia.fimDeSemana ? 'fim-de-semana' : ''}`} aria-label={dataPorExtenso(d.dia)}>
                  <TopoDoDia d={dia} numero={Number(eixo.dia(inicioNaContagem + k).slice(8))} marcas={!contando} escrever />
                  <ul className="coluna-corpo">
                    {/* a exibição que chega ou sai na releitura abre ou fecha a vaga (#261); a troca de semana é a troca (a key
                        do dia: as vagas não contam) */}
                    <Vagas key={d.dia} como="li" itens={d.itens} chave={(x) => x.exibicao.id} vazio={<Vazio className="nada entra-suave">nenhum filme</Vazio>}>
                      {(x) => <PosterNaAgenda filme={x.filme} exibicao={x.exibicao} hoje={hoje} linha={[x.exibicao.sessao, x.exibicao.hora].filter(Boolean).join(' · ')} abrir={(origem) => abrir(x, origem)} />}
                    </Vagas>
                  </ul>
                </section>
              );
            })}
          </div>
        ) : !sessoes.length ? (
          <Vazio className="nada agenda-filmes-nada">nenhum filme na grade dos próximos dias</Vazio>
        ) : (
          <div className="filmes-sessoes" key="sessao">
            {sessoes.map((s) => (
              <section key={s.sessao} className="faixa-sessao" aria-label={s.sessao}>
                <h3>
                  {s.sessao}
                  <span className="faixa-sessao-conta">{s.itens.length}</span>
                </h3>
                <ul>
                  {s.itens.map((x) => (
                    <li key={x.exibicao.id} className="poster-filme-lugar">
                      <PosterNaAgenda filme={x.filme} exibicao={x.exibicao} hoje={hoje} comData abrir={(origem) => abrir(x, origem)} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
      {aberto && (
        <CardAberto origem={aberto.origem} titulo="ficha-filme-titulo" fechar={fechar}>
          <FichaDoFilme filme={aberto.filme} exibicao={aberto.exibicao} hoje={hoje} avisar={avisar} mudou={mudouOFilme} trocouAExibicao={trocouAExibicao} />
        </CardAberto>
      )}
    </section>
  );
}

/** As capas vazias pulsando, enquanto a agenda ou o banco chegam. */
function PosteresEsperando() {
  return (
    <div className="agenda-filmes-esperando" aria-busy="true">
      {Array.from({ length: 6 }, (_, i) => <span key={i} className="poster-esperando" style={{ '--i': i } as React.CSSProperties} />)}
    </div>
  );
}

/** Uma linha da busca: a capa pequena, o título e o ano, a sessão, o dia (com a hora) e, na bolinha, se já passou, se
    passa hoje ou se ainda vai passar. O clique abre o card do filme, que cresce da capa. No banco (#420), a linha é do
    filme, com a exibição em destaque; sem nenhuma, "sem exibição". */
function AchadoDoFilme({ x, hoje, abrir }: { x: { filme: FilmeDaAgenda; exibicao: ExibicaoDoFilme | null }; hoje: string; abrir: (x: { filme: FilmeDaAgenda; exibicao: ExibicaoDoFilme | null }, origem: HTMLElement | null) => void }) {
  const { filme, exibicao } = x;
  const quando = exibicao ? quandoPassa(exibicao.dia, hoje) : 'sem';
  const marca = exibicao ? marcaDoDia(hoje, exibicao.dia) : '';
  return (
    <button type="button" className="prod-achado-abrir filme-achado" aria-haspopup="dialog" onClick={(e) => abrir(x, e.currentTarget.querySelector<HTMLElement>('.filme-achado-capa') ?? e.currentTarget)}>
      <span className="filme-achado-capa">
        <CapaDoFilme filme={filme} />
      </span>
      <span className="prod-achado-nome">
        <span className="filme-achado-titulo">
          {filme.titulo}
          {filme.ano !== null && <span className="filme-achado-ano">{filme.ano}</span>}
        </span>
        {exibicao && (
          <span className="filme-achado-sessao">
            {exibicao.sessao || 'Sem sessão'}
            {exibicao.inedito && <span className="etiqueta-inedito">inédito</span>}
          </span>
        )}
      </span>
      <span className="filme-achado-dia">
        {marca && <span className="poster-filme-rel">{marca}</span>}
        {exibicao && [dataCurtaComDia(exibicao.dia), exibicao.hora].filter(Boolean).join(' · ')}
      </span>
      <span className="prod-achado-etapa">
        <i aria-hidden="true" />
        {NOME_DO_QUANDO[quando]}
      </span>
    </button>
  );
}

/** As abas da forma de ver ("por data · por sessão"), iguais às do critério da Agenda. */
function AbasDaForma({ forma, mudar }: { forma: FormaDaAgenda; mudar: (f: FormaDaAgenda) => void }) {
  const abas = useRef<HTMLSpanElement>(null);
  const tecla = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nova = FORMAS_DA_AGENDA[(FORMAS_DA_AGENDA.indexOf(forma) + 1) % FORMAS_DA_AGENDA.length];
    mudar(nova);
    abas.current?.querySelector<HTMLElement>(`[data-forma="${nova}"]`)?.focus();
  };
  return (
    <span ref={abas} className="abas-criterio" role="tablist" aria-label="Ver a agenda de filmes" onKeyDown={tecla}>
      {FORMAS_DA_AGENDA.map((f) => (
        <button key={f} type="button" role="tab" data-forma={f} aria-selected={f === forma} tabIndex={f === forma ? 0 : -1} onClick={() => mudar(f)}>
          <span className="rot">
            {NOME_DA_FORMA[f]}
            {f === forma && (
              <Rabisco />
            )}
          </span>
        </button>
      ))}
    </span>
  );
}

/** A capa do filme: o pôster ou, sem ele (ou se a imagem não vier), o título sobre o papel tingido. */
export function CapaDoFilme({ filme, grande = false }: { filme: FilmeDaAgenda; grande?: boolean }) {
  const [quebrou, setQuebrou] = useState(false);
  const [carregou, setCarregou] = useState(false);
  if (!filme.poster || quebrou)
    return (
      <span className={`capa-sem-poster ${grande ? 'grande' : ''}`} aria-hidden="true">
        <Icone nome="filme" tam={grande ? 22 : 16} traco={1.6} />
        <span className="capa-sem-poster-titulo">{filme.titulo}</span>
        {filme.ano !== null && <span className="capa-sem-poster-ano">{filme.ano}</span>}
      </span>
    );
  return <img className={carregou ? 'carregou' : ''} src={filme.poster} alt="" loading="lazy" decoding="async" onLoad={() => setCarregou(true)} onError={() => setQuebrou(true)} />;
}

/** A data da exibição na linha do pôster, por sessão (#264, no lugar da tarja do lambe): "hoje · 22:30", "sex 27 ·
    15:00"; sem hora, só o dia. */
export function dataDaExibicao(e: ExibicaoDoFilme, marca: DiaDaSemana['marca']): string {
  const d = new Date(`${e.dia}T12:00:00`);
  const dia = marca || `${DIAS_CURTOS[d.getDay()]} ${d.getDate()}`;
  return [dia, e.hora].filter(Boolean).join(' · ');
}

/** O pôster na agenda: a capa do filme (o pôster, ou a capa reserva), parada (#304), e a etiqueta "inédito" do app.
    É o botão que abre o card (o card cresce dele). */
const CapaNaAgenda = forwardRef<HTMLButtonElement, { filme: FilmeDaAgenda; exibicao: ExibicaoDoFilme | null; rotulo: string; abrir: (origem: HTMLElement) => void }>(function CapaNaAgenda({ filme, exibicao, rotulo, abrir }, ref) {
  return (
    <button ref={ref} type="button" className="poster-filme-capa" aria-label={rotulo} title={rotulo} onClick={(e) => abrir(e.currentTarget)}>
      <CapaDoFilme filme={filme} />
      {exibicao?.inedito && <span className="etiqueta-inedito">inédito</span>}
    </button>
  );
});

/** Um pôster na agenda: a capa, o título embaixo e a linha: por data, a sessão e a hora; por sessão (`comData`), o
    dia e a hora. O botão é a capa (o card aberto cresce dela); o clique no resto também abre. O que já passou fica
    esmaecido; o que passa hoje, em destaque (`quando`). #304: o título em até duas linhas, com o nome inteiro no
    `title`, e a linha sempre ocupando o lugar dela (vazia, um espaço): todos os cards da mesma altura. No banco de
    filmes (#420), o pôster é do filme, sem exibição (`exibicao` null): a linha é o ano, sem o "passou" nem o "inédito". */
function PosterNaAgenda({ filme, exibicao, linha, comData = false, hoje, abrir }: { filme: FilmeDaAgenda; exibicao: ExibicaoDoFilme | null; linha?: string; comData?: boolean; hoje: string; abrir: (origem: HTMLElement | null) => void }) {
  const capa = useRef<HTMLButtonElement>(null);
  const comAno = `${filme.titulo}${filme.ano !== null ? ` (${filme.ano})` : ''}`;
  const rotulo = exibicao ? `${comAno}, ${dataPorExtenso(exibicao.dia)}${exibicao.sessao ? `, ${exibicao.sessao}` : ''}` : comAno;
  const quando = exibicao ? quandoPassa(exibicao.dia, hoje) : undefined;
  const texto = comData && exibicao ? dataDaExibicao(exibicao, marcaDoDia(hoje, exibicao.dia)) : linha;
  return (
    <div className={`poster-filme${quando ? ` ${quando}` : ''}`} data-quando={quando} onClick={(e: MouseEvent) => !(e.target as HTMLElement).closest('button') && capa.current?.click()}>
      <CapaNaAgenda ref={capa} filme={filme} exibicao={exibicao} rotulo={rotulo} abrir={abrir} />
      <span className="poster-filme-titulo" title={filme.titulo}>
        {filme.titulo}
      </span>
      <span className={`poster-filme-linha${comData ? ' data' : ''}`}>{texto || '\u00a0'}</span>
    </div>
  );
}

/** A etapa da Produção ligada pelo card da exibição, numa bolinha; sem Produção, o card no Trello ou "sem card". */
function ProducaoDaExibicao({ e }: { e: ExibicaoDoFilme }) {
  const p = e.producao;
  return (
    <span className="ficha-filme-producao" data-etapa={p?.etapa ?? (e.trello ? 'card' : 'sem-card')}>
      <BolinhaDeEstado estado={p?.etapa ?? (e.trello ? 'card' : 'sem-card')} tam="ficha" />
      {p ? (
        <>
          <b>{ROTULO_DA_ETAPA[p.etapa]}</b>
          {p.designers.length > 0 && <span> · {p.designers.join(', ')}</span>}
        </>
      ) : e.trello ? (
        'Card sem Produção'
      ) : (
        'Sem card'
      )}
      {e.trello && (
        <BotaoDoTrello href={e.trello} pequeno lado="antes" className="ficha-filme-trello" />
      )}
    </span>
  );
}

/** Um caminho de pasta com o "Copiar caminho" (o do sistema da pessoa). */
function Caminho({ rotulo, caminho, avisar }: { rotulo: string; caminho: string; avisar: (t: string) => void }) {
  return (
    <div className="ficha-filme-caminho">
      <span className="ficha-filme-caminho-rotulo">{rotulo}</span>
      {caminho ? <code title={caminho}>{caminho}</code> : <span className="ficha-filme-vazio">sem caminho no cadastro</span>}
      {/* o mesmo copiar dos caminhos da arte (#202) */}
      {caminho && <BotaoDeCopiar texto={caminho} aoCopiar={(ok) => avisar(ok ? `Caminho ${rotulo === 'Projeto' ? 'do projeto' : 'do output'} copiado` : 'Não consegui copiar o caminho.')} />}
    </div>
  );
}

/** O nome de cada campo na caixinha do desfazer. */
const NOME_DO_CAMPO: Record<CampoDoFilme, string> = { titulo: 'Título', ano: 'Ano', tituloOriginal: 'Título original' };
/** Os tipos de imagem que viram pôster (os mesmos que o servidor confere). */
const TIPOS_DO_POSTER = ['image/jpeg', 'image/png', 'image/webp'];
/** O pôster com a marca da troca: o endereço é o mesmo, e o navegador guardaria o de antes. */
const posterNovo = (id: string) => `${posterDoFilme(id)}?v=${Date.now()}`;

/** O arquivo em base64, sem o "data:…," da frente. */
const emBase64 = (arquivo: File) =>
  new Promise<string>((ok, falhou) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(String(leitor.result).replace(/^data:[^,]*,/, ''));
    leitor.onerror = () => falhou(leitor.error ?? new Error('não li o arquivo'));
    leitor.readAsDataURL(arquivo);
  });

/** Um campo de texto que guarda ao sair (ou no Enter; o Esc desiste) e diz o erro embaixo: o ano e o título original da
    ficha do filme e os campos do espelho no Teable na Configuração › Filmes (#315). */
export function CampoDoCadastro({ rotulo, valor, guardar, numero = false, placeholder }: { rotulo: string; valor: string; guardar: (v: string) => Promise<void>; numero?: boolean; placeholder?: string }) {
  const [texto, setTexto] = useState(valor);
  const [erro, setErro] = useState('');
  useEffect(() => setTexto(valor), [valor]);
  const salvar = async () => {
    if (texto.trim() === valor.trim()) return setTexto(valor);
    setErro('');
    try {
      await guardar(texto.trim());
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'o servidor não respondeu.');
      setTexto(valor);
    }
  };
  return (
    <label className="ficha-filme-campo">
      <span>{rotulo}</span>
      <input
        value={texto}
        inputMode={numero ? 'numeric' : undefined}
        maxLength={numero ? 4 : 200}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => setTexto(numero ? e.target.value.replace(/\D/g, '') : e.target.value)}
        onBlur={() => void salvar()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.preventDefault(), (e.target as HTMLInputElement).blur());
          if (e.key === 'Escape') (e.preventDefault(), e.stopPropagation(), setTexto(valor));
        }}
      />
      {erro && (
        <span className="apelido-erro" role="alert">
          Não guardou: {erro}
        </span>
      )}
    </label>
  );
}

/** O card aberto do filme: o pôster, o título e o ano, as exibições (a clicada em destaque), as pastas e a Produção.
    Quem tem a permissão de filmes (#216) muda o título ali mesmo (o TituloDoCard, como no card universal) e, com o
    Editar, o ano, o título original (quando o cadastro tem), o pôster (escolher, colar ou soltar) e o filme de cada
    exibição (a busca no cadastro); cada mudança vale na hora, com a CaixinhaDoDesfazer, e fica no histórico. */
function FichaDoFilme({ filme, exibicao, hoje, avisar, mudou, trocouAExibicao }: { filme: FilmeDaAgenda; exibicao: ExibicaoDoFilme | null; hoje: string; avisar: (t: string) => void; mudou: (id: string, campos: Partial<FilmeDaAgenda>) => void; trocouAExibicao: (exibicao: string) => Promise<void> }) {
  const podeEditar = armazenamento.tipo === 'servidor' && pode('filmes');
  const [editando, setEditando] = useState(false);
  const [cadastro, setCadastro] = useState<{ filme: FilmeDoCadastro; historico: MudancaDoFilme[] } | null>(null);
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  const [subindo, setSubindo] = useState(false);
  const [trocando, setTrocando] = useState<{ e: ExibicaoDoFilme; ancora: DOMRect } | null>(null);
  const [filmes, setFilmes] = useState<FilmeNaBusca[] | null>(null);
  const reler = useCallback(() => {
    if (armazenamento.tipo !== 'servidor') return;
    lerFichaDoFilme(filme.id).then(setCadastro, () => {});
  }, [filme.id]);
  useEffect(reler, [reler]);
  const fecharCaixinha = useCallback(() => setCaixinha(null), []);
  const oferecer = (texto: ReactNode, desfazer: () => Promise<void>) => {
    const id = Date.now();
    setCaixinha({
      id,
      texto,
      fechar: fecharCaixinha,
      desfazer: () => {
        setCaixinha((c) => c && { ...c, ocupado: true });
        desfazer().then(
          () => (setCaixinha(null), reler()),
          (e: Error) => (setCaixinha((c) => c && { ...c, ocupado: false }), avisar(`Não deu para desfazer: ${e.message}`)),
        );
      },
    });
  };

  // o título, o ano e o título original: o Teable recebe, a agenda acompanha
  const aplicar = (f: FilmeDoCadastro) => {
    mudou(f.id, { titulo: f.titulo, ano: f.ano });
    reler();
  };
  const mudarCampo = async (campo: CampoDoFilme, valor: string) => {
    const r = await mudarOFilmeDoCadastro(filme.id, { [campo]: valor });
    if (!(campo in r.antes)) return;
    aplicar(r.filme);
    const antes = r.antes[campo];
    const depois = r.filme[campo];
    oferecer(
      <>
        {NOME_DO_CAMPO[campo]} {depois === null || depois === '' ? 'tirado' : <>mudado para <b>{String(depois)}</b></>}
      </>,
      async () => aplicar((await mudarOFilmeDoCadastro(filme.id, { [campo]: antes ?? '' })).filme),
    );
  };

  // o pôster: escolhido, colado ou solto na janela durante a edição
  const trocarPoster = async (arquivos: File[]) => {
    const arquivo = arquivos.find((a) => TIPOS_DO_POSTER.includes(a.type));
    if (!arquivo) return avisar('O pôster é uma imagem JPEG, PNG ou WebP.');
    if (subindo) return;
    const tinha = filme.poster;
    setSubindo(true);
    try {
      const r = await trocarPosterDoFilme(filme.id, { mime: arquivo.type, dados: await emBase64(arquivo) });
      mudou(filme.id, { poster: posterNovo(filme.id) });
      reler();
      if (r.aviso) avisar(r.aviso);
      oferecer('Pôster trocado', async () => {
        const d = await desfazerPosterDoFilme(filme.id, r.mudanca);
        mudou(filme.id, { poster: tinha ? posterNovo(filme.id) : null });
        if (d.aviso) avisar(d.aviso);
      });
    } catch (e) {
      avisar(`Não trocou o pôster: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
    } finally {
      setSubindo(false);
    }
  };
  const seletor = useSeletorDeArquivos(trocarPoster, true, TIPOS_DO_POSTER.join(','));
  const soltando = useAnexarNaJanela(podeEditar && editando, (a) => void trocarPoster(a));

  // o filme da exibição: a busca no cadastro inteiro, os do mesmo título primeiro (o cadastro repetido)
  const abrirTroca = (e: ExibicaoDoFilme, botao: HTMLElement) => {
    setTrocando({ e, ancora: botao.getBoundingClientRect() });
    if (!filmes) lerCadastroDosFilmes().then(setFilmes, (x: Error) => (setTrocando(null), avisar(`Não li o cadastro dos filmes: ${x.message}`)));
  };
  const trocarFilme = async (e: ExibicaoDoFilme, para: string) => {
    setTrocando(null);
    if (para === filme.id) return;
    try {
      const r = await trocarFilmeDaExibicao(e.id, para);
      await trocouAExibicao(e.id);
      // o nome do card no Trello (#251): a falha dele vem no aviso, com a troca valendo no PROMeiro
      if (r.aviso) avisar(r.aviso);
      oferecer(
        <>
          A exibição de {dataCurtaComDia(e.dia)} foi para <b>{tituloComAno(r.filme)}</b>
        </>,
        async () => {
          const d = await trocarFilmeDaExibicao(e.id, r.antes);
          await trocouAExibicao(e.id);
          if (d.aviso) avisar(d.aviso);
        },
      );
    } catch (x) {
      avisar(`Não trocou o filme da exibição: ${x instanceof Error ? x.message : 'o servidor não respondeu.'}`);
    }
  };

  // #420: o "ver todas": o histórico inteiro das exibições, lido só quando a pessoa pede; as que não estão à vista (as
  // de fora da janela da agenda) abrem embaixo, no "mais" que abre no lugar
  const [todas, setTodas] = useState<{ filme: string; exibicoes: ExibicaoDoFilme[] } | null>(null);
  const [lendoTodas, setLendoTodas] = useState(false);
  const [todasAbertas, setTodasAbertas] = useState(false);
  useEffect(() => setTodasAbertas(false), [filme.id]);
  const historicoDoFilme = todas?.filme === filme.id ? todas.exibicoes : null;
  const outras = historicoDoFilme ? historicoDoFilme.filter((e) => !filme.exibicoes.some((x) => x.id === e.id)) : [];
  const verTodas = () => {
    if (historicoDoFilme) return setTodasAbertas((x) => !x);
    if (lendoTodas) return;
    setLendoTodas(true);
    lerTodasAsExibicoes(filme.id).then(
      (exibicoes) => (setTodas({ filme: filme.id, exibicoes }), setTodasAbertas(true)),
      (e: Error) => avisar(`Não li as exibições do filme: ${e.message}`),
    ).finally(() => setLendoTodas(false));
  };
  const linhaDaExibicao = (e: ExibicaoDoFilme) => {
    const rel = marcaDoDia(hoje, e.dia);
    return (
      <li key={e.id} className={`${e.id === exibicao?.id ? 'esta' : ''} ${e.dia < hoje ? 'passou' : ''}`}>
        <span className="ficha-filme-quando">
          {/* no histórico (#420), a exibição de outro ano leva o ano */}
          <b>
            {dataCurtaComDia(e.dia)}
            {e.dia.slice(0, 4) !== hoje.slice(0, 4) && `/${e.dia.slice(0, 4)}`}
          </b>
          {e.hora && <span> · {e.hora}</span>}
          {rel && <span className="ficha-filme-rel">{rel}</span>}
        </span>
        <span className="ficha-filme-sessao">
          {e.sessao || 'Sem sessão'}
          {e.inedito && <span className="etiqueta-inedito">inédito</span>}
        </span>
        <ProducaoDaExibicao e={e} />
        {podeEditar && editando && (
          <button type="button" className="botao-texto ficha-filme-trocar" aria-haspopup="dialog" onClick={(x) => abrirTroca(e, x.currentTarget)}>
            Trocar o filme desta exibição
          </button>
        )}
      </li>
    );
  };

  const original = cadastro?.filme.id === filme.id ? cadastro.filme.tituloOriginal : null;
  const historico = cadastro?.filme.id === filme.id ? cadastro.historico : [];
  return (
    <div className={`ficha-filme${editando ? ' editando' : ''}`}>
      <div className="pauta-ficha-topo">
        <span className="rotulo">Filme{exibicao?.sessao ? ` · ${exibicao.sessao}` : ''}</span>
        <span className="ficha-filme-acoes">
          {podeEditar && (
            <BotaoQueSeExpande
              icone={<Icone nome="lapis" tam={15} traco={2} />}
              texto={editando ? 'Terminar a edição' : 'Editar o filme'}
              lado="antes"
              className={`ficha-filme-editar${editando ? ' ligado' : ''}`}
              botao={{ 'aria-pressed': editando }}
              onClick={() => setEditando((x) => !x)}
            />
          )}
          <FecharOCardAberto rotulo="Fechar o filme" />
        </span>
      </div>
      <div className="ficha-filme-corpo">
        <div className="ficha-filme-lado">
          <div className={`ficha-filme-capa${subindo ? ' subindo' : ''}`} aria-busy={subindo || undefined}>
            <CapaDoFilme key={filme.poster ?? ''} filme={filme} grande />
          </div>
          {podeEditar && editando && (
            <button type="button" className={`cu-soltar ficha-filme-soltar${soltando ? ' sobre' : ''}`} data-soltar-aqui="" onClick={seletor.abrir} disabled={subindo}>
              <span className="no-computador">
                <b>{subindo ? 'Guardando o pôster…' : 'Trocar o pôster'}</b>
                <span>
                  cole (<kbd>{ehMac ? '⌘' : 'Ctrl'}</kbd>+<kbd>V</kbd>) ou solte a imagem aqui
                </span>
              </span>
              <span className="no-celular">
                <b>{subindo ? 'Guardando o pôster…' : 'Trocar o pôster'}</b>
                <span>JPEG, PNG ou WebP</span>
              </span>
            </button>
          )}
          {seletor.elemento}
        </div>
        <div className="ficha-filme-dados">
          <TituloDoCard id="ficha-filme-titulo" claquete={filme.titulo} apelido="" podeMudar={podeEditar} versaoDoRoteiro="" rotulo="Título do filme" mudar={(v) => mudarCampo('titulo', v)}>
            {filme.titulo}
            {filme.ano !== null && <span className="ficha-filme-ano">{filme.ano}</span>}
          </TituloDoCard>
          {original && !editando && <p className="ficha-filme-original">{original}</p>}
          {podeEditar && editando && (
            <div className="ficha-filme-campos">
              <CampoDoCadastro rotulo="Ano" numero valor={filme.ano !== null ? String(filme.ano) : ''} placeholder="sem ano" guardar={(v) => mudarCampo('ano', v)} />
              {original !== null && <CampoDoCadastro rotulo="Título original" valor={original} placeholder="sem título original" guardar={(v) => mudarCampo('tituloOriginal', v)} />}
            </div>
          )}
          <h3>Exibições</h3>
          {/* do banco de filmes (#420), o filme pode não ter exibição perto de hoje */}
          {!filme.exibicoes.length && <Vazio pequeno className="ficha-filme-sem-exibicao">nenhuma exibição perto de hoje</Vazio>}
          <ul className="ficha-filme-exibicoes" hidden={!filme.exibicoes.length}>
            {filme.exibicoes.map(linhaDaExibicao)}
          </ul>
          {armazenamento.tipo === 'servidor' && (
            <MaisQueAbre
              className="ficha-filme-todas"
              aberto={todasAbertas && outras.length > 0}
              ocupado={lendoTodas}
              alternar={verTodas}
              rotulo={lendoTodas ? 'lendo as exibições…' : !historicoDoFilme ? 'ver todas as exibições' : outras.length ? `+ ${plural(outras.length, 'exibição', 'exibições')}` : 'nenhuma outra exibição'}
            >
              <ul className="ficha-filme-exibicoes" aria-label="As outras exibições do filme">
                {outras.map(linhaDaExibicao)}
              </ul>
            </MaisQueAbre>
          )}
        </div>
      </div>
      <h3>Pastas</h3>
      <div className="ficha-filme-pastas">
        <Caminho rotulo="Projeto" caminho={caminhoNoSistema(filme.projeto, ehMac)} avisar={avisar} />
        <Caminho rotulo="Output" caminho={caminhoNoSistema(filme.output, ehMac)} avisar={avisar} />
      </div>
      {historico.length > 0 && (
        <>
          <h3>Histórico</h3>
          <ol className="ficha-filme-historico" aria-label="Histórico do filme">
            {historico.map((m) => (
              <li key={m.id}>
                <span>{fraseDaMudanca(m)}</span>
                <time dateTime={m.em}>{quandoNoCard(m.em)}</time>
              </li>
            ))}
          </ol>
        </>
      )}
      {trocando && (
        <BalaoDeEscolha
          className="ficha-filme-balao"
          titulo="Ligar a exibição a outro filme"
          subtitulo={dataCurtaComDia(trocando.e.dia)}
          ancora={trocando.ancora}
          largura={380}
          limite={60}
          vazio={filmes ? 'nenhum filme com esse nome no cadastro' : 'lendo o cadastro…'}
          opcoes={(filmes ?? []).map((f) => ({ id: f.id, nome: f.titulo, nota: f.ano !== null ? String(f.ano) : '', desligada: false }))}
          candidatos={filmesParecidos(filmes ?? [], filme.titulo, filme.id)}
          atuais={[filme.id]}
          escolher={(id) => void trocarFilme(trocando.e, id)}
          fechar={() => setTrocando(null)}
        />
      )}
      {soltando && createPortal(<AvisoDeSoltar texto="Vira o pôster do filme: JPEG, PNG ou WebP" />, document.body)}
      <CaixinhaDoDesfazer caixinha={caixinha} />
    </div>
  );
}
