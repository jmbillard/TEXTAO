/* A Dock das Produções (#521, spec #519): os controles do quadro numa barra à esquerda, no computador e no celular
   deitado, e numa faixa presa no topo do quadro, no celular em pé. As seções, nesta ordem:
   - LAYOUT: Lista ou Kanban (no `SeletorComIcones` do app);
   - SUBGRUPO: o dia ou o status, nos botões laranja (o `SeletorComIcones` laranja); um toque no escolhido desliga;
   - FILTROS: "sem designer", "meus cards", "prioridades" e as praças, na `PilulaDeFiltro`; ligado, a pílula preta.
     Cada praça mostra as letras do selo ou, com a escolha da Configuração (#560), o ícone dele, com o nome e as letras
     no title e no aria-label.
   Aberta: os nomes, a contagem dos filtros e as linhas entre as seções; sem título, só o recolher no fim da linha do
   LAYOUT (a dica abre em cima dele, sem cobrir a Dock). Recolhida: só os ícones, com o mesmo fio entre as seções e os
   filtros no botão quadrado (sem a contagem). Abrir e fechar anima a largura; com o movimento reduzido, troca direto.
   A faixa do celular em pé tem as mesmas seções, só com os ícones (também na escolhida) e sem números; um toque troca
   na hora. */
import { useEffect, useState, type ReactNode } from 'react';
import { SeletorComIcones, type OpcaoDoSeletor } from './IconeDoSeletor';
import { Icone, type NomeIcone } from './icones';
import { PilulaDeFiltro } from './pecas';
import { useNoCelularEmPe } from './QuadroDasProducoes';
import './dockDasProducoes.css';

export interface FiltroDaDock {
  id: string;
  nome: string;
  icone: NomeIcone;
  n: number;
  ligado: boolean;
  alternar: () => void;
}

export interface PracaDaDock {
  id: string;
  /** as duas letras do selo da praça (#560: as mesmas do card) */
  letras: string;
  /** o nome inteiro, no title e no aria-label */
  nome: string;
  n: number;
  ligada: boolean;
  /** no lugar das letras: o ícone do selo, quando a Configuração escolhe o ícone no filtro (#560) */
  icone?: NomeIcone;
}

interface Escolha<T extends string> {
  opcoes: readonly OpcaoDoSeletor<T>[];
  escolhida: T;
  escolher: (id: T) => void;
}

export interface PropsDaDock<V extends string, S extends string> {
  layout: Escolha<V>;
  /** escolhida null: sem subgrupo, a coluna numa lista só */
  subgrupo: { opcoes: readonly OpcaoDoSeletor<S>[]; escolhida: S | null; escolher: (s: S | null) => void };
  filtros: readonly FiltroDaDock[];
  pracas: { opcoes: readonly PracaDaDock[]; alternar: (id: string) => void };
  /** como começa, fora da escolha lembrada e do aparelho (a Vitrine mostra as três formas lado a lado) */
  comeca?: 'aberta' | 'recolhida' | 'faixa';
  children: ReactNode;
}

/** A Dock aberta ou recolhida, por aparelho (só uma comodidade de quem vê; sem o armazenamento, aberta). No tablet
    ela começa recolhida e a pessoa abre: aberta, come a largura que a Lista precisa. No celular deitado ela fica sempre
    recolhida (aberta, come a altura que sobra), sem abrir e sem ler nem gravar a escolha guardada. */
const CHAVE = 'promeiro:producoes.dock';
const COMECA_RECOLHIDA = '(max-height: 500px), (max-width: 1024px)';
const CELULAR_DEITADO = '(min-width: 601px) and (max-height: 500px)';
const casa = (consulta: string) => typeof matchMedia === 'function' && matchMedia(consulta).matches;
function useNoCelularDeitado() {
  const [sim, setSim] = useState(() => casa(CELULAR_DEITADO));
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const m = matchMedia(CELULAR_DEITADO);
    const mudou = () => setSim(m.matches);
    m.addEventListener('change', mudou);
    return () => m.removeEventListener('change', mudou);
  }, []);
  return sim;
}
function abertaDeInicio() {
  if (casa(CELULAR_DEITADO)) return false;
  try {
    const lembrada = localStorage.getItem(CHAVE);
    if (lembrada) return lembrada === 'aberta';
  } catch {
    // sem o armazenamento: o começo de sempre
  }
  return !casa(COMECA_RECOLHIDA);
}
function lembrar(aberta: boolean) {
  try {
    localStorage.setItem(CHAVE, aberta ? 'aberta' : 'recolhida');
  } catch {
    // sem o armazenamento, vale só nesta visita
  }
}

