import type { Pessoa } from '../modelo/tipos';
import { conectar, marcaDoTourChegou, sairDaRede, type Origem } from './armazenamento';
import type { Area } from '../modelo/areas';
import { sairDaDemo, type EstadoDaDemo } from './demonstracao';

/* Quem está usando o app. É o único ponto do código que sabe de onde vem a identidade:
   hoje, do Cloudflare Access (quando o site está atrás dele) ou de um perfil local.
   Trocar o provedor de login (Microsoft 365 pelo Access, por exemplo) não muda mais nada no app. */

export interface Identidade extends Pessoa {
  /** "acesso" = veio do login na porta (Cloudflare Access); "senha" = entrou pela rede local (#213); "local" =
      digitado neste navegador. */
  origem: Origem;
}

const CHAVE = 'roteirista.perfil';

const nomeDoEmail = (email: string) =>
  email
    .split('@')[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .join(' ');

/** O Cloudflare Access expõe quem fez login neste endereço, no mesmo domínio do site. */
async function doAcesso(): Promise<Identidade | null> {
  try {
    const controle = new AbortController();
    const prazo = setTimeout(() => controle.abort(), 2500);
    const r = await fetch('/cdn-cgi/access/get-identity', { credentials: 'same-origin', signal: controle.signal });
    clearTimeout(prazo);
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null;
    const d = (await r.json()) as { email?: string; name?: string };
    if (!d.email) return null;
    return { email: d.email.toLowerCase(), nome: d.name?.trim() || nomeDoEmail(d.email), origem: 'acesso' };
  } catch {
    return null;
  }
}

function local(): Identidade | null {
  try {
    const p = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Pessoa | null;
    return p?.nome ? { nome: p.nome, email: p.email ?? '', origem: 'local' } : null;
  } catch {
    return null;
  }
}

export interface Sessao {
  identidade: Identidade | null;
  /** Há servidor esperando o perfil local: depois de se identificar, os roteiros passam a ir para lá. */
  pedePerfil: boolean;
  /** O servidor respondeu, mas não reconheceu o login: tudo fica só neste navegador (o app avisa). */
  semLogin?: boolean;
  /** Quando a pessoa viu o tour da revisão: null = ainda não viu (o convite aparece); sem servidor, não vem. */
  tourRevisao?: string | null;
  /** As telas cujo tour a pessoa já viu (#434). */
  toursDasTelas?: string[];
  /** As áreas de trabalho da pessoa (#101) e a de entrada (a última usada). Sem servidor, só a Designer. */
  areas: Area[];
  area: Area;
  /** O Convidado sem o OK (#203): só a tela de espera. */
  espera?: boolean;
  /** Veio direto pela rede local, sem login (#213): a tela de entrar (o elevador com e-mail e senha). */
  entrar?: boolean;
  /** a instância de demonstração (#428), sem ninguém escolhido: a entrada dela */
  demo?: EstadoDaDemo;
}

/** Descobre quem está usando e onde os roteiros ficam guardados (servidor ou navegador). */
export async function iniciarSessao(): Promise<Sessao> {
  const perfil = local();
  const conexao = await conectar(perfil);
  if (conexao.eu) return { identidade: conexao.eu, pedePerfil: false, tourRevisao: conexao.tourRevisao, toursDasTelas: conexao.toursDasTelas, areas: conexao.areas ?? ['designer'], area: conexao.area ?? 'designer', espera: !!conexao.espera };
  if (conexao.demo) return { identidade: null, pedePerfil: false, demo: conexao.demo, areas: ['designer'], area: 'designer' };
  if (conexao.entrar) return { identidade: null, pedePerfil: false, entrar: true, areas: ['designer'], area: 'designer' };
  return { identidade: (await doAcesso()) ?? perfil, pedePerfil: conexao.pedePerfil, semLogin: conexao.semLogin, areas: ['designer'], area: 'designer' };
}

export function salvarPerfilLocal(pessoa: Pessoa): Identidade {
  const limpo = { nome: pessoa.nome.trim(), email: pessoa.email.trim().toLowerCase() };
  try {
    localStorage.setItem(CHAVE, JSON.stringify(limpo));
  } catch {
    /* sem armazenamento local, vale só nesta visita */
  }
  return { ...limpo, origem: 'local' };
}

/** Endereço que encerra a sessão do Cloudflare Access. */
export const SAIR_DO_ACESSO = '/cdn-cgi/access/logout';

/** Sai: pelo Access, o logout dele; pela rede local (#213), a sessão encerrada e a tela de entrar de novo. */
export async function sair(origem: Origem) {
  await marcaDoTourChegou();
  if (origem === 'demo') {
    await sairDaDemo();
    return void location.reload();
  }
  if (origem !== 'senha') return void (location.href = SAIR_DO_ACESSO);
  await sairDaRede();
  location.reload();
}
