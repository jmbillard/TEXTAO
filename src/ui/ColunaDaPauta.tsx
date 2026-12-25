import { createContext, useContext, useState } from 'react';
import { semAcento } from '../modelo/vocabularios';
import { primeiroNome } from '../dados/cores';
import { lerDemanda } from '../modelo/escala';
import type { DemandaParaDistribuir } from '../modelo/ausencias';
import { ROTULO_DA_ETAPA_NA_PAUTA, type ClaqueteParaEscolher, type DeForaDaPauta } from '../modelo/pauta';
import type { VersoesDaChamada } from '../modelo/versoesDoRoteiro';
import type { ItemArrastado } from './arrastar';
import { NomeDaClaquete, versoesDaClaqueteParaEscolher } from './Apelido';
import { DIAS_DA_SEMANA, RetratoDaPauta, partes } from './pecasDaPauta';
import { BolinhaDeEstado, NadaNaBusca, Vazio } from './pecas';
import { EscolhaNoBalao } from './BalaoDeEscolha';
import { Icone } from './icones';
import { motivoDaClaquete } from '../dados/armazenamento';
import { Vagas } from './vagas';
import { TextoDaBolinha } from './TextoDaBolinha';

/** A busca do Montar a pauta (#171), a lupa das outras telas: as claquetes que batem ficam, as outras esmaecem (a
    grade continua inteira, para arrastar e digitar). Vazia, nada esmaece. */
export const BuscaNoMontar = createContext('');
/** A claquete fica fora da busca de agora? */
export function useForaDaBusca(texto: string) {
  const termo = useContext(BuscaNoMontar);
  return !!termo && !semAcento(texto).includes(termo);
}
/** Por que a pessoa não pode mexer nesta claquete do dia (#212: "é do RJ: só para quem é do SP"), pelo texto, ou
    null. A claquete de outra praça fica na tela só para ler, sem as ações, com o motivo. */
export const TravaDaClaquete = createContext<(texto: string) => string | null>(() => null);
/** O motivo da trava, como a tela o mostra: "É do RJ: só para quem é do SP". */
export const motivoEscrito = (motivo: string) => motivo.charAt(0).toUpperCase() + motivo.slice(1);
/** A marca da claquete de outra praça (#212): o motivo no texto, sem as ações. */
export const SoParaLer = ({ motivo }: { motivo: string }) => <span className="so-para-ler">{motivoEscrito(motivo)}</span>;
/** Quantas claquetes batem com a busca. */
export const batemNaBusca = (termo: string, textos: readonly string[]) => textos.filter((t) => t.trim() && semAcento(t).includes(termo)).length;

/* Montar a pauta, a coluna lateral (#126): as caixas "Para distribuir" e "Sem escala" (a "Ausentes" é a das ausências,
   AusenciasDaPauta.tsx). Cada item arrasta (no mouse, o item inteiro; no dedo, pela alça ⠿) e tem também o seu
   "Mover para…" ou "Escalar na…", a EscolhaNoBalao (#264): é o caminho no celular e pelo teclado. */

/** Um destino do "Mover para…" e do "Escalar na…": o valor ("posicao:id", "turno:id" ou "lista"), o grupo e o nome. */
export interface Destino {
  valor: string;
  grupo: string;
  rotulo: string;
}

/** Os destinos, agrupados (o turno ao lado), na `EscolhaNoBalao` (#264: no lugar da lista do aparelho), que age ao
    escolher. Com o `soIcone`, só o ícone de mover (o Mover para… sobre a claquete). */
export function EscolherDestino({ rotulo = '', soIcone = false, titulo, destinos, escolher, className = '' }: { rotulo?: string; soIcone?: boolean; titulo: string; destinos: readonly Destino[]; escolher: (valor: string) => void; className?: string }) {
  return (
    <EscolhaNoBalao
      className={`coluna-destino ${className}`.trim()}
      valor=""
      fixo
      vazio={rotulo}
      icone={soIcone ? <Icone nome="mover" tam={17} traco={1.8} /> : undefined}
      rotulo={titulo}
      opcoes={destinos.map((d) => ({ id: d.valor, nome: d.rotulo, nota: d.grupo }))}
      escolher={escolher}
      largura={300}
    />
  );
}

