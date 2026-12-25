import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { useAoMudar } from './aoVivo';
import { apagarCampanha, buscarProducoes, criarCampanha, desfazerApagarCampanha, escolhaDoGantt, lembrarEscolhaDoGantt, ligarNaCampanha, lerListaDasCampanhas, lerPaginaDaCampanha, lerProducaoAberta, renomearCampanha, type CardDaCampanha, type ClaqueteNaPautaDaCampanha, type PaginaDaCampanha as Pagina, type ProducaoAberta as ProducaoLida } from '../dados/armazenamento';
import { ETAPAS_DA_CAMPANHA, HASH_DAS_CAMPANHAS, campanhaCombina, hashDaCampanha, mexidaEscrita, type CampanhaNaLista, type ContagensDaCampanha } from '../modelo/campanhas';
import { numerosDaCampanha, type EscolhaDoGantt } from '../modelo/ganttDaCampanha';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { diaComASemana } from '../modelo/prazo';
import { ROTULO_DA_COLUNA, type CardDaProducao } from '../modelo/producoesPorPraca';
import { AchadoDaProducao } from './BuscaDasProducoes';
import { emCampo } from './BuscaNaLupa';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { CaixinhaDoDesfazer } from './desfazer';
import { Icone } from './icones';
import { GanttDaCampanha } from './GanttDaCampanha';
import { ListaDeAchados } from './ListaDeAchados';
import { IconeDaCampanha, PosterDaCampanha } from './PosterDaCampanha';
import { useDeslize } from './movimentoDasProducoes';
import { BolinhaDeEstado, PilulaDeFiltro, Vazio } from './pecas';
import { ProducaoAberta } from './ProducaoAberta';
import { Conta, diaEscrito, hojeEmSaoPaulo, prazoEscrito } from './Producoes';
import { PrazoNaTela, useDefinirPrazo } from './PrazoDaProducao';
import { NumeroQueConta, escrever } from './topoDaAgenda';
import { agoraSemRodeio, plural, semMovimento } from './util';
import './producoes.css';
import { TituloDaPagina } from './TituloDaPagina';
import './campanhas.css';
import { CASCATA_MS, NA_CASCATA } from './cena';

/* As Campanhas (#180): a lista das campanhas e a página de cada uma, cada uma com o endereço próprio (#/campanhas e
   #/campanhas/<id>), abertas pelo caminho do topo e pela etiqueta da campanha em qualquer tela.
   Tudo com as peças que já existem, com o mesmo comportamento: a lupa (BuscaNaLupa), os números que contam
   (NumeroQueConta), as contagens à mão com a bolinha da etapa (a Conta das Produções), o card aberto no centro
   (ProducaoAberta), a linha do achado da busca de Produções (AchadoDaProducao, na
   lista dos achados) e a caixinha do desfazer.
   - A lista: um cartão por campanha, com o ícone dela (o pôster ou o megafone), as contagens por etapa e quando foi mexida; a lupa
     filtra pelo nome, e os cartões deslizam para o lugar novo (o FLIP das Produções). "+ Nova campanha" para quem cria.
   - A página: o nome (que se escreve à mão ao chegar e ao renomear) com o pôster (#256; sem ele, o megafone), os
     números da campanha e o Gantt das peças (#256, o GanttDaCampanha), com as arquivadas num filtro do próprio Gantt.
     O "+ Ligar Produções" liga várias de uma vez (buscando pela claquete ou pela atração), com as sugeridas da mesma
     atração no alto da lista; tirar é pelo card aberto (o "+ campanha" dele). Apagar (o administrador ou quem criou)
     volta para a lista, com o Desfazer.
   Com o movimento reduzido, tudo só esmaece. */

/** Quanto o clique espera a Produção ser lida antes de abrir o card aberto (o mesmo das Produções). */
const ESPERA_PARA_ABRIR_MS = 350;

/** A campanha apagada agora há pouco na página: a lista abre com o Desfazer dela. */
let apagadaAgora: { id: string; nome: string } | null = null;

