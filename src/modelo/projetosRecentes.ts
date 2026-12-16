/* Os projetos recentes do Padeiro: a lista que O PROJETISTA mostra ao clicar no campo vazio (os seus e os da equipe),
   lida da tabela `projetos` (o registro de cada `.aep` criado ou aberto no After, #144). Um item por `.aep`, o registro
   mais novo dele, dos últimos 7 dias, o mais novo primeiro. O nome que aparece é o do designer de verdade, achado pelo
   login da máquina ou pela sigla (as keys dos designers e as chaves do Padeiro); sem cadastro, o login.

   O mesmo `.aep` aberto no Windows (\\servidor\VOLUME\…) e no Mac (/Volumes/VOLUME/…) é um item só: a chave tira o
   servidor, o /Volumes/ e o -1 a -5 do volume montado de novo, e compara sem caixa nem acentos.

   O mesmo módulo serve ao servidor e ao navegador: só sintaxe que o Node apaga. */
import { nomeComparavel } from './ligarPeloNome.ts';

/** Quantos dias para trás a lista olha. */
export const DIAS_DOS_RECENTES = 7;
/** Quantos itens a lista leva, no máximo. */
export const MAXIMO_DOS_RECENTES = 400;

/** Um registro da tabela `projetos`, só com o que a lista usa. */
export interface RegistroRecente {
  aep: string;
  designer_login: string;
  designer_sigla: string;
  momento: string;
  /** quando chegou (ISO) */
  data: string;
}

/** Uma chave do designer: o login da máquina ou a sigla (a key dos designers, ou o usuário de uma chave do Padeiro). */
export interface ChaveDoDesigner {
  chave: string;
  nome: string;
}

/** Um item da resposta (docs/webhook-projeto.md do Padeiro, "os projetos recentes"). */
export interface ProjetoRecente {
  /** o nome do `.aep`, sem a extensão */
  nome: string;
  aep: string;
  /** o nome do designer no cadastro; sem cadastro, o login (ou a sigla, sem login) */
  designer: string;
  sigla: string;
  login: string;
  /** quando (ISO) */
  quando: string;
  momento: string;
}

const texto = (v: unknown) => (v === null || v === undefined || typeof v === 'object' ? '' : String(v).trim());

/** O `.aep` sem o servidor, o /Volumes/ e o -1 a -5 do volume, sem caixa nem acentos: a mesma chave no Windows e no Mac. */
export function chaveDoAep(aep: string): string {
  let p = texto(aep).replace(/\\/g, '/');
  p = p.replace(/^\/\/[^/]+\//, '').replace(/^\/Volumes\//i, '').replace(/^([^/]+)-[1-5](\/|$)/, '$1$2');
  return p
    .split('/')
    .filter(Boolean)
    .map((parte) => nomeComparavel(parte))
    .join('/');
}

/** O nome do `.aep`, sem a pasta e sem a extensão. */
export const nomeDoAep = (aep: string) =>
  texto(aep)
    .split(/[\\/]/)
    .pop()!
    .replace(/\.aep$/i, '');

/** O nome do designer pelo login e, sem ele, pela sigla; '' sem cadastro. As chaves comparam sem caixa nem acentos. */
export function nomeDoDesigner(chaves: readonly ChaveDoDesigner[], login: string, sigla: string): string {
  for (const quem of [login, sigla]) {
    const k = nomeComparavel(texto(quem));
    const achada = k ? chaves.find((c) => nomeComparavel(c.chave) === k && texto(c.nome)) : undefined;
    if (achada) return texto(achada.nome);
  }
  return '';
}

/**
 * O mapa login ou sigla → nome do designer, que vai junto da lista (`designers`): o Padeiro mostra o nome no lugar do
 * login do metadado do projeto (a tela de informações d'O PROJETISTA). As chaves saem sem caixa; a primeira de cada
 * chave vale (as chaves do Padeiro ligadas vêm antes das keys do Teable); chave ou nome vazios ficam de fora.
 */
export function mapaDeNomes(chaves: readonly ChaveDoDesigner[]): Record<string, string> {
  const mapa: Record<string, string> = Object.create(null);
  for (const c of chaves) {
    const k = texto(c.chave).toLowerCase();
    const nome = texto(c.nome);
    if (k && nome && !(k in mapa)) mapa[k] = nome;
  }
  return { ...mapa };
}

/**
 * Os projetos recentes: um item por `.aep` (o registro mais novo), dos últimos `dias`, o mais novo primeiro.
 * @param registros as linhas da tabela `projetos` (as sem `.aep` ou sem data ficam de fora)
 * @param chaves as chaves dos designers, para o nome de verdade
 */
export function projetosRecentes(
  registros: readonly RegistroRecente[],
  { agora = Date.now(), dias = DIAS_DOS_RECENTES, maximo = MAXIMO_DOS_RECENTES, chaves = [] as readonly ChaveDoDesigner[] } = {},
): ProjetoRecente[] {
  const desde = agora - dias * 86_400_000;
  const maisNovo = new Map<string, { r: RegistroRecente; em: number }>();
  for (const r of registros) {
    const aep = texto(r.aep);
    const em = Date.parse(texto(r.data));
    if (!/\.aep$/i.test(aep) || Number.isNaN(em) || em < desde || em > agora + 86_400_000) continue;
    const k = chaveDoAep(aep);
    const antes = maisNovo.get(k);
    if (!antes || em > antes.em) maisNovo.set(k, { r, em });
  }
  return [...maisNovo.values()]
    .sort((a, b) => b.em - a.em)
    .slice(0, maximo)
    .map(({ r, em }) => {
      const login = texto(r.designer_login);
      const sigla = texto(r.designer_sigla);
      return {
        nome: nomeDoAep(r.aep),
        aep: texto(r.aep),
        designer: nomeDoDesigner(chaves, login, sigla) || login || sigla,
        sigla,
        login,
        quando: new Date(em).toISOString(),
        momento: texto(r.momento),
      };
    });
}
