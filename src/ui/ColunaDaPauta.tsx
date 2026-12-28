import { createContext, useContext, useState, type ReactNode } from 'react';
import { semAcento } from '../modelo/vocabularios';
import { useApelidos } from '../dados/apelidos';
import { primeiroNome } from '../dados/cores';
import { lerDemanda } from '../modelo/escala';
import type { DemandaParaDistribuir } from '../modelo/ausencias';
import { ROTULO_DA_ETAPA_NA_PAUTA, type ClaqueteParaEscolher, type DeForaDaPauta } from '../modelo/pauta';
import type { VersoesDaChamada } from '../modelo/versoesDoRoteiro';
import type { ItemArrastado } from './arrastar';
import { claqueteParaBuscar, NomeDaClaquete, versoesDaClaqueteParaEscolher } from './Apelido';
import { BolinhaDeEstado, NadaNaBusca, Vazio } from './pecas';
import { ContaDaColuna } from './pecasDaPauta';
import { EscolhaNoBalao } from './BalaoDeEscolha';
import { Icone } from './icones';
import { PessoaNoCard } from './pecasDoCard';
import { motivoDaClaquete, temConector, type DaProducao } from '../dados/armazenamento';
import { nomeCurto } from '../modelo/cardResumido';
import { Vagas } from './vagas';

/** A busca do Montar a pauta (#171), a lupa das outras telas: as claquetes que batem ficam, as outras esmaecem (a
    grade continua inteira, para arrastar e digitar). Vazia, nada esmaece. */
export const BuscaNoMontar = createContext('');
/** Por que a pessoa não pode mexer nesta claquete do dia (#212: "é do Rio: só para quem é de SP"), pelo texto, ou
    null. A claquete de outra praça fica na tela só para ler, sem as ações, com o motivo. */
export const TravaDaClaquete = createContext<(texto: string) => string | null>(() => null);
/** O motivo da trava, como a tela o mostra: "É do Rio: só para quem é de SP". */
export const motivoEscrito = (motivo: string) => motivo.charAt(0).toUpperCase() + motivo.slice(1);
/** A marca da claquete de outra praça (#212): o motivo no texto, sem as ações. */
export const SoParaLer = ({ motivo }: { motivo: string }) => <span className="so-para-ler">{motivoEscrito(motivo)}</span>;
/** O texto do dia bate com a busca, pelo que está escrito ou pelo nome como a tela o mostra? */
export const bateNaBusca = (termo: string, texto: string, versoes: VersoesDaChamada) => !!texto.trim() && claqueteParaBuscar(texto, versoes).includes(termo);

/* Montar a pauta, a coluna lateral (#126): os grupos "Para distribuir", "Em produção", "Sem escala" e "De fora" (o
   "Ausentes" é o das ausências, AusenciasDaPauta.tsx). Cada item arrasta (no mouse, o item inteiro; no dedo, pela alça ⠿) e tem também o seu
   "Mover para…" ou "Escalar na…", a EscolhaNoBalao (#264): é o caminho no celular e pelo teclado. */

/** Um destino do "Mover para…" e do "Escalar na…": o valor ("posicao:id", "turno:id" ou "lista"), o grupo e o nome. */
export interface Destino {
  valor: string;
  grupo: string;
  rotulo: string;
}

/** As caixas de onde o balão dos destinos não sai: o grupo da coluna e o turno. */
const CAIXA_DO_DESTINO = '.coluna-caixa, .montar-turno';

/** O "Mover para…", o "Pôr em…" e o "Escalar na…": o ícone de mover e, na `EscolhaNoBalao` (#264: no lugar da lista do
    aparelho), os destinos, cada um com o editor e, à direita, o turno. Age ao escolher.
    @param nota ao lado do título do balão: o dia da claquete */