/** O arrastar da tela (useArrastar): quem está sendo arrastado, o lugar em que está e o começo do arrastar. */
export interface Arraste {
  iniciar: (item: ItemArrastado) => (e: React.PointerEvent<HTMLElement>) => void;
  arrastado: ItemArrastado | null;
  sobre: string;
}

/** A alça da ordem (#520): o botão do topo das colunas do quadro das Produções, que arrasta (o `useOrdemPelaAlca`) e
    muda um lugar pelas setas, com o foco à vista. */
export interface AlcaDaOrdem {
  id: string;
  nome: string;
  posicao: number;
  de: number;
  pegar: (e: React.PointerEvent<HTMLElement>) => void;
  tecla: (e: React.KeyboardEvent<HTMLElement>) => void;
}

/** A alça de arrastar, uma só no app: no dedo, é por ela que se arrasta (não rola a página). Com `ordem` (#520), é o
    botão da alça da ordem, no topo das colunas do quadro das Produções. */
export function Alca({ ordem }: { ordem?: AlcaDaOrdem } = {}) {
  if (!ordem)
    return (
      <span className="arrasto-alca" aria-hidden="true">
        ⠿
      </span>
    );
  return (
    <button type="button" className="arrasto-alca alca-da-ordem" data-alca={ordem.id} title={`Arrastar ${ordem.nome} para mudar a ordem (ou as setas)`} aria-label={`Mudar a ordem de ${ordem.nome} (posição ${ordem.posicao} de ${ordem.de}; as setas mudam um lugar)`} onPointerDown={ordem.pegar} onKeyDown={ordem.tecla}>
      ⠿
    </button>
  );
}

interface PropsDoParaDistribuir {
  dia: string;
  itens: readonly DemandaParaDistribuir[];
  tirar: (id: string) => void;
  destinos: readonly Destino[];
  mover: (id: string, destino: string) => void;
  arraste: Arraste;
  /** o Distribuir (#151): põe a lista nos editores escalados; `porQueNao` desliga o botão e diz o motivo */
  distribuir: () => void;
  porQueNao: string;
}

/**
 * "Para distribuir": as claquetes escolhidas das Produções (#199: não se escreve nem se cola uma linha livre), à espera
 * de ir para um editor, arrastando, pelo "Mover para…" ou pelo Distribuir.
 */
