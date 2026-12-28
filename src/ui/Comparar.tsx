import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { armazenamento, consultarProducao, ligarAoCardExistente, pdfDaProducao, pdfDoRoteiro, roteiroDa, versaoNova } from '../dados/armazenamento';
import { Atalhos, useAbrirOsAtalhos } from './Atalhos';
import { usePassada } from './passadaDasTelas';
import { casoDaLeitura, LinkQuebrado, type CasoQuebrado } from './LinkQuebrado';
import { diferencasDeArtes, diferencasDeTexto, mesmaPessoa, semelhanca, textoDeCadaLado, type ArteComparada, type PedacoDaFolha } from '../modelo/diferencas';
import { exportar, pendencias } from '../modelo/exportar';
import type { ProducaoCompleta, Roteiro } from '../modelo/tipos';
import { SeletorComIcones } from './IconeDoSeletor';
import { Icone, LogoDoTrello } from './icones';
import { FalhaDaLeitura, useSaida } from './pecas';
import { Riscado } from './Riscado';
import { avisoDaSubstituicao, PerguntaDaLiberacao } from './PerguntaDaLiberacao';
import { dataCurtaComDia } from './util';
import { VisorPdf } from './VisorPdf';
import { ehDocx, VisorOriginal } from './VisorOriginal';

interface Props {
  id: string;
  voltar: () => void;
  /** Depois da decisão (menos "Ignorar"): segue para a revisão de sempre do roteiro que ficou. */
  revisar: (id: string) => void;
  avisar: (texto: string) => void;
  /** O link quebrado com a lápide: a fila abre buscando a claquete. */
  buscar?: (termo: string) => void;
}

/* O lado de lá da comparação: o que já está na produção da arte (a claquete já tem card no Trello) ou, quando o
   roteiro é a versão nova de outro que ainda está na fila, a versão anterior. */
type Resposta = 'v2' | 'mesmo' | 'outro' | 'substituir' | 'manter';
type Opcao = { id: Resposta; nome: string; dica: string };
const ATUALIZAR: Opcao = { id: 'v2', nome: 'Atualizar o card e revisar', dica: 'Ao mandar, o card que já existe ganha as artes novas e este roteiro' };
const NOVO: Opcao = { id: 'outro', nome: 'Novo card e revisar', dica: 'Ao mandar, vira um card novo' };
const IGNORAR: Opcao = { id: 'mesmo', nome: 'Ignorar e voltar', dica: 'Não manda nada: liga ao card que já existe e volta para a fila' };
const OPCOES_FILA: Opcao[] = [
  { id: 'manter', nome: 'Manter as duas e revisar', dica: 'As duas versões ficam na fila' },
  { id: 'substituir', nome: 'Substituir a anterior e revisar', dica: 'Fica a nova, com os tipos de arte, o editor e as marcas da anterior' },
];

/**
 * Os botões da decisão, na ordem da tela: cada um já executa. Na versão nova da fila nenhum é o principal (a
 * substituição apaga a anterior, B-S2 da auditoria de 22/12/2026). Com o que já está na produção da arte, o principal
 * vai por último: atualizar o card, ou ignorar quando os dois são iguais.
 * @param mesmo o texto e as artes iguais dos dois lados
 */
export function botoesDaDecisao({ daFila, mesmo }: { daFila: boolean; mesmo: boolean }): (Opcao & { principal?: true })[] {
  if (daFila) return OPCOES_FILA;
  const [primeiro, segundo, principal] = mesmo ? [NOVO, ATUALIZAR, IGNORAR] : [IGNORAR, NOVO, ATUALIZAR];
  return [primeiro, segundo, { ...principal, principal: true }];
}

/** O que a comparação precisa do lado de lá, venha da produção da arte ou da versão anterior. */
type LadoDeLa = { texto: string; artes: string[]; redator?: string };
const ladoDoRoteiro = (r: Roteiro): LadoDeLa => {
  const s = exportar(r);
  return { texto: s.texto.completo, artes: s.artes.map((a) => a.texto), redator: r.meta.redator };
};

