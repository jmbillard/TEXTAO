/* Editar o filme pela ficha (#216): na ficha do filme (o card aberto da agenda de filmes), quem tem a permissão
   `filmes` corrige o título, o ano, o título original (quando o cadastro tem a coluna; nenhuma coluna é criada) e o
   pôster, e liga a exibição a outro filme do cadastro. Os dados vão para o Teable, onde mora o cadastro dos filmes
   (só os campos do filme e o vínculo da exibição); a cópia do PROMeiro acompanha (o título das Produções do filme, o
   filme da Produção do card, o pôster guardado). O pôster vai aos dois lugares: a cópia do PROMeiro (guardarPoster) e
   o campo do pôster no Teable, no lugar do que havia. Cada mudança entra no histórico do filme (no SQLite), com quem
   mudou e quando; o pôster de antes fica guardado na linha dele, para o desfazer. */
import { randomUUID } from 'node:crypto';
import { abrirPg as abrirPgPadrao, nomesDoPg } from './pauta.mjs';
import { tabelaNoPg } from './tabelas-do-teable.mjs';
import { vinculos } from './acervo.mjs';
import { motivoDeRecusaDoPoster } from './posteres-da-previa.mjs';
import { ehSessaoDaTarde, nomeDaExibicao, nomeDoCardDeFilme } from './exibicao.mjs';
import { anoDoFilme, tituloComAno, tituloDoFilme } from '../src/modelo/edicaoDoFilme.ts';
import { noAnoDaReferencia } from '../src/modelo/anoDaData.ts';
import { lerNomeDoCardDeFilme } from '../src/modelo/cardsDeFilme.ts';
import { diaEmSaoPaulo } from '../src/modelo/pauta.ts';

const NOME_SQL = /^[A-Za-z0-9_]+$/;
const REGISTRO = /^rec[A-Za-z0-9]{6,32}$/;
/** O registro da exibição (vai como parâmetro do SQL e no caminho da API). */
const DA_EXIBICAO = /^rec[A-Za-z0-9]{1,40}$/;
/** O cadastro inteiro (alguns milhares) para a busca do filme da exibição, guardado por 1 min. */
const MEMO_DO_CADASTRO = 60_000;

/** Um erro com o status da resposta. */
export class RecusaDoFilme extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