export function ParaDistribuir({ dia, itens, tirar, destinos, mover, arraste: { iniciar, arrastado, sobre }, distribuir, porQueNao }: PropsDoParaDistribuir) {
  const termo = useContext(BuscaNoMontar);
  const trava = useContext(TravaDaClaquete);
  const versoesDoTexto = useContext(VersoesNoMontar);
  const recebe = arrastado?.tipo === 'demanda' || arrastado?.tipo === 'producao';
  return (
    <section className={`coluna-caixa coluna-distribuir${sobre === 'lista' ? ' sobre' : ''}${recebe ? ' recebe' : ''}`} aria-label="Para distribuir" data-solta="lista">
      <h2 className="coluna-rotulo">
        Para distribuir <span className="coluna-n"><TextoDaBolinha texto={itens.length} /></span>
      </h2>
      {!itens.length && <p className="coluna-dica">escolha as claquetes nas Produções (o + ou arrastando) e depois leve cada uma para um editor</p>}
      {itens.length > 0 && (
        <div className="coluna-distribuir-acao">
          <button type="button" className="botao" disabled={!!porQueNao} title={porQueNao || undefined} onClick={distribuir}>
            Distribuir
          </button>
          <span className="coluna-dica">{porQueNao || 'pela continuidade, pela carga e pelo sorteio; você confere e arrasta'}</span>
        </div>
      )}
      {/* a claquete que chega ao "para distribuir" abre a vaga e a que sai (distribuída, arrastada) fecha (#261); a
          lista fica montada vazia (some pelo CSS), para a última fechar a dela */}
      <ul className="coluna-itens">
        <Vagas como="li" itens={itens} chave={(d) => d.id}>
          {(d) => {
            const l = lerDemanda(d.texto, dia);
            const versoes = versoesDoTexto(d.texto);
            const fora = !!termo && !semAcento(d.texto).includes(termo);
            // a claquete de outra praça (#212) fica só para ler: sem arrastar, sem o Mover para… e sem o tirar
            const travada = trava(d.texto);
            return (
              <div className={`coluna-claquete${arrastado?.tipo === 'lista' && arrastado.id === d.id ? ' indo' : ''}${fora ? ' fora-da-busca' : ''}${travada ? ' travada' : ''}`} data-id={d.id} onPointerDown={travada ? undefined : iniciar({ tipo: 'lista', id: d.id })}>
                {!travada && <Alca />}
                {/* o Mover para… discreto, só o ícone, à direita, no meio da claquete (#163): o mesmo das demandas da grade */}
                {!travada && <EscolherDestino className="mover-menu" soIcone titulo={`Mover ${d.texto} para…`} destinos={destinos} escolher={(v) => mover(d.id, v)} />}
                <span className="coluna-claquete-corpo">
                  <span className="mono">{l.tipo === 'claquete' || versoes.lista.length ? <NomeDaClaquete naPauta nome={d.texto} versoes={versoes} /> : d.texto}</span>
                  <span className="coluna-leitura">
                    {l.tipo === 'claquete' && (l.data ? `${l.atracao} · ${DIAS_DA_SEMANA[partes(l.data).semana]} ${partes(l.data).dia}/${partes(l.data).mes + 1}` : <span className="montar-alerta">sem data</span>)}
                    {d.deQuem && <span className="coluna-de"> era de {primeiroNome(d.deQuem)}</span>}
                  </span>
                  {travada ? (
                    <SoParaLer motivo={travada} />
                  ) : (
                    <span className="coluna-acoes">
                      <button type="button" className="botao-texto" onClick={() => tirar(d.id)}>
                        {d.deQuem ? 'já distribuí' : 'tirar'}
                      </button>
                    </span>
                  )}
                </span>
              </div>
            );
          }}
        </Vagas>
      </ul>
    </section>
  );
}

interface PropsDoSemEscala {
  /** null enquanto não se sabe quem está fora no dia: até lá, ninguém aparece como sem escala */
  pessoas: readonly string[] | null;
  destinos: readonly Destino[];
  /** escalar pelo "Escalar na…" ou pelo arraste; sem ele (#373: sem a Escala da edição), a caixa só mostra quem é */
  escalar?: (editor: string, destino: string) => void;
  arraste: Arraste;
}

/** "Sem escala": quem não está escalado no dia (nem fora); arrasta para uma posição ou "Escalar na…". */
export function SemEscala({ pessoas, destinos, escalar, arraste: { iniciar, arrastado } }: PropsDoSemEscala) {
  return (
    <section className="coluna-caixa coluna-sem-escala" aria-label="Sem escala">
      <h2 className="coluna-rotulo">
        Sem escala {pessoas && <span className="coluna-n"><TextoDaBolinha texto={pessoas.length} /></span>}
      </h2>
      {!pessoas ? (
        <p className="coluna-ninguem">lendo quem está ausente…</p>
      ) : (
        <ul className="coluna-itens">
          {/* quem é escalado sai fechando a vaga; quem volta abre (#261) */}
          <Vagas como="li" itens={pessoas} chave={(nome) => nome} vazio={<Vazio className="coluna-ninguem">todos escalados</Vazio>}>
            {(nome) => (
            <div className={`coluna-pessoa${arrastado?.tipo === 'pessoa' && arrastado.id === nome ? ' indo' : ''}`} onPointerDown={escalar ? iniciar({ tipo: 'pessoa', id: nome }) : undefined}>
              {escalar && <Alca />}
              <RetratoDaPauta nome={nome} />
              <strong>{nome}</strong>
              {escalar && <EscolherDestino rotulo="Escalar na…" titulo={`Escalar ${nome} na…`} destinos={destinos} escolher={(v) => escalar(nome, v)} />}
            </div>
            )}
          </Vagas>
        </ul>
      )}
    </section>
  );
}

