/* A Dock (#521, #612): a barra de controles à esquerda de uma tela, a mesma nas Produções e no editor de roteiro. A
   casca é daqui: as três formas, o recolher e o abrir, a escolha lembrada no aparelho e os fios entre as seções; quem
   usa passa as seções (as Produções, Layout e Filtros; o editor, Workspace, Layout, Folha, as ações, Listas e Mostrar).
   - aberta: os nomes, cada seção com o rótulo dela; o recolher no fim da linha do primeiro rótulo, com a dica em cima;
   - recolhida: só os ícones, um fio entre as seções (o curto entre as que andam juntas) e o abrir no alto;
   - faixa: no celular em pé, presa no topo, só com os ícones.
   Sem espaço para ela aberta (o `cabe`), o abrir põe a Dock por cima do que está ao lado, e o Esc, o clique fora ou o
   recolher a fecham. Abrir e fechar anima a largura; com o movimento reduzido, troca direto. */
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEventHandler, type ReactNode, type RefObject } from 'react';
import { Icone, type NomeIcone } from './icones';
import { SeletorComIcones, type OpcaoDoSeletor } from './IconeDoSeletor';
import { PilulaDeFiltro } from './pecas';
import { useFecharPorCima } from './porCima';
import { useMedia } from './useMedia';
import './dock.css';

export type FormaDaDock = 'aberta' | 'recolhida' | 'faixa';

/** A largura da Dock aberta e da recolhida: a casca (dock.css, pelas variáveis) e a grade do editor medem por elas. */
export const LARGURA_DA_DOCK = { aberta: 248, recolhida: 52 } as const;
const LARGURAS = { '--dock-aberta': `${LARGURA_DA_DOCK.aberta}px`, '--dock-recolhida': `${LARGURA_DA_DOCK.recolhida}px` } as CSSProperties;

export interface SecaoDaDock {
  id: string;
  /** na aberta, o nome em cima da seção; sem ele, a seção vem sem título (só repetiria o nome do botão) */
  rotulo?: string;
  conteudo: ReactNode;
  /** na recolhida e na faixa, o fio antes dela é o curto (a seção anda junto com a de cima) */
  junto?: boolean;
  /** na aberta, ela continua a seção de cima, com o rótulo menor e sem a linha (as Praças, nos Filtros); na recolhida e
      na faixa, vem com o fio curto */
  sub?: boolean;
}

export interface OpcoesDaDock {
  /** onde fica a escolha (aberta ou recolhida) neste aparelho */
  chave: string;
  /** no celular em pé: a faixa */
  faixa: boolean;
  /** a consulta em que ela começa recolhida, sem escolha lembrada (sem ela, começa aberta) */
  comecaRecolhida?: string;
  /** a consulta em que ela fica sempre recolhida, sem abrir e sem ler nem gravar a escolha (o celular deitado) */
  sempreRecolhida?: string;
  /** cabe aberta ao lado do resto; sem espaço, o abrir põe a Dock por cima (sem cabe, a aberta lembrada fica recolhida) */
  cabe?: boolean;
  /** a forma fixa, fora da escolha lembrada e do aparelho (a Vitrine mostra as três lado a lado) */
  comeca?: FormaDaDock;
}

export interface EstadoDaDock {
  forma: FormaDaDock;
  /** aberta por cima do resto, sem espaço ao lado */
  sobreposta: boolean;
  /** a seta do abrir (na recolhida, com o `sempreRecolhida`, ela não aparece) */
  podeAbrir: boolean;
  /** o abrir pode cobrir o que está ao lado */
  cabe: boolean;
  abrir: () => void;
  recolher: () => void;
  /** fecha a aberta por cima, sem mudar o que ficou lembrado */
  fecharPorCima: () => void;
}

