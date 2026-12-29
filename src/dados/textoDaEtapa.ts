/* O que se escreveu na etapa da claquete enquanto a folha não chegava, guardado neste navegador por pessoa. Cada texto já
   tem o id do roteiro que vai nascer dele e sai daqui só quando o servidor o gravou: recarregar antes o traz de volta, e
   seguir de novo com ele usa o mesmo id e a mesma sala, sem criar outro roteiro nem repetir o texto. */
import { temTexto } from '../modelo/escrito';
import { novoId } from '../modelo/tipos';
import { armazenamento } from './armazenamento';
import { roteiroNascendo } from './nascimentos';

export interface TextoDaEtapa {
  id: string;
  /** a linha da claquete de quando ele foi escrito */
  linha: string;
  texto: string;
  /** a sala com que o roteiro foi pedido ao servidor, em base64; sem ela, ninguém seguiu com o texto ainda */
  sala?: string;
}

const chaveDe = (email: string) => `promeiro.etapa.textos.${email.toLowerCase()}`;
/** O que o navegador não deixou guardar: vale até a página fechar, e ela pergunta antes. */
const naMemoria = new Map<string, TextoDaEtapa[]>();

/** Os textos da pessoa que ainda não estão no servidor, o mexido por último no fim. */
export function textosDaEtapa(email: string): TextoDaEtapa[] {
  const chave = chaveDe(email);
  try {
    return naMemoria.get(chave) ?? (JSON.parse(localStorage.getItem(chave) ?? '[]') as TextoDaEtapa[]);
  } catch {
    return [];
  }
}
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
export const tirarTextoDaEtapa = (email: string, id: string) => gravar(email, textosDaEtapa(email).filter((t) => t.id !== id));
export const guardarTextoDaEtapa = (email: string, t: TextoDaEtapa) => {
  gravar(email, [...textosDaEtapa(email).filter((x) => x.id !== t.id), t]);
};

/**
 * Guarda o texto como está agora. Se outra aba já seguiu com ele, continua num texto novo, com outro id.
 * @param antes o texto como esta tela o conhece
 * @returns o texto guardado; `null` com o campo em branco
 */
export function atualizarTextoDaEtapa(email: string, antes: TextoDaEtapa | null, texto: string, linha: string): TextoDaEtapa | null {
  const guardado = antes && textosDaEtapa(email).find((t) => t.id === antes.id);
  const meu = guardado && guardado.sala === antes.sala ? guardado : null;
  if (!texto.trim()) {
    if (meu) tirarTextoDaEtapa(email, meu.id);
    return null;
  }
  const agora = { id: meu?.id ?? novoId(), sala: meu?.sala, linha, texto };
  guardarTextoDaEtapa(email, agora);
  return agora;
}

const trava = (id: string) => `promeiro.nascendo.${id}`;
/** Marca, para as outras abas, que o roteiro deste texto está nascendo nesta; devolve o que solta a marca. */
export function marcarNascendo(id: string): () => void {
  let soltar!: () => void;
  const nasceu = new Promise<void>((ok) => (soltar = ok));
  void navigator.locks?.request(trava(id), () => nasceu);
  return soltar;
}
const nasceEmAlgumaAba = async (id: string) => !!roteiroNascendo(id) || !!(await navigator.locks?.query())?.held?.some((t) => t.name === trava(id));

/**
 * O texto de quem seguiu e saiu da página antes de o servidor confirmar: se o roteiro nasceu com ele, o texto sai daqui.
 * @param aoNascer o roteiro deste texto já existe
 * @returns o que ficou sem roteiro, para a pessoa seguir de novo
 */
export async function textoSemRoteiro(email: string, aoNascer: (t: TextoDaEtapa) => void): Promise<TextoDaEtapa | null> {
  for (const t of textosDaEtapa(email).reverse()) {
    if (!t.sala || (await nasceEmAlgumaAba(t.id))) continue;
    const l = await armazenamento.ler(t.id);
    if (l.estado !== 'apagado' && !(l.estado === 'ok' && temTexto(l.roteiro.doc))) return t;
    tirarTextoDaEtapa(email, t.id);
    aoNascer(t);
  }
  return null;
}

if (typeof window !== 'undefined')
  window.addEventListener('beforeunload', (e) => {
    if (naMemoria.size) e.preventDefault();
  });
