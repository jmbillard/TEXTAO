/* As respostas do ! de um filme da prévia, as mesmas no balão do computador e no card do celular (#82): "qual filme?"
   (os candidatos do banco e "outro filme (novo)"), "ano diferente" (os dois anos), "qual sessão?" (o filme que subiu
   da Sessão da Tarde: a da coluna dele na página primeiro) e "não achado" (fica ou sai). Cada opção leva a mudança de
   filme que ela grava. "Sem título" não tem opção: responde-se corrigindo o título. */
import type { FilmeLido, MudancaNoFilme } from '../dados/armazenamento';

export interface OpcaoDaPergunta {
  rotulo: string;
  /** o ano do candidato do banco (null: o banco não sabe) */
  ano?: number | null;
  /** o filme do banco cujo pôster aparece na opção; null é "outro filme (novo)", sem pôster */
  poster?: string | null;
  nota?: string;
  m: MudancaNoFilme;
}

export function opcoesDaPergunta(f: FilmeLido): OpcaoDaPergunta[] {
  const c = f.conferencia;
  if (c?.pergunta === 'qual-filme')
    return [
      ...(c.candidatos ?? []).map((b) => ({ rotulo: b.titulo, ano: b.ano, poster: b.id, m: { filme: b.id } })),
      { rotulo: 'outro filme (novo)', poster: null, m: { filme: 'novo' } },
    ];
  if (c?.pergunta === 'ano-diferente') return (c.anos ?? []).map((ano) => ({ rotulo: String(ano), m: { ano } }));
  if (c?.pergunta === 'sessao')
    return (c.sessoes ?? []).map((s) => ({
      rotulo: s.data ? `${s.sessao} · ${s.data.slice(0, 5)}` : s.sessao,
      ...(s.coluna ? { nota: 'a coluna dele na página' } : {}),
      m: { sessao: s.sessao },
    }));
  if (c?.pergunta === 'nao-achado')
    return [
      { rotulo: 'fica', m: { fica: true } },
      { rotulo: 'sai', m: { sai: true } },
    ];
  return [];
}

/** O campo da ficha que responde a pergunta (a ficha o destaca): o sem título é o Título, o sem data é a Data, "qual
    sessão?" é a Sessão e "ano diferente" é o Ano. "Qual filme?" e "não achado" não têm campo: a lista fica no topo. */
export const campoDaPergunta = (f: FilmeLido): 'titulo' | 'data' | 'sessao' | 'ano' | null =>
  ({ 'sem-titulo': 'titulo', 'sem-data': 'data', sessao: 'sessao', 'ano-diferente': 'ano' } as const)[f.conferencia?.pergunta as 'sem-titulo'] ?? null;

/** A sessão que o cartão mostra: a do filme que pede "qual sessão?" ainda não vale (a leitura não a reconheceu). */
export const sessaoDoCartao = (f: FilmeLido): string => (f.conferencia?.pergunta === 'sessao' ? '' : f.sessao);

/** O texto do "não achado" (V13): o filme enviado que sai da prévia deixa o card no Trello e a exibição no Teable. */
export const explicaONaoAchado = (f: FilmeLido): string =>
  f.envio?.estado === 'enviado'
    ? 'A leitura nova não achou este filme na página, e ele já foi para o Trello. Ele fica ou sai? Sair tira o filme só da prévia: o card no Trello e a exibição no Teable continuam, e quem quiser apaga à mão.'
    : 'A leitura nova não achou este filme na página. Ele fica ou sai?';

/** O texto do "sem data" (V15): sem a data o filme não vai no Enviar, e a correção é ler a página de novo. */
export const EXPLICA_SEM_DATA = 'A prévia não traz a data deste filme, e sem ela não há exibição nem card: ele fica de fora quando criar os cards. Confira a página e leia de novo.';
