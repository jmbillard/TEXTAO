import { useEffect, useRef, useState, type ButtonHTMLAttributes, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from 'react';
import { alternarMarca, ateOMaximo, marcarTrecho } from '../modelo/marcacao';
import { SEGURAR_E_DA_PECA } from './Dica';
import { useSegurar } from './gestoNaLista';
import { Vagas } from './vagas';
import './marcar.css';

/* Marcar vários itens de uma lista para resolver juntos (#599), sem caixinha: o círculo de marcar (`CirculoDeMarcar`),
   a marcação da lista (`useMarcar`) e o bloco das marcadas (`BlocoDasMarcadas`). No computador, o Ctrl + clique (o Cmd
   no Mac) marca e desmarca, o Shift + clique marca o intervalo e o círculo aparece ao passar o mouse; no celular, o
   toque longo começa a seleção e, daí em diante, o toque simples marca e desmarca. Com alguma marcada, o círculo
   aparece em todos e o clique simples marca. No teclado, os círculos são uma parada só do Tab (as setas passam de um
   ao outro), o Espaço marca, e o Esc encerra a seleção. O clique num botão, num link, num campo ou num seletor aberto
   faz só o que já fazia. A marcação vive só na tela. Com `abrir`, o clique simples (sem marcada) abre o item, e o botão
   do item marcado com `data-abre` (o nome) segue o gesto do item: abre, ou marca com o Ctrl e durante a seleção. */

/** os campos e as listas abertas (o seletor, o menu): o Esc com o foco neles é deles */
const CAMPOS = 'input, textarea, select, [role="dialog"], [role="listbox"], [role="menu"]';
/** dentro do item, onde o clique faz só o que já fazia: os controles, os campos e o balão aberto (o `SeletorFlutuante`) */
const NAO_MARCA = `${CAMPOS}, button, a, label, [role="group"]`;
/** o controle do item que segue o gesto dele (o nome que abre o item): marca como o resto do item */
const SEGUE_O_ITEM = '[data-abre]';
/** com tantas marcadas, elas saem da lista e se juntam no bloco */
const NO_BLOCO = 2;

/** O círculo que marca um item: vazio à espera, preenchido no marcado (sem check), com o estado no `aria-pressed`. */
export function CirculoDeMarcar({ marcado, rotulo, marcar, ref, ...botao }: { marcado: boolean; rotulo: string; marcar: () => void; ref?: Ref<HTMLButtonElement> } & Pick<ButtonHTMLAttributes<HTMLButtonElement>, 'tabIndex' | 'onKeyDown' | 'onFocus'>) {
  return (
    <button
      ref={ref}
      type="button"
      className="marcar-circulo"
      aria-pressed={marcado}
      aria-label={rotulo}
      title={rotulo}
      onClick={(e) => {
        e.stopPropagation();
        marcar();
      }}
      {...botao}
    >
      <span />
    </button>
  );
}

/** O que o item recebe do `useMarcar`: o círculo, as propriedades do elemento do item e o estado. */
export interface MarcaDoItem {
  marcado: boolean;
  circulo: ReactNode;
  props: HTMLAttributes<HTMLElement> & { 'data-selecionando'?: true; [SEGURAR_E_DA_PECA]: '' };
}

/** A marcação de uma lista, o que o `useMarcar` devolve e o `BlocoDasMarcadas` recebe. */
export interface Marcacao<T> {
  /** as marcadas à vista, na ordem da lista */
  marcadas: readonly T[];
  /** duas ou mais: elas saem da lista e se juntam no bloco */
  emBloco: boolean;
  /** a lista sem as que estão no bloco */
  naLista: readonly T[];
  /** a marcação passou do `maximo` e ficou nas primeiras */
  passou: boolean;
  maximo: number;
  chave: (x: T) => string;
  nome: (x: T) => string;
  doItem: (x: T) => MarcaDoItem;
  alternar: (x: T) => void;
  desmarcarTodas: () => void;
  /** volta a marcar (o Desfazer que devolve o grupo) */
  juntar: (ids: readonly string[]) => void;
  /** na próxima leitura da lista, as `ids` que saíram dela deixam de estar marcadas (o lote gravado, mesmo em parte) */
  soltarAsQueSairem: (ids: readonly string[]) => void;
}

/**
 * A marcação de uma lista. `itens`: os à vista, na ordem da lista (o intervalo do Shift segue essa ordem, e a marcada
 * fora da vista não conta); `chave` e `nome` de cada um (o nome vai no rótulo do círculo); `ativa`: a lista está na
 * tela (o Esc só desmarca nela); `maximo`: quantas se marcam de uma vez; `iniciais`: as que já começam marcadas;
 * `abrir`: o clique simples, sem nenhuma marcada, abre o item (`el`, o elemento dele).
 */
export function useMarcar<T>({ itens, chave, nome, ativa = true, maximo = Infinity, iniciais = [], abrir }: { itens: readonly T[]; chave: (x: T) => string; nome: (x: T) => string; ativa?: boolean; maximo?: number; iniciais?: readonly string[]; abrir?: (x: T, el: HTMLElement) => void }): Marcacao<T> {
  const [todas, setTodas] = useState<readonly string[]>(iniciais);
  const [passou, setPassou] = useState(false);
  const ids = itens.map(chave);
  const marcadas = itens.filter((x) => todas.includes(chave(x)));
  const selecionando = marcadas.length > 0;
  const emBloco = marcadas.length >= NO_BLOCO;
  /** de onde parte o intervalo do Shift + clique: a última que a pessoa marcou */
  const ancora = useRef<string | null>(null);
  /** o círculo que fica no Tab: o último que teve o foco, ou o primeiro */
  const [daVez, setDaVez] = useState<string | null>(null);
  const noTab = daVez && ids.includes(daVez) ? daVez : ids[0];
  const circulos = useRef(new Map<string, HTMLButtonElement>());

  const marcar = (novas: readonly string[], id: string) => {
    const r = ateOMaximo(novas, maximo);
    ancora.current = id;
    setTodas(r.marcadas);
    setPassou(r.passou);
  };
  const alternar = (id: string) => marcar(alternarMarca(todas, id), id);
  const desmarcarTodas = () => {
    setTodas([]);
    setPassou(false);
  };

  const [aSoltar, setASoltar] = useState<readonly string[]>([]);
  const vistas = ids.join('\n');
  useEffect(() => {
    if (!aSoltar.length) return;
    const naLista = new Set(vistas.split('\n'));
    setTodas((m) => m.filter((id) => naLista.has(id) || !aSoltar.includes(id)));
    setASoltar([]);
  }, [aSoltar, vistas]);

  // o Esc encerra a seleção, a não ser que esteja fechando um seletor ou saindo de um campo
  useEffect(() => {
    if (!selecionando || !ativa) return;
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || (e.target as HTMLElement).closest?.(CAMPOS)) return;
      setTodas([]);
      setPassou(false);
    };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [selecionando, ativa]);

  /** o gesto começou num controle do item (ou fora dele, num balão que flutua) */
  const foraDoGesto = (e: { currentTarget: HTMLElement; target: EventTarget }) => {
    const alvo = e.target as HTMLElement;
    const controle = alvo.closest(NAO_MARCA);
    return !e.currentTarget.contains(alvo) || (!!controle && !controle.matches(SEGUE_O_ITEM) && e.currentTarget.contains(controle));
  };
  const segurar = useSegurar(alternar);

  /** as setas passam o foco de um círculo ao outro, na ordem da lista */
  const andar = (id: string) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = ids.indexOf(id);
    const para: Record<string, number> = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: ids.length - 1 };
    const alvo = e.key in para ? circulos.current.get(ids[para[e.key]]) : undefined;
    if (!alvo) return;
    e.preventDefault();
    alvo.focus();
  };

  const doItem = (x: T): MarcaDoItem => {
    const id = chave(x);
    const marcado = todas.includes(id);
    return {
      marcado,
      circulo: (
        <CirculoDeMarcar
          ref={(el) => {
            if (el) circulos.current.set(id, el);
            else circulos.current.delete(id);
          }}
          marcado={marcado}
          rotulo={`Marcar ${nome(x)}`}
          marcar={() => alternar(id)}
          tabIndex={id === noTab ? 0 : -1}
          onFocus={() => setDaVez(id)}
          onKeyDown={andar(id)}
        />
      ),
      props: {
        'data-selecionando': selecionando || undefined,
        // o segurar do dedo é da marcação, não da Dica
        [SEGURAR_E_DA_PECA]: '',
        // o toque longo começa a seleção no celular
        ...segurar(id, (e) => !selecionando && !foraDoGesto(e)),
        // o Shift + clique marca o intervalo sem selecionar o texto
        onMouseDown: (e: MouseEvent<HTMLElement>) => {
          if (e.shiftKey && !foraDoGesto(e)) e.preventDefault();
        },
        onClick: (e: MouseEvent<HTMLElement>) => {
          if (foraDoGesto(e)) return;
          if (e.shiftKey) marcar(marcarTrecho(todas, ids, ancora.current, id), id);
          else if (e.ctrlKey || e.metaKey || selecionando) alternar(id);
          else abrir?.(x, e.currentTarget);
        },
      },
    };
  };

  return {
    marcadas,
    emBloco,
    naLista: emBloco ? itens.filter((x) => !todas.includes(chave(x))) : itens,
    passou,
    maximo,
    chave,
    nome,
    doItem,
    alternar: (x) => alternar(chave(x)),
    desmarcarTodas,
    juntar: (mais) => setTodas((m) => [...new Set([...m, ...mais])]),
    soltarAsQueSairem: setASoltar,
  };
}