export function EscolherDestino({ titulo, nota, destinos, escolher, className = 'mover-menu' }: { titulo: string; nota?: string; destinos: readonly Destino[]; escolher: (valor: string) => void; className?: string }) {
  return (
    <EscolhaNoBalao
      className={`coluna-destino ${className}`}
      valor=""
      fixo
      icone={<Icone nome="mover" tam={17} traco={1.8} />}
      rotulo={titulo}
      subtitulo={nota}
      opcoes={destinos.map((d) => ({ id: d.valor, nome: d.rotulo, nota: d.grupo }))}
      escolher={escolher}
      largura={300}
      margem={CAIXA_DO_DESTINO}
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

/** Um grupo da coluna do Montar a pauta: a caixa, o rótulo com a conta e, na ponta da linha dele, a ação do grupo.
    @param rotulo o nome para o leitor de tela, quando não é o título
    @param n a conta; null enquanto lê */
export function GrupoDaColuna({ titulo, rotulo = titulo, n, acao, dica, recebe, solta, className = '', children }: { titulo: string; rotulo?: string; n: number | null; acao?: ReactNode; dica?: string; recebe?: 'indo' | 'sobre'; solta?: string; className?: string; children?: ReactNode }) {
  return (
    <section className={`coluna-caixa ${className}`.trim()} aria-label={rotulo} data-solta={solta} data-recebe={recebe}>
      <header className="coluna-cabeca" title={dica}>
        <h2 className="coluna-rotulo">
          {titulo}{' '}
          {n !== null && <ContaDaColuna n={n} />}
        </h2>
        {acao}
      </header>
      {children}
    </section>
  );
}

interface PropsDaClaquete {
  item: ItemArrastado;
  nome: string;
  versoes: VersoesDaChamada;
  /** o que a Produção diz dela, embaixo do nome */
  producao?: DaProducao;
  deQuem?: string;
  semData?: boolean;
  /** o motivo de só poder ler (#212: a de outra praça): sem arrastar e sem as ações */
  travada: string | null;
  fora?: boolean;
  arraste: Arraste;
  destinos: readonly Destino[];
  titulo: string;
  levar: (destino: string) => void;
  /** o "+" ou o "×", na ponta */
  acao?: ReactNode;
}

/** Uma claquete da coluna: o nome com o código das versões e, embaixo, a etapa com a bolinha e as praças.
    Arrasta e tem o "Mover para…" e a ação da ponta no mesmo lugar nas duas listas. */
function ClaqueteDaColuna({ item, nome, versoes, producao, deQuem, semData = false, travada, fora = false, arraste: { iniciar, arrastado }, destinos, titulo, levar, acao }: PropsDaClaquete) {
  const indo = arrastado?.tipo === item.tipo && arrastado.id === item.id;
  const leitura = [producao && ROTULO_DA_ETAPA_NA_PAUTA[producao.etapa], producao?.pracas.join(', '), deQuem && `era de ${primeiroNome(deQuem)}`].filter(Boolean).join(' · ');
  return (
    <div className={`coluna-claquete coluna-producao${acao ? '' : ' sem-mais'}${indo ? ' indo' : ''}${fora ? ' fora-da-busca' : ''}${travada ? ' travada' : ''}`} data-id={item.id} onPointerDown={travada ? undefined : iniciar(item)}>
      {!travada && <Alca />}
      {!travada && <EscolherDestino titulo={titulo} destinos={destinos} escolher={levar} />}
      <span className="coluna-claquete-corpo">
        <span className="mono">
          <NomeDaClaquete naPauta daProducao={item.tipo === 'producao'} nome={nome} versoes={versoes} />
        </span>
        {(leitura || semData) && (
          <span className="coluna-leitura coluna-etapa">
            {producao && <BolinhaDeEstado estado={producao.etapa} />}
            {leitura && <span>{leitura}</span>}
            {semData && <span className="montar-alerta">sem data</span>}
          </span>
        )}
        {travada && <SoParaLer motivo={travada} />}
      </span>
      {!travada && acao}
    </div>
  );
}

interface PropsDoParaDistribuir {
  dia: string;
  itens: readonly DemandaParaDistribuir[];
  /** o que a Produção diz de cada item, pelo id */
  producoes: Readonly<Record<string, DaProducao>>;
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
export function ParaDistribuir({ dia, itens, producoes, tirar, destinos, mover, arraste, distribuir, porQueNao }: PropsDoParaDistribuir) {
  const termo = useContext(BuscaNoMontar);
  const trava = useContext(TravaDaClaquete);
  const versoesDoTexto = useContext(VersoesNoMontar);
  const { arrastado, sobre } = arraste;
  return (
    <GrupoDaColuna
      titulo="Para distribuir"
      n={itens.length}
      className="coluna-distribuir"
      solta="lista"
      recebe={sobre === 'lista' ? 'sobre' : arrastado?.tipo === 'demanda' || arrastado?.tipo === 'producao' ? 'indo' : undefined}
      acao={
        <button type="button" className="botao" disabled={!itens.length || !!porQueNao} title={itens.length ? porQueNao || 'Põe cada claquete num editor, pela continuidade, pela carga e pelo sorteio' : 'Nenhuma claquete para distribuir'} onClick={distribuir}>
          Distribuir
        </button>
      }
    >
      {/* no dedo não há dica: o porquê do botão desligado fica à vista */}
      {itens.length > 0 && porQueNao && <p className="coluna-ninguem coluna-porque">{porQueNao}</p>}
      {/* a claquete que chega ao "para distribuir" abre a vaga e a que sai (distribuída, arrastada) fecha (#261); a
          lista fica montada vazia (some pelo CSS), para a última fechar a dela */}
      <ul className="coluna-itens">
        <Vagas como="li" itens={itens} chave={(d) => d.id}>
          {(d) => {
            const l = lerDemanda(d.texto, dia);
            const dica = d.deQuem ? 'Já distribuí' : 'Tirar de Para distribuir';
            return (
              <ClaqueteDaColuna
                item={{ tipo: 'lista', id: d.id }}
                nome={d.texto}
                versoes={versoesDoTexto(d.texto)}
                producao={producoes[d.id]}
                deQuem={d.deQuem}
                semData={l.tipo === 'claquete' && !l.data}
                travada={trava(d.texto)}
                fora={!!termo && !bateNaBusca(termo, d.texto, versoesDoTexto(d.texto))}
                arraste={arraste}
                destinos={destinos}
                titulo={`Mover ${d.texto} para…`}
                levar={(v) => mover(d.id, v)}
                acao={
                  <button type="button" className="botao-icone pequeno coluna-mais" title={dica} aria-label={d.deQuem ? `Já distribuí ${d.texto}` : `Tirar ${d.texto} de Para distribuir`} onClick={() => tirar(d.id)}>
                    <Icone nome="fechar" tam={13} />
                  </button>
                }
              />
            );
          }}
        </Vagas>
      </ul>
    </GrupoDaColuna>
  );
}

interface PropsDoSemEscala {
  /** null enquanto não se sabe quem está fora no dia: até lá, ninguém aparece como sem escala */
  pessoas: readonly string[] | null;
  xaras: ReadonlySet<string>;
  destinos: readonly Destino[];
  /** escalar pelo "Escalar na…" ou pelo arraste; sem ele (#373: sem a Escala da edição), a caixa só mostra quem é */
  escalar?: (editor: string, destino: string) => void;
  arraste: Arraste;
}

/** "Sem escala": quem não está escalado no dia (nem fora); arrasta para uma posição ou "Escalar na…". */
export function SemEscala({ pessoas, xaras, destinos, escalar, arraste: { iniciar, arrastado } }: PropsDoSemEscala) {
  return (
    <GrupoDaColuna titulo="Sem escala" n={pessoas?.length ?? null} className="coluna-sem-escala">
      {!pessoas && <p className="coluna-ninguem">lendo quem está ausente…</p>}
      <ul className="coluna-itens">
        {/* quem é escalado sai fechando a vaga; quem volta abre (#261) */}
        <Vagas como="li" itens={pessoas ?? []} chave={(nome) => nome}>
          {(nome) => (
            <div className={`coluna-pessoa${escalar ? ' com-destino' : ' parada'}${arrastado?.tipo === 'pessoa' && arrastado.id === nome ? ' indo' : ''}`} data-pessoa={nome} data-arrasta onPointerDown={escalar ? iniciar({ tipo: 'pessoa', id: nome }) : undefined}>
              {escalar && <Alca />}
              <PessoaNoCard p={{ nome, email: '', papel: 'Editor · sem escala no dia' }} neutra xara={xaras.has(nomeCurto(nome))} />
              {escalar && <EscolherDestino titulo={`Escalar ${nome} na…`} destinos={destinos} escolher={(v) => escalar(nome, v)} />}
            </div>
          )}
        </Vagas>
      </ul>
    </GrupoDaColuna>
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
  /** o título da caixa (o padrão, "Em produção"; na Pauta, "Para escalar", #424) e o que diz vazia */
  rotulo?: string;
  vazio?: string;
  className?: string;
  /** o "Pôr em…": uma posição do dia ou "lista" */
  destinos: readonly Destino[];
  porEm: (c: ClaqueteParaEscolher, destino: string) => void;
  arraste: Arraste;
}

/**
 * As claquetes das Produções (#199): as que quem monta a pauta pode pôr no dia, das Produções que entraram perto dele (do
 * Teable e do Trello), da que entrou por último para a mais velha. Cada uma arrasta para um editor ou para "Para
 * distribuir", tem o "+" (vai para "Para distribuir") e o "Pôr em…" (o caminho no celular e pelo teclado). A lupa da
 * tela filtra a lista: aqui o que não bate sai (é uma lista para achar), em vez de esmaecer.
 */
export function ClaquetesDasProducoes({ claquetes, erro, escolher, destinos, porEm, arraste, rotulo = 'Em produção', vazio, className = '' }: PropsDasClaquetes) {
  // o apelido e as versões à mão mudam o nome sem a lista mudar
  useApelidos();
  const termo = useContext(BuscaNoMontar);
  const [todas, setTodas] = useState(false);
  const batem = (claquetes ?? []).filter((c) => !termo || claqueteParaBuscar(c.claquete, versoesDaClaqueteParaEscolher(c), true).includes(termo) || semAcento(c.pracas.join(' ')).includes(termo));
  const vistas = termo || todas ? batem : batem.slice(0, NA_LISTA);
  return (
    <GrupoDaColuna titulo={rotulo} n={claquetes?.length ?? null} dica={escolher && 'As claquetes das Produções que entraram perto do dia'} className={`coluna-producoes ${className}`.trim()}>
      {erro && (
        <p className="aus-erro" role="alert">
          {erro}
        </p>
      )}
      {!claquetes && !erro && <p className="coluna-ninguem">lendo as Produções…</p>}
      {vazio && claquetes?.length === 0 && <Vazio className="coluna-ninguem">{vazio}</Vazio>}
      {!!claquetes?.length && !batem.length && <NadaNaBusca termo={termo} className="coluna-ninguem" />}
      <ul className="coluna-itens">
        <Vagas como="li" itens={vistas} chave={(c) => c.chave}>
          {(c) => (
            <ClaqueteDaColuna
              item={{ tipo: 'producao', id: c.chave }}
              nome={c.claquete}
              versoes={versoesDaClaqueteParaEscolher(c)}
              producao={c}
              travada={motivoDaClaquete(c.pracas)}
              arraste={arraste}
              destinos={destinos}
              titulo={`Pôr ${c.claquete} em…`}
              levar={(v) => porEm(c, v)}
              acao={
                escolher && (
                  <button type="button" className="botao-icone pequeno coluna-mais" aria-label={`Pôr ${c.claquete} em Para distribuir`} title="Pôr em Para distribuir" onClick={() => escolher(c)}>
                    +
                  </button>
                )
              }
            />
          )}
        </Vagas>
      </ul>
      {!termo && batem.length > NA_LISTA && (
        <button type="button" className="botao-texto coluna-todas" aria-expanded={todas} onClick={() => setTodas((x) => !x)}>
          {todas ? 'mostrar menos' : `mostrar todas (${batem.length})`}
        </button>
      )}
    </GrupoDaColuna>
  );
}

/**
 * "De fora" (#199), só para quem monta a pauta: o que o Teable tem no dia e não aparece na Pauta (as tarefas e as
 * claquetes sem Produção, com as infos delas), para conferir. Nada disso é apagado ao publicar. A lista abre e fecha.
 */
export function DeForaDoDia({ deFora, erro }: { deFora: readonly DeForaDaPauta[] | null | undefined; erro: string }) {
  const versoesDoTexto = useContext(VersoesNoMontar);
  const [aberta, setAberta] = useState(false);
  const itens = deFora ?? [];
  // sem o Teable (a demonstração), nenhum texto o cita
  const teable = temConector('teable');
  return (
    <GrupoDaColuna
      titulo="De fora"
      rotulo="De fora da Pauta"
      n={deFora ? itens.length : null}
      className="coluna-de-fora"
      dica={`${teable ? 'No Teable neste dia' : 'Neste dia'}, fora da Pauta: as tarefas e as claquetes sem Produção. Publicar não apaga nada disso`}
      acao={
        itens.length > 0 && (
          <button type="button" className="botao-texto" aria-expanded={aberta} onClick={() => setAberta((x) => !x)}>
            {aberta ? 'esconder' : 'ver'}
          </button>
        )
      }
    >
      {erro && <p className="aus-erro">Não li {teable ? 'o Teable deste dia' : 'este dia'}: {erro}</p>}
      {deFora === undefined && !erro && <p className="coluna-ninguem">lendo {teable ? 'o Teable' : 'o dia'}…</p>}
      <ul className="coluna-itens">
        <Vagas como="li" itens={aberta ? itens : []} chave={(d) => d.id}>
          {(d) => (
            <div className="coluna-claquete parada">
              <span className="coluna-claquete-corpo">
                <span className="mono">{d.tipo === 'claquete' ? <NomeDaClaquete naPauta nome={d.texto} versoes={versoesDoTexto(d.texto)} /> : d.texto}</span>
                <span className="coluna-leitura">{[d.tipo === 'tarefa' ? 'tarefa' : 'sem Produção', d.editor ? '' : 'sem editor', ...d.infos].filter(Boolean).join(' · ')}</span>
              </span>
              {d.editor && <PessoaNoCard p={{ nome: d.editor, email: '', papel: teable ? 'Editor · no Teable' : 'Editor' }} neutra />}
            </div>
          )}
        </Vagas>
      </ul>
    </GrupoDaColuna>
  );
}