/** As versões do que está escrito no Montar: as da linha dela na Pauta depois de publicada (MontarPauta.tsx). */
export const VersoesNoMontar = createContext<(texto: string) => VersoesDaChamada>(() => ({ lista: [], de: null }));

/* ---------- as claquetes das Produções e o "de fora" (#199, ADR 0008) ---------- */

/** Quantas claquetes a lista mostra antes do "mostrar todas" (com a busca, todas as que batem). */
const NA_LISTA = 8;

interface PropsDasClaquetes {
  /** null enquanto lê */
  claquetes: readonly ClaqueteParaEscolher[] | null;
  erro: string;
  /** põe em "Para distribuir" (o "+"); sem ele, sem o "+" (o "para escalar" da Pauta, #424, não tem a lista) */
  escolher?: (c: ClaqueteParaEscolher) => void;
  /** o título da caixa (o padrão, "Das Produções"; na Pauta, "Para escalar", #424) e o que diz vazia */
  rotulo?: string;
  vazio?: string;
  className?: string;
  /** o "Pôr em…": uma posição do dia ou "lista" */
  destinos: readonly Destino[];
  porEm: (c: ClaqueteParaEscolher, destino: string) => void;
  arraste: Arraste;
}

/**
 * As claquetes das Produções (#199): as que a coordenação pode pôr no dia, das Produções que entraram perto dele (do
 * Teable e do Trello), da que entrou por último para a mais velha. Cada uma arrasta para um editor ou para "Para
 * distribuir", tem o "+" (vai para "Para distribuir") e o "Pôr em…" (o caminho no celular e pelo teclado). A lupa da
 * tela filtra a lista: aqui o que não bate sai (é uma lista para achar), em vez de esmaecer.
 */
export function ClaquetesDasProducoes({ claquetes, erro, escolher, destinos, porEm, arraste: { iniciar, arrastado }, rotulo = 'Das Produções', vazio = 'nenhuma Produção perto do dia', className = '' }: PropsDasClaquetes) {
  const termo = useContext(BuscaNoMontar);
  const [todas, setTodas] = useState(false);
  const batem = (claquetes ?? []).filter((c) => !termo || semAcento(`${c.claquete} ${c.pracas.join(' ')}`).includes(termo));
  const vistas = termo || todas ? batem : batem.slice(0, NA_LISTA);
  return (
    <section className={`coluna-caixa coluna-producoes ${className}`.trim()} aria-label={rotulo === 'Das Produções' ? 'Claquetes das Produções' : rotulo}>
      <h2 className="coluna-rotulo">
        {rotulo} {claquetes && <span className="coluna-n"><TextoDaBolinha texto={claquetes.length} /></span>}
      </h2>
      {erro ? (
        <p className="aus-erro" role="alert">
          {erro}
        </p>
      ) : !claquetes ? (
        <p className="coluna-ninguem">lendo as Produções…</p>
      ) : !claquetes.length ? (
        <Vazio className="coluna-ninguem">{vazio}</Vazio>
      ) : !batem.length ? (
        <NadaNaBusca termo={termo} onde="nas Produções" className="coluna-ninguem" />
      ) : (
        <>
          <ul className="coluna-itens">
            <Vagas como="li" itens={vistas} chave={(c) => c.chave}>
              {(c) => {
                // a claquete de outra praça (#212) aparece só para ler: sem arrastar, sem o "Pôr em…" e sem o "+"
                const travada = motivoDaClaquete(c.pracas);
                return (
                <div className={`coluna-claquete coluna-producao${escolher ? '' : ' sem-mais'}${arrastado?.tipo === 'producao' && arrastado.id === c.chave ? ' indo' : ''}${travada ? ' travada' : ''}`} data-chave={c.chave} onPointerDown={travada ? undefined : iniciar({ tipo: 'producao', id: c.chave })}>
                  {!travada && <Alca />}
                  {!travada && <EscolherDestino className="mover-menu" soIcone titulo={`Pôr ${c.claquete} em…`} destinos={destinos} escolher={(v) => porEm(c, v)} />}
                  <span className="coluna-claquete-corpo">
                    <span className="mono">
                      <NomeDaClaquete naPauta daProducao nome={c.claquete} versoes={versoesDaClaqueteParaEscolher(c)} />
                    </span>
                    <span className="coluna-leitura coluna-etapa">
                      <BolinhaDeEstado estado={c.etapa} />
                      {ROTULO_DA_ETAPA_NA_PAUTA[c.etapa]}
                      {c.pracas.length > 0 && <> · {c.pracas.join(', ')}</>}
                      {c.noTrello && <> · no Trello</>}
                    </span>
                    {travada && <SoParaLer motivo={travada} />}
                  </span>
                  {!travada && escolher && (
                    <button type="button" className="botao-icone pequeno coluna-mais" aria-label={`Pôr ${c.claquete} em Para distribuir`} title="Pôr em Para distribuir" onClick={() => escolher(c)}>
                      +
                    </button>
                  )}
                </div>
                );
              }}
            </Vagas>
          </ul>
          {!termo && batem.length > NA_LISTA && (
            <button type="button" className="botao-texto coluna-todas" aria-expanded={todas} onClick={() => setTodas((x) => !x)}>
              {todas ? 'mostrar menos' : `mostrar todas (${batem.length})`}
            </button>
          )}
        </>
      )}
    </section>
  );
}

