import { useEffect, useRef, useState, type Dispatch, type KeyboardEvent, type ReactNode, type SetStateAction } from 'react';
import { apelidoDoRoteiro, useApelidos } from '../dados/apelidos';
import { TituloDaPagina } from './TituloDaPagina';
import { NomeDaClaquete, versoesDoResumo } from './Apelido';
import { comecarRoteiro, temConector, exibicaoLembrada, permissoesDeQuemUsa, guardarOriginal, lembrarExibicao, lerMeusRoteiros, lerRoteirosEscritos, type MeuRoteiro, type MeusRoteiros as Lidos, type Resumo, type RoteirosEscritos } from '../dados/armazenamento';
import { EXIBICOES, quemNoRoteiro, type AreaDosRoteiros, type Exibicao } from '../modelo/areas';
import { CICLO, frasesDoCiclo, type CicloDoRoteiro, type EstadoDoCiclo as Estado } from '../modelo/cicloDoRoteiro';
import { agruparPorDia, LER_ANDAMENTO_MS, type GrupoDia } from './fila';
import { Icone, type NomeIcone } from './icones';
import { atalho, ehMac, plural, trocarComTransicao } from './util';
import './areas.css';
import { AbaDaLista, BolinhaDeAviso, NadaNaBusca, Vazio } from './pecas';
import { ouvirComentarios } from '../dados/comentarios';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { abaDeEntrada, ABAS_DOS_ROTEIROS, bateComABusca, descarteDoEscrito, ehEscritoNoPromeiro, mostraAClaquete, tituloParaMostrar, type AbaDosRoteiros } from '../modelo/escrito';
import type { ParaDescartar } from './descartarRoteiro';
import { Vagas } from './vagas';
import { useTelaDeCelular } from './faixa';
import { SeletorComIcones, type OpcaoDoSeletor } from './IconeDoSeletor';
import { BotaoNovoRoteiro } from './BotaoNovoRoteiro';
import { fraseDoLendo, useComecoDeFora, type ComecoLido } from './ComecarDeFora';
import { useAoMudar } from './aoVivo';
import { usePassada } from './passadaDasTelas';

/* "Meus roteiros" do Redator e do Editor (#101): a lista simples, por dia, dos roteiros guardados no PROMeiro em que a
   pessoa é o redator (ou o editor), pelo nome do cadastro ligado ao e-mail dela. Cada roteiro mostra o seu estado no
   ciclo (#102), os passos com a data e quem da arte está com ele; a lista se lê de novo na cadência da agenda. A pessoa
   escolhe no topo da lista como ver (#103): por dia, em quadro (uma coluna por estado do ciclo) ou por estado (uma
   lista agrupada, boa no celular); o PROMeiro lembra a escolha por pessoa e por área. Um toque abre o roteiro, só para
   leitura (#104, RoteiroAberto). O administrador vê os roteiros de todos, com o filtro "de quem" (#105). Nada vem do
   Trello.

   No Redator, é a tela de "Roteiros" (#189): a busca (BuscaNaLupa), o Novo roteiro e as duas abas (#231): Meus, só os
   roteiros da pessoa (os que ela escreve e aqueles em que é a redatora), sem o "de quem"; e Todos, o ciclo de todo
   mundo com o "de quem", só para quem vê os roteiros de todos. O que as abas de antes mostravam (da equipe, sendo
   escritos, enviados) vem dos estados do ciclo (os números da exibição por estado, que filtram ao toque) e do filtro
   discreto "escritos no PROMeiro". Um toque num escrito abre a folha de escrita; a lixeira do item descarta (#231). A
   mesma tela é o caminho "Roteiros" da Designer e da coordenação (#/roteiros). */

interface Props {
  area: AreaDosRoteiros;
  /** a linha do logo: o caminho "PROMeiro / redator ▾", a Pauta e o perfil */
  topo: ReactNode;
  /** o roteiro aberto (#104): a tela do roteiro, a mesma da revisão (#248), que `roteiro` desenha */
  aberto?: string;
  /** a tela do roteiro aberto (#248: a da revisão, só com as permissões de quem olha) */
  roteiro?: (id: string) => React.ReactNode;
  abrir: (id: string) => void;
  /** o administrador (#105): vê os roteiros de todos, com o filtro "de quem" */
  admin?: boolean;
  /** "Roteiros" (#189), só no Redator: abre a folha de escrita de um escrito no PROMeiro; a aba de entrada */
  escrita?: { abrir: (id: string) => void; /** o Novo roteiro: a etapa da claquete */ comecar: () => void; aba?: AbaDosRoteiros };
  /** o descartar do roteiro (#231), com o desfazer do App: os que estão fora da lista e quem apaga o de outra pessoa */
  descarte?: Descarte;
}

