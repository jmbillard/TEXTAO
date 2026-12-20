/* Os comentários do Roteiro escrito no PROMeiro (#192): os fios (o comentário preso ao trecho e as respostas), o
   resolver com desfazer e os avisos de cada pessoa (a bolinha em "Roteiros" e no roteiro), no SQLite. Os comentários
   ficam fora do documento: quem só comenta não escreve no texto, e a âncora por citação (src/modelo/comentarios.ts)
   acha o trecho sem mudar nada nele. Chegam ao vivo pelo aviso da fila (o app.mjs avisa). Nada sai do PROMeiro. */
import { randomUUID } from 'node:crypto';

/** As tabelas dos comentários e dos avisos (no abrirBanco, como as outras). */
export function criarTabelasDosComentarios(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS comentarios (
      id TEXT PRIMARY KEY,
      roteiro_id TEXT NOT NULL REFERENCES roteiros (id) ON DELETE CASCADE,
      fio TEXT,
      autor_email TEXT NOT NULL,
      autor_nome TEXT NOT NULL,
      papel TEXT NOT NULL DEFAULT '',
      texto TEXT NOT NULL,
      ancora TEXT,
      criado_em TEXT NOT NULL,
      resolvido_em TEXT,
      resolvido_email TEXT,
      resolvido_nome TEXT
    );
    CREATE INDEX IF NOT EXISTS comentarios_roteiro ON comentarios (roteiro_id, criado_em);
    -- o aviso de cada pessoa: foi citada (mencao) ou comentaram no roteiro dela (no-seu); some quando ela vê
    CREATE TABLE IF NOT EXISTS avisos_de_comentario (
      email TEXT NOT NULL,
      comentario_id TEXT NOT NULL REFERENCES comentarios (id) ON DELETE CASCADE,
      roteiro_id TEXT NOT NULL REFERENCES roteiros (id) ON DELETE CASCADE,
      motivo TEXT NOT NULL,
      criado_em TEXT NOT NULL,
      visto_em TEXT,
      PRIMARY KEY (email, comentario_id)
    );
    CREATE INDEX IF NOT EXISTS avisos_de_comentario_email ON avisos_de_comentario (email, visto_em);
  `);
  // a revisão que volta como sugestão (#196): a sugestão é um comentário de outro tipo, com o texto sugerido, o lote
  // (a vez do cadeado aberto de quem sugeriu) e a decisão; o resolvido é quem decidiu e quando
  const tem = (coluna) => db.prepare('PRAGMA table_info(comentarios)').all().some((c) => c.name === coluna);
  if (!tem('sugerido')) db.exec('ALTER TABLE comentarios ADD COLUMN sugerido TEXT');
  if (!tem('lote')) db.exec('ALTER TABLE comentarios ADD COLUMN lote TEXT');
  if (!tem('decisao')) db.exec('ALTER TABLE comentarios ADD COLUMN decisao TEXT');
  if (!tem('de_copia')) db.exec('ALTER TABLE comentarios ADD COLUMN de_copia TEXT');
  // P7 (teste de uso, 19/12/2026): quem escreveu corrige a própria mensagem (a marca "editado") e a apaga (com desfazer)
  if (!tem('editado_em')) db.exec('ALTER TABLE comentarios ADD COLUMN editado_em TEXT');
  if (!tem('apagado_em')) db.exec('ALTER TABLE comentarios ADD COLUMN apagado_em TEXT');
}

export function criarComentarios(db) {
  const q = {
    doRoteiro: db.prepare('SELECT * FROM comentarios WHERE roteiro_id = ? ORDER BY criado_em, rowid'),
    um: db.prepare('SELECT * FROM comentarios WHERE id = ? AND roteiro_id = ?'),
    criar: db.prepare(
      `INSERT INTO comentarios (id, roteiro_id, fio, autor_email, autor_nome, papel, texto, ancora, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ),
    resolver: db.prepare('UPDATE comentarios SET resolvido_em = ?, resolvido_email = ?, resolvido_nome = ? WHERE id = ?'),
    reabrir: db.prepare('UPDATE comentarios SET resolvido_em = NULL, resolvido_email = NULL, resolvido_nome = NULL, decisao = NULL WHERE id = ?'),
    ancora: db.prepare('UPDATE comentarios SET ancora = ? WHERE id = ? AND roteiro_id = ? AND fio IS NULL'),
    // as sugestões (#196)
    qualquer: db.prepare('SELECT * FROM comentarios WHERE id = ?'),
    sugerir: db.prepare(
      `INSERT INTO comentarios (id, roteiro_id, fio, autor_email, autor_nome, papel, texto, ancora, criado_em, sugerido, lote, de_copia) VALUES (?, ?, NULL, ?, ?, ?, '', ?, ?, ?, ?, ?)`,
    ),
    mudarSugestao: db.prepare('UPDATE comentarios SET ancora = ?, sugerido = ? WHERE id = ? AND decisao IS NULL'),
    // #364: as sugestões abertas da mudança de arte do Trello (pelo começo do lote), e o nome novo numa delas
    daArte: db.prepare("SELECT id, ancora, sugerido FROM comentarios WHERE roteiro_id = ? AND sugerido IS NOT NULL AND decisao IS NULL AND fio IS NULL AND substr(lote, 1, length(?)) = ? ORDER BY criado_em, rowid"),
    mudarOSugerido: db.prepare('UPDATE comentarios SET sugerido = ? WHERE id = ? AND decisao IS NULL'),
    doLote: db.prepare('SELECT id, decisao FROM comentarios WHERE roteiro_id = ? AND lote = ? AND autor_email = ? AND sugerido IS NOT NULL'),
    temResposta: db.prepare('SELECT 1 FROM comentarios WHERE fio = ? LIMIT 1'),
    // #610: a resposta que se vê (a apagada não segura o comentário de cima no fio)
    temRespostaVisivel: db.prepare('SELECT 1 FROM comentarios WHERE fio = ? AND roteiro_id = ? AND apagado_em IS NULL LIMIT 1'),
    apagar: db.prepare('DELETE FROM comentarios WHERE id = ? AND decisao IS NULL'),
    // P7: a mensagem corrigida e a apagada pela pessoa que a escreveu (a sugestão não entra: ela se decide)
    editar: db.prepare('UPDATE comentarios SET texto = ?, editado_em = ? WHERE id = ? AND roteiro_id = ? AND sugerido IS NULL AND apagado_em IS NULL'),
    apagarAMensagem: db.prepare('UPDATE comentarios SET apagado_em = ? WHERE id = ? AND roteiro_id = ? AND sugerido IS NULL'),
    desapagar: db.prepare('UPDATE comentarios SET apagado_em = NULL WHERE id = ? AND roteiro_id = ?'),
    decidir: db.prepare('UPDATE comentarios SET decisao = ?, resolvido_em = ?, resolvido_email = ?, resolvido_nome = ? WHERE id = ? AND sugerido IS NOT NULL'),
    avisar: db.prepare('INSERT OR IGNORE INTO avisos_de_comentario (email, comentario_id, roteiro_id, motivo, criado_em) VALUES (?, ?, ?, ?, ?)'),
    visto: db.prepare('UPDATE avisos_de_comentario SET visto_em = ? WHERE email = ? AND roteiro_id = ? AND visto_em IS NULL'),
    // #610: o aviso da mensagem apagada fica guardado (o desfazer o devolve), mas não conta
    novos: db.prepare('SELECT a.comentario_id, a.motivo FROM avisos_de_comentario a JOIN comentarios c ON c.id = a.comentario_id WHERE a.email = ? AND a.roteiro_id = ? AND a.visto_em IS NULL AND c.apagado_em IS NULL'),
    naoVistos: db.prepare(
      `SELECT a.roteiro_id, COUNT(*) AS n, MAX(a.motivo = 'mencao') AS mencao FROM avisos_de_comentario a JOIN comentarios c ON c.id = a.comentario_id WHERE a.email = ? AND a.visto_em IS NULL AND c.apagado_em IS NULL GROUP BY a.roteiro_id`,
    ),
    naoVistosComOTexto: db.prepare(
      `SELECT a.roteiro_id, c.autor_nome, c.autor_email, c.texto, c.sugerido, c.criado_em FROM avisos_de_comentario a JOIN comentarios c ON c.id = a.comentario_id WHERE a.email = ? AND a.visto_em IS NULL AND c.apagado_em IS NULL ORDER BY c.criado_em, c.rowid`,
    ),
  };

  const paraFora = (l) => ({
    id: l.id,
    fio: l.fio ?? null,
    autor: { nome: l.autor_nome, email: l.autor_email },
    papel: l.papel,
    texto: l.texto,
    criadoEm: l.criado_em,
    ancora: l.ancora ? JSON.parse(l.ancora) : null,
    resolvido: l.resolvido_em ? { em: l.resolvido_em, por: { nome: l.resolvido_nome, email: l.resolvido_email } } : null,
    ...(l.sugerido != null ? { sugestao: { texto: l.sugerido, decisao: l.decisao ?? null } } : {}),
    ...(l.editado_em ? { editadoEm: l.editado_em } : {}),
  });

  /** As mensagens que se veem (P7): a apagada sai; o comentário apagado que tem respostas fica, sem o texto, para o fio
      não perder o lugar. */
  const visiveis = (linhas) => {
    const comResposta = new Set(linhas.filter((l) => l.fio && !l.apagado_em).map((l) => l.fio));
    return linhas
      .filter((l) => !l.apagado_em || (!l.fio && comResposta.has(l.id)))
      .map((l) => (l.apagado_em ? { ...paraFora(l), texto: '', apagado: true } : paraFora(l)));
  };

  return {
    /** Os comentários e as respostas do roteiro, na ordem em que chegaram. */
    doRoteiro: (roteiro) => visiveis(q.doRoteiro.all(roteiro)),
    um: (roteiro, id) => {
      const l = q.um.get(id, roteiro);
      return l ? (l.apagado_em ? { ...paraFora(l), apagado: true } : paraFora(l)) : null;
    },
    /** Um comentário novo (com a âncora) ou uma resposta (com o `fio`), e os avisos dele, juntos. */
    criar({ roteiro, fio = null, autor, papel, texto, ancora = null, avisos = [], em }) {
      const id = randomUUID();
      db.exec('BEGIN');
      try {
        q.criar.run(id, roteiro, fio, autor.email, autor.nome, papel, texto, ancora ? JSON.stringify(ancora) : null, em);
        for (const a of avisos) q.avisar.run(a.email, id, roteiro, a.motivo, em);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      return paraFora(q.um.get(id, roteiro));
    },
    resolver: (id, por, em) => q.resolver.run(em, por.email, por.nome, id),
    /** P7: a pessoa corrige a mensagem dela (o servidor confere que é dela). @returns se mudou */
    editar: (roteiro, id, texto, em) => q.editar.run(texto, em, id, roteiro).changes > 0,
    /** P7: a pessoa apaga a mensagem dela; o desfazer a traz de volta (`desapagar`), com os avisos dela, que enquanto isso
        não contam (#610). */
    apagar: (roteiro, id, em) => q.apagarAMensagem.run(em, id, roteiro).changes > 0,
    desapagar: (roteiro, id) => q.desapagar.run(id, roteiro).changes > 0,
    /** #610: o comentário tem resposta que se vê (o apagado com resposta continua no fio). */
    temResposta: (roteiro, id) => !!q.temRespostaVisivel.get(id, roteiro),
    /** Os avisos de uma mensagem que já existe (P7: quem passou a ser citado na correção). */
    avisarDe(roteiro, id, avisos, em) {
      for (const a of avisos) q.avisar.run(a.email, id, roteiro, a.motivo, em);
    },
    reabrir: (id) => q.reabrir.run(id),
    /** As âncoras refeitas por quem escreve (o trecho mudou de lugar ou de letra): só as dos comentários de cima. */
    mudarAncoras(roteiro, ancoras) {
      let n = 0;
      for (const [id, a] of ancoras) n += Number(q.ancora.run(JSON.stringify(a), id, roteiro).changes);
      return n;
    },
    /**
     * As sugestões de um lote (#196), como estão agora no navegador de quem sugeriu: cada uma entra (com o aviso) ou
     * muda no lugar (pelo id, enquanto ninguém decidiu); as do lote que não vêm mais (a mudança foi desfeita) saem, a
     * menos que já tenham resposta. A decidida não muda: volta em `decididas`, para quem sugeriu esquecer o trecho.
     * @returns { decididas: ids, novas: quantas entraram }
     */
    sugerir({ roteiro, copia, lote, autor, papel, sugestoes, avisos = [], em }) {
      const decididas = [];
      let novas = 0;
      db.exec('BEGIN');
      try {
        const doLote = new Map(q.doLote.all(roteiro, lote, autor.email).map((l) => [l.id, l]));
        for (const s of sugestoes) {
          const ja = q.qualquer.get(s.id);
          if (ja) {
            // o id é de outra pessoa ou de outro roteiro: não mexe
            if (ja.roteiro_id !== roteiro || ja.autor_email !== autor.email || ja.sugerido == null) continue;
            if (ja.decisao) decididas.push(s.id);
            else q.mudarSugestao.run(JSON.stringify(s.ancora), s.texto, s.id);
            continue;
          }
          q.sugerir.run(s.id, roteiro, autor.email, autor.nome, papel, JSON.stringify(s.ancora), em, s.texto, lote, copia);
          for (const a of avisos) q.avisar.run(a.email, s.id, roteiro, a.motivo, em);
          novas++;
        }
        const vieram = new Set(sugestoes.map((s) => s.id));
        for (const [id, l] of doLote) if (!vieram.has(id) && !l.decisao && !q.temResposta.get(id)) q.apagar.run(id);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      return { decididas, novas };
    },
    /**
     * As sugestões ainda sem decisão que a mudança de arte do Trello mandou (#364), pelo começo do lote: o trecho de como
     * estava (a âncora) e o texto sugerido. @returns [{ id, ancora, texto }]
     */
    sugestoesDaArte: (roteiro, lote) => q.daArte.all(roteiro, lote, lote).map((l) => ({ id: l.id, ancora: JSON.parse(l.ancora), texto: String(l.sugerido) })),
    /** A sugestão da arte que mudou de novo no Trello antes de o redator decidir (#364): o texto sugerido novo. */
    mudarSugestaoDaArte: (id, texto) => Number(q.mudarOSugerido.run(texto, id).changes),
    /** Quem escreve decide a sugestão: 'aceita' ou 'recusada'. */
    decidir: (id, decisao, por, em) => q.decidir.run(decisao, em, por.email, por.nome, id),
    /** Os comentários com aviso desta pessoa ainda não visto, neste roteiro ({ id: motivo }). */
    novos: (email, roteiro) => Object.fromEntries(q.novos.all(email, roteiro).map((l) => [l.comentario_id, l.motivo])),
    /** A pessoa viu o roteiro: os avisos dela nele somem. */
    visto: (email, roteiro, em) => Number(q.visto.run(em, email, roteiro).changes),
    /** Os avisos ainda não vistos da pessoa, por roteiro: { id: { n, mencao } }. */
    naoVistos: (email) => Object.fromEntries(q.naoVistos.all(email).map((l) => [l.roteiro_id, { n: Number(l.n), mencao: !!l.mencao }])),
    /** O que voltou para a pessoa em cada roteiro (o Hoje do Redator, #273): o comentário mais novo ainda não visto (quem,
        o texto e quando; na sugestão, o texto sugerido) e quantos são: { id: { quem, texto, quando, n } }. */
    ultimosNaoVistos(email) {
      const r = {};
      for (const l of q.naoVistosComOTexto.all(email)) {
        const texto = String(l.texto || l.sugerido || '').trim();
        r[l.roteiro_id] = { quem: { nome: l.autor_nome, email: l.autor_email }, texto, quando: l.criado_em, n: (r[l.roteiro_id]?.n ?? 0) + 1 };
      }
      return r;
    },
  };
}
