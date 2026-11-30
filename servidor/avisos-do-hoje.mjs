/* Os Avisos do Hoje (#270, src/modelo/avisosDoHoje.ts): o aviso sai só no × da pessoa, e a escolha fica lembrada por
   pessoa (o desfazer devolve). As menções e as alterações vêm de onde já moram (a conversa do card e a linha do tempo da
   Produção); aqui, só os tirados. Fica no SQLite do PROMeiro (entra no backup): nada vai ao Trello. O SQL é portável. */

/** @param db o SQLite do PROMeiro (a tabela é criada aqui) */
export function criarAvisosDoHoje(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS avisos_dispensados (
      email TEXT NOT NULL,
      aviso TEXT NOT NULL,
      dispensado_em TEXT NOT NULL,
      PRIMARY KEY (email, aviso)
    );
  `);
  const q = {
    dispensar: db.prepare('INSERT INTO avisos_dispensados (email, aviso, dispensado_em) VALUES (?, ?, ?) ON CONFLICT (email, aviso) DO NOTHING'),
    voltar: db.prepare('DELETE FROM avisos_dispensados WHERE email = ? AND aviso = ?'),
    daPessoa: db.prepare('SELECT aviso FROM avisos_dispensados WHERE email = ?'),
  };
  const de = (email) => String(email ?? '').trim().toLowerCase();
  return {
    /** O × da pessoa: o aviso sai para ela. */
    dispensar: (email, aviso, em = new Date().toISOString()) => void q.dispensar.run(de(email), aviso, em),
    /** O desfazer do ×: o aviso volta. */
    voltar: (email, aviso) => void q.voltar.run(de(email), aviso),
    /** Os avisos que a pessoa tirou. */
    dispensados: (email) => q.daPessoa.all(de(email)).map((l) => l.aviso),
  };
}
