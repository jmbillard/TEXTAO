/* A instância de demonstração (#428, ADR 0013): o que o navegador sabe dela. O servidor só fala da demonstração quando
   sobe com DEMO=1 (o `demo` do /api/eu); sem isso, nada daqui aparece. A entrada é a senha da demonstração e, depois,
   a escolha de uma das pessoas fictícias; o recomeçar (só do administrador) volta aos dados de partida. */

import { buscar } from './buscar';
import { usarNomesNeutros } from '../modelo/tipos';
import ROTEIRO from './roteiroDaDemonstracao.json';

export interface PessoaDaDemo {
  email: string;
  nome: string;
  /** o papel, pelo nome */
  papel: string;
  /** o que a pessoa faz na demonstração, em poucas palavras */
  faz: string;
  /** a equipe, o grupo dela no seletor (#576) */
  equipe?: string;
  /** só no começo sugerido (#576): o que ela tem para fazer, e ela aparece sozinha no alto */
  comeco?: string;
}
export interface EquipeDaDemo {
  nome: string;
  pessoas: PessoaDaDemo[];
}

/** O seletor de pessoas (#576): o começo sugerido sozinho e as outras pessoas nas equipes, na ordem em que chegam. */
export function arrumarPessoasDaDemo(pessoas: PessoaDaDemo[]): { comeco: PessoaDaDemo | null; equipes: EquipeDaDemo[] } {
  const comeco = pessoas.find((p) => p.comeco) ?? null;
  const equipes: EquipeDaDemo[] = [];
  for (const p of pessoas) {
    if (p === comeco) continue;
    const nome = p.equipe ?? '';
    const equipe = equipes.find((e) => e.nome === nome);
    if (equipe) equipe.pessoas.push(p);
    else equipes.push({ nome, pessoas: [p] });
  }
  return { comeco, equipes };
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
  const r = await buscar(caminho, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  const d = (await r.json().catch(() => ({}))) as T & { erro?: string };
  if (!r.ok) throw new Error(d.erro || 'Não deu certo. Tente de novo.');
  return d;
}

/** Entra na demonstração: com a `senha` (o primeiro passo), com a `pessoa` (o segundo, ou a troca), ou com as duas. */
export const entrarNaDemo = (o: { senha?: string; pessoa?: string }) => pedir<{ ok: true; pessoas: PessoaDaDemo[] }>('/api/demo/entrar', o);
/**
 * Troca para outra pessoa da demonstração, sem a senha de novo, e abre a `tela` dela (#577; o roteiro da demonstração
 * usa a mesma troca). O app recarrega, porque a pessoa, o papel e as permissões vêm do /api/eu na abertura.
 * @param pessoa o e-mail da pessoa  @param tela o endereço da tela, com o "#" (o Hoje, por padrão)
 */
export async function trocarParaPessoaDaDemo(pessoa: string, tela = '#/'): Promise<void> {
  await entrarNaDemo({ pessoa });
  location.assign(tela);
  location.reload();
}
/* O roteiro da demonstração (#578): a ordem do fluxo, do roteiro escrito ao recomeçar, uma pessoa por passo. O texto
   mora em `roteiroDaDemonstracao.json`, que o e2e da demonstração também lê: o visitante e o teste seguem a mesma
   ordem. */
export interface PassoDoRoteiroDaDemonstracao {
  /** o e-mail da pessoa fictícia */
  pessoa: string;
  /** o que ela faz neste passo, em poucas palavras */
  faz: string;
  /** a tela em que o passo começa, com o "#" */
  tela: string;
}
export const TITULO_DO_ROTEIRO_DA_DEMONSTRACAO: string = ROTEIRO.titulo;
export const PASSOS_DO_ROTEIRO_DA_DEMONSTRACAO: readonly PassoDoRoteiroDaDemonstracao[] = ROTEIRO.passos;

/** Os passos do roteiro com a pessoa de cada um (as que o servidor mandou); o passo sem a pessoa fica de fora. */
export const passosDoRoteiroDaDemonstracao = (pessoas: PessoaDaDemo[]) =>
  PASSOS_DO_ROTEIRO_DA_DEMONSTRACAO.flatMap((passo) => {
    const pessoa = pessoas.find((p) => p.email === passo.pessoa);
    return pessoa ? [{ ...passo, pessoa }] : [];
  });

/* O roteiro fechado (#578) é do visitante, no navegador dele, como o "visto" dos tours: fechado numa tela, fica fechado
   nas outras e nas outras pessoas, até ele reabrir. */
const CHAVE_DO_ROTEIRO_FECHADO = 'promeiro:demonstracao:roteiro-fechado';
const quemOuveORoteiro = new Set<() => void>();
let fechadoNaMemoria = false;

export function roteiroDaDemonstracaoFechado(): boolean {
  try {
    return localStorage.getItem(CHAVE_DO_ROTEIRO_FECHADO) === '1';
  } catch {
    return fechadoNaMemoria;
  }
}
export function fecharRoteiroDaDemonstracao(fechado: boolean) {
  fechadoNaMemoria = fechado;
  try {
    if (fechado) localStorage.setItem(CHAVE_DO_ROTEIRO_FECHADO, '1');
    else localStorage.removeItem(CHAVE_DO_ROTEIRO_FECHADO);
  } catch {
    // sem o armazenamento do navegador, o fechado dura até recarregar
  }
  for (const avisar of quemOuveORoteiro) avisar();
}
export function ouvirORoteiroDaDemonstracao(avisar: () => void) {
  quemOuveORoteiro.add(avisar);
  return () => void quemOuveORoteiro.delete(avisar);
}

export const sairDaDemo = () => pedir<{ ok: true }>('/api/demo/sair').catch(() => ({ ok: true }));

/** A rodada dos dados de partida que esta página leu ao abrir (#586): outra, na conexão ao vivo, é a demonstração que
    recomeçou com a página aberta. */
export const rodadaDaDemo = () => estado?.rodada ?? null;

let recomecandoAqui = false;
/** Foi esta página que pediu o recomeço: ela mesma volta ao começo, sem o aviso de quem estava dentro. */
export const recomecaDaqui = () => recomecandoAqui;

/* Os tours de tela vistos (#579): na demonstração, o "visto" é do visitante, guardado no navegador dele, e não da pessoa
   fictícia (que muitos visitantes escolhem). Vale para todas as pessoas que ele escolher. */
const CHAVE_DOS_TOURS_VISTOS = 'promeiro:demonstracao:tours-vistos';

export function toursVistosNoNavegador(): string[] {
  try {
    const lista: unknown = JSON.parse(localStorage.getItem(CHAVE_DOS_TOURS_VISTOS) ?? '[]');
    return Array.isArray(lista) ? lista.filter((t): t is string => typeof t === 'string') : [];
  } catch {
    return [];
  }
}
export function marcarTourVistoNoNavegador(tela: string) {
  const vistos = toursVistosNoNavegador();
  if (vistos.includes(tela)) return;
  try {
    localStorage.setItem(CHAVE_DOS_TOURS_VISTOS, JSON.stringify([...vistos, tela]));
  } catch {
    // sem o armazenamento do navegador, o "visto" dura até recarregar
  }
}
export function esquecerToursVistosNoNavegador() {
  try {
    localStorage.removeItem(CHAVE_DOS_TOURS_VISTOS);
  } catch {
    // sem o armazenamento do navegador, não há o que esquecer
  }
}

/**
 * Recomeça a demonstração (só o administrador) e espera o servidor voltar com os dados de partida. O "visto" dos tours
 * neste navegador também recomeça.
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
  esquecerToursVistosNoNavegador();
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
