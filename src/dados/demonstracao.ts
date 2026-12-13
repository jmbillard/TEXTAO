/* A instância de demonstração (#428, ADR 0013): o que o navegador sabe dela. O servidor só fala da demonstração quando
   sobe com DEMO=1 (o `demo` do /api/eu); sem isso, nada daqui aparece. A entrada é a senha da demonstração e, depois,
   a escolha de uma das pessoas fictícias; o recomeçar (só do administrador) volta aos dados de partida. */

import { usarNomesNeutros } from '../modelo/tipos';

export interface PessoaDaDemo {
  email: string;
  nome: string;
  /** o papel, pelo nome */
  papel: string;
  /** o que a pessoa faz na demonstração, em poucas palavras */
  faz: string;
}
export interface EstadoDaDemo {
  /** já passou pela senha da demonstração (ou pelo Cloudflare Access): falta só escolher a pessoa */
  passou: boolean;
  pessoas: PessoaDaDemo[];
  /** o servidor está sem a DEMO_SENHA: ninguém entra pela senha */
  semSenha?: boolean;
  /** a rodada dos dados de partida (#586): muda a cada recomeço */
  rodada?: string;
}

let estado: EstadoDaDemo | null = null;

/** Guarda o que o /api/eu disse da demonstração (ou nada, fora dela). Na demonstração, os tipos de arte aparecem com os
    nomes neutros (#436: nenhum nome real nela). */
export function registrarDemonstracao(d: unknown): EstadoDaDemo | null {
  const x = d && typeof d === 'object' ? (d as Partial<EstadoDaDemo>) : null;
  estado = x ? { passou: !!x.passou, pessoas: Array.isArray(x.pessoas) ? x.pessoas.filter((p) => typeof p?.email === 'string' && typeof p.nome === 'string') : [], ...(x.semSenha ? { semSenha: true } : {}), ...(typeof x.rodada === 'string' ? { rodada: x.rodada } : {}) } : null;
  usarNomesNeutros(estado !== null);
  return estado;
}
/** Esta é a instância de demonstração? */
export const ehDemonstracao = () => estado !== null;
export const demonstracao = () => estado;

async function pedir<T>(caminho: string, corpo: object = {}): Promise<T> {
  const r = await fetch(caminho, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  const d = (await r.json().catch(() => ({}))) as T & { erro?: string };
  if (!r.ok) throw new Error(d.erro || 'Não deu certo. Tente de novo.');
  return d;
}

/** Entra na demonstração: com a `senha` (o primeiro passo), com a `pessoa` (o segundo, ou a troca), ou com as duas. */
export const entrarNaDemo = (o: { senha?: string; pessoa?: string }) => pedir<{ ok: true; pessoas: PessoaDaDemo[] }>('/api/demo/entrar', o);
/** Volta ao seletor de pessoas, sem a senha de novo. */
export const trocarDePessoaNaDemo = () => entrarNaDemo({ pessoa: '' });
export const sairDaDemo = () => pedir<{ ok: true }>('/api/demo/sair').catch(() => ({ ok: true }));

/** A rodada dos dados de partida que esta página leu ao abrir (#586): outra, na conexão ao vivo, é a demonstração que
    recomeçou com a página aberta. */
export const rodadaDaDemo = () => estado?.rodada ?? null;

let recomecandoAqui = false;
/** Foi esta página que pediu o recomeço: ela mesma volta ao começo, sem o aviso de quem estava dentro. */
export const recomecaDaqui = () => recomecandoAqui;

/**
 * Recomeça a demonstração (só o administrador) e espera o servidor voltar com os dados de partida.
 * @param espera quanto esperar entre as perguntas (ms)
 */
export async function recomecarADemo(espera = 700): Promise<void> {
  recomecandoAqui = true;
  try {
    await pedir('/api/demo/recomecar');
  } catch (e) {
    recomecandoAqui = false;
    throw e;
  }
  await esperarADemo(espera);
}

/** Espera o servidor voltar de um recomeço com a rodada nova: antes de recomeçar ele ainda responde por um instante
    com a de antes, e enquanto põe os dados de partida responde 503. */
export async function esperarADemo(espera = 700): Promise<void> {
  const antes = rodadaDaDemo();
  for (let i = 0; i < 120; i++) {
    await new Promise((ok) => setTimeout(ok, espera));
    const r = await fetch('/api/eu', { credentials: 'same-origin' }).catch(() => null);
    if (!r?.ok || !(r.headers.get('content-type') ?? '').includes('json')) continue;
    const d = (await r.json().catch(() => null)) as { demo?: { rodada?: string } } | null;
    if (!antes || d?.demo?.rodada !== antes) return;
  }
  throw new Error('A demonstração demorou para voltar. Recarregue a página.');
}
