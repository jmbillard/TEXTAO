/* Os anexos guardados pelo PROMeiro (#90): o PDF do roteiro que vai ao card no envio e os pôsteres dos filmes. Ficam
   no SQLite do PROMeiro (entram no backup, com o resto do banco) e são servidos por endereço fixo, para não depender
   do anexo do Trello nem do armazenamento do Teable (que já perdeu os pôsteres uma vez). SQL comum ao Postgres. */
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';

/** O PDF do roteiro: /api/anexos/<id>/<nome do arquivo>. O nome é só para quem baixa; vale o id. */
export const ROTA_DOS_ANEXOS = '/api/anexos';
const DO_ANEXO = /^\/api\/anexos\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/[^/]*)?$/;

/** O pôster aberto sem login (o Padeiro, dentro do After Effects, não passa pelo Cloudflare Access):
    /api/publico/poster/<registro do filme>?t=<POSTER_PUBLICO_TOKEN>. Tudo o que está embaixo de /api/publico/ é
    público (o Bypass do Access cobre o caminho e o que está embaixo dele) e nunca chega às rotas com login. */
export const ROTA_PUBLICA = '/api/publico/';
const DO_POSTER_PUBLICO = /^\/api\/publico\/poster\/(rec[A-Za-z0-9]{6,32})$/;

/** O pôster é conferido no Teable de 6 em 6 horas (um pôster novo posto lá à mão substitui a cópia). */
const CONFERIR_O_POSTER = 6 * 3600e3;
/** O "não tem" fica guardado na memória: 1 hora quando o Teable respondeu sem o arquivo, 5 minutos quando falhou. */
const SEM_O_ARQUIVO = 3600e3;
const SEM_RESPOSTA = 5 * 60e3;

/**
 * O pedaço do arquivo que o pedido quer (o cabeçalho Range, um pedaço só: o player do Safari só toca o áudio pedindo
 * por pedaços, #529): { inicio, fim } (fim incluído), 'fora' quando não cabe no arquivo, ou null para o arquivo inteiro.
 */
export function pedacoPedido(range, tamanho) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(range ?? '').trim());
  if (!m || (!m[1] && !m[2])) return null;
  const inicio = m[1] ? Number(m[1]) : Math.max(0, tamanho - Number(m[2]));
  const fim = m[1] && m[2] ? Math.min(Number(m[2]), tamanho - 1) : tamanho - 1;
  return inicio > fim || inicio >= tamanho ? 'fora' : { inicio, fim };
}

/** O id do anexo no caminho do pedido (/api/anexos/<id>/<nome>), ou null. */
export const idDoCaminho = (caminho) => DO_ANEXO.exec(String(caminho ?? ''))?.[1] ?? null;

/** O id do anexo no endereço (de qualquer servidor: o PROMeiro pode ter mudado de endereço), ou null. */
export function idDoEndereco(url) {
  try {
    return idDoCaminho(new URL(String(url ?? '')).pathname);
  } catch {
    return null;
  }
}

/** O registro do filme de um pedido ao pôster público com o token certo; null para qualquer outra coisa. */
export function posterPublico(caminho, consulta, token) {
  const rec = DO_POSTER_PUBLICO.exec(caminho)?.[1];
  const esperado = String(token ?? '').trim();
  const veio = String(consulta.get('t') ?? '');
  if (!rec || !esperado || veio.length !== esperado.length) return null;
  return timingSafeEqual(Buffer.from(veio), Buffer.from(esperado)) ? rec : null;
}

/** O texto do jeito de comparar o nome de um campo: sem acento, sem caixa. */
const comparavel = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

/** O anexo do pôster nos campos do registro: o do id (`campo`), ou o chamado "poster" (sem caixa nem acento). */
function campoDoPoster(fields, campo) {
  if (!fields || typeof fields !== 'object') return undefined;
  if (campo && fields[campo]) return fields[campo];
  if (fields.poster) return fields.poster;
  return Object.entries(fields).find(([nome]) => comparavel(nome) === 'poster')?.[1];
}

/**
 * @param db o SQLite do PROMeiro
 * @param deps.buscar fetch, para o Teable (o pôster que ainda está lá)
 * @param deps.agora () => ms
 */