const casa = (consulta?: string) => !!consulta && typeof matchMedia === 'function' && matchMedia(consulta).matches;
function abertaGuardada({ chave, comecaRecolhida, sempreRecolhida }: OpcoesDaDock) {
  if (casa(sempreRecolhida)) return false;
  try {
    const lembrada = localStorage.getItem(chave);
    if (lembrada) return lembrada === 'aberta';
  } catch {
    // sem o armazenamento: o começo de sempre
  }
  return !casa(comecaRecolhida);
}
function lembrar(chave: string, aberta: boolean) {
  try {
    localStorage.setItem(chave, aberta ? 'aberta' : 'recolhida');
  } catch {
    // sem o armazenamento, vale só nesta visita
  }
}

/** A forma da Dock e o abrir e recolher: aberta ou recolhida lembrada no aparelho (só uma comodidade de quem vê). */
export function useDock(opcoes: OpcoesDaDock): EstadoDaDock {
  const { chave, faixa, sempreRecolhida, comeca, cabe = true } = opcoes;
  const [aberta, setAberta] = useState(() => (comeca ? comeca === 'aberta' : abertaGuardada(opcoes)));
  const [sobreposta, setSobreposta] = useState(false);
  const deitado = useMedia(comeca ? undefined : sempreRecolhida);
  const agora = useRef(opcoes);
  agora.current = opcoes;
  // ao sair do sempre recolhida, a Dock volta ao que a pessoa guardou
  useEffect(() => {
    if (!deitado && !comeca) setAberta(abertaGuardada(agora.current));
  }, [deitado, comeca]);
  useEffect(() => {
    if (cabe || faixa) setSobreposta(false);
  }, [cabe, faixa]);
  const forma: FormaDaDock = comeca === 'faixa' || faixa ? 'faixa' : (aberta && cabe && !deitado) || sobreposta ? 'aberta' : 'recolhida';
  // o valor só muda quando muda a forma ou o que ela mostra (a folha de escrita passa a Dock às peças num contexto)
  return useMemo(() => {
    const mudar = (sim: boolean) => {
      setSobreposta(false);
      setAberta(sim);
      if (!comeca) lembrar(chave, sim);
    };
    return {
      forma,
      sobreposta,
      podeAbrir: !deitado,
      cabe,
      abrir: () => (cabe ? mudar(true) : setSobreposta(true)),
      recolher: () => mudar(false),
      fecharPorCima: () => setSobreposta(false),
    };
  }, [forma, sobreposta, deitado, cabe, comeca, chave]);
}

interface PropsDaDock {
  dock: EstadoDaDock;
  /** o nome da Dock para o leitor de tela */
  rotulo: string;
  secoes: readonly SecaoDaDock[];
  /** o elemento da Dock, para quem mede a altura que cabe */
  eu?: RefObject<HTMLElement | null>;
  /** a classe de quem usa (a coluna da grade dele, o que é só daquela tela) */
  className?: string;
  /** a tela ao lado (as Produções): a Dock e ela lado a lado; sem ela, só a Dock (o editor a põe na grade dele) */
  children?: ReactNode;
}

