/* As escolhas do Juntar cards (#608; GLOSSARY "Associar e juntar cards"): as partes de um card, o que difere entre os
   dois, o padrão de cada parte e o que fica depois de juntar. As listas (artes, alterações, anexos e designers) juntam ou
   ficam só as de um card; os campos (nome e claquete, atração, prazo, descrição e roteiro) vêm de um card só. A mesma
   arte entregue num card e por fazer no outro fica entregue, seja qual for o card que fica (decisão do usuário,
   23/12/2026). A tela mostra o que esta regra diz, e o servidor (servidor/juntar-cards.mjs) grava por ela. O mesmo módulo
   serve aos dois: só sintaxe que o Node apaga. */
import { ehAlteracao, recusaDoTamanho, semEspacoSobrando } from './alteracoes.ts';
import { chaveDeArte } from './diferencas.ts';
import { nomeComparavel } from './ligarPeloNome.ts';

/** Uma arte (ou alteração) do card; `marcada`: feita por marca, e não só porque o card está Entregue (#382). */
export interface ArteDoJuntar {
  nome: string;
  feita: boolean;
  marcada: boolean;
}

export interface AnexoDoJuntar {
  id: string;
  nome: string;
  mime: string;
  tamanho: number;
  em: string;
  quem: string;
  caminho: string;
}

/** Um card com as partes que a confirmação compara (a leitura do servidor). */
export interface CardComPartes {
  id: string;
  claquete: string;
  /** o apelido da Claquete, '' sem ele */
  apelido: string;
  praca: string;
  etapa: string;
  atracao: string;
  /** o instante (ISO); null sem prazo */
  prazo: string | null;
  descricao: string;
  roteiro: { id: string; em: string | null; versao: number } | null;
  artes: ArteDoJuntar[];
  /** com o prefixo do checklist */
  alteracoes: ArteDoJuntar[];
  anexos: AnexoDoJuntar[];
  designers: string[];
}

export type IdDaParte = 'nome' | 'atracao' | 'prazo' | 'descricao' | 'roteiro' | 'artes' | 'alteracoes' | 'anexos' | 'designers';

/** De onde vem a parte: do card que fica, do que sai ou, nas listas, dos dois juntos. */
export type Escolha = 'fica' | 'sai' | 'juntar';
export type Escolhas = Partial<Record<IdDaParte, Escolha>>;

/** As artes renomeadas e apagadas na lista dos dois juntos, pela chave do nome de antes: o nome novo, ou null na
    apagada. Pela chave, e não pela lista pronta, para valerem também depois do inverter. */
export type MudancasNasArtes = Readonly<Record<string, string | null>>;

export interface Parte {
  id: IdDaParte;
  nome: string;
  lista: boolean;
  /** o que diz quando o card não tem */
  vazio: string;
  /** os valores do card, para comparar ([] sem nenhum) */
  valores: (c: CardComPartes) => string[];
}

const comEstado = (artes: readonly ArteDoJuntar[]) => artes.map((a) => `${chaveDeArte(a.nome)}|${a.feita}`);
const sozinho = (valor: string) => (valor ? [valor] : []);

export const PARTES: readonly Parte[] = [
  { id: 'nome', nome: 'Nome / Claquete', lista: false, vazio: 'sem nome', valores: (c) => sozinho([c.claquete, c.apelido].filter(Boolean).join('|')) },
  { id: 'atracao', nome: 'Atração', lista: false, vazio: 'sem atração', valores: (c) => sozinho(c.atracao) },
  { id: 'prazo', nome: 'Prazo', lista: false, vazio: 'sem prazo', valores: (c) => (c.prazo ? [String(Date.parse(c.prazo))] : []) },
  { id: 'descricao', nome: 'Descrição', lista: false, vazio: 'sem descrição', valores: (c) => sozinho(c.descricao.trim()) },
  { id: 'roteiro', nome: 'Roteiro', lista: false, vazio: 'sem roteiro', valores: (c) => (c.roteiro ? [c.roteiro.id] : []) },
  { id: 'artes', nome: 'Artes', lista: true, vazio: 'nenhuma arte', valores: (c) => comEstado(c.artes) },
  { id: 'alteracoes', nome: 'Alterações', lista: true, vazio: 'nenhuma alteração', valores: (c) => comEstado(c.alteracoes) },
  { id: 'anexos', nome: 'Anexos', lista: true, vazio: 'nenhum anexo', valores: (c) => c.anexos.map((a) => a.id) },
  { id: 'designers', nome: 'Designers', lista: true, vazio: 'sem designer', valores: (c) => c.designers.map(nomeComparavel) },
];
const parteDe = (id: IdDaParte) => PARTES.find((p) => p.id === id)!;

