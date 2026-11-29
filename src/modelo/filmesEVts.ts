/* Os filmes sem designer, os VTs e os filtros "sem designer" e "meus cards" das Produções (#217). Aqui fica o que é
   puro: a regra do VT (pela claquete), a do filme (a Produção ligada a um filme) e os dois filtros, que valem na tela
   inteira. As mesmas peças servem à Lista (os blocos por praça) e às outras visões (#223). O mesmo módulo serve ao
   servidor e ao navegador: só sintaxe que o Node apaga. */
import { nomeComparavel } from './ligarPeloNome.ts';
import { palavrasDoComeco, pracasRegistradas, type Praca } from './pracas.ts';
import type { CardDaProducao, TelaDeProducoes } from './producoesPorPraca.ts';

/**
 * O VT (a peça exibida para acionistas, em reuniões e eventos): a claquete que começa com a palavra "VT", também depois
 * da praça escrita no começo ("RIO VT …"; a regra "começa com" das praças). Sem caixa, acento e pontuação: "VT-Festa" e
 * "vt festa" são VT; o "vt" no meio de uma palavra ("VTV", "Convite") ou fora do começo não é.
 */
export function ehVT(claquete: string, pracas: readonly Praca[] = pracasRegistradas()): boolean {
  let nome = nomeComparavel(claquete);
  for (const palavra of palavrasDoComeco(pracas).map(nomeComparavel).filter(Boolean)) {
    // só a palavra inteira com o separador ("RIO VT"; não "RIOVT"): o nome comparável já trocou a pontuação por espaço
    if (nome.startsWith(`${palavra} `)) {
      nome = nome.slice(palavra.length + 1);
      break;
    }
  }
  return nome === 'VT' || nome.startsWith('VT ');
}

/** O filme: a Produção ligada a um filme (o card de filme). */
export const ehFilme = (c: Pick<CardDaProducao, 'filme'>) => !!c.filme;

/** A Produção sem nenhum designer. */
export const semDesigner = (c: Pick<CardDaProducao, 'designers'>) => !c.designers.length;

/** O filme que ainda não tem designer: fica à vista, para alguém pegar. */
export const filmeSemDesigner = (c: Pick<CardDaProducao, 'filme' | 'designers'>) => ehFilme(c) && semDesigner(c);

/** A Produção é do designer? Qualquer um dos designers dela conta (a de vários designers é de todos), sem caixa nem
    acento. Sem designer (a pessoa não ligada), não. */
export const ehDoDesigner = (c: Pick<CardDaProducao, 'designers'>, designer: string | null | undefined) =>
  !!designer && c.designers.some((d) => nomeComparavel(d) === nomeComparavel(designer));

/* ---------- os filtros "sem designer" e "meus cards" ---------- */

export interface FiltrosDasProducoes {
  semDesigner: boolean;
  meus: boolean;
}
export const SEM_FILTROS: FiltrosDasProducoes = Object.freeze({ semDesigner: false, meus: false });

/**
 * A Produção passa nos filtros? Sem nenhum ligado, todas. Ligados, as de um ou de outro: "sem designer" e "meus cards"
 * juntos são o que a pessoa pode pegar ou já é dela. Sem o designer ligado à pessoa, "meus cards" não filtra.
 */
export function passaNosFiltros(c: CardDaProducao, f: FiltrosDasProducoes, voce: string | null): boolean {
  const meus = f.meus && !!voce;
  if (!f.semDesigner && !meus) return true;
  return (f.semDesigner && semDesigner(c)) || (meus && ehDoDesigner(c, voce));
}

const algumLigado = (f: FiltrosDasProducoes, voce: string | null) => f.semDesigner || (f.meus && !!voce);

/** A tela só com as Produções que passam nos filtros, nos mesmos blocos (o vazio fica, vazio); sem filtro ligado, a
    tela como veio. As contagens saem das colunas, então acompanham. */
export function soComOsFiltros<T extends TelaDeProducoes>(tela: T, f: FiltrosDasProducoes, voce: string | null): T {
  if (!algumLigado(f, voce)) return tela;
  return {
    ...tela,
    blocos: tela.blocos.map((b) => ({ ...b, colunas: { entrada: b.colunas.entrada.filter((c) => passaNosFiltros(c, f, voce)), produzindo: b.colunas.produzindo.filter((c) => passaNosFiltros(c, f, voce)), entregue: b.colunas.entregue.filter((c) => passaNosFiltros(c, f, voce)) } })),
  };
}

/** Quantas Produções da tela cada filtro mostra sozinho (o número da pílula). */
export function contasDosFiltros(tela: TelaDeProducoes, voce: string | null): Record<keyof FiltrosDasProducoes, number> {
  const todos = tela.blocos.flatMap((b) => [...b.colunas.entrada, ...b.colunas.produzindo, ...b.colunas.entregue]);
  return { semDesigner: todos.filter(semDesigner).length, meus: todos.filter((c) => ehDoDesigner(c, voce)).length };
}

/** A chave das preferências da pessoa com os filtros ligados ({ semDesigner, meus }); sem ela, nenhum. */
export const CHAVE_DOS_FILTROS = 'producoes.filtros';

const ehFiltros = (valor: unknown): valor is FiltrosDasProducoes => {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return false;
  const chaves = Object.keys(valor);
  const v = valor as Record<string, unknown>;
  return chaves.length === 2 && typeof v.semDesigner === 'boolean' && typeof v.meus === 'boolean';
};

/** A recusa dos filtros: '' quando valem. */
export const recusaDosFiltros = (valor: unknown): string => (ehFiltros(valor) ? '' : 'Filtros das Produções inválidos: mande { semDesigner, meus }, os dois sim ou não.');

/** Os filtros que a pessoa deixou ligados; o lembrado que já não vale conta como nenhum. */
export const filtrosDe = (preferencias: Record<string, unknown> | undefined): FiltrosDasProducoes => {
  const lembrados = preferencias?.[CHAVE_DOS_FILTROS];
  return ehFiltros(lembrados) ? { semDesigner: lembrados.semDesigner, meus: lembrados.meus } : SEM_FILTROS;
};
