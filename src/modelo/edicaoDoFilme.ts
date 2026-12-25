/* Editar o filme pela ficha (#216): as regras sem tela, as mesmas no servidor e no navegador. O título, o ano e o
   título original (quando o cadastro tem a coluna) vão para o Teable, onde mora o cadastro dos filmes; cada mudança
   entra no histórico do filme, com quem mudou e quando. Só sintaxe que o Node apaga. */
import { nomeComparavel } from './ligarPeloNome.ts';

/** Os campos do cadastro que a ficha muda. */
export type CampoDoFilme = 'titulo' | 'ano' | 'tituloOriginal';
/** O que entra no histórico: os campos, o pôster, o filme da exibição e os caminhos à mão (#518). */
export type CampoDoHistorico = CampoDoFilme | 'poster' | 'exibicao' | 'projeto' | 'saida';

/** O filme como a ficha edita: `tituloOriginal` é null quando o cadastro não tem a coluna. */
export interface FilmeDoCadastro {
  id: string;
  titulo: string;
  ano: number | null;
  tituloOriginal: string | null;
}

/** Uma linha do histórico do filme. */
export interface MudancaDoFilme {
  id: string;
  campo: CampoDoHistorico;
  antes: string;
  depois: string;
  por: string;
  porNome: string;
  em: string;
  /** a exibição, na troca do filme da exibição */
  exibicao: string | null;
}

/** Um filme do cadastro na busca do filme da exibição. */
export interface FilmeNaBusca {
  id: string;
  titulo: string;
  ano: number | null;
}

export const LIMITE_DO_TITULO = 200;
/** O primeiro filme (1888) até daqui a alguns anos (o lançamento já anunciado). */
export const PRIMEIRO_ANO = 1888;
export const anoMaximo = (hoje = new Date()) => hoje.getFullYear() + 5;

/** O título limpo, ou o motivo de recusa (`{ erro }`). */
export function tituloDoFilme(valor: unknown, { vazio = false } = {}): { valor: string } | { erro: string } {
  const t = String(valor ?? '').replace(/\s+/g, ' ').trim();
  if (!t && !vazio) return { erro: 'O título não pode ficar vazio.' };
  if (t.length > LIMITE_DO_TITULO) return { erro: `O título passa de ${LIMITE_DO_TITULO} letras.` };
  return { valor: t };
}

/** O ano (null tira o ano), ou o motivo de recusa. Aceita o número ou o texto ("2018"). */
export function anoDoFilme(valor: unknown, hoje = new Date()): { valor: number | null } | { erro: string } {
  const t = String(valor ?? '').trim();
  if (!t) return { valor: null };
  if (!/^\d{4}$/.test(t)) return { erro: 'O ano é um número de quatro algarismos, como 2018.' };
  const ano = Number(t);
  if (ano < PRIMEIRO_ANO || ano > anoMaximo(hoje)) return { erro: `O ano vai de ${PRIMEIRO_ANO} a ${anoMaximo(hoje)}.` };
  return { valor: ano };
}

/** O nome que o histórico dá a cada campo. */
const NOME_DO_CAMPO: Record<CampoDoHistorico, string> = { titulo: 'o título', ano: 'o ano', tituloOriginal: 'o título original', poster: 'o pôster', exibicao: 'o filme da exibição', projeto: 'o projeto', saida: 'o output' };

/** A frase de uma mudança: "Ana mudou o ano: 2019 → 2018". O pôster só diz que pôs, trocou ou tirou. */
export function fraseDaMudanca(m: Pick<MudancaDoFilme, 'campo' | 'antes' | 'depois' | 'porNome' | 'por'>): string {
  const quem = m.porNome || m.por || 'Alguém';
  if (m.campo === 'poster') return `${quem} ${!m.depois ? 'tirou' : m.antes ? 'trocou' : 'pôs'} ${NOME_DO_CAMPO.poster}`;
  // #518: o caminho sem o à mão é o automático (o da regra)
  const vazio = (v: string) => v || (m.campo === 'projeto' || m.campo === 'saida' ? 'automático' : 'vazio');
  return `${quem} mudou ${NOME_DO_CAMPO[m.campo]}: ${vazio(m.antes)} → ${vazio(m.depois)}`;
}

/** O título com o ano, como a ficha e o histórico mostram: "O Grinch (2018)". */
export const tituloComAno = (f: { titulo: string; ano: number | null }) => `${f.titulo}${f.ano !== null ? ` (${f.ano})` : ''}`;

/** A chave do título para achar o mesmo filme em outro cadastro (sem caixa, acento nem pontuação). */
export const chaveDoTituloDoFilme = (t: string) => nomeComparavel(t).trim();

/** Os filmes do cadastro com o mesmo título do filme (o cadastro repetido, como o caso do Grinch): vêm primeiro na busca. */
export function filmesParecidos(filmes: readonly FilmeNaBusca[], titulo: string, fora: string): string[] {
  const chave = chaveDoTituloDoFilme(titulo);
  return filmes.filter((f) => f.id !== fora && chave && chaveDoTituloDoFilme(f.titulo) === chave).map((f) => f.id);
}
