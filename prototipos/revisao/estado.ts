/* O estado da revisão, em memória: o que foi preenchido, o que foi fechado (ignorado, apagado, conferido) e os passos,
   um por ação, para o desfazer. Corrigir vários de uma vez é um passo só. */
import { useMemo, useState } from 'react';
import { ITENS, type Campo, type Item, type Tipo } from './dados';

export interface Passo {
  n: number;
  texto: string;
  campos: { id: string; campo: Campo }[];
  fechados: string[];
  /** quanto tempo a caixinha espera (o apagar fica 60 s) */
  prazo?: number;
}

interface Estado {
  valores: Record<string, string>;
  fechados: Record<string, string>;
  passos: Passo[];
  /** o passo que a caixinha do desfazer mostra */
  naCaixinha: number | null;
  /** nas Duplicadas, o card marcado para sair */
  sai: Record<string, number>;
}

export interface Revisao extends Estado {
  faltasDe(item: Item): Campo[];
  valorDe(item: Item, campo: Campo): string | undefined;
  /** os itens abertos de um tipo (ou de todos) */
  abertos(tipo: Tipo | 'tudo' | 'novos'): Item[];
  conta(tipo: Tipo | 'tudo' | 'novos'): number;
  temTipo(item: Item, tipo: Tipo): boolean;
  preencher(pares: { item: Item; campo: Campo; valor: string }[], texto: string): void;
  fechar(itens: Item[], como: string, texto: string, prazo?: number): void;
  desfazer(n: number): void;
  fecharCaixinha(): void;
  marcarSai(item: Item, i: number): void;
  saiDe(item: Item): number;
}

let serie = 0;

export function useRevisao(): Revisao {
  const [e, setE] = useState<Estado>({ valores: {}, fechados: {}, passos: [], naCaixinha: null, sai: {} });
  return useMemo(() => {
    const faltasDe = (item: Item) => item.faltas.filter((c) => e.valores[`${item.id}:${c}`] === undefined);
    const valorDe = (item: Item, campo: Campo) => e.valores[`${item.id}:${campo}`] ?? item.tem[campo];
    const temTipo = (item: Item, tipo: Tipo) => !e.fechados[item.id] && (item.tipo ? item.tipo === tipo : faltasDe(item).includes(tipo as Campo));
    const abertos = (tipo: Tipo | 'tudo' | 'novos') =>
      ITENS.filter((i) => {
        if (e.fechados[i.id]) return false;
        if (tipo === 'tudo') return i.tipo ? true : faltasDe(i).length > 0;
        if (tipo === 'novos') return !!i.novo && (i.tipo ? true : faltasDe(i).length > 0);
        return temTipo(i, tipo);
      });
    const passo = (p: Omit<Passo, 'n'>, mudar: (a: Estado) => Partial<Estado>) => {
      const n = ++serie;
      setE((a) => ({ ...a, ...mudar(a), passos: [{ ...p, n }, ...a.passos], naCaixinha: n }));
    };
    return {
      ...e,
      faltasDe,
      valorDe,
      temTipo,
      abertos,
      conta: (tipo) => abertos(tipo).length,
      preencher: (pares, texto) =>
        passo({ texto, campos: pares.map((p) => ({ id: p.item.id, campo: p.campo })), fechados: [] }, (a) => ({ valores: { ...a.valores, ...Object.fromEntries(pares.map((p) => [`${p.item.id}:${p.campo}`, p.valor])) } })),
      fechar: (itens, como, texto, prazo) => passo({ texto, campos: [], fechados: itens.map((i) => i.id), prazo }, (a) => ({ fechados: { ...a.fechados, ...Object.fromEntries(itens.map((i) => [i.id, como])) } })),
      desfazer: (n) =>
        setE((a) => {
          const p = a.passos.find((x) => x.n === n);
          if (!p) return a;
          const valores = { ...a.valores };
          for (const c of p.campos) delete valores[`${c.id}:${c.campo}`];
          const fechados = { ...a.fechados };
          for (const id of p.fechados) delete fechados[id];
          return { ...a, valores, fechados, passos: a.passos.filter((x) => x.n !== n), naCaixinha: a.naCaixinha === n ? null : a.naCaixinha };
        }),
      fecharCaixinha: () => setE((a) => ({ ...a, naCaixinha: null })),
      marcarSai: (item, i) => setE((a) => ({ ...a, sai: { ...a.sai, [item.id]: i } })),
      saiDe: (item) => e.sai[item.id] ?? item.sai ?? -1,
    };
  }, [e]);
}