/** As partes que diferem entre os dois cards: as iguais não viram escolha. */
export const partesQueDiferem = (fica: CardComPartes, sai: CardComPartes) =>
  PARTES.filter((p) => {
    const [a, b] = [p.valores(fica).sort(), p.valores(sai).sort()];
    return a.length !== b.length || a.some((x, i) => x !== b[i]);
  });

/** O padrão da parte na confirmação: a lista junta; o campo vem do card que fica, menos quando está vazio nele e
    preenchido no que sai (decisão do usuário, 22/12/2026). */
export function padraoDe(p: Parte, fica: CardComPartes, sai: CardComPartes): Escolha {
  if (p.lista) return 'juntar';
  return !p.valores(fica).length && p.valores(sai).length ? 'sai' : 'fica';
}

/** Uma arte do card que resulta; `id` é a chave do nome dela nos cards de antes. */
export interface ArteQueFica {
  id: string;
  arte: ArteDoJuntar;
}
type ParteDeArtes = 'artes' | 'alteracoes';

const idDaArte = (a: ArteDoJuntar) => chaveDeArte(a.nome);
const comoFicam = (artes: readonly ArteDoJuntar[]): ArteQueFica[] => artes.map((arte) => ({ id: idDaArte(arte), arte }));

/** As artes de um card só, como estão nele. */
export const artesDoCard = (c: CardComPartes, parte: ParteDeArtes) => comoFicam(c[parte]);

function juntas(parte: ParteDeArtes, escolha: Escolha, fica: CardComPartes, sai: CardComPartes, mudancas: MudancasNasArtes): ArteQueFica[] {
  const [daFica, daSai] = [comoFicam(fica[parte]), comoFicam(sai[parte])];
  const naFica = new Set(daFica.map((a) => a.id));
  const lista = escolha === 'fica' ? daFica : escolha === 'sai' ? daSai : [...daFica, ...daSai.filter((a) => !naFica.has(a.id))];
  const feitas = new Set([...daFica, ...daSai].filter((a) => a.arte.feita).map((a) => a.id));
  return lista.flatMap(({ id, arte }) => {
    const novo = parte === 'artes' && escolha === 'juntar' && Object.hasOwn(mudancas, id) ? mudancas[id] : arte.nome;
    return novo === null ? [] : [{ id, arte: { ...arte, nome: novo, feita: feitas.has(id) } }];
  });
}

const escolhaDaParte = (id: IdDaParte, escolhas: Escolhas): Escolha => escolhas[id] ?? (parteDe(id).lista ? 'juntar' : 'fica');

/** O card que fica está Entregue e recebe arte por fazer: ele reabre (a regra do Reabrir, #382, #567). */
export const reabreAoJuntar = (fica: CardComPartes, sai: CardComPartes, escolhas: Escolhas, mudancas: MudancasNasArtes = {}) =>
  fica.etapa === 'entregue' && (['artes', 'alteracoes'] as const).some((p) => juntas(p, escolhaDaParte(p, escolhas), fica, sai, mudancas).some((a) => !a.arte.feita));

/**
 * As artes (ou alterações) que ficam. A arte entregue num dos cards fica entregue. No card Entregue que reabre, a arte
 * só dele, que contava como feita pela etapa e não por marca, volta a ficar por fazer (nada é marcado pelo Reabrir).
 */
export function artesQueFicam(parte: ParteDeArtes, fica: CardComPartes, sai: CardComPartes, escolhas: Escolhas, mudancas: MudancasNasArtes = {}): ArteQueFica[] {
  const lista = juntas(parte, escolhaDaParte(parte, escolhas), fica, sai, mudancas);
  if (!reabreAoJuntar(fica, sai, escolhas, mudancas)) return lista;
  const naSai = new Set(sai[parte].map(idDaArte));
  return lista.map(({ id, arte }) => ({ id, arte: { ...arte, feita: arte.feita && (arte.marcada || naSai.has(id)) } }));
}

