/* As escolhas do Juntar (#608), a regra do protótipo: as partes do card, o que difere entre os dois, o padrão de cada
   parte (as listas juntam; os campos vêm do card que fica, como o Juntar faz hoje) e o card que resulta. No app, a regra
   mora em src/modelo e vale para o servidor (servidor/juntar-cards.mjs). */
import type { ArteDoCard } from '../../src/dados/armazenamento';
import type { CardDaProducao } from '../../src/modelo/producoesPorPraca';
import type { NomeIcone } from '../../src/ui/icones';
import { detalheDe } from './dados';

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
  { id: 'prazo', nome: 'Prazo', icone: 'calendario', lista: false, vazio: 'sem prazo', valores: (c) => (c.prazo ? [detalheDe(c.id).prazo] : []) },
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

/** A escolha valendo: a que a pessoa mexeu ou o padrão (a lista junta; o campo vem do card que fica). */
export const escolhaDe = (p: Parte, escolhas: Escolhas, fica: CardDaProducao): Escolha => escolhas[p.id] ?? (p.lista ? 'juntar' : fica.id);

/** Os valores que ficam, pela escolha: na lista que junta, os do card que fica e os que faltam do que sai (a mesma arte conta uma vez). */
export function valoresQueFicam(p: Parte, escolha: Escolha, fica: CardDaProducao, sai: CardDaProducao): string[] {
  if (escolha === 'juntar') {
    const deFica = p.valores(fica);
    const nomes = new Set(deFica.map(nomeDaArte));
    return [...deFica, ...p.valores(sai).filter((v) => !nomes.has(nomeDaArte(v)))];
  }
  return p.valores(escolha === fica.id ? fica : sai);
}

/** As artes como o card aberto mostra (a `ArteDaProducao`), a partir dos valores da parte. */
export const comoArtes = (valores: string[]): ArteDoCard[] => valores.map((v) => ({ nome: nomeDaArte(v), itens: [], feita: v.endsWith(ARTE_FEITA), fogo: 1 }));

/** O card que fica, como vai ficar depois de juntar; `artesJuntas`, a lista dos dois juntos depois de mexida. */
export function cardQueResulta(fica: CardDaProducao, sai: CardDaProducao, escolhas: Escolhas, artesJuntas?: ArteDoCard[]): CardDaProducao {
  const parte = (id: IdDaParte) => PARTES.find((p) => p.id === id)!;
  const de = (id: IdDaParte) => (escolhaDe(parte(id), escolhas, fica) === sai.id ? sai : fica);
  const escolhaDasArtes = escolhaDe(parte('artes'), escolhas, fica);
  const lista = (escolhaDasArtes === 'juntar' && artesJuntas ? artesJuntas : comoArtes(valoresQueFicam(parte('artes'), escolhaDasArtes, fica, sai))).map((a) => ({ nome: a.nome, feita: a.feita }));
  return {
    ...fica,
    claquete: de('nome').claquete,
    atracao: de('atracao').atracao,
    prazo: de('prazo').prazo,
    designers: valoresQueFicam(parte('designers'), escolhaDe(parte('designers'), escolhas, fica), fica, sai),
    artes: { aProduzir: lista.length, entregues: lista.filter((a) => a.feita).length, lista },
  };
}
