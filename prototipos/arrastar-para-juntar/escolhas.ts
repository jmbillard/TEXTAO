/* As escolhas do Juntar (#608), a regra do protótipo: as partes do card, o que difere entre os dois, o padrão de cada
   parte (as listas juntam; os campos vêm do card que fica, como o Juntar faz hoje) e o card que resulta. No app, a regra
   mora em src/modelo e vale para o servidor (servidor/juntar-cards.mjs). */
import type { ArteDoCard } from '../../src/dados/armazenamento';
import type { CardDaProducao } from '../../src/modelo/producoesPorPraca';
import type { NomeIcone } from '../../src/ui/icones';
import { detalheDe, prazoEscrito } from './dados';

export type IdDaParte = 'nome' | 'atracao' | 'prazo' | 'descricao' | 'roteiro' | 'artes' | 'alteracoes' | 'anexos' | 'designers';

export interface Parte {
  id: IdDaParte;
  /** o nome na tela */
  nome: string;
  /** o ícone da mesma parte no card aberto */
  icone: NomeIcone;
  lista: boolean;
  /** o que diz quando o card não tem */
  vazio: string;
  /** os valores do card, para comparar: os itens da lista, ou o valor do campo ([] sem ele) */
  valores: (c: CardDaProducao) => string[];
}

const ARTE_FEITA = ' · feita';
const nomeDaArte = (a: string) => a.replace(ARTE_FEITA, '');

export const PARTES: Parte[] = [
  { id: 'nome', nome: 'Nome / Claquete', icone: 'filme', lista: false, vazio: 'sem nome', valores: (c) => [c.claquete] },
  { id: 'atracao', nome: 'Atração', icone: 'atracao', lista: false, vazio: 'sem atração', valores: (c) => (c.atracao ? [c.atracao] : []) },
  { id: 'prazo', nome: 'Prazo', icone: 'calendario', lista: false, vazio: 'sem prazo', valores: (c) => (c.prazo ? [prazoEscrito(c.prazo)] : []) },
  { id: 'descricao', nome: 'Descrição', icone: 'texto', lista: false, vazio: 'sem descrição', valores: (c) => (detalheDe(c.id).descricao ? [detalheDe(c.id).descricao] : []) },
  { id: 'roteiro', nome: 'Roteiro', icone: 'folha', lista: false, vazio: 'sem roteiro', valores: (c) => (detalheDe(c.id).roteiro ? [detalheDe(c.id).roteiro] : []) },
  { id: 'artes', nome: 'Artes', icone: 'arte', lista: true, vazio: 'nenhuma arte', valores: (c) => (c.artes.lista ?? []).map((a) => `${a.nome}${a.feita ? ARTE_FEITA : ''}`) },
  { id: 'alteracoes', nome: 'Alterações', icone: 'lapis', lista: true, vazio: 'nenhuma alteração', valores: (c) => detalheDe(c.id).alteracoes },
  { id: 'anexos', nome: 'Anexos', icone: 'arquivo', lista: true, vazio: 'nenhum anexo', valores: (c) => detalheDe(c.id).anexos.map((a) => a.nome) },
  { id: 'designers', nome: 'Designers', icone: 'pessoas', lista: true, vazio: 'sem designer', valores: (c) => c.designers },
];

/** A escolha de uma parte: 'juntar' (só nas listas) ou o id do card de onde ela vem. */
export type Escolha = string;
export type Escolhas = Partial<Record<IdDaParte, Escolha>>;

const igual = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** As partes que diferem entre os dois cards: as iguais não viram escolha. */
export const partesQueDiferem = (fica: CardDaProducao, sai: CardDaProducao) => PARTES.filter((p) => !igual(p.valores(fica), p.valores(sai)));

/** O padrão de cada parte: a lista junta; o campo vem do card que fica, menos quando ele está vazio ali e preenchido no
 *  que sai (decisão de 22/12): aí vem o valor preenchido. A pessoa pode trocar. */
export const padraoDe = (p: Parte, fica: CardDaProducao, sai: CardDaProducao): Escolha => (p.lista ? 'juntar' : !p.valores(fica).length && p.valores(sai).length ? sai.id : fica.id);

/** A escolha valendo: a que a pessoa mexeu ou o padrão. */
export const escolhaDe = (p: Parte, escolhas: Escolhas, fica: CardDaProducao, sai: CardDaProducao): Escolha => escolhas[p.id] ?? padraoDe(p, fica, sai);