export function criarAnexos(db, { buscar = fetch, agora = () => Date.now() } = {}) {
  db.exec(`
    -- tipo: 'roteiro' (o PDF do envio), 'poster' ou 'miniatura' (a de um arquivo dos Arquivos da escrita, servidor/
    -- miniaturas.mjs); chave: o roteiro, o registro do filme no Teable ou, na miniatura, o SHA-256 do conteúdo; origem: de
    -- onde veio o pôster (o token do anexo no Teable, ou 'previa'); conferido_em: a última conferência com o Teable;
    -- card: o card do Trello da Produção a que o PDF do roteiro pertence (a ligação do PROMeiro, sem o doc do Teable)
    CREATE TABLE IF NOT EXISTS anexos (
      id TEXT PRIMARY KEY,
      tipo TEXT NOT NULL,
      chave TEXT NOT NULL,
      nome TEXT NOT NULL,
      mime TEXT NOT NULL,
      dados BLOB NOT NULL,
      origem TEXT,
      em TEXT NOT NULL,
      conferido_em TEXT
    );
    CREATE INDEX IF NOT EXISTS anexos_chave ON anexos (tipo, chave);
  `);
  // a ligação com a Produção (o card) veio depois da tabela: o banco que já tem a tabela ganha a coluna
  if (!db.prepare('PRAGMA table_info(anexos)').all().some((c) => c.name === 'card')) db.exec('ALTER TABLE anexos ADD COLUMN card TEXT');
  db.exec('CREATE INDEX IF NOT EXISTS anexos_card ON anexos (tipo, card)');
  // os anexos do card aberto (#235, tipo 'card', chave: a Produção): quem incluiu, o anexo espelhado no card do Trello
  // (o id dele lá), o motivo do Trello que falhou e quando foi tirado (o desfazer devolve; some de vez depois de um dia)
  // os arquivos da conversa do card (#526, tipo 'conversa', chave: a Produção; criarConversaDoCard cuida deles): o
  // comentário a que o arquivo pertence (null enquanto o comentário não sai). O anexo do card posto da conversa (#530)
  // guarda em `origem` o id do arquivo da conversa: é por ela que a mensagem marca o arquivo e o pôr de novo não duplica
  for (const [coluna, tipo] of [['quem', 'TEXT'], ['trello', 'TEXT'], ['trello_falha', 'TEXT'], ['tirado_em', 'TEXT'], ['tamanho', 'INTEGER'], ['comentario', 'TEXT'], ['duracao', 'INTEGER'], ['transcricao', 'TEXT'], ['transcrevendo', 'INTEGER']])
    if (!db.prepare('PRAGMA table_info(anexos)').all().some((c) => c.name === coluna)) db.exec(`ALTER TABLE anexos ADD COLUMN ${coluna} ${tipo}`);
  db.exec('CREATE INDEX IF NOT EXISTS anexos_comentario ON anexos (tipo, comentario)');
  const q = {
    guardar: db.prepare('INSERT INTO anexos (id, tipo, chave, nome, mime, dados, origem, em, conferido_em, card) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    pdf: db.prepare("SELECT nome, mime, dados FROM anexos WHERE id = ? AND tipo = 'roteiro'"),
    // o mais recente do card: a versão nova (V2) vale no lugar da anterior
    pdfDoCard: db.prepare("SELECT nome, mime, dados FROM anexos WHERE tipo = 'roteiro' AND card = ? ORDER BY em DESC LIMIT 1"),
    poster: db.prepare("SELECT id, mime, dados, origem, conferido_em FROM anexos WHERE tipo = 'poster' AND chave = ? ORDER BY em DESC LIMIT 1"),
    temPoster: db.prepare("SELECT 1 AS tem FROM anexos WHERE tipo = 'poster' AND chave = ? LIMIT 1"),
    tirarPoster: db.prepare("DELETE FROM anexos WHERE tipo = 'poster' AND chave = ?"),
    conferido: db.prepare('UPDATE anexos SET conferido_em = ? WHERE id = ?'),
    guardarDoCard: db.prepare("INSERT INTO anexos (id, tipo, chave, nome, mime, dados, origem, em, conferido_em, card, quem, tamanho) VALUES (?, 'card', ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)"),
    doCard: db.prepare("SELECT id, nome, mime, em, quem, tamanho, trello, trello_falha, origem FROM anexos WHERE tipo = 'card' AND chave = ? AND tirado_em IS NULL ORDER BY em, rowid"),
    umDoCard: db.prepare("SELECT id, chave, card, nome, mime, em, quem, tamanho, trello, trello_falha, tirado_em, origem FROM anexos WHERE tipo = 'card' AND id = ?"),
    daConversa: db.prepare("SELECT id FROM anexos WHERE tipo = 'card' AND chave = ? AND origem = ? ORDER BY em DESC, rowid DESC LIMIT 1"),
    dadosDoCard: db.prepare("SELECT nome, mime, dados FROM anexos WHERE tipo = 'card' AND id = ? AND tirado_em IS NULL"),
    tirarDoCard: db.prepare("UPDATE anexos SET tirado_em = ? WHERE tipo = 'card' AND id = ?"),
    voltarDoCard: db.prepare("UPDATE anexos SET tirado_em = NULL WHERE tipo = 'card' AND id = ?"),
    noTrello: db.prepare("UPDATE anexos SET trello = ?, trello_falha = ? WHERE tipo = 'card' AND id = ?"),
    passar: db.prepare("UPDATE anexos SET chave = ?, card = ? WHERE tipo = 'card' AND id = ? AND chave = ?"),
    esquecerTirados: db.prepare("DELETE FROM anexos WHERE tipo = 'card' AND tirado_em IS NOT NULL AND tirado_em < ?"),
    // a miniatura de um arquivo dos Arquivos da escrita (tipo 'miniatura', chave: o SHA-256 do conteúdo)
    miniaturaPeloConteudo: db.prepare("SELECT id, nome FROM anexos WHERE tipo = 'miniatura' AND chave = ? LIMIT 1"),
    miniatura: db.prepare("SELECT nome, mime, dados FROM anexos WHERE tipo = 'miniatura' AND id = ?"),
    // a mesma imagem subiu de novo: a carência da limpeza das órfãs conta de agora
    miniaturaDeNovo: db.prepare("UPDATE anexos SET em = ? WHERE tipo = 'miniatura' AND id = ?"),
  };
  const iso = () => new Date(agora()).toISOString();
  // os pôsteres que o Teable não tem (rec → até quando não perguntar de novo) e as conferências em curso
  const negativos = new Map();
  const conferindo = new Set();

  /**
   * Guarda o PDF do roteiro, ligado ao card da Produção (é por ele que a comparação acha o PDF; nada vai ao Teable).
   * @returns { id, caminho }: o endereço (sem o servidor) para quem baixa
   */
  function guardarPdf({ chave, card = null, nome, dados }) {
    const id = randomUUID();
    const limpo = String(nome || 'roteiro.pdf').replace(/[\u0000-\u001f/\\]/g, '_').slice(0, 200);
    q.guardar.run(id, 'roteiro', String(chave ?? '').slice(0, 200), limpo, 'application/pdf', Buffer.from(dados), null, iso(), null, card ? String(card).slice(0, 64) : null);
    return { id, caminho: `${ROTA_DOS_ANEXOS}/${id}/${encodeURIComponent(limpo)}` };
  }

  const pdf = (id) => {
    const l = q.pdf.get(id);
    return l ? { nome: l.nome, mime: l.mime, dados: Buffer.from(l.dados) } : null;
  };

  /**
   * Guarda a cópia do pôster do filme (a de antes sai).
   * @param seFaltar só guarda se o PROMeiro ainda não tem um (o da prévia, quando o cadastro já tem um mais atual)
   */
  function guardarPoster(rec, { mime = 'image/jpeg', dados, origem = null, seFaltar = false }) {
    if (!rec || !dados?.length) return false;
    if (seFaltar && q.poster.get(rec)) return false;
    db.exec('BEGIN');
    try {
      q.tirarPoster.run(rec);
      q.guardar.run(randomUUID(), 'poster', rec, `${rec}.${mime.split('/')[1] || 'jpg'}`, mime, Buffer.from(dados), origem, iso(), iso(), null);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    negativos.delete(rec);
    return true;
  }

  /**
   * O pôster no Teable (o campo do pôster da tabela de filmes: o que a descoberta achou, TEABLE_FILMES_POSTER, pelo id;
   * sem ele, o chamado "poster", sem diferença de caixa e acento).
   * @param jaTenho a origem da cópia do PROMeiro: se o anexo do Teable é o mesmo, nem baixa
   * @returns { img, origem } | { mesmo: true } | { semArquivo: true } | { falhou: motivo } | null (sem o Teable)
   */
  async function doTeable(rec, env, jaTenho) {
    const base = String(env.TEABLE_URL || '').replace(/\/+$/, '');
    if (!base || !env.TEABLE_FILMES || !env.TEABLE_TOKEN) return null;
    const campo = String(env.TEABLE_FILMES_POSTER ?? '').trim();
    try {
      const r = await buscar(`${base}/api/table/${encodeURIComponent(env.TEABLE_FILMES)}/record/${rec}?fieldKeyType=${campo ? 'id' : 'name'}`, { headers: { authorization: `Bearer ${env.TEABLE_TOKEN}` }, signal: AbortSignal.timeout(8000) });
      if (r.status === 404) return { semArquivo: true };
      if (!r.ok) return { falhou: `o Teable respondeu ${r.status}` };
      const anexo = campoDoPoster((await r.json())?.fields, campo)?.[0];
      const origem = String(anexo?.token || anexo?.id || anexo?.path || '');
      if (!anexo?.presignedUrl || !/^image\//.test(anexo.mimetype ?? 'image/')) return { semArquivo: true };
      if (jaTenho && origem && origem === jaTenho) return { mesmo: true };
      const lido = await arquivoDoTeable(anexo, base);
      // a cópia do PROMeiro (jaTenho) continua servida: o arquivo perdido no Teable só é avisado a quem não tem cópia
      if (lido.perdido) { if (!jaTenho) console.warn(`[pôster] ${rec}: o anexo está no cadastro, mas o armazenamento do Teable não tem o arquivo (${lido.perdido}): ponha o pôster de novo no Teable`); }
      else if (lido.motivo) console.warn(`[pôster] ${rec}: o anexo está no cadastro, mas o arquivo não veio (${lido.motivo})`);
      return lido.img ? { img: lido.img, origem: origem || 'teable' } : { semArquivo: true };
    } catch (e) {
      return { falhou: e instanceof Error ? e.message : String(e) };
    }
  }

  /**
   * O arquivo do anexo, pelo link assinado (#182). O Teable escreve o link do arquivo guardado por ele no endereço
   * público dele (o PUBLIC_ORIGIN), que de dentro do PROMeiro pode nem responder ou cair no login do Access: o mesmo
   * caminho é lido primeiro pelo TEABLE_URL, e só depois como veio. O link de outro servidor (o S3) é lido como veio.
   * O armazenamento do Teable pode ter perdido o arquivo: com o token válido, o Teable responde 400 (não 404) com
   * "Could not find attachment" (httpErrors.attachment.invalidPath) no corpo. Sem imagem, não tem, e o motivo é esse.
   * @returns { img } | { perdido } (o armazenamento não tem o arquivo) | { motivo } (o arquivo não veio de nenhum dos
   *   endereços) | {} (veio vazio)
   */
  async function arquivoDoTeable(anexo, base) {
    const link = new URL(anexo.presignedUrl, base);
    const doTeable = new URL(base);
    const enderecos = link.origin !== doTeable.origin && link.pathname.startsWith('/api/attachments/') ? [`${base}${link.pathname}${link.search}`, link.toString()] : [link.toString()];
    const motivos = [];
    for (const endereco of enderecos) {
      try {
        const f = await buscar(endereco, { signal: AbortSignal.timeout(10000) });
        const tipo = String(f.headers?.get?.('content-type') || anexo.mimetype || '').split(';')[0].trim();
        if (!f.ok && (await arquivoPerdido(f))) return { perdido: `${new URL(endereco).host}: Could not find attachment` };
        if (!f.ok || !/^image\//.test(tipo)) {
          motivos.push(`${new URL(endereco).host} respondeu ${f.status}${f.ok ? ` com ${tipo || 'outro tipo'}` : ''}`);
          continue;
        }
        const dados = Buffer.from(await f.arrayBuffer());
        return dados.length ? { img: { mime: tipo, dados } } : {};
      } catch (e) {
        motivos.push(`${new URL(endereco).host}: ${e instanceof Error ? e.message : e}`);
      }
    }
    // 404 em todos (o armazenamento sem o arquivo, sem o corpo do Teable) também é o arquivo perdido
    return motivos.every((m) => / respondeu 404$/.test(m)) ? { perdido: motivos.join('; ') } : { motivo: motivos.join('; ') };
  }

  /** A resposta de erro do Teable é a do arquivo que o armazenamento não tem ("Could not find attachment")? */
  async function arquivoPerdido(f) {
    try {
      const corpo = new TextDecoder().decode(await f.arrayBuffer()).slice(0, 2000);
      return /Could not find attachment|attachment\.invalidPath/.test(corpo);
    } catch {
      return false;
    }
  }

  /** Confere a cópia com o Teable, sem atrasar quem pediu: um pôster novo lá substitui; sem o arquivo, a cópia fica. */
  async function conferir(rec, env, local) {
    if (conferindo.has(rec)) return;
    conferindo.add(rec);
    try {
      const r = await doTeable(rec, env, local.origem);
      if (r?.img) guardarPoster(rec, { ...r.img, origem: r.origem });
      else q.conferido.run(iso(), local.id);
    } finally {
      conferindo.delete(rec);
    }
  }

  /**
   * O pôster do filme: a cópia do PROMeiro; sem ela, o do Teable (que vira a cópia); sem os dois, null. O "não tem"
   * fica guardado um tempo, para o pedido repetido (a lista, o Padeiro de 10 em 10 minutos) não ir ao Teable toda vez.
   * @param env a configuração de agora (TEABLE_URL, TEABLE_TOKEN e TEABLE_FILMES)
   */
  async function poster(rec, env) {
    const local = q.poster.get(rec);
    if (local) {
      if (!local.conferido_em || agora() - Date.parse(local.conferido_em) >= CONFERIR_O_POSTER) void conferir(rec, env, local).catch(() => {});
      return { mime: local.mime, dados: Buffer.from(local.dados) };
    }
    if ((negativos.get(rec) ?? 0) > agora()) return null;
    const r = await doTeable(rec, env, null);
    if (r?.img) {
      guardarPoster(rec, { ...r.img, origem: r.origem });
      return r.img;
    }
    if (r?.falhou) console.warn(`[pôster] ${rec}: ${r.falhou}`);
    if (r) {
      if (negativos.size >= 2000) negativos.delete(negativos.keys().next().value);
      negativos.set(rec, agora() + (r.falhou ? SEM_RESPOSTA : SEM_O_ARQUIVO));
    }
    return null;
  }

  /**
   * Os anexos do card aberto (#235): o arquivo colado ou solto no card, guardado aqui (entra no backup) e ligado à
   * Produção. A regra do que entra (o tamanho, os tipos) é de src/modelo/anexosDoCard.ts, conferida antes.
   * @param daConversa o id do arquivo da conversa que foi posto no card (#530)
   * @returns o anexo como o card mostra
   */
  function guardarDoCard({ producao, card = null, nome, mime, dados, quem = '', daConversa = null }) {
    const id = randomUUID();
    const b = Buffer.from(dados);
    q.guardarDoCard.run(id, String(producao).slice(0, 100), nome, mime, b, daConversa, iso(), card ? String(card).slice(0, 64) : null, String(quem ?? '').slice(0, 200), b.length);
    return umDoCard(id);
  }
  /** O anexo do card como o card mostra (sem o arquivo): o endereço, quem incluiu e o espelho no Trello. */
  const comoOCardMostra = (l) => ({
    id: l.id,
    nome: l.nome,
    mime: l.mime,
    tamanho: l.tamanho ?? 0,
    em: l.em,
    quem: l.quem ?? '',
    caminho: `${ROTA_DOS_ANEXOS}/${l.id}/${encodeURIComponent(l.nome)}`,
    ...(l.trello ? { noTrello: true } : {}),
    ...(l.trello_falha ? { trelloFalhou: l.trello_falha } : {}),
    ...(l.origem ? { daConversa: l.origem } : {}),
  });
  /** Um anexo do card, mesmo tirado (o desfazer), com a Produção, o card e o id do espelho; null se não existe. */
  function umDoCard(id) {
    const l = q.umDoCard.get(String(id ?? ''));
    return l ? { ...comoOCardMostra(l), producao: l.chave, card: l.card, trello: l.trello ?? null, tirado: !!l.tirado_em } : null;
  }

  /**
   * Guarda a miniatura de um arquivo dos Arquivos da escrita (21/12/2026), pela chave do conteúdo: a mesma imagem tem
   * sempre a mesma referência, e a cópia do roteiro (o Enviar, a versão, o duplicar) leva a referência sem copiar nada.
   * @returns a referência (o caminho, sem o servidor) que a meta do roteiro guarda
   */
  function guardarMiniatura({ mime, dados }) {
    const b = Buffer.from(dados);
    const chave = createHash('sha256').update(b).digest('hex');
    const ja = q.miniaturaPeloConteudo.get(chave);
    if (ja) {
      q.miniaturaDeNovo.run(iso(), ja.id);
      return `${ROTA_DOS_ANEXOS}/${ja.id}/${ja.nome}`;
    }
    const id = randomUUID();
    const nome = mime === 'image/png' ? 'miniatura.png' : 'miniatura.jpg';
    q.guardar.run(id, 'miniatura', chave, nome, mime, b, null, iso(), null, null);
    return `${ROTA_DOS_ANEXOS}/${id}/${nome}`;
  }

  return {
    guardarPdf,
    guardarMiniatura,
    /** A miniatura guardada, para servir; null se não existe. */
    miniatura: (id) => {
      const l = q.miniatura.get(String(id ?? ''));
      return l ? { nome: l.nome, mime: l.mime, dados: Buffer.from(l.dados) } : null;
    },
    pdf,
    guardarDoCard,
    umDoCard,
    /** O anexo do card que veio deste arquivo da conversa (#530), mesmo tirado, ou null. */
    daConversaNoCard: (producao, arquivo) => {
      const l = q.daConversa.get(String(producao ?? ''), String(arquivo ?? ''));
      return l ? umDoCard(l.id) : null;
    },
    /** Os anexos da Produção no card, na ordem em que entraram (sem os tirados). */
    doCard: (producao) => q.doCard.all(String(producao ?? '')).map(comoOCardMostra),
    /** O arquivo de um anexo do card (não tirado), para abrir; null se não existe. */
    arquivoDoCard: (id) => {
      const l = q.dadosDoCard.get(String(id ?? ''));
      return l ? { nome: l.nome, mime: l.mime, dados: Buffer.from(l.dados) } : null;
    },
    /** Tira o anexo do card (o desfazer devolve); o tirado há mais de um dia some de vez. */
    tirarDoCard: (id) => {
      q.esquecerTirados.run(new Date(agora() - 86_400_000).toISOString());
      q.tirarDoCard.run(iso(), id);
    },
    voltarDoCard: (id) => q.voltarDoCard.run(id),
    /** O anexo do rascunho do Pedido avulso (#289, chave: a do rascunho) passa para a Produção salva; false se não era dele. */
    passarParaAProducao: (id, de, producao, card = null) => q.passar.run(String(producao).slice(0, 100), card ? String(card).slice(0, 64) : null, String(id), String(de)).changes > 0,
    /** O espelho no Trello: o id do anexo lá (null quando saiu), ou o motivo da falha. */
    noTrello: (id, { trello = null, falha = null } = {}) => q.noTrello.run(trello, falha ? String(falha).slice(0, 300) : null, id),
    /** O PDF mais recente guardado para o card da Produção (a V2 vale no lugar da anterior), ou null. */
    pdfDoCard: (card) => {
      const l = card ? q.pdfDoCard.get(String(card)) : null;
      return l ? { nome: l.nome, mime: l.mime, dados: Buffer.from(l.dados) } : null;
    },
    /** O PDF de um endereço do PROMeiro no `doc` da produção da arte (os enviados antes da ligação com o card), ou null. */
    pdfDoEndereco: (url) => {
      const id = idDoEndereco(url);
      return id ? pdf(id) : null;
    },
    guardarPoster,
    poster,
    /** O PROMeiro tem a cópia do pôster do filme (sem ler a imagem)? */
    /** O filme fica sem a cópia do pôster (o desfazer do pôster posto na ficha, #216). */
    tirarPoster: (rec) => {
      q.tirarPoster.run(String(rec));
      negativos.delete(String(rec));
    },
    temPoster: (rec) => !!(rec && q.temPoster.get(String(rec))),
  };
}
