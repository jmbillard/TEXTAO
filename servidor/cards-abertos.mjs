/* A marca "mudou" do Hoje (#271, src/modelo/hoje.ts): quando cada pessoa abriu cada card pela última vez. O card aberto
   universal manda ao abrir e ao fechar; o card que outra pessoa mudou depois disso ganha a marca. Fica no SQLite do
   PROMeiro (entra no backup): nada vai ao Trello. O SQL é portável. */

/** @param db o SQLite do PROMeiro (a tabela é criada aqui) */
export function criarCardsAbertos(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS cards_abertos (
      email TEXT NOT NULL,
      producao TEXT NOT NULL,
      aberto_em TEXT NOT NULL,
      PRIMARY KEY (email, producao)
    );
  `);
  const q = {
    abrir: db.prepare('INSERT INTO cards_abertos (email, producao, aberto_em) VALUES (?, ?, ?) ON CONFLICT (email, producao) DO UPDATE SET aberto_em = excluded.aberto_em'),
    um: db.prepare('SELECT aberto_em FROM cards_abertos WHERE email = ? AND producao = ?'),
  };
  const de = (email) => String(email ?? '').trim().toLowerCase();
  return {
    /** A pessoa abriu (ou fechou) o card: o instante fica guardado. */
    abrir: (email, producao, em = new Date().toISOString()) => void q.abrir.run(de(email), producao, em),
    /** Quando a pessoa abriu estes cards pela última vez: { [producao]: instante }, só os que ela já abriu. */
    abertos(email, producoes) {
      const r = {};
      for (const p of producoes) {
        const l = q.um.get(de(email), p);
        if (l) r[p] = l.aberto_em;
      }
      return r;
    },
  };
}
