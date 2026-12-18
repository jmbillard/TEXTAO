/* As escolhas do Juntar (#608), a regra do protótipo: as partes do card, o que difere entre os dois, o padrão de cada
   parte (as listas juntam; os campos vêm do card que fica, como o Juntar faz hoje), o card que resulta e o que acontece
   em cada sistema. No app, a regra mora em src/modelo e vale para o servidor (servidor/juntar-cards.mjs). */
import type { CardDaProducao } from '../../src/modelo/producoesPorPraca';
import { detalheDe } from './dados';

export type IdDaParte = 'nome' | 'atracao' | 'prazo' | 'descricao' | 'roteiro' | 'artes' | 'alteracoes' | 'anexos' | 'designers';

export interface Parte {
  id: IdDaParte;
  /** o nome na tela */
  nome: string;
  /** como a frase diz ("as artes", "o prazo") */
  oQue: string;
  lista: boolean;
  /** o que diz quando o card não tem */
  vazio: string;
  /** os valores do card: os itens da lista, ou o valor do campo ([] sem ele) */
  valores: (c: CardDaProducao) => string[];
}

const ARTE_FEITA = ' · feita';
const nomeDaArte = (a: string) => a.replace(ARTE_FEITA, '');

export const PARTES: Parte[] = [
  { id: 'nome', nome: 'Nome e claquete', oQue: 'o nome e a claquete', lista: false, vazio: 'sem nome', valores: (c) => [c.claquete] },
  { id: 'atracao', nome: 'Atração', oQue: 'a atração', lista: false, vazio: 'sem atração', valores: (c) => (c.atracao ? [c.atracao] : []) },
  { id: 'prazo', nome: 'Prazo', oQue: 'o prazo', lista: false, vazio: 'sem prazo', valores: (c) => (c.prazo ? [detalheDe(c.id).prazo] : []) },
  { id: 'descricao', nome: 'Descrição', oQue: 'a descrição', lista: false, vazio: 'sem descrição', valores: (c) => (detalheDe(c.id).descricao ? [detalheDe(c.id).descricao] : []) },
  { id: 'roteiro', nome: 'Roteiro', oQue: 'o roteiro', lista: false, vazio: 'sem roteiro', valores: (c) => (detalheDe(c.id).roteiro ? [detalheDe(c.id).roteiro] : []) },
  { id: 'artes', nome: 'Artes', oQue: 'as artes', lista: true, vazio: 'nenhuma arte', valores: (c) => (c.artes.lista ?? []).map((a) => `${a.nome}${a.feita ? ARTE_FEITA : ''}`) },
  { id: 'alteracoes', nome: 'Alterações', oQue: 'as alterações', lista: true, vazio: 'nenhuma alteração', valores: (c) => detalheDe(c.id).alteracoes },
  { id: 'anexos', nome: 'Anexos', oQue: 'os anexos', lista: true, vazio: 'nenhum anexo', valores: (c) => detalheDe(c.id).anexos },
  { id: 'designers', nome: 'Designers', oQue: 'os designers', lista: true, vazio: 'sem designer', valores: (c) => c.designers },
];

/** A escolha de uma parte: 'juntar' (só nas listas) ou o id do card de onde ela vem. */
export type Escolha = string;
export type Escolhas = Partial<Record<IdDaParte, Escolha>>;

const igual = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** As partes que diferem entre os dois cards (as iguais não viram escolha) e as iguais. */
export function separarAsPartes(fica: CardDaProducao, sai: CardDaProducao) {
  const diferem = PARTES.filter((p) => !igual(p.valores(fica), p.valores(sai)));
  const iguais = PARTES.filter((p) => !diferem.includes(p));
  return { diferem, iguais };
}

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

/** O card que fica, como vai ficar depois de juntar. */
export function cardQueResulta(fica: CardDaProducao, sai: CardDaProducao, escolhas: Escolhas): CardDaProducao {
  const de = (id: IdDaParte) => (escolhaDe(PARTES.find((p) => p.id === id)!, escolhas, fica) === sai.id ? sai : fica);
  const artes = valoresQueFicam(PARTES.find((p) => p.id === 'artes')!, escolhaDe(PARTES.find((p) => p.id === 'artes')!, escolhas, fica), fica, sai);
  const lista = artes.map((a) => ({ nome: nomeDaArte(a), feita: a.endsWith(ARTE_FEITA) }));
  return {
    ...fica,
    claquete: de('nome').claquete,
    atracao: de('atracao').atracao,
    prazo: de('prazo').prazo,
    designers: valoresQueFicam(PARTES.find((p) => p.id === 'designers')!, escolhaDe(PARTES.find((p) => p.id === 'designers')!, escolhas, fica), fica, sai),
    artes: { aProduzir: lista.length, entregues: lista.filter((a) => a.feita).length, lista },
  };
}

/** O que o card do Trello ganha quando o campo vem do card que sai. */
const NOVO_NO_TRELLO: Partial<Record<IdDaParte, string>> = { nome: 'o nome novo', prazo: 'o prazo novo', descricao: 'a descrição nova' };

const juntos = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`);
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** O que acontece em cada sistema, com as escolhas (a tabela PROMeiro, Trello e Teable da confirmação). */
export function efeitosDoJuntar(fica: CardDaProducao, sai: CardDaProducao, escolhas: Escolhas): [string, string][] {
  const { diferem } = separarAsPartes(fica, sai);
  const listas = diferem.filter((p) => p.lista);
  const campos = diferem.filter((p) => !p.lista);
  const com = (lista: Parte[], e: (p: Parte) => boolean) => lista.filter(e).map((p) => p.oQue);
  const passam = com(listas, (p) => escolhaDe(p, escolhas, fica) === 'juntar');
  const soDoQueSai = com(listas, (p) => escolhaDe(p, escolhas, fica) === sai.id);
  const naoPassam = com(listas, (p) => escolhaDe(p, escolhas, fica) === fica.id);
  const vemDoQueSai = com(campos, (p) => escolhaDe(p, escolhas, fica) === sai.id);
  const promeiro = [
    passam.length ? `${maiuscula(juntos(passam))} do card que sai passam para o que fica, com o estado e quem fez.` : '',
    soDoQueSai.length ? `${maiuscula(juntos(soDoQueSai))}: ficam só os itens do card que sai.` : '',
    naoPassam.length ? `${maiuscula(juntos(naoPassam))} do card que sai não passam.` : '',
    vemDoQueSai.length ? `${maiuscula(juntos(vemDoQueSai))} vêm do card que sai.` : '',
    'A Produção do card que sai é apagada e não conta duas vezes.',
  ];
  const artes = escolhaDe(PARTES.find((p) => p.id === 'artes')!, escolhas, fica);
  const noTrello = [
    ...(artes === 'juntar' ? ['os itens do checklist do card que sai'] : artes === sai.id ? ['o checklist do card que sai no lugar do dele'] : []),
    ...campos.filter((p) => escolhaDe(p, escolhas, fica) === sai.id && p.id in NOVO_NO_TRELLO).map((p) => NOVO_NO_TRELLO[p.id]!),
  ];
  const trello = [noTrello.length ? `O card que fica ganha ${juntos(noTrello)}.` : 'O card que fica não muda.', 'O card que sai ganha um comentário com o link do outro e é arquivado.'];
  return [
    ['PROMeiro', promeiro.filter(Boolean).join(' ')],
    ['Trello', trello.join(' ')],
    ['Teable', 'Nada muda.'],
  ];
}
