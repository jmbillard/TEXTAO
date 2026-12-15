/* A criação dos cards da prévia: depois do "Criar N cards", a tela mostra só os cards daquele Enviar (a rodada), na
   ordem em que o servidor os cria (os filmes de sessão própria, um por um; depois a Sessão da Tarde, um card por
   semana), cada um esperando, criado ou com o erro. Tudo sai do estado dos filmes que a prévia já traz: recarregar a
   página no meio volta à mesma tela. */
import type { FilmeLido, PaginaDaPrevia } from '../dados/armazenamento';
import { nomeDoCardDaSemana } from '../modelo/nomeDoCardDaSemana';
import { tituloDoFilmeNoCard } from '../modelo/filmeNoCard';
import { ehSessaoDaTarde } from './fileiras';
import { segundaDaSemana } from './andamento';

export interface CardNaCriacao {
  chave: string;
  /** o título do card: o do filme com o ano, ou o nome do card da semana da Sessão da Tarde */
  titulo: string;
  /** a sessão e o dia (o card de filme) ou a sessão e quantos filmes (o da semana) */
  linha: string;
  /** a página e o pôster da capa (o card da semana não tem capa) */
  capa: { numero: number; poster: number } | null;
  estado: 'esperando' | 'criado' | 'erro';
  link?: string;
  erro?: string;
  /** a semana da Sessão da Tarde sem título a produzir: foi, mas não precisou de card (V18) */
  semCard?: boolean;
}

export interface CriacaoDosCards {
  cards: CardNaCriacao[];
  feitos: number;
  total: number;
  terminou: boolean;
  criados: number;
  comErro: number;
}

interface FilmeDaRodada {
  numero: number;
  f: FilmeLido;
}

/** O card que não nasceu, na tela: uma frase curta, sem o motivo técnico (que fica no title e no log do servidor). O
    filme continua pronto e vai de novo no próximo Criar cards. */
export const CARD_NAO_CRIADO = 'O card não foi criado. Vai de novo no próximo Criar cards.';

/** As rodadas que ainda têm filme indo: a tela que abre (ou recarrega) no meio do Criar cards segue essas. */
export const rodadasEmCurso = (paginas: readonly PaginaDaPrevia[]) => [
  ...new Set(paginas.flatMap((p) => p.filmes.flatMap((f) => (f.envio?.estado === 'enviando' && f.envio.rodada ? [f.envio.rodada] : [])))),
];

/** "05/12/2026" → "2026-12-05" */
const isoDe = (data: string) => (segundaDaSemana(data) === null ? '' : data.trim().split('/').reverse().join('-'));
const ddmm = (data: string) => data.trim().slice(0, 5);

function estadoDe(filmes: readonly FilmeLido[]): Pick<CardNaCriacao, 'estado' | 'link' | 'erro' | 'semCard'> {
  if (filmes.some((f) => f.envio?.estado === 'enviando')) return { estado: 'esperando' };
  const erro = filmes.find((f) => f.envio?.estado === 'erro');
  if (erro) return { estado: 'erro', erro: erro.envio?.erro || 'erro sem motivo' };
  const link = filmes.find((f) => f.envio?.link)?.envio?.link;
  return link ? { estado: 'criado', link } : { estado: 'criado', semCard: true };
}

function cardDoFilme({ numero, f }: FilmeDaRodada, k: number): CardNaCriacao {
  const titulo = tituloDoFilmeNoCard(f.conferencia?.filme?.titulo || f.titulo || 'sem título', f.conferencia?.ano ?? f.ano);
  return {
    chave: `filme-${numero}-${k}`,
    titulo,
    linha: [f.sessao, ddmm(f.data)].filter(Boolean).join(' · '),
    capa: f.poster === null ? null : { numero, poster: f.poster },
    ...estadoDe([f]),
  };
}

function cardDaSemana(chave: string, filmes: readonly FilmeLido[]): CardNaCriacao {
  const dias = filmes.map((f) => isoDe(f.data)).sort();
  const n = filmes.length;
  return {
    chave,
    // o sem data não tem semana: vai com o título dele (e volta com o erro)
    titulo: dias[0] ? nomeDoCardDaSemana(dias[0], dias[dias.length - 1]) : filmes[0].titulo,
    linha: `${filmes[0].sessao} · ${n} ${n === 1 ? 'filme' : 'filmes'}`,
    capa: null,
    ...estadoDe(filmes),
  };
}

/** Os cards das rodadas seguidas, na ordem em que o servidor os cria, e a conta: quantos já saíram (criados ou com
    erro) do total, e se acabou. */
export function criacaoDosCards(paginas: readonly PaginaDaPrevia[], rodadas: readonly string[]): CriacaoDosCards {
  const daRodada = paginas.flatMap((p) => p.filmes.flatMap((f): FilmeDaRodada[] => (f.envio?.rodada && rodadas.includes(f.envio.rodada) ? [{ numero: p.numero, f }] : [])));
  const proprios = daRodada.filter(({ f }) => !ehSessaoDaTarde(f.sessao)).map(cardDoFilme);
  // a Sessão da Tarde: um card por semana; o filme sem data vai sozinho (e volta com o erro)
  const semanas = new Map<string, FilmeLido[]>();
  daRodada
    .filter(({ f }) => ehSessaoDaTarde(f.sessao))
    .forEach(({ numero, f }, k) => {
      const segunda = segundaDaSemana(f.data);
      const chave = segunda === null ? `sem-data-${numero}-${k}` : `semana-${segunda}`;
      semanas.set(chave, [...(semanas.get(chave) ?? []), f]);
    });
  const cards = [...proprios, ...[...semanas].map(([chave, filmes]) => cardDaSemana(chave, filmes))];
  const criados = cards.filter((c) => c.estado === 'criado').length;
  const comErro = cards.filter((c) => c.estado === 'erro').length;
  return { cards, feitos: criados + comErro, total: cards.length, terminou: cards.length > 0 && criados + comErro === cards.length, criados, comErro };
}