/** O descartar na lista (#231): o App guarda o desfazer, para ele continuar à vista ao sair da folha. */
export interface Descarte {
  fora: ReadonlySet<string>;
  descartar: (r: ParaDescartar) => void;
  /** a pessoa apaga o Roteiro de outra pessoa (o administrador): apaga qualquer um, também depois do Enviar */
  apaga: boolean;
}

/** A lixeira do item (#231), a mesma das fichas da fila (`ficha-lixo`): o autor descarta o próprio antes do Enviar, o
    administrador apaga qualquer um. O clique não abre o roteiro. */
function LixoDoRoteiro({ r, descarte }: { r: Resumo; descarte?: Descarte }) {
  const como = descarte && r.escrito ? descarteDoEscrito({ autor: r.meu, estado: r.escrito, apaga: descarte.apaga }) : null;
  if (!descarte || !como) return null;
  const nome = apelidoDoRoteiro(r.id) || tituloParaMostrar(r.meta);
  const acao = como === 'apagar' ? 'Apagar' : 'Descartar';
  return (
    <button
      type="button"
      className="botao-icone ficha-lixo"
      title={`${acao} o roteiro`}
      aria-label={`${acao} ${nome}`}
      onClick={(e) => {
        e.stopPropagation();
        descarte.descartar({ id: r.id, nome, ehClaquete: !apelidoDoRoteiro(r.id) && mostraAClaquete(r.meta), apagar: como === 'apagar' });
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Icone nome="lixo" />
    </button>
  );
}

/** A frase com a data de cada passo do ciclo; vazia no passo sem data. */
const frasesDaTrilha = (ciclo: CicloDoRoteiro) => ciclo.passos.map((p) => frasesDoCiclo([p], { trello: temConector('trello') })[0] ?? '');

/** Um ponto por passo do ciclo (os de antes do PROMeiro, vazados), ligados por um traço. */
function TrilhaDoCiclo({ ciclo, comDatas = false }: { ciclo: CicloDoRoteiro; /** a data de cada passo na dica da bolinha dele (e no nome da trilha, para o leitor de tela) */ comDatas?: boolean }) {
  const datas = comDatas ? frasesDaTrilha(ciclo) : [];
  const ditas = datas.filter(Boolean).join(', ');
  return (
    <span className="trilha-ciclo" {...(ditas ? { role: 'img', 'aria-label': ditas } : { 'aria-hidden': true })}>
      {ciclo.passos.map((p, i) => (
        <span key={p.id} className="trilha-passo">
          {i > 0 && <u className={p.situacao === 'feito' || p.situacao === 'agora' ? 'feito' : ''} />}
          <i className={p.situacao} title={datas[i] || undefined} />
        </span>
      ))}
    </span>
  );
}

/** O nome do roteiro na lista: o apelido ou a claquete; o Roteiro escrito no PROMeiro, sem claquete até o Enviar, pelo
    título (#189). */
function nomeNaFicha(r: Resumo) {
  const nome = apelidoDoRoteiro(r.id) || r.meta.claquete;
  // a mesma bolinha (#425): o roteiro que espera a pessoa aprovar, ou que voltou para ela corrigir
  const daAprovacao = r.aprovacao === 'em-aprovacao' && aprovaRoteiro() ? 'para você aprovar' : r.aprovacao === 'para-corrigir' && r.podeEditar ? 'voltou para corrigir' : '';
  const aviso = r.avisos ? <BolinhaDeAviso className="aviso-na-ficha" rotulo={r.avisos.mencao ? 'citaram você num comentário' : 'comentário novo no seu roteiro'} /> : daAprovacao ? <BolinhaDeAviso className="aviso-na-ficha" rotulo={daAprovacao} /> : null;
  if (nome)
    return (
      <>
        <NomeDaClaquete nome={nome} versoes={versoesDoResumo(r)} />
        {aviso}
      </>
    );
  return r.escrito ? (
    <span className="titulo-escrito">
      {tituloParaMostrar(r.meta)}
      {aviso}
    </span>
  ) : (
    'Sem claquete'
  );
}

/** Quem usa aprova roteiros (#425): a bolinha do "para você aprovar". */
const aprovaRoteiro = () => permissoesDeQuemUsa().includes('aprovar-roteiro');

const nomeDoEstado = (id: Estado) => CICLO.find((c) => c.id === id)?.nome ?? '';

/** A trilha curta do ciclo e o nome do estado. */
function EstadoDoCiclo({ ciclo, comDatas }: { ciclo: CicloDoRoteiro; comDatas?: boolean }) {
  return (
    <span className="estado-ciclo">
      <TrilhaDoCiclo ciclo={ciclo} comDatas={comDatas} />
      <b className={`estado-nome e-${ciclo.estado}`}>{nomeDoEstado(ciclo.estado)}</b>
    </span>
  );
}

/** Os estados do PROMeiro, um por coluna do quadro e um por grupo da exibição por estado; os da aprovação (#425: Em
    aprovação, Para corrigir e Aprovado) logo depois do Escrevendo (#189). */
const ESTADOS = CICLO;
/** O estado do roteiro no ciclo; o roteiro ainda sem ciclo está na revisão (chegou à fila). */
const estadoDe = (r: MeuRoteiro): Estado => r.ciclo?.estado ?? 'revisao';

const ICONE_DA_EXIBICAO: Record<Exibicao, NomeIcone> = { dia: 'calendario', quadro: 'quadro', estado: 'lista' };
const OPCOES_DA_EXIBICAO: readonly OpcaoDoSeletor<Exibicao>[] = EXIBICOES.map((e) => ({ id: e.id, nome: e.nome, icone: <Icone nome={ICONE_DA_EXIBICAO[e.id]} tam={14} traco={2} /> }));
const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
/** A data de exibição curta: "qui, 3/12"; sem data completa, "sem data". */
function diaCurto(iso: string | undefined) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '')) return 'sem data';
  const [a, m, d] = (iso as string).split('-').map(Number);
  return `${DIAS_CURTOS[new Date(a, m - 1, d).getDay()]}, ${d}/${m}`;
}
/** Os roteiros de um estado, na ordem da lista (pela data de exibição); os que já foram ao ar, o mais recente primeiro. */
function doEstado(roteiros: MeuRoteiro[], estado: Estado) {
  const deles = roteiros.filter((r) => estadoDe(r) === estado);
  return estado === 'exibido' ? deles.reverse() : deles;
}

