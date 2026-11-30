/* A conversa do card aberto universal (#246): os comentários da Produção, no painel de conversa ao lado do card. O fio é
   o da escrita (o comentário e as respostas, um nível), com a marca de editado e o apagar com desfazer (o apagado fica
   guardado até o desfazer: some da leitura, com as respostas). Os avisos de menção (o aviso no topo) e a última visita
   de cada pessoa a cada card (os "novos desde a sua última visita"). Fica só no PROMeiro (no SQLite, entra no backup):
   nada vai ao Trello. O SQL é portável. */
import { randomUUID } from 'node:crypto';

/** @param db o SQLite do PROMeiro (as tabelas da conversa são criadas aqui) */
export function criarConversaDoCard(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS conversa_do_card (
      id TEXT PRIMARY KEY,
      producao TEXT NOT NULL,
      fio TEXT,
      autor_email TEXT NOT NULL,
      autor_nome TEXT NOT NULL,
      papel TEXT NOT NULL DEFAULT '',
      texto TEXT NOT NULL,
      criado_em TEXT NOT NULL,
      editado_em TEXT,
      apagado_em TEXT,
      apagado_email TEXT
    );
    CREATE INDEX IF NOT EXISTS conversa_do_card_producao ON conversa_do_card (producao, criado_em);
    -- o aviso de quem foi citado com @ (o aviso no topo); some quando a pessoa abre a conversa do card
    CREATE TABLE IF NOT EXISTS avisos_da_conversa (
      email TEXT NOT NULL,
      comentario_id TEXT NOT NULL,
      producao TEXT NOT NULL,
      criado_em TEXT NOT NULL,
      visto_em TEXT,
      PRIMARY KEY (email, comentario_id)
    );
    CREATE INDEX IF NOT EXISTS avisos_da_conversa_email ON avisos_da_conversa (email, visto_em);
    -- a última vez que a pessoa abriu a conversa do card (os novos desde a última visita)
    CREATE TABLE IF NOT EXISTS visitas_da_conversa (
      email TEXT NOT NULL,
      producao TEXT NOT NULL,
      visto_em TEXT NOT NULL,
      PRIMARY KEY (email, producao)
    );
  `);
  const q = {
    daProducao: db.prepare(
      `SELECT c.* FROM conversa_do_card c LEFT JOIN conversa_do_card pai ON pai.id = c.fio
       WHERE c.producao = ? AND c.apagado_em IS NULL AND (c.fio IS NULL OR pai.apagado_em IS NULL) ORDER BY c.criado_em, c.rowid`,
    ),
    um: db.prepare('SELECT * FROM conversa_do_card WHERE id = ? AND producao = ?'),
    criar: db.prepare('INSERT INTO conversa_do_card (id, producao, fio, autor_email, autor_nome, papel, texto, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    editar: db.prepare('UPDATE conversa_do_card SET texto = ?, editado_em = ? WHERE id = ?'),
    apagar: db.prepare('UPDATE conversa_do_card SET apagado_em = ?, apagado_email = ? WHERE id = ?'),
    voltar: db.prepare('UPDATE conversa_do_card SET apagado_em = NULL, apagado_email = NULL WHERE id = ?'),
    avisar: db.prepare('INSERT OR IGNORE INTO avisos_da_conversa (email, comentario_id, producao, criado_em) VALUES (?, ?, ?, ?)'),
    vistoAvisos: db.prepare('UPDATE avisos_da_conversa SET visto_em = ? WHERE email = ? AND producao = ? AND visto_em IS NULL'),
    visita: db.prepare('SELECT visto_em FROM visitas_da_conversa WHERE email = ? AND producao = ?'),
    visitar: db.prepare('INSERT INTO visitas_da_conversa (email, producao, visto_em) VALUES (?, ?, ?) ON CONFLICT (email, producao) DO UPDATE SET visto_em = excluded.visto_em'),
    // as menções da pessoa desde um instante (#270, os Avisos do Hoje), vistas ou não, dos comentários ainda à vista
    mencoesDe: db.prepare(
      `SELECT c.id, c.producao, c.autor_nome, c.autor_email, c.texto, c.criado_em FROM avisos_da_conversa a JOIN conversa_do_card c ON c.id = a.comentario_id
       WHERE a.email = ? AND c.criado_em >= ? AND c.apagado_em IS NULL ORDER BY c.criado_em DESC`,
    ),
    // os avisos não vistos, só dos comentários que ainda estão à vista
    naoVistos: db.prepare(
      `SELECT a.producao, COUNT(*) AS n, MAX(a.criado_em) AS ultimo FROM avisos_da_conversa a JOIN conversa_do_card c ON c.id = a.comentario_id
       WHERE a.email = ? AND a.visto_em IS NULL AND c.apagado_em IS NULL GROUP BY a.producao ORDER BY ultimo DESC`,
    ),
  };
  const paraFora = (l) => ({
    id: l.id,
    fio: l.fio ?? null,
    autor: { nome: l.autor_nome, email: l.autor_email },
    papel: l.papel,
    texto: l.texto,
    criadoEm: l.criado_em,
    editadoEm: l.editado_em ?? null,
    ancora: null,
    resolvido: null,
  });
  /** O comentário (apagado ou não) da Produção, como está no banco. */
  const cru = (producao, id) => q.um.get(id, producao) ?? null;
  return {
    /** Os comentários e as respostas à vista, na ordem em que chegaram. */
    daProducao: (producao) => q.daProducao.all(producao).map(paraFora),
    cru,
    um: (producao, id) => {
      const l = cru(producao, id);
      return l ? paraFora(l) : null;
    },
    /** Um comentário novo (ou a resposta, com o `fio`) e os avisos dos citados, juntos. */
    criar({ producao, fio = null, autor, papel, texto, avisos = [], em }) {
      const id = randomUUID();
      db.exec('BEGIN');
      try {
        q.criar.run(id, producao, fio, String(autor.email).toLowerCase(), autor.nome, papel, texto, em);
        for (const email of avisos) q.avisar.run(email, id, producao, em);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      return paraFora(q.um.get(id, producao));
    },
    editar: (id, texto, em) => void q.editar.run(texto, em, id),
    apagar: (id, por, em) => void q.apagar.run(em, por.email, id),
    voltar: (id) => void q.voltar.run(id),
    /** A última visita da pessoa à conversa do card (null: nunca abriu). */
    ultimaVisita: (email, producao) => q.visita.get(email, producao)?.visto_em ?? null,
    /** A pessoa abriu a conversa: a visita fica marcada e os avisos dela no card somem. */
    visto(email, producao, em) {
      q.visitar.run(email, producao, em);
      return Number(q.vistoAvisos.run(em, email, producao).changes);
    },
    /** As menções da pessoa desde `desde` (#270), vistas ou não: [{ comentario, producao, autor, texto, quando }]. */
    mencoesDe: (email, desde) =>
      q.mencoesDe.all(String(email).toLowerCase(), desde).map((l) => ({ comentario: l.id, producao: l.producao, autor: { nome: l.autor_nome, email: l.autor_email }, texto: l.texto, quando: l.criado_em })),
    /** Os avisos não vistos da pessoa, por card (o mais recente primeiro): [{ producao, n }]. */
    naoVistos: (email) => q.naoVistos.all(email).map((l) => ({ producao: l.producao, n: Number(l.n) })),
  };
}