export function Dock({ dock, rotulo, secoes, eu: euDeFora, className, children }: PropsDaDock) {
  const { forma, sobreposta, podeAbrir, cabe, abrir, recolher, fecharPorCima } = dock;
  const euAqui = useRef<HTMLElement>(null);
  const eu = euDeFora ?? euAqui;
  // a aberta por cima fecha com o Esc ou o clique fora dela (os menus e as listas que ela abre contam como dentro)
  useFecharPorCima(sobreposta, { dentro: (alvo) => !!eu.current?.contains(alvo), fechar: fecharPorCima, cima: 'nenhum' });

  // abrir e recolher troca o que está dentro: o foco que estava lá passa ao botão que desfaz a troca
  const formaAntes = useRef(forma);
  const comFoco = useRef(false);
  if (formaAntes.current !== forma) {
    formaAntes.current = forma;
    comFoco.current = !!eu.current?.contains(document.activeElement);
  }
  useLayoutEffect(() => {
    if (!comFoco.current) return;
    comFoco.current = false;
    if (document.activeElement === document.body) eu.current?.querySelector<HTMLElement>('.dock-abrir, .dock-recolher')?.focus({ preventScroll: true });
  }, [forma, eu]);

  const presa = usePresaNoTopo(eu, forma === 'faixa');
  const larga = forma === 'aberta';
  // na aberta, a seção `sub` entra na de cima, com o rótulo menor
  const grupos = secoes.reduce<SecaoDaDock[][]>((g, s) => (s.sub && g.length ? (g[g.length - 1].push(s), g) : [...g, [s]]), []);
  const conteudo = larga ? (
    grupos.map(([s, ...subs], i) => (
      <div key={s.id} className="dock-secao">
        {s.rotulo && (
          <span className="dock-rotulo">
            {s.rotulo}
            {i === 0 && (
              <button type="button" className="botao-icone pequeno dock-recolher" aria-label="Recolher a Dock" title="Recolher a Dock" data-dica-lado="cima" onClick={recolher}>
                <Icone nome="voltar" tam={16} traco={2} />
              </button>
            )}
          </span>
        )}
        {s.conteudo}
        {subs.map((sub) => (
          <SubSecao key={sub.id} rotulo={sub.rotulo}>
            {sub.conteudo}
          </SubSecao>
        ))}
      </div>
    ))
  ) : (
    <>
      {forma === 'recolhida' && podeAbrir && (
        <>
          <button type="button" className="botao-icone dock-abrir" aria-label="Abrir a Dock" title={cabe ? 'Abrir a Dock' : 'Abrir a Dock por cima da folha (Esc fecha)'} onClick={abrir}>
            <Icone nome="direita" tam={17} traco={1.9} />
          </button>
          <span className="dock-fio" />
        </>
      )}
      {secoes.map((s, i) => (
        <SecaoRecolhida key={s.id} fio={i > 0} junto={s.junto || s.sub}>
          {s.conteudo}
        </SecaoRecolhida>
      ))}
    </>
  );

  const comForma = (no: ReactNode) => <ContextoDaForma.Provider value={forma}>{no}</ContextoDaForma.Provider>;
  if (forma === 'faixa') {
    const faixa = comForma(
      <div ref={eu as RefObject<HTMLDivElement | null>} className={className ? `dock-faixa-caixa ${className}` : 'dock-faixa-caixa'} data-presa={presa || undefined}>
        <div className="dock-faixa" role="toolbar" aria-label={rotulo}>
          {conteudo}
        </div>
      </div>
    );
    return children === undefined ? (
      faixa
    ) : (
      <div className="com-dock" data-forma="faixa">
        {faixa}
        {children}
      </div>
    );
  }
  const barra = (
    <aside ref={eu} className={className ? `dock ${className}` : 'dock'} style={LARGURAS} data-forma={forma} data-sobreposta={sobreposta || undefined} aria-label={rotulo}>
      <div key={forma} className="dock-conteudo">
        {comForma(conteudo)}
      </div>
    </aside>
  );
  return children === undefined ? (
    barra
  ) : (
    <div className="com-dock">
      {barra}
      <div className="dock-ao-lado">{children}</div>
    </div>
  );
}

/** A faixa encostou no topo da área visível ao rolar: o CSS tira o raio dos cantos de cima. */
function usePresaNoTopo(faixa: RefObject<HTMLElement | null>, ligada: boolean) {
  const [presa, setPresa] = useState(false);
  useEffect(() => {
    if (!ligada || !faixa.current || typeof IntersectionObserver !== 'function') return;
    // a linha de 1 px no topo da tela: a faixa colada nela perde esse pixel
    const vigia = new IntersectionObserver(([e]) => setPresa(e.intersectionRatio < 1 && e.boundingClientRect.top <= 0), { rootMargin: '-1px 0px 0px 0px', threshold: [0, 1] });
    vigia.observe(faixa.current);
    return () => vigia.disconnect();
  }, [faixa, ligada]);
  return presa;
}

