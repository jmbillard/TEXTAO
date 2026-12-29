/* O que se escreveu na etapa da claquete enquanto a folha não chegava, guardado neste navegador por pessoa. Cada texto já
   tem o id do roteiro que vai nascer dele e sai daqui só quando o servidor o gravou. Com a `sala`, a pessoa já seguiu e
   saiu da página no meio: o app retoma sozinho, com o mesmo id e a mesma sala (`retomarRoteiro`), e assim não nasce outro
   roteiro nem o texto se repete. Cada texto é de uma página por vez: as outras não o mostram nem mexem nele. */
import type { ClaqueteDaEtapa } from '../modelo/linhaDaClaquete';
import { novoId } from '../modelo/tipos';
import { roteiroNascendo } from './nascimentos';

export interface TextoDaEtapa {
  id: string;
  /** a linha da claquete de quando ele foi escrito */
  linha: string;
  texto: string;
  /** a sala com que o roteiro foi pedido ao servidor, em base64; sem ela, ninguém seguiu com o texto ainda */
  sala?: string;
  /** a claquete com que a pessoa seguiu */
  claquete?: ClaqueteDaEtapa;
  /** o que mudou depois do primeiro pedido: ainda no campo, esperando a pessoa seguir, ou já na sala, que se junta à do servidor */
  falta?: 'seguir' | 'juntar';
  /** a página que está com ele, onde o navegador não tem a trava entre abas (http na rede local) */
  dono?: { pagina: string; ate: number };
}

const chaveDe = (email: string) => `promeiro.etapa.textos.${email.toLowerCase()}`;
/** O que o navegador não deixou guardar: vale até a página fechar, e ela pergunta antes. */
const naMemoria = new Map<string, TextoDaEtapa[]>();

/** Os ids que o servidor aceita. */
const ID = /^[\w-]{6,80}$/;
const valido = (x: unknown): x is TextoDaEtapa => {
  const t = (x ?? {}) as Record<string, unknown>;
  return typeof t.id === 'string' && ID.test(t.id) && typeof t.linha === 'string' && typeof t.texto === 'string' && ['string', 'undefined'].includes(typeof t.sala);
};

/** Os textos da pessoa que ainda não estão no servidor, o mexido por último no fim. */
export function textosDaEtapa(email: string): TextoDaEtapa[] {
  const chave = chaveDe(email);
  const daMemoria = naMemoria.get(chave);
  if (daMemoria) return daMemoria;
  try {
    const lidos: unknown = JSON.parse(localStorage.getItem(chave) ?? '[]');
    return Array.isArray(lidos) ? lidos.filter(valido) : [];
  } catch {
    return [];
  }
}
const textoGuardado = (email: string, id: string) => textosDaEtapa(email).find((t) => t.id === id);
function gravar(email: string, textos: TextoDaEtapa[]) {
  const chave = chaveDe(email);
  try {
    if (textos.length) localStorage.setItem(chave, JSON.stringify(textos));
    else localStorage.removeItem(chave);
    naMemoria.delete(chave);
  } catch {
    if (textos.length) naMemoria.set(chave, textos);
    else naMemoria.delete(chave);
  }
}

/* ---------- a página que está com o texto ---------- */

const PAGINA = novoId();
const DONO_MS = 180_000;
/** Uma aba no fundo só roda o relógio uma vez por minuto. */
const RENOVAR_MS = 30_000;
const trava = (id: string) => `promeiro.etapa.${id}`;
/** Os textos que estão com esta página, e o que os solta. */
const meus = new Map<string, { email: string; soltar: () => unknown }>();
/** Resolve quando o navegador soltou as travas que esta página largou. */
let soltura: Promise<unknown> = Promise.resolve();

const assinado = (t: TextoDaEtapa): TextoDaEtapa => (navigator.locks ? t : { ...t, dono: { pagina: PAGINA, ate: Date.now() + DONO_MS } });
const deOutra = ({ dono }: TextoDaEtapa) => !!dono && dono.pagina !== PAGINA && dono.ate > Date.now();
const trocar = (email: string, id: string, por: (t: TextoDaEtapa) => TextoDaEtapa) => gravar(email, textosDaEtapa(email).map((t) => (t.id === id ? por(t) : t)));

