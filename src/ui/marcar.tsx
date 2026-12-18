import { useEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { SEGURAR_E_DA_PECA } from './Dica';
import { gestoNaLista, SEGURAR_MS } from './gestoNaLista';
import { Vagas } from './vagas';
import './marcar.css';

/* Marcar vários itens de uma lista para resolver juntos (#599), sem caixinha: o círculo de marcar (`CirculoDeMarcar`),
   o gesto no item (`useMarcar`) e o bloco das marcadas (`BlocoDasMarcadas`). No computador, o Ctrl + clique (o Cmd no
   Mac) marca e desmarca, o Shift + clique marca o intervalo e o círculo aparece ao passar o mouse; no celular, o toque
   longo começa a seleção e, daí em diante, o toque simples marca e desmarca. Com alguma marcada, o círculo aparece em
   todos e o clique simples marca. O item recebe o foco, o Espaço marca, e o Esc encerra a seleção. O clique num botão,
   num link, num campo ou num seletor aberto faz só o que já fazia. A marcação vive só na tela. */

/** onde o clique faz só o que já fazia, e nunca marca o item (o seletor aberto fica dentro dele) */
const NUNCA_MARCA = 'button, a, input, textarea, select, label, [role="dialog"], [role="listbox"], [role="menu"], .seletor-atracao';

/** O círculo que marca um item: vazio à espera, preenchido no marcado (sem check). `foco`: entra no Tab (no bloco, onde
    a linha não recebe o foco); no item da lista, quem recebe o foco é o item. */
export function CirculoDeMarcar({ marcado, rotulo, marcar, foco = false }: { marcado: boolean; rotulo: string; marcar: () => void; foco?: boolean }) {
  return (
    <button
      type="button"
      className="marcar-circulo"
      tabIndex={foco ? undefined : -1}
      aria-pressed={marcado}
      aria-label={rotulo}
      title={rotulo}
      onClick={(e) => {
        e.stopPropagation();
        marcar();
      }}
    >
      <span />
    </button>
  );
}

/** O Shift + clique: o intervalo da `ancora` (a última marcada) até `id`, na ordem de `ids`, somado às marcadas. */
export function marcarIntervalo(marcadas: ReadonlySet<string>, ids: readonly string[], ancora: string | null, id: string): Set<string> {
  const de = ancora ? ids.indexOf(ancora) : -1;
  const ate = ids.indexOf(id);
  if (de < 0 || ate < 0) return alternarMarca(marcadas, id);
  return new Set([...marcadas, ...ids.slice(Math.min(de, ate), Math.max(de, ate) + 1)]);
}

export const alternarMarca = (marcadas: ReadonlySet<string>, id: string) => (marcadas.has(id) ? new Set([...marcadas].filter((x) => x !== id)) : new Set([...marcadas, id]));

/** O que o item recebe do `useMarcar`: o círculo, as propriedades do elemento do item e o estado. */
export interface MarcaDoItem {
  marcado: boolean;
  circulo: ReactNode;
  props: HTMLAttributes<HTMLElement> & { 'aria-selected': boolean; 'data-selecionando'?: true; [SEGURAR_E_DA_PECA]: '' };
}

type Dedo = { id: string; x: number; y: number; t: number; afastou: number; espera?: ReturnType<typeof setTimeout>; longo: boolean };

/**
 * A marcação de uma lista. `ids`: os itens à vista, na ordem da lista (o intervalo do Shift segue essa ordem, e a
 * marcada fora da vista não conta); `iniciais`: as que já começam marcadas. @returns `marcadas` (as à vista, na ordem), `doItem` (o que cada item recebe), o
 * `desmarcarTodas` e o `juntar`/`tirar` de quem age nas marcadas (o lote que sai e o Desfazer que as devolve).
 */
export function useMarcar(ids: readonly string[], iniciais: readonly string[] = []) {
  const [todas, setTodas] = useState<ReadonlySet<string>>(() => new Set(iniciais));
  const marcadas = ids.filter((id) => todas.has(id));
  const selecionando = marcadas.length > 0;
  /** de onde parte o intervalo do Shift + clique: a última que a pessoa marcou */
  const ancora = useRef<string | null>(null);
  const dedo = useRef<Dedo | null>(null);
  useEffect(() => () => clearTimeout(dedo.current?.espera), []);

  const alternar = (id: string) => {
    ancora.current = id;
    setTodas((m) => alternarMarca(m, id));
  };
  const desmarcarTodas = () => setTodas(new Set());
  const juntar = (mais: readonly string[]) => setTodas((m) => new Set([...m, ...mais]));
  const tirar = (fora: readonly string[]) => setTodas((m) => new Set([...m].filter((x) => !fora.includes(x))));

  // o Esc encerra a seleção, a não ser que esteja fechando um seletor ou saindo de um campo
  useEffect(() => {
    if (!selecionando) return;
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || (e.target as HTMLElement).closest?.('input, textarea, [role="dialog"], [role="listbox"], [role="menu"], .seletor-atracao')) return;
      setTodas(new Set());
    };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [selecionando]);

  const foraDoGesto = (e: { currentTarget: HTMLElement; target: EventTarget }) => !e.currentTarget.contains(e.target as Node) || !!(e.target as HTMLElement).closest(NUNCA_MARCA);

  const doItem = (id: string, nome: string): MarcaDoItem => {
    const marcado = todas.has(id) && ids.includes(id);
    return {
      marcado,
      circulo: <CirculoDeMarcar marcado={marcado} rotulo={`${marcado ? 'Desmarcar' : 'Marcar'} ${nome}`} marcar={() => alternar(id)} />,
      props: {
        tabIndex: 0,
        role: 'row',
        'aria-selected': marcado,
        'data-selecionando': selecionando || undefined,
        // o segurar do dedo é da marcação, não da Dica
        [SEGURAR_E_DA_PECA]: '',
        // o toque longo começa a seleção no celular; rolar a página (o dedo que arrasta) não conta
        onPointerDown: (e: PointerEvent<HTMLElement>) => {
          clearTimeout(dedo.current?.espera);
          dedo.current = null;
          if (e.pointerType === 'mouse' || selecionando || foraDoGesto(e)) return;
          const d: Dedo = { id, x: e.clientX, y: e.clientY, t: e.timeStamp, afastou: 0, longo: false };
          d.espera = setTimeout(() => {
            if (dedo.current !== d || gestoNaLista(SEGURAR_MS, d.afastou) !== 'segurar') return;
            d.longo = true;
            alternar(id);
          }, SEGURAR_MS);
          dedo.current = d;
        },
        onPointerMove: (e: PointerEvent<HTMLElement>) => {
          const d = dedo.current;
          if (d) d.afastou = Math.max(d.afastou, Math.hypot(e.clientX - d.x, e.clientY - d.y));
        },
        onPointerUp: () => clearTimeout(dedo.current?.espera),
        onPointerCancel: () => clearTimeout(dedo.current?.espera),
        // o menu do sistema que viria ao segurar
        onContextMenu: (e: MouseEvent<HTMLElement>) => {
          if (dedo.current?.longo) e.preventDefault();
        },
        // o Shift + clique marca o intervalo sem selecionar o texto
        onMouseDown: (e: MouseEvent<HTMLElement>) => {
          if (e.shiftKey && !foraDoGesto(e)) e.preventDefault();
        },
        // o clique que vem ao soltar o toque longo já marcou (nem o círculo, que a coluna aberta pôs sob o dedo, o recebe)
        onClickCapture: (e: MouseEvent<HTMLElement>) => {
          if (!dedo.current?.longo) return;
          dedo.current = null;
          e.preventDefault();
          e.stopPropagation();
        },
        onClick: (e: MouseEvent<HTMLElement>) => {
          if (foraDoGesto(e)) return;
          if (e.shiftKey) {
            setTodas((m) => marcarIntervalo(m, ids, ancora.current, id));
            ancora.current = id;
          } else if (e.ctrlKey || e.metaKey || selecionando) alternar(id);
        },
        onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
          if (e.key !== ' ' || e.target !== e.currentTarget) return;
          e.preventDefault();
          alternar(id);
        },
      },
    };
  };

  return { marcadas, doItem, alternar, desmarcarTodas, juntar, tirar };
}

