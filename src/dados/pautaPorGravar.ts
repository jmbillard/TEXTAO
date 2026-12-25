import type { DiaDaEscala, PosicaoDaEscala } from '../modelo/escala';
import { juntarODia } from '../modelo/juntarODia';
import { gravarRascunhoDoDia, lerRascunhoDoDia } from './armazenamento';

/* O dia do Montar a pauta que não gravou, depois de a pessoa sair da tela. Fica guardado no navegador, por pessoa (o
   computador pode ser dividido), com a base de quando foi lido, e tenta de novo até gravar. Quem grava depois lê o dia
   antes e junta: o que outra pessoa gravou no mesmo campo vale, porque a cópia é mais velha. Enquanto não grava, a
   caixinha do App diz de que dia é. O dia aberto no Montar é da tela: ela o recebe de volta por `usarODia`, e ninguém o
   grava por fora. */

export interface PautaPorGravar {
  dia: string;
  posicoes: PosicaoDaEscala[];
  recado: string;
  base: { posicoes: PosicaoDaEscala[]; recado: string };
}

const CHAVE = 'promeiro:pauta-por-gravar:';
const TENTAR_DEPOIS_MS = 5000;
const TENTAR_NO_MAXIMO_MS = 60_000;

/** De quem é o que está guardado (o e-mail). */
let pessoa = '';
const guardados = new Map<string, PautaPorGravar>();
/** Os que já tentaram e não gravaram: os que a pessoa precisa saber. */
const falharam = new Set<string>();
/** Os que o navegador não aceitou guardar: só existem nesta página. */
const soNaPagina = new Set<string>();
let emUso: string | null = null;
let naoGravaram: readonly PautaPorGravar[] = [];
const ouvintes = new Set<() => void>();
// uma gravação por vez: a de quem saiu da tela, e as tentativas depois dela
let fila: Promise<unknown> = Promise.resolve();
let relogio: ReturnType<typeof setTimeout> | undefined;
let espera = TENTAR_DEPOIS_MS;

const chaveDo = (dia: string) => `${CHAVE}${pessoa}:${dia}`;

function lerOsGuardados(): PautaPorGravar[] {
  try {
    const daPessoa = `${CHAVE}${pessoa}:`;
    return Object.keys(localStorage).filter((k) => k.startsWith(daPessoa)).map((k) => JSON.parse(localStorage.getItem(k)!) as PautaPorGravar);
  } catch {
    return [];
  }
}

function mudou() {
  naoGravaram = [...guardados.values()].filter((r) => falharam.has(r.dia) && r.dia !== emUso);
  for (const avisar of ouvintes) avisar();
  clearTimeout(relogio);
  if (naoGravaram.length) relogio = setTimeout(() => void tentarGravarOsDias(), espera);
}

/** Quem está usando: traz o que ficou por gravar dela neste navegador e tenta gravar. */
export function retomarOsDias(email: string): Promise<void> {
  if (email !== pessoa) {
    guardados.clear();
    falharam.clear();
    soNaPagina.clear();
  }
  pessoa = email;
  for (const r of lerOsGuardados()) if (!guardados.has(r.dia)) guardados.set(r.dia, r);
  mudou();
  return tentarGravarOsDias();
}

/** O que falta gravar por cima do dia de agora; `falta` diz se sobrou diferença. O que outra pessoa mudou depois fica. */
export function juntarOGuardado(d: DiaDaEscala, r: PautaPorGravar): { posicoes: PosicaoDaEscala[]; recado: string; falta: boolean } {
  const atual = { posicoes: d.posicoes, recado: d.recado ?? '' };
  const juntado = juntarODia(r.base, atual, r, d.dia, { ilhas: d.ilhas });
  const semNada = juntarODia(atual, atual, atual, d.dia, { ilhas: d.ilhas });
  return { ...juntado, falta: JSON.stringify(juntado) !== JSON.stringify(semNada) };
}

/** Guarda o que falta gravar do dia. @param falhou já tentou e não gravou */
export function guardarODia(r: PautaPorGravar, falhou: boolean) {
  guardados.set(r.dia, r);
  try {
    localStorage.setItem(chaveDo(r.dia), JSON.stringify(r));
    soNaPagina.delete(r.dia);
  } catch {
    soNaPagina.add(r.dia);
  }
  if (falhou) falharam.add(r.dia);
  mudou();
}

/** O dia gravou: não há mais o que guardar dele. */
export function esquecerODia(dia: string) {
  falharam.delete(dia);
  soNaPagina.delete(dia);
  if (!guardados.delete(dia)) return;
  try {
    localStorage.removeItem(chaveDo(dia));
  } catch {
    // sem o armazenamento do navegador, não há o que apagar
  }
  mudou();
}

/** A última gravação de quem saiu da tela: as tentativas e quem abrir o dia esperam por ela. */
export function esperarPor(gravacao: Promise<unknown>) {
  fila = Promise.allSettled([fila, gravacao]);
}

/** O dia vai abrir no Montar: espera a gravação a caminho e devolve o que falta gravar dele. */
export async function usarODia(dia: string): Promise<PautaPorGravar | null> {
  emUso = dia;
  mudou();
  await fila;
  return guardados.get(dia) ?? null;
}

/** O Montar fechou: o que falta do dia dele volta a ser gravado por aqui. */
export function largarODia() {
  emUso = null;
  mudou();
}

export function tentarGravarOsDias(): Promise<void> {
  const tentativa = fila.then(async () => {
    let caiu = false;
    for (const r of [...guardados.values()]) {
      // aberto no Montar ou gravado enquanto os de antes iam
      if (r.dia === emUso || guardados.get(r.dia) !== r) continue;
      try {
        const d = await lerRascunhoDoDia(r.dia);
        const { falta, posicoes, recado } = juntarOGuardado(d, r);
        if (falta) await gravarRascunhoDoDia(r.dia, posicoes, recado, { posicoes: d.posicoes, recado: d.recado ?? '' });
        if (guardados.get(r.dia) === r) esquecerODia(r.dia);
      } catch {
        caiu = true;
        falharam.add(r.dia);
      }
    }
    espera = caiu ? Math.min(espera * 2, TENTAR_NO_MAXIMO_MS) : TENTAR_DEPOIS_MS;
    mudou();
  });
  fila = tentativa;
  return tentativa;
}

/** Os dias que não gravaram, fora o que está aberto no Montar; a mesma lista até mudar. */
export const diasQueNaoGravaram = () => naoGravaram;

export function ouvirOsDias(avisar: () => void): () => void {
  ouvintes.add(avisar);
  return () => void ouvintes.delete(avisar);
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void (guardados.size && tentarGravarOsDias()));
  // o que o navegador não guardou se perderia com a página: ele pergunta antes
  window.addEventListener('beforeunload', (e) => {
    if (soNaPagina.size) e.preventDefault();
  });
}

/* A ação que grava por outro caminho (a coluna, publicar) e caiu depois de a pessoa sair: não se repete sozinha. */
export interface AcaoQueNaoFoi {
  dia: string;
  porque: string;
}
const EVENTO = 'promeiro:acao-da-pauta-que-nao-foi';
export const avisarDaAcao = (detail: AcaoQueNaoFoi) => void window.dispatchEvent(new CustomEvent(EVENTO, { detail }));
export function ouvirAsAcoes(receber: (a: AcaoQueNaoFoi) => void): () => void {
  const ouvir = (e: Event) => receber((e as CustomEvent<AcaoQueNaoFoi>).detail);
  window.addEventListener(EVENTO, ouvir);
  return () => window.removeEventListener(EVENTO, ouvir);
}