/** Pega o texto para esta página; `false` se ele já está com alguma. */
export async function pegarTexto(email: string, id: string): Promise<boolean> {
  await soltura;
  if (meus.has(id)) return false;
  if (!navigator.locks) {
    const t = textoGuardado(email, id);
    if (!t || deOutra(t)) return false;
    ficarComOTexto(email, id);
    return true;
  }
  return new Promise((ok) => segurarATrava(email, id, (livre) => (ok(livre), livre)));
}
/** @param ficar a trava respondeu, livre ou não; devolve se a página ainda a quer */
function segurarATrava(email: string, id: string, ficar: (livre: boolean) => boolean) {
  const fim = navigator.locks.request(trava(id), { ifAvailable: true }, (livre) => {
    if (!ficar(!!livre)) return;
    return new Promise<void>((soltar) => meus.set(id, { email, soltar: () => ((soltura = Promise.all([soltura, fim])), soltar()) }));
  });
}
/** O texto que nasceu nesta página é dela desde a primeira letra. */
function ficarComOTexto(email: string, id: string) {
  if (navigator.locks) {
    // até a trava chegar, a página já conta com ele
    let quer = true;
    meus.set(id, { email, soltar: () => (quer = false) });
    return segurarATrava(email, id, (livre) => livre && quer);
  }
  trocar(email, id, assinado);
  const renovar = setInterval(() => {
    const t = textoGuardado(email, id);
    if (t && !deOutra(t)) trocar(email, id, assinado);
  }, RENOVAR_MS);
  meus.set(id, { email, soltar: () => (clearInterval(renovar), trocar(email, id, (t) => (deOutra(t) ? t : { ...t, dono: undefined }))) });
}
export function soltarTexto(id: string) {
  const meu = meus.get(id);
  meus.delete(id);
  meu?.soltar();
}
/** A pessoa seguiu com o texto deste roteiro e saiu no meio, e nenhuma página está com ele. */
export async function porRetomar(email: string, id: string): Promise<boolean> {
  await soltura;
  const t = textoGuardado(email, id);
  if (!t?.sala || meus.has(id) || deOutra(t)) return false;
  return !(await navigator.locks?.query())?.held?.some((l) => l.name === trava(id));
}

/* ---------- os textos ---------- */

export function tirarTextoDaEtapa(email: string, id: string) {
  gravar(email, textosDaEtapa(email).filter((t) => t.id !== id));
  soltarTexto(id);
}
export function guardarTextoDaEtapa(email: string, t: TextoDaEtapa) {
  gravar(email, [...textosDaEtapa(email).filter((x) => x.id !== t.id), assinado(t)]);
  if (!meus.has(t.id)) ficarComOTexto(email, t.id);
}

/**
 * Guarda o texto como está agora. Se outra página ficou com ele, continua num texto novo, com outro id.
 * @param antes o texto como esta tela o conhece
 * @returns o texto guardado; `null` com o campo em branco, se ninguém seguiu com ele
 */
export function atualizarTextoDaEtapa(email: string, antes: TextoDaEtapa | null, texto: string, linha: string): TextoDaEtapa | null {
  const guardado = antes && textoGuardado(email, antes.id);
  const meu = guardado && guardado.sala === antes.sala && !deOutra(guardado) ? guardado : null;
  if (meu?.texto === texto && meu.linha === linha) return meu;
  if (!texto.trim() && !meu?.sala) {
    if (meu) tirarTextoDaEtapa(email, meu.id);
    return null;
  }
  const agora: TextoDaEtapa = { ...(meu ?? { id: novoId() }), linha, texto, ...(meu?.sala ? { falta: 'seguir' } : {}) };
  guardarTextoDaEtapa(email, agora);
  return agora;
}

/** O texto larga o roteiro que não vale mais (apagado, ou com outra sala): com outro id, só nasce de novo se a pessoa seguir. */
export function recomecarTexto(email: string, { id, linha, texto }: TextoDaEtapa): TextoDaEtapa | null {
  tirarTextoDaEtapa(email, id);
  return atualizarTextoDaEtapa(email, null, texto, linha);
}

/**
 * O texto que a etapa mostra, já com esta página: o mexido por último que nenhuma outra segura.
 * @param de o texto que se veio buscar, pelo id
 * @param outro a pessoa pediu outro roteiro: o que ficou no meio não vem
 */
export async function pegarTextoDaEtapa(email: string, { de, outro }: { de?: string; outro?: boolean }): Promise<TextoDaEtapa | null> {
  const textos = textosDaEtapa(email).reverse().filter((t) => !roteiroNascendo(t.id) && !(outro && t.sala));
  for (const { id } of textos.sort((a, b) => Number(b.id === de) - Number(a.id === de))) {
    if (!(await pegarTexto(email, id))) continue;
    const t = textoGuardado(email, id);
    if (t) return t;
    soltarTexto(id);
  }
  return null;
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (e) => {
    if (naMemoria.size) e.preventDefault();
  });
  // sem a trava do navegador, a página que fecha larga os dela na hora
  window.addEventListener('pagehide', () => navigator.locks || [...meus.keys()].forEach(soltarTexto));
}