/** O Esc fora de um campo também limpa a busca aberta (como nas Produções). */
function useEscLimpa(ativa: boolean, limpar: () => void) {
  useEffect(() => {
    if (!ativa) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && !e.defaultPrevented && !emCampo(e) && limpar();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [ativa, limpar]);
}

/** A caixinha de desfazer aberta, com a frase e o que desfaz; fecha sozinha no fim do prazo. */
interface Desfazivel {
  texto: ReactNode;
  desfazer: () => void;
  n: number;
}
function useCaixinha() {
  const [d, setD] = useState<Desfazivel | null>(null);
  const abrir = useCallback((texto: ReactNode, desfazer: () => void) => setD({ texto, desfazer, n: Date.now() }), []);
  const caixinha = (
    <CaixinhaDoDesfazer
      caixinha={
        d && {
          id: d.n,
          texto: d.texto,
          desfazer: () => {
            setD(null);
            d.desfazer();
          },
          fechar: () => setD(null),
        }
      }
    />
  );
  return { abrir, fechar: () => setD(null), caixinha };
}

/** As contagens por etapa, com a bolinha da etapa (as mesmas do bloco recolhido das Produções). */
function ContasPorEtapa({ contagens, rotulo }: { contagens: ContagensDaCampanha; rotulo: string }) {
  return (
    <ul className="prod-contas-recolhido camp-contas" aria-label={rotulo}>
      {ETAPAS_DA_CAMPANHA.map((k) => (
        <li key={k} data-coluna={k}>
          <i aria-hidden="true" />
          <Conta n={contagens[k]} rotulo={`${ROTULO_DA_COLUNA[k]}: ${plural(contagens[k], 'produção', 'produções')}`} />
          <span className="camp-conta-nome" aria-hidden="true">
            {ROTULO_DA_COLUNA[k]}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** "23/11", do dia AAAA-MM-DD. */
const diaCurto = (dia: string) => `${Number(dia.slice(8))}/${Number(dia.slice(5, 7))}`;

/** Os números do topo da página (#256, o protótipo aprovado): o período, as peças por praça, as entregues, as
    atrasadas (só as abertas com o prazo vencido) e a próxima exibição. Sem faixa: o rótulo pequeno, o número grande e a
    linha de baixo. */
function NumerosDaPagina({ pecas, hoje, agora }: { pecas: readonly CardDaCampanha[]; hoje: string; agora: number }) {
  const n = numerosDaCampanha(pecas, hoje, agora);
  if (!n.pecas) return null;
  const nomes = (ps: readonly { claquete: string }[]) => ps.map((p) => p.claquete || 'Sem claquete').join(', ');
  const proximaAtrasada = n.proxima?.pecas.some((p) => n.atrasadas.includes(p));
  return (
    <ul className="camp-numeros" aria-label="Os números da campanha">
      {n.periodo && (
        <li data-numero="periodo">
          <span className="rot">Período</span>
          <b>
            {diaCurto(n.periodo.de)} – {diaCurto(n.periodo.ate)}
          </b>
          <small>
            {plural(n.periodo.dias, 'dia', 'dias')}
            {n.periodo.faltam > 0 && <> · {n.periodo.faltam === 1 ? 'falta 1' : `faltam ${n.periodo.faltam}`}</>}
          </small>
        </li>
      )}
      <li data-numero="pecas">
        <span className="rot">Peças</span>
        <b>{n.pecas}</b>
        <small>{n.porPraca.map((x) => `${x.praca} ${x.n}`).join(' · ')}</small>
      </li>
      <li data-numero="entregues">
        <span className="rot">Entregues</span>
        <b>
          <BolinhaDeEstado estado="entregue" />
          {n.entregues}
        </b>
        <small>de {n.pecas}</small>
      </li>
      <li data-numero="atrasadas">
        <span className="rot">Atrasadas</span>
        <b className={n.atrasadas.length ? 'perigo' : ''}>{n.atrasadas.length}</b>
        {n.atrasadas.length > 0 && <small>{nomes(n.atrasadas)}</small>}
      </li>
      {n.proxima && (
        <li data-numero="proxima" className="largo">
          <span className="rot">Próxima exibição</span>
          <b>
            <i className="camp-losango" aria-hidden="true" />
            {diaComASemana(n.proxima.dia)}
          </b>
          <small>
            {nomes(n.proxima.pecas)}
            {proximaAtrasada && (
              <>
                {' · '}
                <em className="gantt-atrasou">atrasada</em>
              </>
            )}
          </small>
        </li>
      )}
    </ul>
  );
}

/* ---------- a lista das campanhas ---------- */

export function ListaDasCampanhas({ topo, abrir }: { topo: ReactNode; abrir: (id: string) => void }) {
  const [lidas, setLidas] = useState<CampanhaNaLista[] | null>(null);
  const [podeCriar, setPodeCriar] = useState(false);
  const [erro, setErro] = useState('');
  const [busca, setBusca] = useBuscaDaTela();
  const [criando, setCriando] = useState<string | null>(null);
  const [recusa, setRecusa] = useState('');
  const desfazer = useCaixinha();
  const ler = useCallback(
    () =>
      lerListaDasCampanhas().then(
        (r) => {
          setLidas(r.campanhas);
          setPodeCriar(r.voce.podeMudar);
          setErro('');
        },
        (e) => setErro(e instanceof Error ? e.message : 'Não deu para ler as campanhas.'),
      ),
    [],
  );
  // ao vivo (#344): uma campanha ou uma Produção (a contagem) mudou no servidor
  useAoMudar({ campanhas: true, producoes: true }, () => void ler());
  useEffect(() => {
    void ler();
    // a campanha apagada na página: o Desfazer vem junto para a lista
    const apagada = apagadaAgora;
    apagadaAgora = null;
    if (apagada)
      desfazer.abrir(<>A campanha <b>{apagada.nome}</b> foi apagada. As Produções continuam.</>, () =>
        desfazerApagarCampanha(apagada.id).then(
          () => void ler(),
          (e) => setRecusa(`Não desfez: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`),
        ),
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const limpar = useCallback(() => setBusca(''), []);
  useEscLimpa(!!busca.trim() && criando === null, limpar);
  // #628: fechado o campo sem criar (Esc ou Cancelar), o foco volta ao "Nova campanha"
  const botaoNova = useRef<HTMLButtonElement>(null);
  const devolverOFoco = useRef(false);
  useEffect(() => {
    if (criando !== null || !devolverOFoco.current) return;
    devolverOFoco.current = false;
    botaoNova.current?.focus();
  }, [criando]);
  const vistas = (lidas ?? []).filter((c) => campanhaCombina(c.nome, busca));
  const lista = useRef<HTMLOListElement>(null);
  useDeslize(lista, '.camp-cartao', 'data-campanha', vistas.map((c) => c.id).join(','));
  const total = vistas.reduce((n, c) => n + c.producoes, 0);
  const criar = (nome: string) => {
    setRecusa('');
    criarCampanha(nome).then(
      (r) => {
        setCriando(null);
        abrir(r.campanha.id);
      },
      (e) => setRecusa(e instanceof Error ? e.message : 'Não deu para criar a campanha.'),
    );
  };
  return (
    <div className="pagina producoes campanhas">
      {topo}
      <main className="prod-pagina camp-pagina">
        <div className="prod-cabeca">
          <TituloDaPagina>Campanhas</TituloDaPagina>
          <span className="camp-cabeca-acoes">
            {podeCriar && criando !== null && <NomeNoCampo curto inicial={criando} rotulo="O nome da campanha nova" botao="Criar" salvar={criar} cancelar={() => ((devolverOFoco.current = true), setCriando(null), setRecusa(''))} />}
            {podeCriar && criando === null && (
              <button ref={botaoNova} type="button" className="botao camp-nova" onClick={() => setCriando(busca.trim())}>
                <Icone nome="mais" tam={14} traco={2.2} /> Nova campanha
              </button>
            )}
            {lidas && <BuscaDaTela valor={busca} mudar={setBusca} ativa={criando === null} dica="Buscar campanha" rotulo="Buscar nas campanhas" />}
          </span>
        </div>
        {recusa && (
          <p className="prod-recusa" role="alert">
            <span>{recusa}</span>
            <button type="button" className="botao-texto" onClick={() => setRecusa('')}>
              Fechar
            </button>
          </p>
        )}
        {erro ? (
          <p className="prod-falha" role="alert">
            {erro}
          </p>
        ) : !lidas ? (
          <p className="prod-lendo">Lendo as campanhas…</p>
        ) : (
          <>
            <p className="camp-resumo" aria-live="polite">
              <NumeroQueConta valor={vistas.length} um="campanha" varios="campanhas" />
              <span className="sep" aria-hidden="true">
                ·
              </span>
              <NumeroQueConta valor={total} um="produção" varios="produções" />
              {busca.trim() && (
                <span className="camp-resumo-busca">
                  com <q>{busca.trim()}</q>
                </span>
              )}
            </p>
            {!lidas.length ? (
              <Vazio className="prod-nada camp-nada">nenhuma campanha ainda: ela nasce no card aberto da Produção, ou no “Nova campanha”</Vazio>
            ) : (
              !vistas.length && <Vazio className="prod-nada camp-nada">nenhuma campanha com isso</Vazio>
            )}
            <ol ref={lista} className="camp-cartoes">
              {vistas.map((c, i) => (
                <li key={c.id} className="camp-cartao" data-campanha={c.id} style={{ '--atraso': `${Math.min(i, NA_CASCATA) * CASCATA_MS}ms` } as CSSProperties}>
                  <a
                    className="camp-cartao-abrir"
                    href={hashDaCampanha(c.id)}
                    onClick={(e) => {
                      e.preventDefault();
                      abrir(c.id);
                    }}
                  >
                    <span className="camp-cartao-nome">
                      <IconeDaCampanha id={c.id} poster={c.poster} tam="lista" />
                      <span>{c.nome}</span>
                    </span>
                    <ContasPorEtapa contagens={c.etapas} rotulo={`As Produções de ${c.nome} em cada etapa`} />
                    <span className="camp-cartao-pe">
                      <span>{plural(c.producoes, 'produção', 'produções')}</span>
                      <span className="sep" aria-hidden="true">
                        ·
                      </span>
                      <span title={new Date(c.mexidaEm).toLocaleString('pt-BR')}>mexida {agoraSemRodeio(mexidaEscrita(c.mexidaEm))}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </>
        )}
        {desfazer.caixinha}
      </main>
    </div>
  );
}

const EXEMPLOS_DO_NOME = ['Lançamento da novela, AESP, chamadas de elenco…', 'Lançamento da novela, AESP…', 'Nome da campanha', 'Nome'];
/** O exemplo mais comprido que cabe inteiro no campo (#643): com o foco, o Chromium corta o exemplo sem as reticências. */
function useExemploQueCabe(campo: RefObject<HTMLInputElement | null>) {
  const [exemplo, setExemplo] = useState(EXEMPLOS_DO_NOME[0]);
  useLayoutEffect(() => {
    const e = campo.current;
    const regua = document.createElement('canvas').getContext('2d');
    if (!e || !regua || typeof ResizeObserver !== 'function') return;
    const medir = () => {
      const css = getComputedStyle(e);
      regua.font = css.font;
      const cabe = e.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
      setExemplo(EXEMPLOS_DO_NOME.find((x) => regua.measureText(x).width <= cabe + 1) ?? EXEMPLOS_DO_NOME[3]);
    };
    medir();
    const vigia = new ResizeObserver(medir);
    vigia.observe(e);
    return () => vigia.disconnect();
  }, [campo]);
  return exemplo;
}

/** O campo do nome (criar e renomear): Enter salva, Esc cancela. `curto`: no lugar do "Nova campanha", na altura de uma
    linha, com o "Criar" e o "Cancelar" da mesma altura, sem empurrar a lista (#634). */
function NomeNoCampo({ inicial, rotulo, botao, salvar, cancelar, indo = false, curto = false }: { inicial: string; rotulo: string; botao: string; salvar: (nome: string) => void; cancelar: () => void; indo?: boolean; curto?: boolean }) {
  const [nome, setNome] = useState(inicial);
  const campo = useRef<HTMLInputElement>(null);
  const exemplo = useExemploQueCabe(campo);
  useEffect(() => {
    campo.current?.focus();
    campo.current?.select();
  }, []);
  const vale = !!nomeComparavel(nome);
  return (
    <form
      className={curto ? 'camp-nome-campo curto' : 'camp-nome-campo'}
      onSubmit={(e) => {
        e.preventDefault();
        if (vale && !indo) salvar(nome);
      }}
    >
      <input
        ref={campo}
        value={nome}
        maxLength={80}
        aria-label={rotulo}
        placeholder={exemplo}
        onChange={(e) => setNome(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return;
          e.preventDefault();
          e.stopPropagation();
          cancelar();
        }}
      />
      <button type="submit" className="botao primario" disabled={!vale || indo}>
        {botao}
      </button>
      <button type="button" className={curto ? 'botao' : 'botao-texto'} onClick={cancelar}>
        Cancelar
      </button>
    </form>
  );
}

/* ---------- a página da campanha ---------- */

/** O card combina com a busca da página: a claquete, a atração e as pessoas, como a busca de Produções. */
const cardCombina = (c: CardDaProducao, termo: string) => campanhaCombina([c.claquete, c.atracao, ...c.designers].join(' '), termo);

export function PaginaDaCampanha({ id, topo, voltar }: { id: string; topo: ReactNode; voltar: () => void }) {
  const [pagina, setPagina] = useState<Pagina | null>(null);
  const [erro, setErro] = useState('');
  const [recusa, setRecusa] = useState('');
  const [hoje, setHoje] = useState(hojeEmSaoPaulo);
  const [busca, setBusca] = useBuscaDaTela();
  const [renomeando, setRenomeando] = useState(false);
  // fechado o campo do nome (Enter, Esc ou Cancelar), o foco volta ao lápis (#634)
  const lapis = useRef<HTMLButtonElement>(null);
  const voltarAoLapis = useRef(false);
  useEffect(() => {
    if (renomeando || !voltarAoLapis.current) return;
    voltarAoLapis.current = false;
    lapis.current?.focus();
  }, [renomeando]);
  const fecharONome = () => ((voltarAoLapis.current = true), setRenomeando(false));
  const [indo, setIndo] = useState(false);
  const [ligando, setLigando] = useState(false);
  const [aberta, setAberta] = useState<{ card: CardDaProducao; origem: HTMLElement | null; inicial: ProducaoLida | null } | null>(null);
  const desfazer = useCaixinha();
  // o Gantt (#256): a escala e o agrupamento, lembrados por pessoa; as arquivadas entram pelo filtro, só nesta visita
  const [gantt, setGantt] = useState<EscolhaDoGantt>(escolhaDoGantt);
  const [comArquivadas, setComArquivadas] = useState(false);
  const escolherNoGantt = (mudanca: Partial<EscolhaDoGantt>) => {
    const nova = { ...gantt, ...mudanca };
    if (nova.escala === gantt.escala && nova.agrupamento === gantt.agrupamento) return;
    setGantt(nova);
    void lembrarEscolhaDoGantt(nova);
  };
  const falhou = (o: string) => (e: unknown) => setRecusa(`${o}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);

  // ao vivo (#344): a campanha ou uma Produção mudou no servidor: a página relê por cima
  const [aoVivo, setAoVivo] = useState(0);
  useAoMudar({ campanhas: id, producoes: true }, () => setAoVivo((n) => n + 1));
  useEffect(() => {
    let vivo = true;
    lerPaginaDaCampanha(id).then(
      (p) => {
        if (!vivo) return;
        setPagina(p);
        setHoje(hojeEmSaoPaulo());
      },
      (e) => vivo && setErro(e instanceof Error ? e.message : 'Não deu para ler a campanha.'),
    );
    return () => {
      vivo = false;
    };
  }, [id, aoVivo]);

  // o nome se escreve à mão quando chega e quando muda (renomear)
  const titulo = useRef<HTMLSpanElement>(null);
  const nome = pagina?.campanha.nome ?? '';
  useLayoutEffect(() => {
    if (!nome || !titulo.current || semMovimento() || typeof titulo.current.animate !== 'function') return;
    const a = escrever(titulo.current);
    return () => a.cancel();
  }, [nome]);

  const limpar = useCallback(() => setBusca(''), []);
  useEscLimpa(!!busca.trim() && !aberta && !renomeando && !ligando, limpar);

  const producoes = pagina?.producoes ?? [];
  const pautaDe = useMemo(() => {
    const m = new Map<string, ClaqueteNaPautaDaCampanha[]>();
    for (const l of pagina?.pauta.linhas ?? []) m.set(l.producao, [...(m.get(l.producao) ?? []), l]);
    return m;
  }, [pagina]);
  const abertas = useMemo(() => producoes.filter((c) => !c.arquivada), [producoes]);
  const arquivadas = producoes.filter((c) => c.arquivada);
  const noGantt = useMemo(() => (comArquivadas ? producoes : abertas), [comArquivadas, producoes, abertas]);
  // os editores da Pauta de cada peça (o agrupamento por pessoa do Gantt)
  const editoresDe = useCallback((pid: string) => (pautaDe.get(pid) ?? []).map((l) => l.editor).filter(Boolean), [pautaDe]);
  const combinaNaBusca = useCallback((c: CardDaCampanha) => cardCombina(c, busca), [busca]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const agora = useMemo(() => Date.now(), [pagina, hoje]);

  /** Ligar Produções (pelo "+ Ligar Produções"): espera o servidor, com a caixinha do desfazer. */
  const ligar = (ids: string[]) => {
    if (!pagina || !ids.length) return Promise.resolve();
    setRecusa('');
    desfazer.fechar();
    const tirar = (de: string[]) =>
      ligarNaCampanha(id, de, false).then(
        (r) => setPagina(r.pagina),
        falhou('Não desfez'),
      );
    return ligarNaCampanha(id, ids, true).then(
      (r) => {
        setPagina(r.pagina);
        const n = r.feito.mudadas.length;
        if (n) desfazer.abrir(`${plural(n, 'Produção entrou', 'Produções entraram')} na campanha.`, () => void tirar(r.feito.mudadas));
      },
      falhou('Não ligou'),
    );
  };

  const renomear = (novo: string) => {
    setIndo(true);
    setRecusa('');
    const de = pagina?.campanha.nome ?? '';
    renomearCampanha(id, novo)
      .then(
        (p) => {
          setPagina(p);
          fecharONome();
          if (p.campanha.nome !== de) desfazer.abrir(<>Agora é <b>{p.campanha.nome}</b>.</>, () => renomearCampanha(id, de).then(setPagina, falhou('Não desfez')));
        },
        falhou('Não renomeou'),
      )
      .finally(() => setIndo(false));
  };
  const apagar = () => {
    if (!pagina) return;
    setIndo(true);
    setRecusa('');
    apagarCampanha(id).then(
      (r) => {
        apagadaAgora = r.apagada;
        voltar();
      },
      (e) => {
        setIndo(false);
        falhou('Não apagou')(e);
      },
    );
  };

  /** Abrir a Produção no card aberto (lida antes, até um instante, como nas Produções). */
  const abrir = (card: CardDaProducao, origem: HTMLElement) => {
    let inicial: ProducaoLida | null = null;
    const pedido = lerProducaoAberta(card.id, { rapida: true }).then((l) => (inicial = l), () => null);
    void Promise.race([pedido, new Promise((ok) => setTimeout(ok, ESPERA_PARA_ABRIR_MS))]).then(() => setAberta({ card, origem, inicial }));
  };
  const fecharAberta = useCallback(() => setAberta(null), []);
  /** O card mudou no card aberto: a página mostra na hora; tirado desta campanha ali, sai da página. */
  const mudouNoCard = useCallback(
    (c: CardDaProducao) =>
      setPagina((p) => {
        if (!p) return p;
        const fica = c.campanhas?.some((x) => x.id === p.campanha.id) ?? true;
        const producoes = fica ? p.producoes.map((x) => (x.id === c.id ? { ...x, ...c } : x)) : p.producoes.filter((x) => x.id !== c.id);
        return { ...p, producoes, sugestoes: p.sugestoes.map((x) => (x.id === c.id ? { ...x, ...c } : x)) };
      }),
    [],
  );
  // o prazo no card aberto (#222), com a caixinha do desfazer
  const prazo = useDefinirPrazo(mudouNoCard);
  const cardAberto = aberta && ([...producoes, ...(pagina?.sugestoes ?? [])].find((c) => c.id === aberta.card.id) ?? aberta.card);
  // o card aberto volta para a linha do Gantt: a que mudou de grupo é outro elemento, achado de novo
  useLayoutEffect(() => {
    if (!aberta || aberta.origem?.isConnected) return;
    const el = document.querySelector<HTMLElement>(`.camp-pagina .gantt-peca[data-producao="${CSS.escape(aberta.card.id)}"]`);
    if (el) setAberta((a) => a && { ...a, origem: el });
  });

  const voce = pagina?.voce;
  return (
    <PrazoNaTela.Provider value={prazo.definir}>
    <div className="pagina producoes campanhas">
      {topo}
      <main className="prod-pagina camp-pagina">
        <a
          className="camp-voltar"
          href={HASH_DAS_CAMPANHAS}
          onClick={(e) => {
            e.preventDefault();
            voltar();
          }}
        >
          <Icone nome="voltar" tam={14} traco={2.2} /> Campanhas
        </a>
        {erro ? (
          <p className="prod-falha" role="alert">
            {erro}{' '}
            <a href={HASH_DAS_CAMPANHAS} onClick={(e) => (e.preventDefault(), voltar())}>
              Ver as campanhas
            </a>
          </p>
        ) : !pagina ? (
          <p className="prod-lendo">Lendo a campanha…</p>
        ) : (
          <>
            <div className="prod-cabeca camp-cabeca">
              {renomeando ? (
                <NomeNoCampo inicial={pagina.campanha.nome} rotulo="O nome da campanha" botao="Renomear" indo={indo} salvar={renomear} cancelar={() => (fecharONome(), setRecusa(''))} />
              ) : (
                <TituloDaPagina className="camp-titulo">
                  <PosterDaCampanha
                    id={pagina.campanha.id}
                    nome={pagina.campanha.nome}
                    poster={pagina.campanha.poster ?? null}
                    podeMudar={!!voce?.podeMudar}
                    mudou={(poster) => setPagina((p) => p && { ...p, campanha: { ...p.campanha, poster } })}
                    oferecer={desfazer.abrir}
                    avisar={setRecusa}
                  />
                  <span ref={titulo} className="camp-titulo-nome">
                    {pagina.campanha.nome}
                  </span>
                  {voce?.podeMudar && (
                    <button ref={lapis} type="button" className="camp-lapis" title="Renomear" aria-label={`Renomear ${pagina.campanha.nome}`} onClick={() => setRenomeando(true)}>
                      <Icone nome="lapis" tam={15} />
                    </button>
                  )}
                </TituloDaPagina>
              )}
              <span className="camp-cabeca-acoes">
                {voce?.podeMudar && (
                  <button type="button" className={`botao camp-abrir-ligar${ligando ? ' aberto' : ''}`} aria-expanded={ligando} onClick={() => setLigando((l) => !l)}>
                    <Icone nome="mais" tam={14} traco={2.2} /> Ligar Produções
                  </button>
                )}
                {voce?.podeApagar && (
                  <button type="button" className="botao camp-apagar" disabled={indo} title="Apagar a campanha (as Produções continuam)" aria-label={`Apagar a campanha ${pagina.campanha.nome}`} onClick={apagar}>
                    <Icone nome="lixo" tam={15} traco={1.9} />
                  </button>
                )}
                <BuscaDaTela valor={busca} mudar={setBusca} ativa={!aberta && !renomeando && !ligando} dica="Buscar claquete, atração ou pessoa" rotulo="Buscar na campanha" />
              </span>
            </div>
            <NumerosDaPagina pecas={abertas} hoje={hoje} agora={agora} />
            {pagina.pauta.erro && (
              <p className="prod-sem-ligacao" role="note">
                A Pauta da edição não respondeu agora: {pagina.pauta.erro}
              </p>
            )}
            {(recusa || prazo.recusa) && (
              <p className="prod-recusa" role="alert">
                <span>{recusa || prazo.recusa}</span>
                <button
                  type="button"
                  className="botao-texto"
                  onClick={() => {
                    setRecusa('');
                    prazo.limparRecusa();
                  }}
                >
                  Fechar
                </button>
              </p>
            )}
            {voce?.podeMudar && <LigarProducoes aberto={ligando} dentro={new Set(producoes.map((c) => c.id))} sugestoes={pagina.sugestoes} hoje={hoje} fechar={() => setLigando(false)} ligar={(ids) => ligar(ids).then(() => setLigando(false))} />}
            {noGantt.length > 0 ? (
              <GanttDaCampanha
                pecas={noGantt}
                hoje={hoje}
                agora={agora}
                escolha={gantt}
                escolher={escolherNoGantt}
                editoresDe={editoresDe}
                combina={combinaNaBusca}
                abrir={abrir}
                vazio={<Vazio className="prod-nada">nada com isso</Vazio>}
                filtros={
                  arquivadas.length > 0 && (
                    <PilulaDeFiltro ligado={comArquivadas} n={arquivadas.length} alternar={() => setComArquivadas((x) => !x)}>
                      Arquivadas
                    </PilulaDeFiltro>
                  )
                }
              />
            ) : (
              <Vazio className="prod-nada camp-nada">nenhuma Produção na campanha</Vazio>
            )}
            {cardAberto && aberta && (
              <ProducaoAberta producao={cardAberto.id} card={cardAberto} origem={aberta.origem} inicial={aberta.inicial} hoje={hoje} voce={voce?.designer ?? null} mudou={mudouNoCard} fechar={fecharAberta} />
            )}
          </>
        )}
        {desfazer.caixinha}
        <CaixinhaDoDesfazer caixinha={prazo.desfazivel} />
      </main>
    </div>
    </PrazoNaTela.Provider>
  );
}

/** Quanto o "ligar Produções" espera a pessoa parar de digitar (o mesmo da busca de Produções). */
const ESPERA_DA_BUSCA_MS = 220;

/** Ligar várias Produções de uma vez (#180): buscar pela claquete ou pela atração (a busca de Produções, no histórico
    todo), escolher na lista dos achados e ligar todas. Abre e fecha deslizando a altura. */
function LigarProducoes({ aberto, dentro, sugestoes, hoje, ligar, fechar }: { aberto: boolean; dentro: ReadonlySet<string>; sugestoes: readonly CardDaProducao[]; hoje: string; ligar: (ids: string[]) => Promise<void>; fechar: () => void }) {
  const [termo, setTermo] = useState('');
  const [achados, setAchados] = useState<{ termo: string; cards: CardDaProducao[]; total: number } | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState('');
  const [escolhidas, setEscolhidas] = useState<ReadonlyMap<string, CardDaProducao>>(new Map());
  const [indo, setIndo] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!aberto) {
      setTermo('');
      setAchados(null);
      setEscolhidas(new Map());
      return;
    }
    campo.current?.focus({ preventScroll: true });
  }, [aberto]);
  const limpo = termo.trim();
  useEffect(() => {
    if (!limpo) return;
    const pedido = new AbortController();
    setBuscando(true);
    const t = setTimeout(() => {
      buscarProducoes(limpo, 0, pedido.signal).then(
        (r) => {
          setAchados({ termo: limpo, cards: r.cards, total: r.total });
          setErro('');
          setBuscando(false);
        },
        (e) => {
          if (pedido.signal.aborted) return;
          setErro(e instanceof Error ? e.message : 'A busca não respondeu.');
          setBuscando(false);
        },
      );
    }, ESPERA_DA_BUSCA_MS);
    return () => {
      clearTimeout(t);
      pedido.abort();
    };
  }, [limpo]);
  const alternar = (c: CardDaProducao) =>
    setEscolhidas((m) => {
      const n = new Map(m);
      if (n.has(c.id)) n.delete(c.id);
      else n.set(c.id, c);
      return n;
    });
  const n = escolhidas.size;
  // as sugeridas (#256: as da mesma atração, que ainda não estão na campanha) vêm no alto da lista; com o termo, as que
  // combinam com ele, e os achados depois, sem repetir
  const sugeridas = sugestoes.filter((c) => !dentro.has(c.id) && cardCombina(c, limpo));
  const daSugestao = new Set(sugeridas.map((c) => c.id));
  const vistos = [...sugeridas, ...(limpo && achados ? achados.cards.filter((c) => !daSugestao.has(c.id)) : [])];
  return (
    <section className={`camp-ligar${aberto ? ' aberto' : ''}`} aria-label="Ligar Produções à campanha" inert={!aberto || undefined}>
      <div className="camp-ligar-dentro">
        <div className="camp-ligar-topo">
          <label className="busca aberta camp-ligar-busca">
            <Icone nome="lupa" tam={15} traco={2} />
            <input
              ref={campo}
              type="search"
              placeholder="Buscar claquete ou atração"
              aria-label="Buscar Produções para ligar"
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Escape') return;
                e.preventDefault();
                e.stopPropagation();
                if (termo) setTermo('');
                else fechar();
              }}
            />
          </label>
          <span className="camp-ligar-escolhidas" aria-live="polite">
            {n > 0 && [...escolhidas.values()].map((c) => (
              <button key={c.id} type="button" className="camp-escolhida" onClick={() => alternar(c)}>
                {c.claquete || 'Sem claquete'} <Icone nome="fechar" tam={9} traco={2.6} />
              </button>
            ))}
          </span>
          <button type="button" className="botao primario" disabled={!n || indo} onClick={() => (setIndo(true), void ligar([...escolhidas.keys()]).finally(() => setIndo(false)))}>
            {n ? `Ligar ${plural(n, 'Produção', 'Produções')}` : 'Ligar'}
          </button>
          <button type="button" className="botao-texto" onClick={fechar}>
            Fechar
          </button>
        </div>
        {limpo || sugeridas.length ? (
          <ListaDeAchados
            classe="camp-ligar-achados"
            itens={vistos}
            chave={(c) => c.id}
            dados={(c) => ({ 'data-etapa': c.etapa, ...(daSugestao.has(c.id) ? { 'data-sugerida': '' } : {}) })}
            saindo={false}
            buscando={buscando}
            titulo={
              !limpo ? (
                plural(sugeridas.length, 'sugerida da mesma atração', 'sugeridas da mesma atração')
              ) : erro ? (
                <span className="prod-busca-falha">{erro}</span>
              ) : !achados ? (
                'Buscando…'
              ) : achados.total || sugeridas.length ? (
                <>
                  {plural(achados.total + sugeridas.filter((c) => !achados.cards.some((x) => x.id === c.id)).length, 'produção', 'produções')} com <q>{achados.termo}</q>
                </>
              ) : (
                <>
                  Nada com <q>{achados.termo}</q>
                </>
              )
            }
            dica="um clique escolhe · escolha quantas quiser, de várias buscas"
            nada={limpo && achados && !achados.total && !sugeridas.length && !erro ? 'nenhuma Produção com isso' : null}
            linha={(c) => <AchadoDaProducao c={c} diaEscrito={(d) => diaEscrito(d, hoje)} prazoEscrito={(p) => prazoEscrito(p, hoje)} escolhida={escolhidas.has(c.id)} jaEsta={dentro.has(c.id)} aoClicar={() => alternar(c)} />}
          />
        ) : (
          <Vazio className="prod-nada camp-ligar-dica">busque pela claquete ou pela atração e escolha quantas quiser</Vazio>
        )}
      </div>
    </section>
  );
}