const VISTAS = [
  { id: 'texto' as const, nome: 'Diferenças', icone: <Icone nome="corrido" tam={14} traco={2} /> },
  { id: 'original' as const, nome: 'Originais', icone: <Icone nome="arquivo" tam={14} traco={2} /> },
];

const diaDe = (iso: string | null) => (iso ? dataCurtaComDia(new Date(iso).toLocaleDateString('sv', { timeZone: 'America/Sao_Paulo' })) : '');

/** O roteiro que chegou ao lado do que já está na produção da arte, ou da versão anterior que está na fila, com as
 *  diferenças marcadas. A decisão vem antes da revisão. */
export function Comparar({ id, voltar, revisar, avisar, buscar }: Props) {
  const [roteiro, setRoteiro] = useState<Roteiro | null | undefined>(undefined);
  // o link não abriu: por quê (apagado, sem permissão, não existe, a rede)
  const [falha, setFalha] = useState<CasoQuebrado | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [producao, setProducao] = useState<ProducaoCompleta | null | undefined>(undefined);
  // null: a anterior não existe mais; `falhaDaAnterior`: não deu para ler (nos dois casos, nada se substitui)
  const [anterior, setAnterior] = useState<Roteiro | null | undefined>(undefined);
  const [falhaDaAnterior, setFalhaDaAnterior] = useState(false);
  const [decidindo, setDecidindo] = useState(false);
  // "Substituir a anterior" pergunta antes se a chamada já foi liberada para exibição (#166)
  const [perguntando, setPerguntando] = useState(false);
  // a pergunta leva o foco para ela (nunca para uma resposta); o Cancelar o devolve ao botão
  const pergunta = useRef<HTMLSpanElement>(null);
  const saindoPergunta = useSaida(perguntando, 200);
  const substituirRef = useRef<HTMLButtonElement>(null);
  const cancelou = useRef(false);
  useEffect(() => {
    if (perguntando) pergunta.current?.focus({ preventScroll: true });
    else if (cancelou.current) substituirRef.current?.focus({ preventScroll: true });
    cancelou.current = false;
  }, [perguntando]);
  // a pergunta fica do lado dos botões: à direita quando eles cabem na linha do título, à esquerda quando quebram
  const cabeca = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const c = cabeca.current;
    if (!c) return;
    const [titulo, decisao] = c.children as unknown as HTMLElement[];
    const medir = () => c.toggleAttribute('data-botoes-ao-lado', decisao.offsetTop < titulo.offsetTop + titulo.offsetHeight);
    medir();
    if (typeof ResizeObserver === 'undefined') return;
    const olho = new ResizeObserver(medir);
    [c, titulo, decisao].forEach((e) => olho.observe(e));
    return () => olho.disconnect();
  }, [!!roteiro]); // eslint-disable-line react-hooks/exhaustive-deps
  // versão nova da fila: as duas folhas com o texto e as diferenças marcadas; os originais, a um toque
  const [vista, setVista] = useState<'texto' | 'original'>('texto');

  // por cima da fila: a página de trás não rola, e Esc fecha
  useEffect(() => {
    const raiz = document.documentElement;
    const antes = raiz.style.overflow;
    raiz.style.overflow = 'hidden';
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && voltar();
    window.addEventListener('keydown', tecla);
    return () => {
      raiz.style.overflow = antes;
      window.removeEventListener('keydown', tecla);
    };
  }, [voltar]);

  useEffect(() => {
    let vivo = true;
    void armazenamento.ler(id).then(async (l) => {
      if (!vivo) return;
      const r = roteiroDa(l);
      setFalha(l.estado === 'ok' ? null : casoDaLeitura(l));
      setRoteiro(r ?? null);
      if (r?.meta.substitui) {
        setAnterior(undefined);
        setFalhaDaAnterior(false);
        const a = await armazenamento.ler(r.meta.substitui);
        if (!vivo) return;
        if (a.estado === 'ok') setAnterior(a.roteiro);
        else if (a.estado === 'nao-existe' || a.estado === 'apagado') setAnterior(null);
        else setFalhaDaAnterior(true);
        return;
      }
      const p = r ? await consultarProducao(r.meta.claquete) : null;
      if (vivo) setProducao(p);
    });
    return () => {
      vivo = false;
    };
  }, [id, tentativa]);

  const daFila = !!roteiro?.meta.substitui;
  const ladoDeLa = useMemo<LadoDeLa | null>(
    () => (daFila ? (anterior ? ladoDoRoteiro(anterior) : null) : producao ? { texto: producao.texto, artes: producao.listaDeArtes, redator: producao.redator } : null),
    [daFila, anterior, producao],
  );

  const comparacao = useMemo(() => {
    if (!roteiro || !ladoDeLa) return null;
    const s = exportar(roteiro);
    const texto = diferencasDeTexto(ladoDeLa.texto, s.texto.completo);
    const artes = diferencasDeArtes(ladoDeLa.artes, s.artes.map((a) => a.texto));
    const novas = artes.novas.filter((a) => a.tipo === 'entrou').length;
    const sairam = artes.antigas.filter((a) => a.tipo === 'saiu').length;
    const igual = semelhanca(texto);
    const outroRedator = !mesmaPessoa(ladoDeLa.redator, roteiro.meta.redator);
    return { texto, folhas: textoDeCadaLado(texto), artes, novas, sairam, igual, outroRedator, mesmo: igual === 1 && !novas && !sairam };
  }, [roteiro, ladoDeLa]);

  // as duas folhas: o PDF que está no card (ou o da versão anterior) e o do roteiro novo, como vai para o Trello
  const claquete = roteiro?.meta.claquete ?? '';
  const pdfAntigo = useCallback(() => (daFila ? (anterior ? pdfDoRoteiro(anterior) : Promise.resolve(null)) : pdfDaProducao(claquete)), [daFila, anterior?.id, claquete]); // eslint-disable-line react-hooks/exhaustive-deps
  const pdfNovo = useCallback(() => (roteiro ? pdfDoRoteiro(roteiro) : Promise.resolve(null)), [roteiro?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // o card que o roteiro aponta (guardado na chegada) vale mesmo se o Teable não responder agora
  const np = producao ?? roteiro?.meta.naProducao ?? null;

  // versão nova da fila: as duas saídas do aviso da ficha, e depois a revisão da que ficou
  const decidirNaFila = async (resposta: Resposta, liberada?: boolean) => {
    if (!roteiro || decidindo) return;
    // a resposta da liberação vem antes (#166): sem a anterior lida, nada se substitui
    if (resposta === 'substituir' && !anterior) return;
    if (resposta === 'substituir' && liberada === undefined) return setPerguntando(true);
    setDecidindo(true);
    try {
      if (resposta === 'substituir') {
        const feito = await versaoNova.substituir(roteiro.id, !!liberada);
        // a nova saiu da fila enquanto a pessoa decidia: não há o que revisar
        if (!feito) return voltar();
        avisar(avisoDaSubstituicao(feito));
      } else {
        if (!(await versaoNova.manter(roteiro.id))) return voltar();
        avisar('As duas versões ficam na fila.');
      }
      revisar(roteiro.id);
    } catch {
      avisar(resposta === 'substituir' ? 'Não consegui substituir a versão anterior.' : 'Não consegui guardar a resposta.');
      setDecidindo(false);
    }
  };

  // enquanto o card não chega, os botões esperam na ordem comum; passados 3 s, valem nela e não trocam mais de lugar
  const [travada, setTravada] = useState(false);
  const esperando = !!roteiro && !daFila && producao === undefined && !travada;
  useEffect(() => {
    if (!esperando) return;
    const t = setTimeout(() => setTravada(true), 3000);
    return () => clearTimeout(t);
  }, [esperando]);
  const atalhosNaCabeca = usePassada('atalhos');
  const abrirOsAtalhos = useAbrirOsAtalhos();
  const botoes = botoesDaDecisao({ daFila, mesmo: !travada && !!comparacao?.mesmo });

  const decidir = async (resposta: Resposta) => {
    if (daFila) return decidirNaFila(resposta);
    if (!roteiro || (!np && resposta !== 'outro') || decidindo) return;
    setDecidindo(true);
    const meta = { ...roteiro.meta, naProducao: undefined };
    if (resposta === 'v2' && np) meta.v2De = { card: np.card, url: np.url, registro: np.registro };
    if (resposta === 'outro') meta.outroRoteiro = true;
    // v2 e card novo ficam marcados como pendência, como as outras
    meta.revisar = pendencias(exportar({ ...roteiro, meta }));
    try {
      await armazenamento.salvar({ ...roteiro, meta }, resposta === 'v2' ? 'é v2 de um card que já estava na produção' : resposta === 'outro' ? 'é outro roteiro, não o da produção' : undefined);
      if (resposta === 'mesmo' && np) {
        await ligarAoCardExistente(roteiro.id, np.card);
        avisar('Ignorado: ficou ligado ao card que já estava no Trello.');
        return voltar();
      }
      avisar(resposta === 'v2' ? 'Ao mandar, o card que já existe recebe as artes novas e este roteiro.' : 'Vai como um card novo.');
      revisar(roteiro.id);
    } catch {
      avisar('Não consegui guardar a resposta.');
      setDecidindo(false);
    }
  };

  return (
    <div className="comparar lightbox" role="dialog" aria-modal="true" aria-label={daFila ? 'Comparar com a versão anterior da fila' : 'Comparar com o que já está no Trello'}>
      <header className="cad-topo">
        <button className="voltar-cad" onClick={voltar}>
          <Icone nome="voltar" tam={16} /> Fila
        </button>
        <span />
        <span />
        {/* a passada das telas: o Comparar cobre o perfil, e os atalhos ficam na linha do voltar */}
        {atalhosNaCabeca && (
          <button type="button" className="botao-texto comparar-atalhos" onClick={abrirOsAtalhos}>
            Atalhos
          </button>
        )}
      </header>
      <main className="comparar-corpo">
        {roteiro === null && falha && <LinkQuebrado caso={falha} voltar={voltar} destino="Fila" buscar={buscar} abrir={revisar} tentar={() => setTentativa((n) => n + 1)} />}
        {roteiro && (
          <>
            <div className="comparar-cabeca" ref={cabeca}>
            <div>
            <h1>{daFila ? 'Versão nova do roteiro' : 'É o mesmo roteiro?'}</h1>
            {daFila && <SeletorComIcones className="comparar-vista" rotulo="Ver os roteiros" opcoes={VISTAS} escolhida={vista} escolher={setVista} />}
            </div>
            <div className="comparar-decisao">
              {botoes.map((o) => {
                const semAnterior = o.id === 'substituir' && !anterior;
                // sem o card, só o "Novo card" tem o que fazer
                const semCard = !np && o.id !== 'outro';
                return (
                  <button
                    key={o.id}
                    ref={o.id === 'substituir' ? substituirRef : undefined}
                    type="button"
                    className={`botao quebra${o.principal ? ' primario' : ''}`}
                    title={semAnterior && anterior === null ? 'A versão anterior já saiu da fila' : o.dica}
                    disabled={decidindo || perguntando || esperando || (daFila ? semAnterior : semCard)}
                    onClick={() => void decidir(o.id)}
                  >
                    {o.nome}
                  </button>
                );
              })}
            </div>
            {/* numa linha própria, embaixo dos botões: o que está em cima não sai do lugar */}
            {(perguntando || saindoPergunta) && anterior && (
              <div className={`comparar-pergunta${saindoPergunta ? ' saindo' : ''}`} inert={saindoPergunta}>
                <div>
                  <PerguntaDaLiberacao
                    grupo={pergunta}
                    anterior={anterior.meta}
                    ocupado={decidindo}
                    responder={(liberada) => void decidirNaFila('substituir', liberada)}
                    cancelar={() => {
                      cancelou.current = true;
                      setPerguntando(false);
                    }}
                  />
                </div>
              </div>
            )}
            </div>

            <div className="comparar-grade">
              {daFila ? (
                <Lado
                  titulo={
                    <span className="card-existente">
                      <Icone nome="arquivo" tam={15} />
                      <b>{anterior?.meta.claquete || 'Versão anterior'}</b>
                      {anterior && <small>chegou {diaDe(anterior.criadoEm)}</small>}
                    </span>
                  }
                  rotulo="versão anterior"
                  gente={anterior && <Gente redator={anterior.meta.redator} />}
                  artes={comparacao?.artes.antigas}
                  folha={
                    falhaDaAnterior ? (
                      <FalhaDaLeitura tentar={() => setTentativa((n) => n + 1)}>Não consegui ler a versão anterior.</FalhaDaLeitura>
                    ) : (
                      anterior && (vista === 'texto' && comparacao ? <FolhaComDiferencas pedacos={comparacao.folhas.anterior} rotulo="Versão anterior" anotacao="anterior" /> : <FolhaDoRoteiro r={anterior} pdf={pdfAntigo} rotulo="Versão anterior" anotacao="anterior" />)
                    )
                  }
                />
              ) : (
              <Lado
                titulo={
                  np ? (
                    <a className="card-existente" href={np.url} target="_blank" rel="noreferrer">
                      <LogoDoTrello tam={15} />
                      <b>{np.claquete}</b>
                      {np.entrada && <small>{diaDe(np.entrada)}</small>}
                    </a>
                  ) : (
                    'No Trello'
                  )
                }
                rotulo="no Trello"
                gente={producao && <Gente redator={producao.redator} />}
                artes={comparacao?.artes.antigas}
                folha={roteiro && <VisorPdf carregar={pdfAntigo} rotulo="Roteiro no Trello" anotacao="no Trello" reserva={producao?.texto ? <div className="comparar-texto">{producao.texto}</div> : undefined} />}
              />
              )}
              <Lado
                titulo={
                  <span className="card-existente novo">
                    <Icone nome="arquivo" tam={15} />
                    <b>{roteiro.meta.claquete}</b>
                    <small>chegou {diaDe(roteiro.criadoEm)}</small>
                  </span>
                }
                rotulo="chegou agora"
                gente={<Gente redator={roteiro.meta.redator} destacar={!!comparacao?.outroRedator} />}
                artes={comparacao?.artes.novas ?? exportar(roteiro).artes.map((a) => ({ texto: a.texto, tipo: 'igual' as const }))}
                folha={
                  daFila && vista === 'texto' && comparacao ? (
                    <FolhaComDiferencas pedacos={comparacao.folhas.nova} rotulo="Roteiro novo" anotacao="novo" lado="direita" />
                  ) : (
                    <FolhaDoRoteiro r={roteiro} pdf={pdfNovo} rotulo="Roteiro novo" anotacao="novo" lado="direita" />
                  )
                }
              />
            </div>

          </>
        )}
      </main>
      {roteiro && (
        <footer className="estatisticas" aria-label="Comparação">
          {comparacao ? (
            <>
              <span><b>{Math.round(comparacao.igual * 100)}%</b> do texto igual</span>
              <span><b>{comparacao.novas}</b> {comparacao.novas === 1 ? 'arte nova' : 'artes novas'}</span>
              <span><b>{comparacao.sairam}</b> {comparacao.sairam === 1 ? 'arte saiu' : 'artes saíram'}</span>
              {comparacao.outroRedator && <span><b>outro</b> redator</span>}
              {comparacao.mesmo && <span className="parece">parece o mesmo</span>}
            </>
          ) : (
            <span>
              {daFila
                ? falhaDaAnterior ? 'não consegui ler a versão anterior' : anterior === undefined ? 'abrindo a versão anterior…' : 'a versão anterior já saiu da fila'
                : producao === undefined ? 'buscando o que já está na produção da arte…' : 'não consegui ler o que está na produção da arte'}
            </span>
          )}
        </footer>
      )}
      {/* #638: o "?" dentro do diálogo, para o Tab e o leitor de tela (o aria-modal esconde o que fica fora) */}
      <Atalhos tela="comparar" />
    </div>
  );
}

/** A folha com o texto de um dos lados e as diferenças marcadas: na anterior, o que saiu; na nova, o que entrou. */
export function FolhaComDiferencas({ pedacos, rotulo, anotacao, lado = 'esquerda' }: { pedacos: PedacoDaFolha[]; rotulo: string; anotacao: string; lado?: 'esquerda' | 'direita' }) {
  return (
    <div className="comparar-folha-texto" aria-label={rotulo}>
      <span className={`anotacao-folha ${lado} ${lado === 'direita' ? 'circulada' : ''}`}>
        {anotacao}
        {lado === 'direita' && (
          <svg viewBox="0 0 64 44" preserveAspectRatio="none" aria-hidden="true">
            <path d="M50 9 C 30 2, 6 9, 6 23 C 6 37, 30 42, 46 38 C 62 33, 62 12, 44 7 C 34 4, 22 5, 15 9" />
          </svg>
        )}
      </span>
      <div className="comparar-texto">
        {pedacos.map((p, i) => (p.marcado ? <mark key={i} className={p.tipo}>{p.tipo === 'saiu' ? <Riscado semente={i}>{p.texto}</Riscado> : p.texto}</mark> : <span key={i}>{p.texto}</span>))}
      </div>
    </div>
  );
}

/** A folha de um roteiro da fila: o Word abre aqui mesmo, como o Word mostra (sem converter no servidor); o resto, no PDF
 *  como vai para o Trello. Sem os dois, o texto. */
function FolhaDoRoteiro({ r, pdf, rotulo, anotacao, lado }: { r: Roteiro; pdf: () => Promise<ArrayBuffer | null>; rotulo: string; anotacao: string; lado?: 'direita' }) {
  const reserva = <div className="comparar-texto">{exportar(r).texto.completo}</div>;
  return ehDocx(r.original?.nome) ? (
    <VisorOriginal id={r.id} nome={r.original?.nome} artes={[]} anotacao={anotacao} lado={lado} circular={!!lado} reserva={reserva} />
  ) : (
    <VisorPdf carregar={pdf} rotulo={rotulo} anotacao={anotacao} lado={lado} circular={!!lado} reserva={reserva} />
  );
}

/** O redator de cada lado; quando é outra pessoa, o novo ganha destaque. */
function Gente({ redator, destacar }: { redator?: string; destacar?: boolean }) {
  return (
    <p className="comparar-gente">
      <span>redator: {redator ? <span className={destacar ? 'trocado' : ''}>{redator}</span> : <span className="suave">—</span>}</span>
    </p>
  );
}

function Lado({ titulo, gente, rotulo, artes, folha }: { titulo: React.ReactNode; gente?: React.ReactNode; rotulo: string; artes?: ArteComparada[]; folha: React.ReactNode }) {
  const mudou = (artes ?? []).map((a, i) => ({ ...a, n: i + 1 })).filter((a) => a.tipo !== 'igual');
  return (
    <section className="comparar-lado" aria-label={rotulo}>
      <div className="comparar-titulo">
        {titulo}
        {gente}
      </div>
      {/* só o que mudou, com o número que a arte tem no roteiro; a lista existe mesmo vazia, para as colunas
          se alinharem por linha e as folhas começarem na mesma altura */}
      {(
        <ol className={`comparar-artes ${mudou.length ? '' : 'vazia'}`}>
          {mudou.map((a) => (
            <li key={a.n} data-n={a.n} className={a.tipo}>
              {a.tipo === 'saiu' ? <Riscado>{a.texto}</Riscado> : a.texto}
            </li>
          ))}
        </ol>
      )}
      {folha}
    </section>
  );
}