function SubSecao({ rotulo, children }: { rotulo?: string; children: ReactNode }) {
  return (
    <>
      {rotulo && <span className="dock-subrotulo">{rotulo}</span>}
      {children}
    </>
  );
}

function SecaoRecolhida({ fio, junto, children }: { fio: boolean; junto?: boolean; children: ReactNode }) {
  return (
    <>
      {fio && <span className={junto ? 'dock-fio dock-fio-curto' : 'dock-fio'} />}
      {children}
    </>
  );
}

/* As peças de dentro da Dock: cada uma lê a forma da Dock em volta (aberta, recolhida ou a faixa), e quem monta as seções
   as declara uma vez só. */
const ContextoDaForma = createContext<FormaDaDock>('aberta');
/** A forma da Dock em volta: a aberta mostra os nomes; a recolhida e a faixa, só os ícones. */
export const useFormaDaDock = () => useContext(ContextoDaForma);

/** Um grupo de botões da Dock: as pílulas, na aberta; os quadrados em coluna, na recolhida; na fileira, na faixa. */
export function GrupoDaDock({ rotulo, className, onMouseDown, children }: { rotulo?: string; className?: string; onMouseDown?: MouseEventHandler; children: ReactNode }) {
  const forma = useFormaDaDock();
  const base = forma === 'aberta' ? 'dock-pilulas' : 'dock-quadrados';
  return (
    <span className={className ? `${base} ${className}` : base} role={rotulo ? 'group' : undefined} aria-label={rotulo} onMouseDown={onMouseDown}>
      {children}
    </span>
  );
}

/**
 * Um botão da Dock, na `PilulaDeFiltro`: na aberta, o ícone, o nome e o número; na recolhida e na faixa, o quadrado com
 * só o ícone, e o nome no title e no aria-label.
 * @param icone o ícone do app, no tamanho de cada forma; ou a marca pronta (a sigla da praça)
 * @param nome o nome à vista na aberta; sem ele, só o ícone (a praça)
 * @param rotulo o nome para o leitor de tela e o title (a dica); sem ele, o nome
 * @param dica o que o clique faz, no title, com o nome fixo (as listas, #628)
 * @param aberto o `aria-expanded`, para quem além de ligar abre
 * @param suave ligado, o fundo suave do escolhido em vez do preto cheio: o que está à vista, não um filtro
 */
export function BotaoDaDock({ icone, nome, rotulo, dica, aberto, suave, ligado, alternar, n }: { icone: NomeIcone | ReactNode; nome?: string; rotulo?: string; dica?: string; aberto?: boolean; suave?: boolean; ligado: boolean; alternar: () => void; n?: number }) {
  const larga = useFormaDaDock() === 'aberta';
  const marca = typeof icone === 'string' ? <Icone nome={icone as NomeIcone} tam={larga ? 14 : 17} traco={larga ? 2 : 1.9} /> : icone;
  if (!larga)
    return (
      <PilulaDeFiltro ligado={ligado} alternar={alternar} quadrado={rotulo ?? nome} dica={dica} aberto={aberto} suave={suave}>
        {marca}
      </PilulaDeFiltro>
    );
  return (
    <PilulaDeFiltro ligado={ligado} alternar={alternar} n={n ?? null} rotulo={rotulo} dica={dica} aberto={aberto} suave={suave}>
      {marca}
      {nome}
    </PilulaDeFiltro>
  );
}

/** O seletor da Dock (o `SeletorComIcones`): o nome só na escolhida, na aberta; só os ícones, em pé na recolhida. */
export function SeletorDaDock<T extends string>(props: { rotulo: string; dado: string; className?: string; opcoes: readonly OpcaoDoSeletor<T>[]; escolhida: T; escolher: (id: T) => void }) {
  const forma = useFormaDaDock();
  return <SeletorComIcones {...props} soIcone={forma !== 'aberta'} dePe={forma === 'recolhida'} />;
}
