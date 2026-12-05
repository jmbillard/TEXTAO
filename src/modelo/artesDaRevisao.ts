import { chaveDeArte } from './diferencas';
import { chavesQueExistem, complexidadeDaArte, NOME_DA_COMPLEXIDADE, type Complexidade } from './exportar';
import type { Meta } from './tipos';

/* A lista das Artes da revisão antes da Produção (#484, a spec #478): o núcleo das decisões, sem React. A tela manda o
   gesto (o clique, a tecla, o lote, o "+ arte") e desenha o que volta: as marcas novas do roteiro, a seleção e o aviso.
   Depois que o card existe, a lista é das Artes do card (`src/dados/artesDoCard.ts`), não daqui. O ✓ fica só na meta
   até o Enviar (ADR 0003). */

/** As marcas do roteiro que a lista muda. */
export type MarcasDaLista = Pick<Meta, 'jaExiste' | 'jaExistem' | 'naoProduzir' | 'produzir' | 'complexidade' | 'artesForaDoTexto'>;

/** Uma arte do texto na lista (a marca, pela id da linha, e o texto dela). */
export interface ArteDaLista {
  id: string;
  texto: string;
}

/** O que o núcleo precisa saber da lista na hora do gesto. */
export interface ListaDaRevisao {
  meta: MarcasDaLista;
  /** as artes do texto, na ordem da lista */
  artes: readonly ArteDaLista[];
  /** as linhas selecionadas (o lote), pela id */
  selecionadas: readonly string[];
  /** a última linha clicada: o começo do Shift+clique e o alvo do teclado sem seleção nem mouse */
  ancora: string | null;
  celular: boolean;
}

/** Já existe (✓), não produzir (✕) ou de volta ao checklist (null). */
export type Como = 'existe' | 'fora' | null;

/** Os gestos na lista. */
export type GestoNaLista =
  /** a bolinha do índice: marca "já existe" na arte a produzir e devolve ao checklist a que já existe ou está fora */
  | { tipo: 'bolinha'; id: string }
  /** o ✕ da arte: não produzir */
  | { tipo: 'naoProduzir'; id: string }
  /** a barra do lote: "Já existem", "Não produzir" ou "Produzir" nas selecionadas */
  | { tipo: 'lote'; como: Como }
  /** o clique no fogo de uma arte (do texto ou fora dele, pelo nome): sobe um nível */
  | { tipo: 'fogo'; nome: string }
  /** os fogos do lote: as selecionadas direto ao nível */
  | { tipo: 'nivel'; n: Complexidade }
  /** a tecla da lista (E: a bolinha; 1, 2 e 3: o nível), com a arte que está sob o mouse */
  | { tipo: 'tecla'; tecla: string; sobOMouse: string | null }
  /** o "+ arte": a arte fora do texto (#372) */
  | { tipo: 'incluir'; nome: string }
  /** o × da arte fora do texto */
  | { tipo: 'tirar'; nome: string }
  /** o clique na linha: só ela (a tela leva até a arte no texto), Ctrl/⌘ (soma ou tira) ou Shift (o trecho) */
  | { tipo: 'clicar'; id: string; modo: 'ir' | 'somar' | 'trecho' }
  /** no celular: segurar a linha começa o lote; no lote, o toque marca ou desmarca a linha */
  | { tipo: 'segurar'; id: string }
  | { tipo: 'tocar'; id: string }
  /** o Esc e o "Limpar" do lote */
  | { tipo: 'limpar' };

/** O que o gesto decide: as marcas novas (null: não mudam), a seleção, a âncora e o aviso ('' sem aviso). */
export interface DecisaoDaLista {
  meta: Partial<MarcasDaLista> | null;
  selecionadas: string[];
  ancora: string | null;
  aviso: string;
}

/** Marca as artes (pelas chaves) como já existe (✓), não produzir (✕) ou de volta à lista (null). A arte do acervo
 *  devolvida à lista fica lembrada como "produzir", para não voltar riscada. */
function remarcar(meta: MarcasDaLista, chaves: string[], como: Como): Pick<Meta, 'jaExiste' | 'naoProduzir' | 'produzir'> {
  const ja = new Set(meta.jaExiste ?? []);
  const fora = new Set(meta.naoProduzir ?? []);
  const prod = new Set(meta.produzir ?? []);
  const doAcervo = new Set((meta.jaExistem ?? []).map((a) => a.chave));
  for (const k of chaves) {
    ja.delete(k);
    fora.delete(k);
    prod.delete(k);
    if (como === 'existe') ja.add(k);
    if (como === 'fora') fora.add(k);
    if (!como && doAcervo.has(k)) prod.add(k);
  }
  const lista = (s: Set<string>) => (s.size ? [...s] : undefined);
  return { jaExiste: lista(ja), naoProduzir: lista(fora), produzir: lista(prod) };
}