export function DockDasProducoes<V extends string, S extends string>({ layout, subgrupo, filtros, pracas, comeca, children }: PropsDaDock<V, S>) {
  const emPe = useNoCelularEmPe() || comeca === 'faixa';
  const [aberta, setAberta] = useState(() => (comeca ? comeca === 'aberta' : abertaDeInicio()));
  const mudar = (sim: boolean) => {
    setAberta(sim);
    if (!comeca) lembrar(sim);
  };
  const deitado = useNoCelularDeitado() && !comeca;
  // ao sair do celular deitado, a Dock volta ao que a pessoa guardou
  useEffect(() => {
    if (!deitado && !comeca) setAberta(abertaDeInicio());
  }, [deitado, comeca]);
  const forma = emPe ? 'faixa' : aberta && !deitado ? 'aberta' : 'recolhida';
  const larga = forma === 'aberta';
  const seletor = <T extends string>(rotulo: string, dado: string, e: Escolha<T>) => <SeletorComIcones rotulo={rotulo} dado={dado} className={`dock-${dado}`} opcoes={e.opcoes} escolhida={e.escolhida} escolher={e.escolher} soIcone={!larga} dePe={forma === 'recolhida'} />;
  const doSubgrupo = <SeletorComIcones rotulo="Subgrupo" dado="subgrupo" className="dock-subgrupo" laranja opcoes={subgrupo.opcoes} escolhida={subgrupo.escolhida} escolher={subgrupo.escolher} desligar={() => subgrupo.escolher(null)} soIcone={!larga} dePe={forma === 'recolhida'} />;
  const nomeDaPraca = (o: PracaDaDock) => `Praça ${o.nome} (${o.letras})`;
  const marcaDaPraca = (o: PracaDaDock) => (o.icone ? <Icone nome={o.icone} tam={larga ? 14 : 17} traco={2} /> : <span className="dock-sigla">{o.letras}</span>);

  const secoes = larga ? (
    <>
      <div className="dock-secao">
        <span className="dock-rotulo">
          Layout
          <button type="button" className="botao-icone pequeno dock-recolher" aria-label="Recolher a Dock" title="Recolher a Dock" data-dica-lado="cima" onClick={() => mudar(false)}>
            <Icone nome="voltar" tam={16} traco={2} />
          </button>
        </span>
        {seletor('Layout', 'visualizacao', layout)}
      </div>
      <div className="dock-secao">
        <span className="dock-rotulo">Subgrupo</span>
        {doSubgrupo}
      </div>
      <div className="dock-secao">
        <span className="dock-rotulo">Filtros</span>
        <span className="dock-pilulas" role="group" aria-label="Filtrar as produções">
          {filtros.map((f) => (
            <PilulaDeFiltro key={f.id} ligado={f.ligado} n={f.n} alternar={f.alternar}>
              <Icone nome={f.icone} tam={14} traco={2} />
              {f.nome}
            </PilulaDeFiltro>
          ))}
        </span>
        {pracas.opcoes.length > 1 && (
          <>
            <span className="dock-subrotulo">Praças</span>
            <span className="dock-pilulas dock-pracas" role="group" aria-label="As praças do quadro">
              {pracas.opcoes.map((o) => (
                <span key={o.id} className="dock-praca" title={nomeDaPraca(o)}>
                  <PilulaDeFiltro ligado={o.ligada} n={o.n} alternar={() => pracas.alternar(o.id)} rotulo={o.icone ? `${nomeDaPraca(o)}, ${o.n}` : undefined}>
                    {marcaDaPraca(o)}
                  </PilulaDeFiltro>
                </span>
              ))}
            </span>
          </>
        )}
      </div>
    </>
  ) : (
    <>
      {forma === 'recolhida' && !deitado && (
        <>
          <button type="button" className="botao-icone dock-abrir" aria-label="Abrir a Dock" title="Abrir a Dock" onClick={() => mudar(true)}>
            <Icone nome="direita" tam={17} traco={1.9} />
          </button>
          <span className="dock-fio" />
        </>
      )}
      {seletor('Layout', 'visualizacao', layout)}
      <span className="dock-fio" />
      {doSubgrupo}
      <span className="dock-fio" />
      <span className="dock-quadrados" role="group" aria-label="Filtrar as produções">
        {filtros.map((f) => (
          <PilulaDeFiltro key={f.id} ligado={f.ligado} alternar={f.alternar} quadrado={f.nome}>
            <Icone nome={f.icone} tam={17} traco={1.9} />
          </PilulaDeFiltro>
        ))}
      </span>
      {pracas.opcoes.length > 1 && (
        <>
          <span className="dock-fio dock-fio-curto" />
          <span className="dock-quadrados dock-pracas" role="group" aria-label="As praças do quadro">
            {pracas.opcoes.map((o) => (
              <PilulaDeFiltro key={o.id} ligado={o.ligada} alternar={() => pracas.alternar(o.id)} quadrado={nomeDaPraca(o)}>
                {marcaDaPraca(o)}
              </PilulaDeFiltro>
            ))}
          </span>
        </>
      )}
    </>
  );

  if (forma === 'faixa')
    return (
      <div className="com-dock" data-forma="faixa">
        <div className="dock-faixa-caixa">
          <div className="dock-faixa" role="toolbar" aria-label="Ver e filtrar">
            {secoes}
          </div>
        </div>
        {children}
      </div>
    );
  return (
    <div className="com-dock">
      <aside className="dock-das-producoes" data-forma={forma} aria-label="Ver e filtrar">
        <div key={forma} className="dock-conteudo">
          {secoes}
        </div>
      </aside>
      <div className="dock-ao-lado">{children}</div>
    </div>
  );
}