/** Os valores que ficam, pela escolha: na lista que junta, os do card que fica e os que faltam do que sai (a mesma arte conta uma vez). */
export function valoresQueFicam(p: Parte, escolha: Escolha, fica: CardDaProducao, sai: CardDaProducao): string[] {
  if (escolha !== 'juntar') return p.valores(escolha === fica.id ? fica : sai);
  const deFica = p.valores(fica);
  const nomes = new Set(deFica.map(nomeDaArte));
  return [...deFica, ...p.valores(sai).filter((v) => !nomes.has(nomeDaArte(v)))];
}

/** As artes como o card aberto mostra (a `ArteDaProducao`), a partir dos valores da parte. */
export const comoArtes = (valores: string[]): ArteDoCard[] => valores.map((v) => ({ nome: nomeDaArte(v), itens: [], feita: v.endsWith(ARTE_FEITA), fogo: 1 }));

const entregue = (nome: string, ...cards: CardDaProducao[]) => cards.some((c) => c.artes.lista?.some((a) => a.nome === nome && a.feita));

/** As mudanças da pessoa nas artes, pelo nome de antes: o nome novo, ou null na apagada. Pelo nome, e não pela lista
 *  pronta, para valerem também depois do inverter. */
export type MudancasNasArtes = Readonly<Record<string, string | null>>;

/** Uma arte do card que resulta; `id` é o nome dela nos cards de antes. */
export interface ArteQueFica {
  id: string;
  arte: ArteDoCard;
}

/** As artes que ficam, pela escolha. A arte entregue num dos cards fica entregue, seja qual for o que fica (23/12). As
 *  mudanças da pessoa valem na lista dos dois juntos, onde ela edita. */
export function artesQueFicam(escolha: Escolha, fica: CardDaProducao, sai: CardDaProducao, mudancas: MudancasNasArtes = {}): ArteQueFica[] {
  const parte = PARTES.find((p) => p.id === 'artes')!;
  return comoArtes(valoresQueFicam(parte, escolha, fica, sai)).flatMap((a) => {
    const nome = escolha === 'juntar' && a.nome in mudancas ? mudancas[a.nome] : a.nome;
    return nome === null ? [] : [{ id: a.nome, arte: { ...a, nome, feita: entregue(a.nome, fica, sai) } }];
  });
}

/** O card que fica, como vai ficar depois de juntar. */
export function cardQueResulta(fica: CardDaProducao, sai: CardDaProducao, escolhas: Escolhas, mudancas: MudancasNasArtes = {}): CardDaProducao {
  const parte = (id: IdDaParte) => PARTES.find((p) => p.id === id)!;
  const escolhaDaParte = (id: IdDaParte) => escolhaDe(parte(id), escolhas, fica, sai);
  const de = (id: IdDaParte) => (escolhaDaParte(id) === sai.id ? sai : fica);
  const lista = artesQueFicam(escolhaDaParte('artes'), fica, sai, mudancas).map(({ arte }) => ({ nome: arte.nome, feita: arte.feita }));
  return {
    ...fica,
    claquete: de('nome').claquete,
    atracao: de('atracao').atracao,
    prazo: de('prazo').prazo,
    designers: valoresQueFicam(parte('designers'), escolhaDaParte('designers'), fica, sai),
    artes: { aProduzir: lista.length, entregues: lista.filter((a) => a.feita).length, lista },
  };
}

/** Os nomes das artes entregues, num card ou no outro, que não ficam no card que resulta. A renomeada fica. */
export function entreguesQueSaem(fica: CardDaProducao, sai: CardDaProducao, escolhas: Escolhas, mudancas: MudancasNasArtes = {}): Set<string> {
  const ficam = new Set(artesQueFicam(escolhaDe(PARTES.find((p) => p.id === 'artes')!, escolhas, fica, sai), fica, sai, mudancas).map((a) => a.id));
  return new Set([fica, sai].flatMap((c) => c.artes.lista ?? []).filter((a) => a.feita && !ficam.has(a.nome)).map((a) => a.nome));
}

/** O aviso do botão: "1 arte entregue sai do card", "2 artes entregues saem do card". */
export const avisoDasEntregues = (n: number) => (n === 1 ? '1 arte entregue sai do card' : `${n} artes entregues saem do card`);

/** As artes do card na confirmação: "1 de 3 artes entregues". */
export const fraseDasEntregues = (c: CardDaProducao) => (c.artes.aProduzir ? `${c.artes.entregues} de ${c.artes.aProduzir} artes entregues` : 'sem artes');