/** A bolinha e o E: se alguma das artes ainda vai ser produzida, todas viram "já existe"; se todas já saíram da lista
 *  (já existe ou fora), todas voltam para ela. */
function alternado(meta: MarcasDaLista, chaves: string[]): Como {
  const existem = chavesQueExistem(meta);
  const fora = new Set(meta.naoProduzir ?? []);
  return chaves.every((k) => existem.has(k) || fora.has(k)) ? null : 'existe';
}

const avisoDeUma = (texto: string, como: Como) =>
  como === 'existe' ? `"${texto}" já existe: sai do checklist e, no envio, entra no acervo.` : como === 'fora' ? `"${texto}" não vai ser produzida.` : `"${texto}" volta para o checklist.`;

/** As artes que não têm fogo: a que já existe e a que está fora. */
function semFogo(meta: MarcasDaLista): Set<string> {
  return new Set([...chavesQueExistem(meta), ...(meta.naoProduzir ?? [])]);
}

/** O clique no fogo: sobe um nível (BAIXA → MÉDIA → ALTA → BAIXA). A BAIXA não é guardada. */
function subirComplexidade(meta: MarcasDaLista, chave: string): Pick<Meta, 'complexidade'> {
  const n = complexidadeDaArte(meta, chave);
  const marcas = { ...meta.complexidade };
  if (n === 3) delete marcas[chave];
  else marcas[chave] = n === 1 ? 2 : 3;
  return { complexidade: Object.keys(marcas).length ? marcas : undefined };
}

/** As teclas 1, 2 e 3 e os fogos do lote: as artes direto ao nível; as sem fogo ficam como estão. */
function marcarComplexidade(meta: MarcasDaLista, chaves: string[], n: Complexidade): Pick<Meta, 'complexidade'> {
  const sem = semFogo(meta);
  const marcas = { ...meta.complexidade };
  for (const k of chaves) {
    if (sem.has(k)) continue;
    if (n === 1) delete marcas[k];
    else marcas[k] = n;
  }
  return { complexidade: Object.keys(marcas).length ? marcas : undefined };
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** O aviso da barra do lote (no plural do verbo mesmo com uma: o texto de sempre da barra). */
const avisoDoLote = (n: number, como: Como) => {
  const artes = plural(n, 'arte', 'artes');
  return como === 'existe' ? `${artes} já existem: saem do checklist.` : como === 'fora' ? `${artes} não vão ser produzidas.` : `${artes} voltam para o checklist.`;
};

/** As artes da lista com essas ids, na ordem da lista. */
const asDaLista = (lista: ListaDaRevisao, ids: readonly string[]) => lista.artes.filter((a) => ids.includes(a.id));
const chaves = (artes: readonly ArteDaLista[]) => artes.map((a) => chaveDeArte(a.texto));

/** O nível nas artes (pelas ids): com seleção, o aviso, e a seleção limpa (no celular, o lote continua). */
function nivel(lista: ListaDaRevisao, ids: readonly string[], n: Complexidade): DecisaoDaLista | null {
  const escolhidas = asDaLista(lista, ids);
  if (!escolhidas.length) return null;
  const meta = marcarComplexidade(lista.meta, chaves(escolhidas), n);
  if (!lista.selecionadas.length) return { meta, selecionadas: [], ancora: lista.ancora, aviso: '' };
  return {
    meta,
    selecionadas: lista.celular ? [...lista.selecionadas] : [],
    ancora: lista.ancora,
    aviso: `${plural(escolhidas.length, 'arte', 'artes')} com complexidade ${NOME_DA_COMPLEXIDADE[n]}.`,
  };
}

/** A quais artes vale a tecla: a seleção inteira; sem seleção, a arte sob o mouse; sem ela, a última clicada. */
function alvosDaTecla(lista: ListaDaRevisao, sobOMouse: string | null): readonly string[] {
  if (lista.selecionadas.length) return lista.selecionadas;
  const uma = sobOMouse ?? lista.ancora;
  return uma == null ? [] : [uma];
}

const NIVEL_DA_TECLA: Record<string, Complexidade | undefined> = { 1: 1, 2: 2, 3: 3 };

function tecla(lista: ListaDaRevisao, t: string, sobOMouse: string | null): DecisaoDaLista | null {
  const n = NIVEL_DA_TECLA[t];
  if (!n && t !== 'e' && t !== 'E') return null;
  const ids = alvosDaTecla(lista, sobOMouse);
  if (n) return nivel(lista, ids, n);
  const escolhidas = asDaLista(lista, ids);
  if (!escolhidas.length) return null;
  const como = alternado(lista.meta, chaves(escolhidas));
  return {
    meta: remarcar(lista.meta, chaves(escolhidas), como),
    selecionadas: [],
    ancora: lista.ancora,
    aviso: escolhidas.length === 1 ? avisoDeUma(escolhidas[0].texto, como) : avisoDoLote(escolhidas.length, como),
  };
}

/** A arte fora do texto incluída (o nome em maiúsculas; a mesma, pela chave, não repete). */
function incluirForaDoTexto(meta: MarcasDaLista, nome: string): Pick<Meta, 'artesForaDoTexto'> {
  const n = nome.replace(/\s+/g, ' ').trim().toUpperCase();
  const atuais = meta.artesForaDoTexto ?? [];
  if (!n || atuais.some((a) => chaveDeArte(a) === chaveDeArte(n))) return { artesForaDoTexto: atuais };
  return { artesForaDoTexto: [...atuais, n] };
}

const alternar = (ids: readonly string[], id: string) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);