/** A escolha da exibição, no topo da lista: o `SeletorComIcones` (#226), a opção não escolhida só com o ícone (o nome
    no title e no aria-label), a escolhida com o ícone e o nome. O PROMeiro guarda a escolha, sem aviso (#231). */
function EscolhaDaExibicao({ atual, escolher }: { atual: Exibicao; escolher: (e: Exibicao) => void }) {
  return <SeletorComIcones className="exibir" rotulo="Exibir" dado="exibir" opcoes={OPCOES_DA_EXIBICAO} escolhida={atual} escolher={escolher} />;
}

/** O filtro "de quem" do administrador (#105): "de todos" ou de uma pessoa, com quantos roteiros cada uma tem. */
function FiltroDeQuem({ de, pessoas, escolher }: { de: string; pessoas: { nome: string; roteiros: number }[]; escolher: (de: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => !caixa.current?.contains(e.target as Node) && setAberto(false);
    const tecla = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setAberto(false);
    window.addEventListener('pointerdown', fora, true);
    window.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('pointerdown', fora, true);
      window.removeEventListener('keydown', tecla);
    };
  }, [aberto]);
  const total = pessoas.reduce((n, p) => n + p.roteiros, 0);
  const item = (valor: string, rotulo: string, n: number) => (
    <button
      key={valor}
      type="button"
      className="menu-item"
      role="menuitemradio"
      aria-checked={de === valor}
      onClick={() => {
        setAberto(false);
        if (valor !== de) escolher(valor);
      }}
    >
      <span className="de-quem-nome">{rotulo}</span>
      <span className="de-quem-conta">{n}</span>
    </button>
  );
  return (
    <span className="de-quem-ancora" ref={caixa}>
      <button type="button" className="de-quem" aria-haspopup="menu" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
        <Icone nome="pessoas" tam={14} /> de <b>{de === 'todos' ? 'todos' : de}</b>
        <Icone nome="baixo" tam={13} traco={2.2} />
      </button>
      {aberto && (
        <div className="menu de-quem-menu" role="menu" aria-label="De quem">
          {item('todos', 'De todos', total)}
          <hr />
          {pessoas.map((p) => item(p.nome, p.nome, p.roteiros))}
        </div>
      )}
    </span>
  );
}

/** As pontas do quadro que rola de lado (#638): `data-mais-antes` e `data-mais-depois` marcam a ponta que ainda tem
    coluna para lá, e areas.css esmaece essa borda. Ref de callback: marca ao montar, ao rolar e quando a largura muda. */
function pontasDoQuadro(el: HTMLDivElement | null) {
  if (!el) return;
  const marcar = () => {
    const max = el.scrollWidth - el.clientWidth;
    el.toggleAttribute('data-mais-antes', max > 1 && el.scrollLeft > 1);
    el.toggleAttribute('data-mais-depois', max > 1 && el.scrollLeft < max - 1);
  };
  marcar();
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(marcar);
  ro?.observe(el);
  if (el.firstElementChild) ro?.observe(el.firstElementChild);
  el.addEventListener('scroll', marcar, { passive: true });
  return () => {
    ro?.disconnect();
    el.removeEventListener('scroll', marcar);
  };
}

