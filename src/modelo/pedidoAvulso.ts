/* O Pedido avulso (#211, GLOSSARY): o pedido de arte feito direto nas Produções, sem roteiro. Começa como rascunho (a
   claquete, a praça e ao menos uma arte, Arte nova ou Alteração) e, ao salvar, ou é juntado a uma Produção que já existe (da
   mesma atração e da mesma praça) ou vira uma Produção nova, com o card no Trello. Aqui fica o que é puro: a claquete
   sugerida, as Produções parecidas que a sugestão mostra enquanto a pessoa digita, a claquete igual (que trava o
   "criar card novo"), o que falta no rascunho e as artes como vão ao checklist. O mesmo módulo serve ao servidor e ao
   navegador: só sintaxe que o Node apaga. */
import { ITEM_ALTERACAO, ITEM_ARTE, comOPrefixo, semEspacoSobrando, semOPrefixo } from './alteracoes.ts';
import { nomeComparavel } from './ligarPeloNome.ts';
import { ehPrazo } from './prazo.ts';

/** A classificação do pedido: arte nova (vai para as artes do pedido) ou alteração (vai para a lista Alterações). */
export const CLASSIFICACOES = ['nova', 'alteracao'] as const;
export type Classificacao = (typeof CLASSIFICACOES)[number];
export const ROTULO_DA_CLASSIFICACAO: Record<Classificacao, string> = { nova: 'Arte nova', alteracao: 'Alteração' };
export const ehClassificacao = (x: unknown): x is Classificacao => CLASSIFICACOES.includes(x as Classificacao);

/** Até quantas Produções parecidas a sugestão mostra. */
export const SUGESTOES_NO_MAXIMO = 6;
/** Quantos dias para trás a sugestão olha (as entradas recentes); as que ainda vão ao ar entram sempre. */
export const DIAS_DA_SUGESTAO = 14;
/** O tamanho máximo da claquete (o de cada arte é o do item do card, src/modelo/alteracoes.ts). */
export const CLAQUETE_NO_MAXIMO = 120;
/** Quantas artes um pedido leva no máximo. */
export const ARTES_NO_MAXIMO = 30;

/** "AAAA-MM-DD" n dias depois (ou antes, com n negativo). */
const somarDias = (dia: string, n: number) => {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/**
 * A claquete sugerida (#211): a key da atração e o dia ("ALTAS 05/12"). Sem a key, o nome da atração; sem atração, só
 * o dia. O dia é o do prazo, quando há, ou o de hoje.
 * @param atracao { nome, chaves } do cadastro (ou null)
 * @param dia AAAA-MM-DD
 */
export function claqueteSugerida(atracao: { nome: string; chaves?: readonly string[] } | null | undefined, dia: string): string {
  const [, , mes, d] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dia) ?? [];
  const data = d && mes ? `${d}/${mes}` : '';
  const chave = String(atracao?.chaves?.find((c) => String(c).trim()) ?? '').trim();
  const nome = chave || String(atracao?.nome ?? '').trim();
  return [nome.toUpperCase(), data].filter(Boolean).join(' ');
}

/** Uma Produção como a sugestão lê. */
export interface ProducaoParecida {
  id: string;
  claquete: string;
  praca: string;
  atracao: string;
  etapa: string;
  /** ISO; null sem a data */
  entradaEm?: string | null;
  /** AAAA-MM-DD, o dia em que vai ao ar; null sem ele */
  exibe?: string | null;
  designers?: readonly string[];
}

const aberta = (etapa: string) => etapa === 'entrada' || etapa === 'produzindo';
const diaDe = (iso: string | null | undefined) => (iso ? String(iso).slice(0, 10) : '');

/**
 * As Produções parecidas com o pedido (#211), enquanto a pessoa digita: as da mesma praça (nunca de outra), dos últimos
 * 14 dias ou que ainda vão ao ar, da mesma atração ou com o nome da claquete digitada (cada palavra no começo de uma
 * palavra da claquete). Primeiro as abertas (Entrada e Produzindo), depois as entregues, as mais novas antes; até 6.
 * Sem atração e sem claquete, nenhuma.
 * @param hoje AAAA-MM-DD
 */
export function producoesParecidas<P extends ProducaoParecida>(producoes: readonly P[], pedido: { praca: string; atracao?: string; claquete?: string }, hoje: string): P[] {
  const praca = nomeComparavel(pedido.praca ?? '');
  if (!praca) return [];
  const atracao = nomeComparavel(pedido.atracao ?? '');
  const palavras = nomeComparavel(pedido.claquete ?? '').split(' ').filter(Boolean);
  if (!atracao && !palavras.length) return [];
  const desde = somarDias(hoje, -DIAS_DA_SUGESTAO);
  const pelaClaquete = (c: string) => {
    const onde = ` ${nomeComparavel(c)}`;
    return palavras.length > 0 && palavras.every((p) => onde.includes(` ${p}`));
  };
  const achadas = producoes.filter((p) => {
    if (nomeComparavel(p.praca) !== praca || p.etapa === 'arquivada') return false;
    const recente = diaDe(p.entradaEm) >= desde || (!!p.exibe && p.exibe >= hoje);
    if (!recente) return false;
    return (!!atracao && nomeComparavel(p.atracao) === atracao) || pelaClaquete(p.claquete);
  });
  const ordem = (p: P) => (aberta(p.etapa) ? 0 : 1);
  return achadas
    .map((p, i) => ({ p, i }))
    .sort((a, b) => ordem(a.p) - ordem(b.p) || (diaDe(b.p.entradaEm) > diaDe(a.p.entradaEm) ? 1 : diaDe(b.p.entradaEm) < diaDe(a.p.entradaEm) ? -1 : a.i - b.i))
    .slice(0, SUGESTOES_NO_MAXIMO)
    .map((x) => x.p);
}

