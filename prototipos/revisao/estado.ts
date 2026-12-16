/* O estado das Pendências, em memória. Tudo o que a pessoa decide vira uma marca (`chave → valor`): o valor de uma
   falta (`a3:keys`), a falta que não precisa (`p11:atracao` com "∅motivo"), o card apagado (`card:PR-4127`), o caso ou
   o aviso fechado (`fim:d1`). Cada ação é um passo, com um item por registro mexido: o desfazer vale para o passo
   inteiro ou para um item só, e continua nos Resolvidos sem prazo. */
import { useMemo, useState } from 'react';
import { ATRACOES, type Atracao, type Aviso, type CampoDaAtracao, type CampoDaProducao, type Card, type Caso, type ListaId, type Producao } from './dados';

export interface ItemDoPasso {
  rotulo: string;
  pares: [string, string][];
}
export interface Passo {
  n: number;
  lista: ListaId;
  texto: string;
  itens: ItemDoPasso[];
  /** como o desfazer se chama nos Resolvidos ("Recriar a Produção", "Voltar a cobrar") */
  verbo: string;
  hora: string;
}

interface Estado {
  marcas: Record<string, string>;
  passos: Passo[];
  naCaixinha: number | null;
}

export interface Revisao extends Estado {
  valor(id: string, campo: string): string | undefined;
  faltasDaAtracao(a: Atracao): CampoDaAtracao[];
  /** vertical não leva redator; a falta dispensada ("não precisa") também sai */
  faltasDaProducao(p: Producao): CampoDaProducao[];
  cardsAbertos(c: Caso): Card[];
  casoAberto(c: Caso): boolean;
  avisoAberto(a: Aviso): boolean;
  /** a atração que hoje tem esta key (a do cadastro ou a gravada nesta sessão) */
  donaDaKey(key: string, menos?: string): string | undefined;
  registrar(lista: ListaId, texto: string, itens: ItemDoPasso[], verbo?: string): void;
  desfazer(n: number, i?: number): void;
  /** desfaz só a marca de uma chave (o "corrigir" do valor gravado) */
  desfazerChave(chave: string): void;
  fecharCaixinha(): void;
}

export const NAO_PRECISA = '∅';
let serie = 0;
const horaDoPasso = () => `${String(10 + Math.floor(serie / 6)).padStart(2, '0')}:${String((serie * 7) % 60).padStart(2, '0')}`;

export function useRevisao(): Revisao {
  const [e, setE] = useState<Estado>({ marcas: {}, passos: [], naCaixinha: null });
  return useMemo(() => {
    const valor = (id: string, campo: string) => e.marcas[`${id}:${campo}`];
    const tirar = (a: Estado, n: number, i?: number): Estado => {
      const p = a.passos.find((x) => x.n === n);
      if (!p) return a;
      const saem = i === undefined ? p.itens : [p.itens[i]];
      const marcas = { ...a.marcas };
      for (const item of saem) for (const [k] of item.pares) delete marcas[k];
      const itens = i === undefined ? [] : p.itens.filter((_, j) => j !== i);
      return { marcas, passos: itens.length ? a.passos.map((x) => (x.n === n ? { ...x, itens } : x)) : a.passos.filter((x) => x.n !== n), naCaixinha: a.naCaixinha === n && !itens.length ? null : a.naCaixinha };
    };
    return {
      ...e,
      valor,
      faltasDaAtracao: (a) => a.faltas.filter((c) => valor(a.id, c) === undefined),
      faltasDaProducao: (p) => p.faltas.filter((c) => valor(p.id, c) === undefined && !(c === 'redator' && p.vertical)),
      cardsAbertos: (c) => c.cards.filter((card, i) => !e.marcas[`card:${c.id}:${i}`] && !(e.marcas[`card:${card.codigo}`] && !c.mesmoCard)),
      casoAberto(c) {
        return !e.marcas[`fim:${c.id}`] && this.cardsAbertos(c).length > 1;
      },
      // o apagar que falhou se resolve também quando o card sai pelas Duplicadas
      avisoAberto: (a) => !e.marcas[`fim:${a.id}`] && !(a.tipo === 'apagar' && e.marcas[`card:${a.codigo}`]),
      donaDaKey: (key, menos) => {
        const k = key.trim().toUpperCase();
        const tem = (texto: string | undefined) => !!texto && texto.split(',').some((x) => x.trim().toUpperCase() === k);
        return ATRACOES.find((a) => a.id !== menos && (tem(a.tem.keys) || tem(valor(a.id, 'keys'))))?.nome;
      },
      registrar: (lista, texto, itens, verbo = 'Desfazer') => {
        if (!itens.length) return;
        const n = ++serie;
        setE((a) => ({ marcas: { ...a.marcas, ...Object.fromEntries(itens.flatMap((i) => i.pares)) }, passos: [{ n, lista, texto, itens, verbo, hora: horaDoPasso() }, ...a.passos], naCaixinha: n }));
      },
      desfazer: (n, i) => setE((a) => tirar(a, n, i)),
      desfazerChave: (chave) =>
        setE((a) => {
          for (const p of a.passos) {
            const i = p.itens.findIndex((item) => item.pares.some(([k]) => k === chave));
            if (i >= 0) return tirar(a, p.n, i);
          }
          return a;
        }),
      fecharCaixinha: () => setE((a) => ({ ...a, naCaixinha: null })),
    };
  }, [e]);
}
