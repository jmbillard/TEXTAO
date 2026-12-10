/* A Dock das Produções (#521, spec #519): os controles do quadro numa barra à esquerda, no computador e no celular
   deitado, e numa faixa presa no topo do quadro, no celular em pé. As seções, nesta ordem:
   - LAYOUT: Lista ou Kanban; COLUNAS: Trello ou PROMeiro (os dois no `SeletorComIcones` do app);
   - SUBGRUPO: o dia ou o status, nos botões laranja (o `SeletorComIcones` laranja); um toque no escolhido desliga;
   - FILTROS: "sem designer", "meus cards", "prioridades" e as praças (a Filmes com o ícone do filme), na
     `PilulaDeFiltro`; ligado, a pílula preta.
   Aberta: os nomes, a contagem dos filtros e as linhas entre as seções; sem título, só o recolher no fim da linha do
   LAYOUT (a dica abre em cima dele, sem cobrir a Dock). Recolhida: só os ícones, com o mesmo fio entre as seções e os
   filtros no botão quadrado (sem a contagem). Abrir e fechar anima a largura; com o movimento reduzido, troca direto.
   A faixa do celular em pé tem as mesmas seções, só com os ícones (também na escolhida) e sem números; um toque troca
   na hora. */
import { useState, type ReactNode } from 'react';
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
  /** a sigla (ou o nome curto) que vai no botão */
  sigla: string;
  /** o nome inteiro, no title e no aria-label */
  nome: string;
  n: number;
  ligada: boolean;
  /** no lugar da sigla (a Filmes: o filme) */
  icone?: NomeIcone;
}

interface Escolha<T extends string> {
  opcoes: readonly OpcaoDoSeletor<T>[];
  escolhida: T;
  escolher: (id: T) => void;
}

export interface PropsDaDock<V extends string, C extends string, S extends string> {
  layout: Escolha<V>;
  colunas: Escolha<C>;
  /** escolhida null: sem subgrupo, a coluna numa lista só */
  subgrupo: { opcoes: readonly OpcaoDoSeletor<S>[]; escolhida: S | null; escolher: (s: S | null) => void };
  filtros: readonly FiltroDaDock[];
  pracas: { opcoes: readonly PracaDaDock[]; alternar: (id: string) => void };
  /** como começa, fora da escolha lembrada e do aparelho (a Vitrine mostra as três formas lado a lado) */
  comeca?: 'aberta' | 'recolhida' | 'faixa';
  children: ReactNode;
}

/** A Dock aberta ou recolhida, por aparelho (só uma comodidade de quem vê; sem o armazenamento, aberta). No celular
    deitado e no tablet ela começa recolhida: aberta, come a altura de um e a largura que a Lista do outro precisa. */
const CHAVE = 'promeiro:producoes.dock';
const COMECA_RECOLHIDA = '(max-height: 500px), (max-width: 1024px)';
function abertaDeInicio() {
  try {
    const lembrada = localStorage.getItem(CHAVE);
    if (lembrada) return lembrada === 'aberta';
  } catch {
    // sem o armazenamento: o começo de sempre
  }
  return !(typeof matchMedia === 'function' && matchMedia(COMECA_RECOLHIDA).matches);
}
function lembrar(aberta: boolean) {
  try {
    localStorage.setItem(CHAVE, aberta ? 'aberta' : 'recolhida');
  } catch {
    // sem o armazenamento, vale só nesta visita
  }
}

export function DockDasProducoes<V extends string, C extends string, S extends string>({ layout, colunas, subgrupo, filtros, pracas, comeca, children }: PropsDaDock<V, C, S>) {
  const emPe = useNoCelularEmPe() || comeca === 'faixa';
  const [aberta, setAberta] = useState(() => (comeca ? comeca === 'aberta' : abertaDeInicio()));
  const mudar = (sim: boolean) => {
    setAberta(sim);
    if (!comeca) lembrar(sim);
  };
  const forma = emPe ? 'faixa' : aberta ? 'aberta' : 'recolhida';
  const larga = forma === 'aberta';
  const seletor = <T extends string>(rotulo: string, dado: string, e: Escolha<T>) => <SeletorComIcones rotulo={rotulo} dado={dado} className={`dock-${dado}`} opcoes={e.opcoes} escolhida={e.escolhida} escolher={e.escolher} soIcone={!larga} dePe={forma === 'recolhida'} />;
  const doSubgrupo = <SeletorComIcones rotulo="Subgrupo" dado="subgrupo" className="dock-subgrupo" laranja opcoes={subgrupo.opcoes} escolhida={subgrupo.escolhida} escolher={subgrupo.escolher} desligar={() => subgrupo.escolher(null)} soIcone={!larga} dePe={forma === 'recolhida'} />;
  const iconeDaPraca = (o: PracaDaDock) => (o.icone ? <Icone nome={o.icone} tam={larga ? 14 : 17} traco={2} /> : null);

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
        <span className="dock-rotulo">Colunas</span>
        {seletor('Colunas', 'colunas', colunas)}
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
                <span key={o.id} className="dock-praca" title={o.nome}>
                  <PilulaDeFiltro ligado={o.ligada} n={o.n} alternar={() => pracas.alternar(o.id)}>
                    {iconeDaPraca(o) ?? (
                      <>
                        <Icone nome="pino" tam={14} traco={2} />
                        {o.sigla}
                      </>
                    )}
                    {o.icone && <span className="dock-so-leitor">{o.sigla}</span>}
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
      {forma === 'recolhida' && (
        <>
          <button type="button" className="botao-icone dock-abrir" aria-label="Abrir a Dock" title="Abrir a Dock" onClick={() => mudar(true)}>
            <Icone nome="direita" tam={17} traco={1.9} />
          </button>
          <span className="dock-fio" />
        </>
      )}
      {seletor('Layout', 'visualizacao', layout)}
      <span className="dock-fio" />
      {seletor('Colunas', 'colunas', colunas)}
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
              <PilulaDeFiltro key={o.id} ligado={o.ligada} alternar={() => pracas.alternar(o.id)} quadrado={`Praça ${o.nome}`}>
                {iconeDaPraca(o) ?? <span className="dock-sigla">{o.sigla}</span>}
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
