/* A Dock das Produções (#521, spec #519): os controles do quadro numa barra à esquerda, no computador e no celular
   deitado, e numa faixa presa no topo do quadro, no celular em pé. As seções, nesta ordem:
   - LAYOUT: Lista ou Kanban (no `SeletorComIcones` do app);
   - FILTROS: "sem designer", "meus cards", "prioridades" e as praças, na `PilulaDeFiltro`; ligado, a pílula preta.
     Cada praça mostra as letras do selo ou, com a escolha da Configuração (#560), o ícone dele, com o nome e as letras
     no title e no aria-label.
   Aberta: os nomes, a contagem dos filtros e as linhas entre as seções; sem título, só o recolher no fim da linha do
   LAYOUT (a dica abre em cima dele, sem cobrir a Dock). Recolhida: só os ícones, com o mesmo fio entre as seções e os
   filtros no botão quadrado (sem a contagem). Abrir e fechar anima a largura; com o movimento reduzido, troca direto.
   A faixa do celular em pé tem as mesmas seções, só com os ícones (também na escolhida) e sem números; um toque troca
   na hora. O subgrupo saiu daqui para o menu ⋮ de cada coluna (pedido do usuário, 12/12/2026). */
import type { ReactNode } from 'react';
import { Dock, useDock, type SecaoDaDock } from './Dock';
import { SeletorComIcones, type OpcaoDoSeletor } from './IconeDoSeletor';
import { Icone, type NomeIcone } from './icones';
import { PilulaDeFiltro } from './pecas';
import { useNoCelularEmPe } from './QuadroDasProducoes';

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

export interface PropsDaDock<V extends string> {
  layout: Escolha<V>;
  filtros: readonly FiltroDaDock[];
  pracas: { opcoes: readonly PracaDaDock[]; alternar: (id: string) => void };
  /** como começa, fora da escolha lembrada e do aparelho (a Vitrine mostra as três formas lado a lado) */
  comeca?: 'aberta' | 'recolhida' | 'faixa';
  children: ReactNode;
}

/** No tablet ela começa recolhida e a pessoa abre: aberta, come a largura que a Lista precisa. No celular deitado ela
    fica sempre recolhida (aberta, come a altura que sobra), sem abrir e sem ler nem gravar a escolha guardada. */
const CHAVE = 'promeiro:producoes.dock';
const COMECA_RECOLHIDA = '(max-height: 500px), (max-width: 1024px)';
const CELULAR_DEITADO = '(min-width: 601px) and (max-height: 500px)';

export function DockDasProducoes<V extends string>({ layout, filtros, pracas, comeca, children }: PropsDaDock<V>) {
  const emPe = useNoCelularEmPe();
  const dock = useDock({ chave: CHAVE, faixa: emPe, comecaRecolhida: COMECA_RECOLHIDA, sempreRecolhida: CELULAR_DEITADO, comeca });
  const larga = dock.forma === 'aberta';
  const seletor = <T extends string>(rotulo: string, dado: string, e: Escolha<T>) => <SeletorComIcones rotulo={rotulo} dado={dado} className={`dock-${dado}`} opcoes={e.opcoes} escolhida={e.escolhida} escolher={e.escolher} soIcone={!larga} dePe={dock.forma === 'recolhida'} />;
  const nomeDaPraca = (o: PracaDaDock) => `Praça ${o.nome} (${o.letras})`;
  const marcaDaPraca = (o: PracaDaDock) => (o.icone ? <Icone nome={o.icone} tam={larga ? 14 : 17} traco={2} /> : <span className="dock-sigla">{o.letras}</span>);
  const comPracas = pracas.opcoes.length > 1;

  const secoes: SecaoDaDock[] = larga
    ? [
        { id: 'layout', rotulo: 'Layout', conteudo: seletor('Layout', 'visualizacao', layout) },
        {
          id: 'filtros',
          rotulo: 'Filtros',
          conteudo: (
            <>
              <span className="dock-pilulas" role="group" aria-label="Filtrar as produções">
                {filtros.map((f) => (
                  <PilulaDeFiltro key={f.id} ligado={f.ligado} n={f.n} alternar={f.alternar}>
                    <Icone nome={f.icone} tam={14} traco={2} />
                    {f.nome}
                  </PilulaDeFiltro>
                ))}
              </span>
              {comPracas && (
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
            </>
          ),
        },
      ]
    : [
        { id: 'layout', conteudo: seletor('Layout', 'visualizacao', layout) },
        {
          id: 'filtros',
          conteudo: (
            <span className="dock-quadrados" role="group" aria-label="Filtrar as produções">
              {filtros.map((f) => (
                <PilulaDeFiltro key={f.id} ligado={f.ligado} alternar={f.alternar} quadrado={f.nome}>
                  <Icone nome={f.icone} tam={17} traco={1.9} />
                </PilulaDeFiltro>
              ))}
            </span>
          ),
        },
        ...(comPracas
          ? [
              {
                id: 'pracas',
                junto: true,
                conteudo: (
                  <span className="dock-quadrados dock-pracas" role="group" aria-label="As praças do quadro">
                    {pracas.opcoes.map((o) => (
                      <PilulaDeFiltro key={o.id} ligado={o.ligada} alternar={() => pracas.alternar(o.id)} quadrado={nomeDaPraca(o)}>
                        {marcaDaPraca(o)}
                      </PilulaDeFiltro>
                    ))}
                  </span>
                ),
              },
            ]
          : []),
      ];

  return (
    <Dock dock={dock} rotulo="Ver e filtrar" secoes={secoes} className="dock-das-producoes">
      {children}
    </Dock>
  );
}