/**
 * "N de fora" (#199), só para a coordenação: o que o Teable tem no dia e não aparece na Pauta (as tarefas e as claquetes
 * sem Produção, com as infos delas), para conferir. Nada disso é apagado ao publicar. A lista abre e fecha.
 */
export function DeForaDoDia({ deFora, erro }: { deFora: readonly DeForaDaPauta[] | null | undefined; erro: string }) {
  const versoesDoTexto = useContext(VersoesNoMontar);
  const [aberta, setAberta] = useState(false);
  const n = deFora?.length ?? 0;
  return (
    <section className="coluna-caixa coluna-de-fora" aria-label="De fora da Pauta">
      <h2 className="coluna-rotulo">
        {deFora ? (
          <>
            <span className="coluna-n"><TextoDaBolinha texto={n} /></span> de fora
          </>
        ) : (
          'De fora'
        )}
      </h2>
      {erro ? (
        <p className="coluna-dica">não li o Teable deste dia: {erro}</p>
      ) : deFora === undefined ? (
        <p className="coluna-ninguem">lendo o Teable…</p>
      ) : !n ? (
        <Vazio className="coluna-ninguem">nada de fora</Vazio>
      ) : (
        <>
          <p className="coluna-dica">no Teable, fora da Pauta: tarefas e claquetes sem Produção. Publicar não apaga nada disso.</p>
          <button type="button" className="botao-texto coluna-ver" aria-expanded={aberta} onClick={() => setAberta((x) => !x)}>
            {aberta ? 'esconder a lista' : 'ver a lista'}
          </button>
          <div className={`de-fora-lista${aberta ? ' aberta' : ''}`} aria-hidden={!aberta}>
            <ul className="coluna-itens">
              {(deFora ?? []).map((d) => (
                <li key={d.id} className={`de-fora-item t-${d.tipo}`}>
                  <span className="mono">{d.tipo === 'claquete' ? <NomeDaClaquete naPauta nome={d.texto} versoes={versoesDoTexto(d.texto)} /> : d.texto}</span>
                  <span className="coluna-leitura">
                    <span className="etiqueta">{d.tipo === 'tarefa' ? 'tarefa' : 'sem Produção'}</span>
                    {d.editor ? ` ${primeiroNome(d.editor)}` : ' sem editor'}
                  </span>
                  {d.infos.map((info, i) => (
                    <span key={i} className="de-fora-info">
                      {info}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}