/** O bloco como ele estava: o que a vaga que fecha continua mostrando. */
interface FotoDoBloco<T> {
  k: 'bloco';
  itens: readonly T[];
  seletores?: ReactNode;
  aviso?: ReactNode;
}

/**
 * O bloco das marcadas: com duas ou mais, elas saem da lista e se juntam aqui, num cartão só, com o `titulo` ("3
 * Produções marcadas"), o "Desmarcar todas", os `seletores` (na linha do título; no celular, no fim) e uma linha por
 * marcada, com o fio entre elas e o círculo que desmarca. O bloco abre e fecha a vaga dele; as linhas, as delas.
 */
export function BlocoDasMarcadas<T>({ itens, chave, nome, linha, titulo, rotulo, seletores, aviso, desmarcar, desmarcarTodas }: { itens: readonly T[]; chave: (x: T) => string; nome: (x: T) => string; linha: (x: T) => ReactNode; titulo: (n: number) => ReactNode; rotulo: string; seletores?: ReactNode; aviso?: ReactNode; desmarcar: (x: T) => void; desmarcarTodas: () => void }) {
  const foto: FotoDoBloco<T>[] = itens.length > 1 ? [{ k: 'bloco', itens, seletores, aviso }] : [];
  return (
    <Vagas itens={foto} chave={(f) => f.k}>
      {(f) => (
        <div className="bloco-marcadas" role="group" aria-label={rotulo} data-linha="marcadas">
          <div className="bloco-marcadas-cabeca">
            <b>{titulo(f.itens.length)}</b>
            <button type="button" className="botao-texto" onClick={desmarcarTodas}>
              Desmarcar todas
            </button>
          </div>
          {f.seletores && <div className="bloco-marcadas-seletores">{f.seletores}</div>}
          <Vagas itens={f.itens} chave={chave}>
            {(x) => (
              <div className="bloco-marcada" data-marcada={chave(x)}>
                <CirculoDeMarcar marcado rotulo={`Desmarcar ${nome(x)}`} marcar={() => desmarcar(x)} foco />
                {linha(x)}
              </div>
            )}
          </Vagas>
          {f.aviso}
        </div>
      )}
    </Vagas>
  );
}