/** O histórico das mudanças dos filmes, no SQLite (no backup). */
export function criarHistoricoDosFilmes(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS filmes_historico (
    id TEXT PRIMARY KEY,
    -- o filme mudado; na troca do filme da exibição, o filme que ela passou a ter (outro: o de antes)
    filme TEXT NOT NULL,
    outro TEXT,
    exibicao TEXT,
    -- titulo, ano, tituloOriginal, poster ou exibicao
    campo TEXT NOT NULL,
    antes TEXT NOT NULL DEFAULT '',
    depois TEXT NOT NULL DEFAULT '',
    -- o pôster de antes (o desfazer do pôster o põe de volta)
    poster_mime TEXT,
    poster_dados BLOB,
    por TEXT NOT NULL,
    por_nome TEXT NOT NULL DEFAULT '',
    em TEXT NOT NULL
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS filmes_historico_filme ON filmes_historico (filme, em)');
  const q = {
    anotar: db.prepare('INSERT INTO filmes_historico (id, filme, outro, exibicao, campo, antes, depois, poster_mime, poster_dados, por, por_nome, em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    doFilme: db.prepare('SELECT id, campo, antes, depois, por, por_nome, em, exibicao FROM filmes_historico WHERE filme = ? OR outro = ? ORDER BY em DESC, rowid DESC LIMIT 50'),
    uma: db.prepare('SELECT * FROM filmes_historico WHERE id = ?'),
  };
  return {
    anotar({ filme, outro = null, exibicao = null, campo, antes = '', depois = '', poster = null }, eu) {
      const id = randomUUID();
      q.anotar.run(id, filme, outro, exibicao, campo, String(antes ?? ''), String(depois ?? ''), poster?.mime ?? null, poster ? Buffer.from(poster.dados) : null, eu.email, eu.nome ?? '', new Date().toISOString());
      return id;
    },
    /** As mudanças do filme, a mais nova primeiro (também as trocas de exibição que vieram dele ou foram para ele). */
    doFilme: (filme) => q.doFilme.all(filme, filme).map((l) => ({ id: l.id, campo: l.campo, antes: l.antes, depois: l.depois, por: l.por, porNome: l.por_nome, em: l.em, exibicao: l.exibicao ?? null })),
    uma: (id) => q.uma.get(String(id ?? '')) ?? null,
  };
}

const comAno = (f) => (f ? tituloComAno(f) : '');
const anoDe = (v) => {
  const n = Number.parseInt(String(v ?? ''), 10);
  return Number.isInteger(n) ? n : null;
};
/** O card da exibição: o card_ID ou o do link do Trello. */
const cardDe = (e) => String(e?.card_ID || /trello\.com\/c\/([A-Za-z0-9]+)/.exec(String(e?.link ?? ''))?.[1] || '');
/** A sessão e o dia ("AAAA-MM-DD") da exibição: o vínculo da sessão e a data (em São Paulo); sem eles, os do nome
    dela ("SESSÃO DD/MM - TÍTULO"; o nome só usa o dia e o mês). null sem a sessão ou sem o dia. */
function sessaoEDiaDe(e) {
  const data = Date.parse(String(e?.data_de_exibicao ?? ''));
  const lido = lerNomeDoCardDeFilme(e?.exibicao);
  const sessao = String(vinculos(e?.sessao)[0]?.title ?? '').trim() || lido?.sessao || '';
  const dia = !Number.isNaN(data) ? diaEmSaoPaulo(data) : lido ? noAnoDaReferencia(lido.dia, lido.mes, diaEmSaoPaulo()) : '';
  return sessao && dia ? { sessao, dia } : null;
}

/**
 * @param env as variáveis dos módulos (as tabelas descobertas; a coluna do título original, quando o cadastro tem)
 * @param deps.trello a escrita no Teable (teableAtualizar, teableAnexar) e a config dele (os ids das tabelas e do pôster)
 * @param deps.anexos os anexos do PROMeiro (o pôster guardado); deps.producoes as Produções; deps.historico o histórico
 * @param deps.consultar (sql, params) => linhas (os testes); sem ele, o Postgres do Teable pelo TEABLE_PG_URL
 */
export function criarEdicaoDoFilme(env, { abrirPg = abrirPgPadrao, consultar = null, trello, anexos, producoes, historico }) {
  const esquema = nomesDoPg(env, '').esquema;
  const tabela = (nome) => (NOME_SQL.test(esquema) && tabelaNoPg(env, nome) ? `"${esquema}"."${tabelaNoPg(env, nome)}"` : '');
  const t = { filmes: tabela('filmes'), exibicoes: tabela('exibicoes') };
  const teable = trello?.config?.teable ?? {};
  // a coluna do título original, quando o cadastro tem (o nome na API e no Postgres)
  const original = env.colunaDoTituloOriginal && NOME_SQL.test(env.colunaDoTituloOriginal.pg ?? '') ? env.colunaDoTituloOriginal : null;
  let banco = null;
  async function sql(texto, params = []) {
    if (consultar) return consultar(texto, params);
    if (!env.TEABLE_PG_URL) throw new RecusaDoFilme(503, 'O PROMeiro está sem o banco de dados dos filmes. Fale com o administrador.');
    banco ??= await abrirPg(env.TEABLE_PG_URL);
    return (await banco.query(texto, params)).rows;
  }
  const ligado = () => {
    if (!t.filmes || !teable.filmes) throw new RecusaDoFilme(503, 'O PROMeiro está sem a tabela dos filmes. Fale com o administrador.');
  };

  /** O filme do cadastro, ou a recusa 404. */
  async function umFilme(id) {
    ligado();
    if (!REGISTRO.test(String(id ?? ''))) throw new RecusaDoFilme(404, 'Este filme não está no cadastro.');
    const linhas = await sql(`SELECT "__id", "titulo", "ano_de_producao"${original ? `, "${original.pg}"` : ''} FROM ${t.filmes} WHERE "__id" = $1`, [id]);
    const l = linhas.find((x) => String(x.__id) === id);
    if (!l) throw new RecusaDoFilme(404, 'Este filme não está no cadastro.');
    return { id, titulo: String(l.titulo ?? ''), ano: anoDe(l.ano_de_producao), tituloOriginal: original ? String(l[original.pg] ?? '') : null };
  }

  let memo = { em: 0, filmes: null };
  /** O cadastro inteiro, pelo título: [{ id, titulo, ano }]. */
  async function cadastro() {
    ligado();
    if (memo.filmes && Date.now() - memo.em < MEMO_DO_CADASTRO) return memo.filmes;
    const filmes = (await sql(`SELECT "__id", "titulo", "ano_de_producao" FROM ${t.filmes}`))
      .map((l) => ({ id: String(l.__id), titulo: String(l.titulo ?? ''), ano: anoDe(l.ano_de_producao) }))
      .filter((f) => f.titulo.trim())
      .sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR') || (a.ano ?? 0) - (b.ano ?? 0));
    memo = { em: Date.now(), filmes };
    return filmes;
  }
  const esquecer = () => void (memo = { em: 0, filmes: null });

  /** Escreve no Teable; a falha vira a recusa 502, com nada mudado no PROMeiro. */
  async function noTeable(oque, f) {
    try {
      return await f();
    } catch (e) {
      console.warn(`[filmes] o Teable não recebeu ${oque}: ${e instanceof Error ? e.message : e}`);
      throw new RecusaDoFilme(502, `O banco de dados não recebeu ${oque}. Tente de novo em instantes.`);
    }
  }

  /**
   * Muda o título, o ano e o título original (os que vierem). Nada muda se algum não vale.
   * @returns { filme, antes: { campo: valor de antes } } (só os que mudaram)
   */
  async function mudar(id, corpo, eu) {
    const filme = await umFilme(id);
    const novo = {};
    if (corpo?.titulo !== undefined) {
      const r = tituloDoFilme(corpo.titulo);
      if ('erro' in r) throw new RecusaDoFilme(400, r.erro);
      if (r.valor !== filme.titulo) novo.titulo = r.valor;
    }
    if (corpo?.ano !== undefined) {
      const r = anoDoFilme(corpo.ano);
      if ('erro' in r) throw new RecusaDoFilme(400, r.erro);
      if (r.valor !== filme.ano) novo.ano = r.valor;
    }
    if (corpo?.tituloOriginal !== undefined) {
      if (!original) throw new RecusaDoFilme(400, 'O cadastro dos filmes não tem o título original.');
      const r = tituloDoFilme(corpo.tituloOriginal, { vazio: true });
      if ('erro' in r) throw new RecusaDoFilme(400, r.erro.replace('O título', 'O título original'));
      if (r.valor !== filme.tituloOriginal) novo.tituloOriginal = r.valor;
    }
    if (!Object.keys(novo).length) return { filme, antes: {} };
    await noTeable('a mudança do filme', () =>
      trello.teableAtualizar(teable.filmes, id, {
        ...('titulo' in novo ? { titulo: novo.titulo } : {}),
        ...('ano' in novo ? { ano_de_producao: novo.ano } : {}),
        ...('tituloOriginal' in novo ? { [original.nome]: novo.tituloOriginal } : {}),
      }),
    );
    const antes = Object.fromEntries(Object.keys(novo).map((c) => [c, filme[c]]));
    if ('titulo' in novo) {
      producoes?.renomearFilme?.(id, novo.titulo);
      esquecer();
    }
    if ('ano' in novo) esquecer();
    for (const [campo, valor] of Object.entries(novo)) historico.anotar({ filme: id, campo, antes: filme[campo] ?? '', depois: valor ?? '' }, eu);
    return { filme: { ...filme, ...novo }, antes };
  }

  /** O pôster no campo do pôster do Teable, no lugar dos que havia; devolve o token do que subiu. */
  async function posterNoTeable(id, titulo, { mime, dados }) {
    if (!teable.posterDoFilme) throw new Error('o cadastro dos filmes está sem o campo do pôster');
    const nome = `${String(titulo || 'poster').replace(/[\\/:*?"<>|]+/g, ' ').trim()}.${mime.split('/')[1] === 'jpeg' ? 'jpg' : mime.split('/')[1]}`;
    const r = await trello.teableAnexar(teable.filmes, id, teable.posterDoFilme, { nome, tipo: mime, dados });
    const lista = r?.fields?.[teable.posterDoFilme] ?? r?.fields?.poster ?? [];
    const novo = lista.at(-1) ?? {};
    if (lista.length > 1) await trello.teableAtualizar(teable.filmes, id, { poster: [novo] });
    return String(novo.token || novo.id || '');
  }

  /**
   * Troca o pôster: o PROMeiro guarda a cópia e o Teable recebe no lugar do que havia. O Teable que falha deixa o
   * pôster só no PROMeiro, com o aviso.
   * @returns { mudanca: id no histórico (o desfazer), aviso }
   */
  async function trocarPoster(id, { mime, dados }, eu, { desfazendo = false } = {}) {
    const motivo = motivoDeRecusaDoPoster(id, mime, dados);
    if (motivo) throw new RecusaDoFilme(400, `Este pôster não serve: ${motivo}.`);
    const filme = await umFilme(id);
    const anterior = await anexos.poster(id, env).catch(() => null);
    let aviso = '';
    let origem = 'ficha';
    try {
      origem = (await posterNoTeable(id, filme.titulo, { mime, dados })) || origem;
    } catch (e) {
      console.warn(`[filmes] o Teable não recebeu o pôster: ${e instanceof Error ? e.message : e}`);
      aviso = 'O banco de dados não recebeu o pôster: ficou só no PROMeiro. Tente enviar de novo em instantes.';
    }
    anexos.guardarPoster(id, { mime, dados, origem });
    const mudanca = historico.anotar({ filme: id, campo: 'poster', antes: anterior ? 'pôster' : '', depois: desfazendo ? 'o de antes' : 'pôster', poster: anterior }, eu);
    return { mudanca, aviso };
  }

  /** Desfaz a troca do pôster: o de antes volta (ou, sem pôster antes, o filme fica sem). */
  async function desfazerPoster(id, mudancaId, eu) {
    const m = historico.uma(mudancaId);
    if (!m || m.filme !== id || m.campo !== 'poster') throw new RecusaDoFilme(404, 'Essa troca de pôster não está no histórico.');
    if (m.poster_dados) return trocarPoster(id, { mime: m.poster_mime, dados: Buffer.from(m.poster_dados) }, eu, { desfazendo: true });
    await umFilme(id);
    let aviso = '';
    try {
      await trello.teableAtualizar(teable.filmes, id, { poster: [] });
    } catch (e) {
      console.warn(`[filmes] o Teable não tirou o pôster: ${e instanceof Error ? e.message : e}`);
      aviso = 'O pôster saiu do PROMeiro, mas continua no banco de dados. Fale com o administrador.';
    }
    anexos.tirarPoster(id);
    return { mudanca: historico.anotar({ filme: id, campo: 'poster', antes: 'pôster', depois: '' }, eu), aviso };
  }

  /**
   * Liga a exibição a outro filme do cadastro: o vínculo e o nome da exibição no Teable, o filme da Produção do card
   * e, no espelho do Trello (#251), o nome do card, pela regra do envio ("SESSÃO DD/MM - TÍTULO (ANO) INÉDITO"). O
   * card da Sessão da Tarde é o da semana (o nome não leva o título): fica como está. O Trello que falha vira o aviso,
   * com a troca valendo no PROMeiro.
   * @returns { exibicao, filme (o novo), antes (o id do de antes), aviso }
   */
  async function trocarFilmeDaExibicao(exibicaoId, filmeId, eu) {
    ligado();
    if (!t.exibicoes || !teable.exibicoes) throw new RecusaDoFilme(503, 'O PROMeiro está sem a tabela das exibições. Fale com o administrador.');
    if (!DA_EXIBICAO.test(String(exibicaoId ?? ''))) throw new RecusaDoFilme(404, 'Esta exibição não está no banco de dados.');
    const e = (await sql(`SELECT "__id", "filme", "card_ID", "link", "exibicao", "sessao", "data_de_exibicao", "inedito" FROM ${t.exibicoes} WHERE "__id" = $1`, [exibicaoId])).find((x) => String(x.__id) === exibicaoId);
    if (!e) throw new RecusaDoFilme(404, 'Esta exibição não está no banco de dados.');
    const novo = await umFilme(filmeId).catch(() => {
      throw new RecusaDoFilme(400, 'Escolha um filme do cadastro.');
    });
    const antes = vinculos(e.filme)[0]?.id || '';
    if (antes === filmeId) return { exibicao: exibicaoId, filme: novo, antes, aviso: '' };
    const velho = antes ? await umFilme(antes).catch(() => null) : null;
    const onde = sessaoEDiaDe(e);
    const card = cardDe(e);
    // o nome da exibição acompanha só com o card ligado: sem a ligação, o card legado acha a exibição pelo nome dela
    const nome = onde && card ? nomeDaExibicao({ ...onde, titulo: novo.titulo }) : '';
    await noTeable('o filme da exibição', () => trello.teableAtualizar(teable.exibicoes, exibicaoId, { filme: { id: filmeId }, ...(nome ? { exibicao: nome } : {}) }));
    producoes?.trocarFilmeDoCard?.(card, filmeId, novo.titulo);
    historico.anotar({ filme: filmeId, outro: antes || null, exibicao: exibicaoId, campo: 'exibicao', antes: comAno(velho), depois: comAno(novo) }, eu);
    let aviso = '';
    if (card && onde && !ehSessaoDaTarde(onde.sessao) && trello.config?.chave && trello.config?.token) {
      try {
        await trello.mudarCard(card, { nome: nomeDoCardDeFilme({ ...onde, titulo: novo.titulo, ano: novo.ano, inedito: !!e.inedito }) });
      } catch (x) {
        aviso = `O Trello não recebeu o nome do card (${x instanceof Error ? x.message : x}): a troca ficou só no PROMeiro.`;
      }
    }
    return { exibicao: exibicaoId, filme: novo, antes, aviso };
  }

  return {
    ler: async (id) => ({ filme: await umFilme(id), historico: historico.doFilme(id) }),
    cadastro,
    mudar,
    trocarPoster,
    desfazerPoster,
    trocarFilmeDaExibicao,
    parar: () => banco?.end?.().catch(() => {}),
  };
}