/** O bloco como ele estava: o que a vaga que fecha continua mostrando. */
interface FotoDoBloco<T> {
  k: 'bloco';
  itens: readonly T[];
  seletores?: ReactNode;
  aviso?: ReactNode;
  passou: boolean;
}

/**
 * O bloco das marcadas: com duas ou mais, elas saem da lista e se juntam aqui, num cartão só, com o `titulo` ("3
 * Produções marcadas"), o "Desmarcar todas", os `seletores` (na linha do título; no celular, no fim) e uma linha por
 * marcada, com o fio entre elas e o círculo que desmarca. O bloco abre e fecha a vaga dele; as linhas, as delas.
 * `dados`: os `data-*` do cartão, para quem chama achá-lo.
 */
export function BlocoDasMarcadas<T>({ marca, linha, titulo, rotulo, seletores, aviso, dados }: { marca: Marcacao<T>; linha: (x: T) => ReactNode; titulo: (n: number) => ReactNode; rotulo: string; seletores?: ReactNode; aviso?: ReactNode; dados?: Record<`data-${string}`, string> }) {
  const foto: FotoDoBloco<T>[] = marca.emBloco ? [{ k: 'bloco', itens: marca.marcadas, seletores, aviso, passou: marca.passou }] : [];
  return (
    <Vagas itens={foto} chave={(f) => f.k}>
      {(f) => (
        <div className="bloco-marcadas" role="group" aria-label={rotulo} {...dados}>
          <div className="bloco-marcadas-cabeca">
            <b>{titulo(f.itens.length)}</b>
            <button type="button" className="botao-texto" onClick={marca.desmarcarTodas}>
              Desmarcar todas
            </button>
          </div>
          {f.seletores && <div className="bloco-marcadas-seletores">{f.seletores}</div>}
          <Vagas itens={f.itens} chave={marca.chave}>
            {(x) => (
              <div className="bloco-marcada" data-marcada={marca.chave(x)}>
                <CirculoDeMarcar marcado rotulo={`Desmarcar ${marca.nome(x)}`} marcar={() => marca.alternar(x)} />
                {linha(x)}
              </div>
            )}
          </Vagas>
          {f.passou && (
            <p className="bloco-marcadas-limite" role="status">
              Marque até {marca.maximo} de uma vez: ficaram as {marca.maximo} primeiras.
            </p>
          )}
          {f.aviso}
        </div>
      )}
    </Vagas>
  );
}
