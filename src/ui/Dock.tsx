/* A Dock (#521, #612): a barra de controles à esquerda de uma tela, a mesma nas Produções e no editor de roteiro. A
   casca é daqui: as três formas, o recolher e o abrir, a escolha lembrada no aparelho e os fios entre as seções; quem
   usa passa as seções (as Produções, Layout e Filtros; o editor, Workspace, Layout, Folha, as ações, Listas e Mostrar).
   - aberta: os nomes, cada seção com o rótulo dela; o recolher no fim da linha do primeiro rótulo, com a dica em cima;
   - recolhida: só os ícones, um fio entre as seções (o curto entre as que andam juntas) e o abrir no alto;
   - faixa: no celular em pé, presa no topo, só com os ícones.
   Sem espaço para ela aberta (o `cabe`), o abrir põe a Dock por cima do que está ao lado, e o Esc, o clique fora ou o
   recolher a fecham. Abrir e fechar anima a largura; com o movimento reduzido, troca direto. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { Icone } from './icones';
import { algoAbertoPorCima } from './porCima';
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
function useConsulta(consulta?: string) {
  const [sim, setSim] = useState(() => casa(consulta));
  useEffect(() => {
    if (!consulta || typeof matchMedia !== 'function') return setSim(false);
    const m = matchMedia(consulta);
    const mudou = () => setSim(m.matches);
    mudou();
    m.addEventListener('change', mudou);
    return () => m.removeEventListener('change', mudou);
  }, [consulta]);
  return sim;
}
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
  const deitado = useConsulta(comeca ? undefined : sempreRecolhida);
  const agora = useRef(opcoes);
  agora.current = opcoes;
  // ao sair do sempre recolhida, a Dock volta ao que a pessoa guardou
  useEffect(() => {
    if (!deitado && !comeca) setAberta(abertaGuardada(agora.current));
  }, [deitado, comeca]);
  useEffect(() => {
    if (cabe || faixa) setSobreposta(false);
  }, [cabe, faixa]);
  const mudar = (sim: boolean) => {
    setSobreposta(false);
    setAberta(sim);
    if (!comeca) lembrar(chave, sim);
  };
  const forma: FormaDaDock = comeca === 'faixa' || faixa ? 'faixa' : (aberta && cabe && !deitado) || sobreposta ? 'aberta' : 'recolhida';
  return {
    forma,
    sobreposta,
    podeAbrir: !deitado,
    cabe,
    abrir: () => (cabe ? mudar(true) : setSobreposta(true)),
    recolher: () => mudar(false),
    fecharPorCima: () => setSobreposta(false),
  };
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
  useEffect(() => {
    if (!sobreposta) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !algoAbertoPorCima('nenhum')) fecharPorCima();
    };
    const fora = (e: PointerEvent) => {
      if (!eu.current?.contains(e.target as Node) && !(e.target as Element).closest?.('[role="menu"], [role="listbox"]')) fecharPorCima();
    };
    addEventListener('keydown', tecla);
    document.addEventListener('pointerdown', fora, true);
    return () => {
      removeEventListener('keydown', tecla);
      document.removeEventListener('pointerdown', fora, true);
    };
  }, [sobreposta, fecharPorCima, eu]);

  const larga = forma === 'aberta';
  const conteudo = larga ? (
    secoes.map((s, i) => (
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
        <SecaoRecolhida key={s.id} fio={i > 0} junto={s.junto}>
          {s.conteudo}
        </SecaoRecolhida>
      ))}
    </>
  );

  if (forma === 'faixa') {
    const faixa = (
      <div ref={eu as RefObject<HTMLDivElement | null>} className={className ? `dock-faixa-caixa ${className}` : 'dock-faixa-caixa'}>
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
        {conteudo}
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

function SecaoRecolhida({ fio, junto, children }: { fio: boolean; junto?: boolean; children: ReactNode }) {
  return (
    <>
      {fio && <span className={junto ? 'dock-fio dock-fio-curto' : 'dock-fio'} />}
      {children}
    </>
  );
}