/** As artes entregues, num card ou no outro, que não ficam no card que resulta (as chaves). A renomeada fica. */
export function entreguesQueSaem(fica: CardComPartes, sai: CardComPartes, escolhas: Escolhas, mudancas: MudancasNasArtes = {}): Set<string> {
  const ficam = new Set(artesQueFicam('artes', fica, sai, escolhas, mudancas).map((a) => a.id));
  return new Set([...fica.artes, ...sai.artes].filter((a) => a.feita && !ficam.has(idDaArte(a))).map(idDaArte));
}

/** O aviso do botão: "1 arte entregue sai do card", "2 artes entregues saem do card". */
export const avisoDasEntregues = (n: number) => (n === 1 ? '1 arte entregue sai do card' : `${n} artes entregues saem do card`);

/** Os itens da lista que ficam (os anexos, os designers): os do card escolhido, ou os dos dois sem repetir. */
export function daListaQueFicam<T>(escolha: Escolha, fica: readonly T[], sai: readonly T[], chave: (x: T) => string): T[] {
  if (escolha !== 'juntar') return [...(escolha === 'fica' ? fica : sai)];
  const tem = new Set(fica.map(chave));
  return [...fica, ...sai.filter((x) => !tem.has(chave(x)))];
}

/** As recusas do nome novo de uma arte na lista dos dois juntos; null quando vale. O nome de outra arte dos dois cards não
    vale, nem o da apagada ou o de antes da renomeada. */
export function recusaDoNomeNovo(id: string, novo: string, fica: CardComPartes, sai: CardComPartes, mudancas: MudancasNasArtes): string | null {
  if (!chaveDeArte(novo) || ehAlteracao(novo)) return 'Falta o nome da arte.';
  const grande = recusaDoTamanho(novo);
  if (grande) return grande;
  const chave = chaveDeArte(novo);
  const deOutra = (outra: string) => outra !== id && (outra === chave || chaveDeArte(mudancas[outra] ?? '') === chave);
  const repetida = [...fica.artes, ...sai.artes].some((a) => deOutra(idDaArte(a)));
  return repetida ? `Já há uma arte com o nome ${novo}.` : null;
}

const ehObjeto = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/**
 * As escolhas que chegam ao servidor, conferidas contra os dois cards de agora. Sem elas (o PROMeiro aberto com a versão
 * antiga), `{}`: as listas juntam e os campos ficam os do card que fica.
 * @returns { escolhas, artes } ou { erro }
 */
export function conferirEscolhas(pedido: { escolhas?: unknown; artes?: unknown }, fica: CardComPartes, sai: CardComPartes): { escolhas: Escolhas; artes: MudancasNasArtes } | { erro: string } {
  const invalida = { erro: 'As escolhas do juntar não são as desta tela. Recarregue a página e tente de novo.' };
  if (pedido.escolhas === undefined && pedido.artes === undefined) return { escolhas: {}, artes: {} };
  if (!ehObjeto(pedido.escolhas)) return invalida;
  const escolhas: Escolhas = {};
  for (const [id, valor] of Object.entries(pedido.escolhas)) {
    const parte = PARTES.find((p) => p.id === id);
    if (!parte || !(valor === 'fica' || valor === 'sai' || (valor === 'juntar' && parte.lista))) return invalida;
    escolhas[parte.id] = valor;
  }
  const artes = pedido.artes ?? {};
  if (!ehObjeto(artes)) return invalida;
  if (!Object.keys(artes).length) return { escolhas, artes: {} };
  if (escolhaDaParte('artes', escolhas) !== 'juntar') return invalida;
  const existem = new Set([...fica.artes, ...sai.artes].map(idDaArte));
  const mudancas: Record<string, string | null> = {};
  for (const [id, novo] of Object.entries(artes)) {
    if (!existem.has(id) || !(novo === null || typeof novo === 'string')) return invalida;
    mudancas[id] = novo === null ? null : semEspacoSobrando(novo);
  }
  for (const [id, novo] of Object.entries(mudancas)) {
    const recusa = novo === null ? null : recusaDoNomeNovo(id, novo, fica, sai, mudancas);
    if (recusa) return { erro: recusa };
  }
  return { escolhas, artes: mudancas };
}
