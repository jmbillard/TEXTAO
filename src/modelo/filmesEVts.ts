/* Os filtros "sem designer" e "meus cards" das Produções (#217), que valem na tela inteira. Os blocos dos Filmes e dos VTs
   vêm das praças sem opção no Trello (#282, src/modelo/pracas.ts). As mesmas peças servem à Lista (os blocos por
   praça) e às outras visões (#223). O mesmo módulo serve ao servidor e ao navegador: só sintaxe que o Node apaga. */
import { nomeComparavel } from './ligarPeloNome.ts';
import type { CardDaProducao, TelaDeProducoes } from './producoesPorPraca.ts';

/** A Produção sem nenhum designer. */
export const semDesigner = (c: Pick<CardDaProducao, 'designers'>) => !c.designers.length;

/** A Produção é do designer? Qualquer um dos designers dela conta (a de vários designers é de todos), sem caixa nem
    acento. Sem designer (a pessoa não ligada), não. */
export const ehDoDesigner = (c: Pick<CardDaProducao, 'designers'>, designer: string | null | undefined) =>
  !!designer && c.designers.some((d) => nomeComparavel(d) === nomeComparavel(designer));

/** Todos os cards da tela, de todos os blocos e colunas. */
const cardsDaTela = (tela: TelaDeProducoes) => tela.blocos.flatMap((b) => [...b.colunas.entrada, ...b.colunas.produzindo, ...b.colunas.entregue]);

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
  return algumLigado(f, voce) ? soOsQue(tela, (c) => passaNosFiltros(c, f, voce)) : tela;
}

/** A tela só com os cards que passam, nos mesmos blocos e colunas (o vazio fica, vazio). */
const soOsQue = <T extends TelaDeProducoes>(tela: T, passa: (c: CardDaProducao) => boolean): T => ({
  ...tela,
  blocos: tela.blocos.map((b) => ({ ...b, colunas: { entrada: b.colunas.entrada.filter(passa), produzindo: b.colunas.produzindo.filter(passa), entregue: b.colunas.entregue.filter(passa) } })),
});

/** Quantas Produções da tela cada filtro mostra sozinho (o número da pílula). */
export function contasDosFiltros(tela: TelaDeProducoes, voce: string | null): Record<keyof FiltrosDasProducoes, number> {
  const todos = cardsDaTela(tela);
  return { semDesigner: todos.filter(semDesigner).length, meus: todos.filter((c) => ehDoDesigner(c, voce)).length };
}

/* ---------- o filtro das prioridades (#285): o mesmo "N prioridades" da Agenda da fila ---------- */

/** Quantos cards de prioridade (a ALTA) a tela tem: o número do "N prioridades". */
export const contaDasPrioridades = (tela: TelaDeProducoes): number => cardsDaTela(tela).filter((c) => c.alta).length;

/** Ligado, a tela só com os cards de prioridade, nos mesmos blocos e colunas (o vazio fica, vazio); desligado, a tela
    como veio. Vale junto com os outros filtros: ele filtra o que eles deixaram. Não fica lembrado (como na Agenda). */
export function soAsPrioridadesDaTela<T extends TelaDeProducoes>(tela: T, ligado: boolean): T {
  return ligado ? soOsQue(tela, (c) => c.alta) : tela;
}

/* ---------- o aviso dos filtros que escondem tudo (#317) ---------- */

/** Os filtros ligados de uma tela: "sem designer" e "meus cards" (os que valem de fato) e as prioridades. */
export interface FiltrosLigados extends FiltrosDasProducoes {
  prioridades: boolean;
  /** #521: alguma praça desligada nos filtros da Dock */
  pracas?: boolean;
}

/** Os filtros ligados que escondem todos os cards da tela; null quando nenhum está ligado ou algum card ficou à vista
    (o filtro que esconde só parte não pede aviso: as contagens já mostram o que sobrou). */
export function filtrosQueEscondemTudo(tela: TelaDeProducoes, ligados: FiltrosLigados): FiltrosLigados | null {
  if (!ligados.semDesigner && !ligados.meus && !ligados.prioridades && !ligados.pracas) return null;
  return cardsDaTela(tela).length ? null : ligados;
}

/** A linha curta do aviso, de estado: o que os filtros ligados não acharam ("nenhum card seu", "nenhuma prioridade",
    "nenhuma prioridade sua nem sem designer"). Sem nenhum ligado, vazia. */
export function fraseDoFiltroQueEsconde({ semDesigner, meus, prioridades, pracas }: FiltrosLigados): string {
  if (!semDesigner && !meus && !prioridades && !pracas) return '';
  const de = `${meus ? (prioridades ? ' sua' : ' seu') : ''}${semDesigner ? `${meus ? ' nem' : ''} sem designer` : ''}${pracas ? ' nas praças ligadas' : ''}`;
  return `${prioridades ? 'nenhuma prioridade' : 'nenhum card'}${de}`;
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