/**
 * A Produção aberta (Entrada ou Produzindo) com a mesma claquete, na mesma praça (#211): com ela, o "criar card novo"
 * fica travado e só sobra o "juntar a [claquete]". A comparação é sem caixa, acento e pontuação. null sem nenhuma.
 */
export function claqueteIgual<P extends ProducaoParecida>(producoes: readonly P[], claquete: string, praca: string): P | null {
  const c = nomeComparavel(claquete ?? '');
  const pr = nomeComparavel(praca ?? '');
  if (!c || !pr) return null;
  return producoes.find((p) => aberta(p.etapa) && nomeComparavel(p.praca) === pr && nomeComparavel(p.claquete) === c) ?? null;
}

/** O rascunho do pedido, como a tela guarda e o servidor recebe. */
export interface RascunhoDoPedido {
  claquete: string;
  praca: string;
  artes: readonly string[];
  classificacao: Classificacao | '';
  atracao?: string;
  /** o instante ISO, ou null */
  prazo?: string | null;
}

/**
 * As artes do rascunho, limpas: sem espaço sobrando, sem o prefixo da alteração, sem repetir, na caixa e no tamanho do
 * item (#605): a Arte nova em maiúsculas; a Alteração como foi escrita.
 */
export function artesLimpas(artes: readonly unknown[], classificacao: Classificacao | '' = 'nova'): string[] {
  const item = classificacao === 'alteracao' ? ITEM_ALTERACAO : ITEM_ARTE;
  const vistas = new Set<string>();
  const limpas: string[] = [];
  for (const a of artes ?? []) {
    if (typeof a !== 'string') continue;
    const nome = item.naCaixa(semOPrefixo(semEspacoSobrando(a))).slice(0, item.maximo);
    const k = nomeComparavel(nome);
    if (!k || vistas.has(k)) continue;
    vistas.add(k);
    limpas.push(nome);
  }
  return limpas;
}

/**
 * O rascunho guardado (#289): o pedido em criação, por pessoa, no servidor, para voltar igual depois de sair das
 * Produções (outra tela, recarregar, fechar sem querer). Os anexos já enviados ficam à parte (no servidor, ligados à
 * pessoa) e voltam com ele. `aberto`: o pedido estava aberto quando a pessoa saiu (volta aberto).
 */
export interface RascunhoGuardado {
  praca: string;
  prazo: string | null;
  claquete: string;
  /** a claquete foi escrita à mão (não muda mais com a atração e o prazo) */
  claqueteAMao: boolean;
  atracao: string;
  classificacao: Classificacao;
  artes: string[];
  aberto: boolean;
}

const texto = (x: unknown, max: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** O rascunho como fica guardado, do que veio (o que sobra sai, o estragado vira o padrão). */
export function rascunhoLimpo(x: unknown): RascunhoGuardado {
  const r = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const classificacao = ehClassificacao(r.classificacao) ? r.classificacao : 'nova';
  return {
    praca: texto(r.praca, 20),
    prazo: ehPrazo(r.prazo) ? r.prazo : null,
    claquete: texto(r.claquete, CLAQUETE_NO_MAXIMO).toUpperCase(),
    claqueteAMao: r.claqueteAMao === true,
    atracao: texto(r.atracao, 120),
    classificacao,
    artes: artesLimpas(Array.isArray(r.artes) ? r.artes.slice(0, ARTES_NO_MAXIMO) : [], classificacao),
    aberto: r.aberto === true,
  };
}

/** O rascunho sem nada escrito pela pessoa (a praça e a classificação são as de partida): não se guarda. */
export const rascunhoVazio = (r: RascunhoGuardado, anexos = 0): boolean => !anexos && !r.artes.length && !r.atracao && !r.prazo && !(r.claqueteAMao && r.claquete);

/** O que falta no rascunho para salvar (as frases da tela, na ordem dos campos); [] quando está completo. */
export function oQueFalta(r: Pick<RascunhoDoPedido, 'claquete' | 'praca' | 'artes' | 'classificacao'>): string[] {
  const falta: string[] = [];
  if (!nomeComparavel(r.claquete ?? '')) falta.push('a claquete');
  if (!String(r.praca ?? '').trim()) falta.push('a praça');
  if (!artesLimpas(r.artes ?? []).length) falta.push('ao menos uma arte');
  if (!ehClassificacao(r.classificacao)) falta.push('se é Arte nova ou Alteração');
  return falta;
}

/** As artes como vão ao checklist: a Nova pelo nome; a Alteração com "ALTERAÇÃO: " na frente (a lista Alterações, #234). */
export const artesDoChecklistDoPedido = (artes: readonly string[], classificacao: Classificacao): string[] => artesLimpas(artes, classificacao).map((a) => (classificacao === 'alteracao' ? comOPrefixo(a) : a));

/** A frase do pedido para a caixinha do desfazer e o aviso ao designer: "2 alterações", "1 arte nova". */
export function fraseDasArtes(n: number, classificacao: Classificacao): string {
  if (classificacao === 'alteracao') return n === 1 ? '1 alteração' : `${n} alterações`;
  return n === 1 ? '1 arte nova' : `${n} artes novas`;
}