/** O Shift+clique: o trecho da lista da última clicada até a arte, somado à seleção. */
function trecho(lista: ListaDaRevisao, id: string): string[] {
  if (!lista.ancora) return alternar(lista.selecionadas, id);
  const i = lista.artes.findIndex((x) => x.id === lista.ancora);
  const j = lista.artes.findIndex((x) => x.id === id);
  const [de, ate] = i < 0 ? [j, j] : [Math.min(i, j), Math.max(i, j)];
  return [...new Set([...lista.selecionadas, ...lista.artes.slice(de, ate + 1).map((x) => x.id)])];
}

/**
 * O gesto na lista vira uma ação só, a mesma no clique, na tecla e no lote: devolve as marcas novas, a seleção, a
 * última clicada e o aviso; null quando o gesto não pega nenhuma arte (a tecla segue para quem mais a ouve). A ação que
 * pega a seleção a limpa (os fogos do lote no celular, não); a bolinha, o ✕ e o fogo de uma linha não mexem nela.
 */
export function decidirNaLista(lista: ListaDaRevisao, gesto: GestoNaLista): DecisaoDaLista | null {
  const fica = { selecionadas: [...lista.selecionadas], ancora: lista.ancora };
  switch (gesto.tipo) {
    case 'bolinha':
    case 'naoProduzir': {
      const a = lista.artes.find((x) => x.id === gesto.id);
      if (!a) return null;
      const chave = chaveDeArte(a.texto);
      const como = gesto.tipo === 'naoProduzir' ? 'fora' : alternado(lista.meta, [chave]);
      return { ...fica, meta: remarcar(lista.meta, [chave], como), aviso: avisoDeUma(a.texto, como) };
    }
    case 'lote': {
      const escolhidas = asDaLista(lista, lista.selecionadas);
      if (!escolhidas.length) return null;
      return { ...fica, selecionadas: [], meta: remarcar(lista.meta, chaves(escolhidas), gesto.como), aviso: avisoDoLote(escolhidas.length, gesto.como) };
    }
    case 'fogo':
      return { ...fica, meta: subirComplexidade(lista.meta, chaveDeArte(gesto.nome)), aviso: '' };
    case 'nivel':
      return nivel(lista, lista.selecionadas, gesto.n);
    case 'tecla':
      return tecla(lista, gesto.tecla, gesto.sobOMouse);
    case 'incluir':
      if (lista.artes.some((a) => chaveDeArte(a.texto) === chaveDeArte(gesto.nome))) return { ...fica, meta: null, aviso: `"${gesto.nome}" já está no texto.` };
      return { ...fica, meta: incluirForaDoTexto(lista.meta, gesto.nome), aviso: '' };
    case 'tirar':
      return { ...fica, meta: { artesForaDoTexto: (lista.meta.artesForaDoTexto ?? []).filter((a) => chaveDeArte(a) !== chaveDeArte(gesto.nome)) }, aviso: '' };
    case 'clicar': {
      const selecionadas = gesto.modo === 'ir' ? [] : gesto.modo === 'somar' ? alternar(lista.selecionadas, gesto.id) : trecho(lista, gesto.id);
      return { meta: null, selecionadas, ancora: gesto.id, aviso: '' };
    }
    case 'segurar':
      return { ...fica, meta: null, selecionadas: [gesto.id], aviso: '' };
    case 'tocar':
      return { ...fica, meta: null, selecionadas: alternar(lista.selecionadas, gesto.id), aviso: '' };
    case 'limpar':
      return { ...fica, meta: null, selecionadas: [], aviso: '' };
  }
}

/** A complexidade do card que o envio vai criar: a maior das artes a produzir, as do texto e as fora dele (a que já
 *  existe e a que está fora não contam); sem nenhuma, BAIXA. */
export function complexidadeDoCard(meta: MarcasDaLista, artesDoTexto: readonly { texto: string }[]): Complexidade {
  const sem = semFogo(meta);
  const todas = [...artesDoTexto.map((a) => a.texto), ...(meta.artesForaDoTexto ?? [])].map(chaveDeArte);
  return Math.max(1, ...todas.filter((k) => !sem.has(k)).map((k) => complexidadeDaArte(meta, k))) as Complexidade;
}