/** A releitura que não trouxe nada novo fica com a lista de antes: as centenas de fichas não se redesenham. */
const oDeAntesSeIgual = <T,>(antes: T, lido: T): T => (JSON.stringify(antes) === JSON.stringify(lido) ? antes : lido);

export function MeusRoteiros({ area, topo, aberto, roteiro, abrir, admin = false, escrita, descarte }: Props) {
  // o apelido da claquete (#120) aparece no lugar dela: redesenha quando ele muda
  useApelidos();
  const soAAtual = usePassada('roteiros');
  // "Roteiros" (#189, #231): a aba Meus (só os da pessoa) e a aba Todos (o ciclo de todo mundo, com o "de quem"), só
  // para quem vê os roteiros de todos
  const comEscrita = !!escrita;
  // sem aba enquanto a lista dos seus não carrega: quem vê a Todos e não tem roteiro seu entra nela
  const [aba, setAbaAgora] = useState<AbaDosRoteiros | null>(() => (comEscrita ? abaDeEntrada(escrita?.aba, admin, null) : 'meus'));
  const [meusLidos, setMeusLidos] = useState<Lidos | null>(null);
  const [todosLidos, setTodosLidos] = useState<Lidos | null>(null);
  // o administrador vê os de todos (#105); o filtro vale nesta visita (e no roteiro aberto, que usa a mesma lista)
  const [deQuem, setDeQuem] = useState('todos');
  // fora de "Roteiros" (o Editor), a lista única de antes: a de todos para o administrador
  const de = !comEscrita && admin ? deQuem : undefined;
  const deDosTodos = comEscrita && admin ? deQuem : undefined;
  // o que está à vista: a lista da aba
  const vendoTodos = comEscrita ? aba === 'todos' : admin;
  const lido = !comEscrita || aba === 'meus' ? meusLidos : aba === 'todos' ? todosLidos : null;
  const [soEscritos, setSoEscritos] = useState(false);
  const setAba = (a: AbaDosRoteiros) => {
    setAbaAgora(a);
    setSoEstado(null);
  };
  const [erro, setErro] = useState('');
  useEffect(() => {
    if (aba !== null || (!meusLidos && !erro)) return;
    // sem a lista dos seus (o erro), a aba pedida
    setAbaAgora(abaDeEntrada(escrita?.aba, admin, meusLidos ? meusLidos.roteiros.length : 1));
  }, [aba, meusLidos, erro, escrita?.aba, admin]);
  // a exibição lembrada da área (o App remonta a tela a cada área); o estado escolhido na faixa vale só nesta visita
  const [exibicao, setExibicao] = useState<Exibicao>(() => exibicaoLembrada(area));
  const [soEstado, setSoEstado] = useState<Estado | null>(null);
  // "Roteiros" (#189): a busca, a aba e os escritos no PROMeiro que a pessoa lê
  const [busca, setBusca] = useBuscaDaTela();
  const celular = useTelaDeCelular();
  const [escritos, setEscritos] = useState<RoteirosEscritos | null>(null);
  // a escolha fica guardada, sem aviso (#231); a troca é a transição da página (`trocarComTransicao`)
  const escolher = (e: Exibicao) => {
    if (e === exibicao) return;
    trocarComTransicao(() => {
      setExibicao(e);
      setSoEstado(null);
    });
    // sem guardar, a lista troca do mesmo jeito; volta à de antes só na próxima visita
    lembrarExibicao(area, e).catch(() => {});
  };
  // ao vivo (#344): um roteiro ou uma Produção mudou no servidor
  const reler = useRef<() => unknown>(() => {});
  useAoMudar({ roteiros: true, producoes: true }, () => reler.current(), { aoVoltar: true, aoFocar: true });
  useEffect(() => {
    let vivo = true;
    setMeusLidos(null);
    setTodosLidos(null);
    setErro('');
    const ler = (primeira: boolean) => {
      if (comEscrita) void lerRoteirosEscritos().then((d) => vivo && setEscritos((antes) => oDeAntesSeIgual(antes, d)), () => vivo && primeira && setEscritos({ podeComecar: false, roteiros: [] }));
      const lerUma = (deQual: string | undefined, guardar: Dispatch<SetStateAction<Lidos | null>>) =>
        lerMeusRoteiros(area, deQual).then(
          (d) => {
            if (!vivo) return;
            guardar((antes) => oDeAntesSeIgual(antes, d));
            setErro('');
          },
          // na releitura, o erro não apaga a lista que já está à vista
          (e) => vivo && primeira && setErro(e instanceof Error ? e.message : 'Não deu para ler os roteiros.'),
        );
      return Promise.all([lerUma(de, setMeusLidos), deDosTodos !== undefined ? lerUma(deDosTodos, setTodosLidos) : null]);
    };
    void ler(true);
    // um comentário novo (#192) acende a bolinha do roteiro na hora
    const pararComentarios = comEscrita ? ouvirComentarios(() => void ler(false)) : () => {};
    // o ciclo muda sozinho (o envio, a Produção, a data): na cadência da agenda, a cada minuto com a aba à vista, e de
    // novo quando a aba volta à vista ou ganha o foco
    const deNovo = () => {
      if (document.visibilityState === 'visible') void ler(false);
    };
    const t = setInterval(deNovo, LER_ANDAMENTO_MS);
    reler.current = () => ler(false);
    return () => {
      vivo = false;
      pararComentarios();
      clearInterval(t);
    };
  }, [area, de, deDosTodos, comEscrita]);

  // começar de um arquivo ou de um texto colado (#195): o Abrir arquivo, o arquivo solto na tela e o Ctrl+V fora dos
  // campos; o roteiro nasce sendo escrito, com os tipos e as artes da leitura da fila, e a folha abre com ele
  const podeComecarDeFora = !!escrita && !!escritos?.podeComecar && !aberto;
  const comecarDeFora = async ({ comeco, arquivo, original }: ComecoLido) => {
    if (!escrita) return;
    setErro('');
    const r = await comecarRoteiro(comeco.titulo, { doc: comeco.doc, meta: comeco.meta, nArtes: comeco.nArtes, ...(arquivo ? { origem: arquivo.name } : {}) });
    // o arquivo como veio fica guardado no roteiro, como na fila (para baixar de novo e para o PDF do card)
    if (arquivo) void guardarOriginal(r.id, arquivo, original).catch(() => {});
    escrita.abrir(r.id);
  };
  const deFora = useComecoDeFora({ receber: comecarDeFora, falhou: setErro, soltar: podeComecarDeFora, colarNaJanela: podeComecarDeFora });

  if (aberto) return <>{roteiro?.(aberto)}</>;

  // a busca (#189) vale para a lista inteira, em qualquer exibição e em toda área (#238)
  // os descartados (#231) saem na hora, esperando o desfazer
  const fora = descarte?.fora;
  const lidos = (lido?.roteiros ?? []).filter((r) => !fora?.has(r.id));
  // o filtro discreto (#231): só os escritos no PROMeiro (o que as abas de antes mostravam e nenhum estado diz)
  const naLista = (r: Resumo) => bateComABusca(r, busca) && (!comEscrita || !soEscritos || ehEscritoNoPromeiro(r));
  const vistos = lidos.filter(naLista);
  const { proximos, exibidos } = agruparPorDia(vistos);
  // cada roteiro, em qualquer exibição, abre com um toque ou com Enter; o escrito no PROMeiro abre na folha de escrita
  // o último envio de um escrito (#194) abre o escrito, onde o redator continua escrevendo
  const abrirUm = (r: { id: string; escrito?: string; escritoDe?: string }) => (r.escrito && escrita ? escrita.abrir(r.id) : r.escritoDe && escrita ? escrita.abrir(r.escritoDe) : abrir(r.id));
  const abreCom = (r: { id: string; escrito?: string; escritoDe?: string }) => ({
    tabIndex: 0,
    onClick: () => abrirUm(r),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter') abrirUm(r);
    },
  });
  // na lista de todos, cada roteiro diz também quem é o redator (ou o editor); na de uma pessoa, só o outro campo
  const deTodos = lido?.de === 'todos';
  const quem = (r: MeuRoteiro) => quemNoRoteiro(r.meta, area, { deTodos, editoresNaPauta: r.editoresNaPauta });
  const contaDasArtes = (r: MeuRoteiro) => (r.nArtes ? plural(r.nArtes, 'arte', 'artes') : '');
  // agruparPorDia devolve os resumos; o ciclo vem do roteiro lido
  const porId = new Map(lidos.map((r) => [r.id, r]));
  // a passada das telas: só a data da etapa atual; as outras, na dica de cada bolinha
  const ficha = (resumo: Resumo) => {
    // o que está saindo (a vaga fechando, #231) já não está na lista: vale o que a vaga guardou
    const r = (porId.get(resumo.id) ?? resumo) as MeuRoteiro;
    const osDaFicha = soAAtual ? r.ciclo?.passos.filter((p) => p.situacao === 'agora') : r.ciclo?.passos;
    const passos = osDaFicha ? frasesDoCiclo(osDaFicha, { trello: temConector('trello') }) : [];
    return (
      <div className="ficha ficha-minha" data-estado={r.ciclo?.estado} {...abreCom(r)}>
        <span className="ficha-claquete">
          <b>{nomeNaFicha(r)}</b>
          {/* #638: sem atração, sem a parte (como as artes e a edição) */}
          {(r.meta.programa || r.meta.praca) && (
            <span>
              {r.meta.programa}
              {r.meta.praca && <span className="ficha-praca">{r.meta.praca}</span>}
            </span>
          )}
          {quem(r) && <span className="ficha-de">{quem(r)}</span>}
        </span>
        {r.ciclo && (
          <span className="ficha-ciclo">
            <EstadoDoCiclo ciclo={r.ciclo} comDatas={soAAtual} />
            {passos.length > 0 && (
              <small className="passos-ciclo">
                {/* cada passo inteiro numa linha: a quebra fica entre eles, nunca no meio da data */}
                {passos.map((f, i) => (
                  <span key={f}>
                    {i > 0 && ' · '}
                    <span className="passo-ciclo">{f}</span>
                  </span>
                ))}
              </small>
            )}
            {r.daArte?.length > 0 && <small className="com-quem">com {r.daArte.join(' e ')}</small>}
          </span>
        )}
        <span className="ficha-artes-minha">{contaDasArtes(r)}</span>
        <LixoDoRoteiro r={r} descarte={descarte} />
      </div>
    );
  };
  const dia = (g: GrupoDia) => (
    <section key={g.chave} className="dia" aria-label={`${g.titulo}, ${g.subtitulo}`}>
      <div className="dia-topo">
        <h3>
          {g.titulo}
          <span>{g.subtitulo}</span>
        </h3>
      </div>
      <ul className="fichas">
        <Vagas como="li" itens={g.itens} chave={(x) => x.id}>
          {ficha}
        </Vagas>
      </ul>
    </section>
  );
  // sem gênero, como a sugestão dos Cadastros (#106)
  const papel = area === 'redator' ? 'redator' : 'editor';
  const roteiros = vistos;
  const total = lidos.length;

  // quadro: uma coluna por estado do ciclo. O Escrevendo (#189) e os da aprovação (#425) só no Redator: no Editor, o
  // roteiro chega depois deles
  const estadosDaArea = ESTADOS.filter((c) => (c.id !== 'escrevendo' && !c.aprovacao) || area === 'redator');
  const cartao = (r: MeuRoteiro) => (
    <li key={r.id} className="cartao-meu" data-estado={estadoDe(r)} {...abreCom(r)}>
      <b>{nomeNaFicha(r)}</b>
      <span>
        {[r.meta.programa, diaCurto(r.meta.dataExibicao)].filter(Boolean).join(' · ')}
      </span>
      {(r.nArtes > 0 || quem(r)) && <span>{[contaDasArtes(r), quem(r)].filter(Boolean).join(' · ')}</span>}
      {r.daArte?.length > 0 && <small className="com-quem">com {r.daArte.join(' e ')}</small>}
    </li>
  );
  const quadro = (
    <div className="quadro-rolar" ref={pontasDoQuadro}>
      <div className={`quadro-meus${area === 'redator' ? ' com-escrevendo' : ''}`}>
        {estadosDaArea.map((c) => {
          const deles = doEstado(roteiros, c.id);
          return [
            <section key={c.id} className="coluna-meus" data-estado={c.id} aria-label={`${c.nome}, ${plural(deles.length, 'roteiro', 'roteiros')}`}>
              <h4>
                {c.nome}
                <span>{deles.length}</span>
              </h4>
              {deles.length ? <ul className="cartoes-meus">{deles.map(cartao)}</ul> : <Vazio como="span" pequeno className="coluna-vazia">nenhum</Vazio>}
            </section>,
          ];
        })}
      </div>
    </div>
  );

  // por estado: a faixa do ciclo com quantos há em cada estado (um toque mostra só aquele) e a lista agrupada
  const linha = (r: MeuRoteiro) => (
    <li key={r.id} className="linha-meu" data-estado={estadoDe(r)} {...abreCom(r)}>
      <span className="linha-meu-quem">
        <b>{nomeNaFicha(r)}</b>
        <small>
          {[r.meta.programa, quem(r)].filter(Boolean).join(' · ')}
        </small>
      </span>
      {r.ciclo && <TrilhaDoCiclo ciclo={r.ciclo} />}
      <span className="linha-meu-dia">{diaCurto(r.meta.dataExibicao)}</span>
    </li>
  );
  const porEstado = (
    <>
      {/* a faixa e a frase de ajuda num bloco só (#238): a frase embaixo, com espaço, sem nada por cima */}
      <div className="faixa-do-ciclo">
      <div className={`faixa-ciclo${area === 'redator' ? ' com-escrevendo' : ''}`}>
        {estadosDaArea.map((c) => (
          <button key={c.id} type="button" className="seg-ciclo" data-estado={c.id} aria-pressed={soEstado === c.id} onClick={() => setSoEstado((e) => (e === c.id ? null : c.id))}>
            <b>{doEstado(roteiros, c.id).length}</b>
            <span>{c.nome}</span>
          </button>
        ))}
      </div>
      <p className="faixa-nota">O ciclo de um roteiro, da esquerda para a direita. Toque num estado para ver só ele.</p>
      </div>
      {estadosDaArea.filter((c) => !soEstado || soEstado === c.id).map((c) => {
        const deles = doEstado(roteiros, c.id);
        if (!deles.length) return soEstado ? <Vazio key={c.id} pequeno className="coluna-vazia">nenhum roteiro {c.nome.toLowerCase()} agora</Vazio> : null;
        return (
          <section key={c.id} className="grupo-estado" data-estado={c.id} aria-label={`${c.nome}, ${plural(deles.length, 'roteiro', 'roteiros')}`}>
            <div className="dia-topo">
              <h3>
                {c.nome}
                <span>{plural(deles.length, 'roteiro', 'roteiros')}</span>
              </h3>
            </div>
            <ul className="linhas-meus">{deles.map(linha)}</ul>
          </section>
        );
      })}
    </>
  );

  const porDia = (
    <>
      {proximos.length > 0 && <div className="dias">{proximos.map(dia)}</div>}
      {exibidos.length > 0 && (
        <details className="exibidos">
          <summary>
            Já foram ao ar <span>{plural(exibidos.reduce((n, g) => n + g.itens.length, 0), 'roteiro', 'roteiros')}</span>
          </summary>
          {exibidos.map(dia)}
        </details>
      )}
    </>
  );

  // "Roteiros" (#189, #231): Meus e Todos, cada uma com quantos há (com a busca e o filtro); o Novo roteiro abre a folha
  const totalDaAba = (a: AbaDosRoteiros) => ((a === 'todos' ? todosLidos : meusLidos)?.roteiros ?? []).filter((r) => !fora?.has(r.id) && naLista(r)).length;
  const ICONE_DA_ABA: Record<AbaDosRoteiros, NomeIcone> = { meus: 'pessoa', todos: 'pessoas' };
  // a aba Todos só para quem vê os roteiros de todos; com uma aba só, nenhuma
  const abasVistas = ABAS_DOS_ROTEIROS.filter((a) => a.id === 'meus' || admin);
  const abasDaEscrita = escrita && aba && abasVistas.length > 1 && (
    <div className="abas-cad abas-roteiros" role="tablist" aria-label="Roteiros">
      {abasVistas.map((a) => (
        <AbaDaLista key={a.id} nome={a.nome} icone={<Icone nome={ICONE_DA_ABA[a.id]} tam={15} traco={2} />} classe={`aba-${a.id}`} aba={{ ativa: aba === a.id, total: totalDaAba(a.id), abrir: () => setAba(a.id) }} />
      ))}
    </div>
  );

  // o administrador escolhe "de quem" (#105) no topo da lista, à esquerda da exibição
  const temLista = !!lido && ((vendoTodos && !!lido.pessoas) || ((!!lido.nome || comEscrita) && total > 0));
  // no celular (#626), "Roteiros" não gasta uma linha da tela com cada controle
  const compacta = celular && comEscrita;
  // #638: no celular sem as abas e sem o "de quem", o filtro sozinho numa linha vira só o lápis, ao lado do Novo roteiro
  const filtroNosBotoes = compacta && !abasDaEscrita && !(vendoTodos && lido?.pessoas);
  /* o filtro discreto (#231): o que as abas de antes mostravam e nenhum estado diz */
  const filtroDosEscritos = (soIcone: boolean) =>
    temLista && escrita && total > 0 && (
      <button type="button" className={`filtro-escritos${soIcone ? ' so-icone' : ''}`} aria-pressed={soEscritos} onClick={() => setSoEscritos((v) => !v)} {...(soIcone ? { 'aria-label': 'escritos no PROMeiro', title: 'Só os escritos no PROMeiro' } : {})}>
        <Icone nome="lapis" tam={soIcone ? 16 : 13} />
        {!soIcone && ' escritos no PROMeiro'}
      </button>
    );
  const filtros = temLista && !filtroNosBotoes && (
    <>
      {vendoTodos && lido?.pessoas && <FiltroDeQuem de={deQuem} pessoas={lido.pessoas} escolher={setDeQuem} />}
      {filtroDosEscritos(false)}
    </>
  );
  const exibir = temLista && total > 0 && <EscolhaDaExibicao atual={exibicao} escolher={escolher} />;

  return (
    <div className="pagina">
      {topo}
      <main className={`biblioteca meus-roteiros exibe-${exibicao}${escrita ? ` roteiros-escritos${aba ? ` aba-${aba}` : ''}` : ''}`} aria-busy={!erro && (!lido || (vendoTodos && lido.de !== deQuem))}>
        <div className="fila-topo">
          <div className="fila-titulo">
            <TituloDaPagina>{escrita || admin ? 'Roteiros' : 'Meus roteiros'}</TituloDaPagina>
            {lido && vendoTodos && (
              <p className="fila-conta">
                <span>
                  {total ? `${plural(total, 'roteiro', 'roteiros')} · ` : ''}
                  {deTodos ? `de todos os ${papel}es` : `${papel}: ${lido.de}`}
                </span>
              </p>
            )}
            {lido?.nome && !vendoTodos && (
              <p className="fila-conta">
                <span>{total ? `${plural(total, 'roteiro', 'roteiros')} · ` : ''}como {papel}: {lido.nome}</span>
              </p>
            )}
          </div>
          {compacta && exibir}
          {escrita && (
            <span className="roteiros-acoes">
              {escritos?.podeComecar && (
                <>
                  <button
                    type="button"
                    className="botao abrir-roteiro"
                    onClick={deFora.abrir}
                    disabled={!!deFora.lendo}
                    aria-keyshortcuts={ehMac ? 'Meta+V' : 'Control+V'}
                    title={`Abrir um .docx, RTF ou PDF, ou soltar o arquivo aqui. Para começar de um texto do Word, cole com ${atalho('Mod-V')}.`}
                  >
                    <Icone nome="importar" tam={14} traco={2} /> {deFora.lendo ? 'Lendo…' : 'Abrir arquivo'}
                  </button>
                  <BotaoNovoRoteiro comecar={escrita.comecar} ocupado={!!deFora.lendo} />
                </>
              )}
              {filtroNosBotoes && filtroDosEscritos(true)}
              <BuscaDaTela valor={busca} mudar={setBusca} ativa dica="Buscar título, claquete, atração ou pessoa" rotulo="Buscar nos roteiros" />
            </span>
          )}
          {/* a lupa em toda área (#238): no Editor, a mesma busca dos Roteiros */}
          {!escrita && <BuscaDaTela valor={busca} mudar={setBusca} ativa dica="Buscar título, claquete, atração ou pessoa" rotulo="Buscar nos roteiros" />}
        </div>
        {compacta ? (
          (abasDaEscrita || filtros) && (
            <div className="lista-meus-topo com-abas">
              {abasDaEscrita}
              {filtros}
            </div>
          )
        ) : (
          abasDaEscrita
        )}
        {deFora.lendo && <p className="aviso-meus lendo-de-fora" role="status">{fraseDoLendo(deFora.lendo)}</p>}
        {erro && <p className="aviso-meus erro" role="alert">{erro}</p>}
        {deFora.elemento}
        {conteudoDosMeus()}
      </main>
    </div>
  );

  function conteudoDosMeus() {
    // em "Roteiros" (#189), quem não tem cadastro de redator (a coordenação, o administrador) vê os que começou
    const semCadastro = lido && !vendoTodos && !lido.nome;
    const vazioDaEscrita = escrita && lido && !total && !vendoTodos;
    return (
      <>
        {vazioDaEscrita && <Vazio className="meus-vazio">{escritos?.podeComecar ? 'nenhum roteiro seu ainda: aperte “Novo roteiro” e saia escrevendo' : 'nenhum roteiro seu por aqui'}</Vazio>}
        {semCadastro && !escrita && (
          <p className="aviso-meus" role="status">
            O seu e-mail ainda não está ligado a um cadastro de {papel}. Quando um administrador puser o seu e-mail nos Cadastros, os seus roteiros como {papel} aparecem aqui.
          </p>
        )}
        {lido && !escrita && !vendoTodos && lido.nome && !total && (
          <p className="aviso-meus" role="status">
            Nenhum roteiro seu como {papel} por enquanto. Quando um roteiro seu chegar à fila da arte, ele aparece aqui.
          </p>
        )}
        {temLista && (
          <div className="lista-meus">
            {!compacta && (
              <div className="lista-meus-topo">
                {filtros}
                {exibir}
              </div>
            )}
            {total > 0 ? (
              !roteiros.length && busca.trim() ? (
                <NadaNaBusca termo={busca.trim()} onde={vendoTodos ? 'nos roteiros' : 'nos seus roteiros'} />
              ) : (
                <div className="exibicao-dos-meus">{exibicao === 'quadro' ? quadro : exibicao === 'estado' ? porEstado : porDia}</div>
              )
            ) : (
              <p className="aviso-meus" role="status">
                {deTodos ? `Nenhum roteiro com ${papel} por enquanto.` : `Nenhum roteiro de ${lido.de} como ${papel} por enquanto.`} Quando um roteiro chegar à fila da arte, ele aparece aqui.
              </p>
            )}
          </div>
        )}
      </>
    );
  }
}
