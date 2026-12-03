/* A pauta da edição no PROMeiro (#424, ADR 0013): a carga inicial do Teable. O PROMeiro manda na Pauta: sem o Teable,
   ela é feita dos dias publicados no Montar a pauta (servidor/escala.mjs). Para não perder a pauta de antes, na primeira
   subida com o Postgres do Teable conectado, as linhas da pauta recente dele (de DIAS antes de hoje até ADIANTE dias
   depois, as de servidor/pauta.mjs) são copiadas para cá, já lidas, uma vez só (fica marcado em pauta_carga_feita, o
   mesmo padrão da carga inicial do cadastro, #423). Sem o Teable depois, esses dias continuam na Pauta; o dia
   publicado no PROMeiro vale por cima deles. Com o Teable conectado, a Pauta continua lendo dele, como antes.
   - pauta_carga: as linhas de cada dia copiado (a LinhaDaPauta, em JSON), na ordem em que vieram;
   - pauta_carga_feita: quando a carga rodou e quantas linhas vieram. */

/** @param db o SQLite do PROMeiro (as tabelas são criadas aqui) */
export function criarCargaDaPauta(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pauta_carga (
      dia TEXT NOT NULL,
      ordem INTEGER NOT NULL,
      linha TEXT NOT NULL,
      PRIMARY KEY (dia, ordem)
    );
    CREATE TABLE IF NOT EXISTS pauta_carga_feita (
      em TEXT NOT NULL,
      quantas INTEGER NOT NULL
    );
  `);
  const q = {
    feita: db.prepare('SELECT em, quantas FROM pauta_carga_feita LIMIT 1'),
    marcar: db.prepare('INSERT INTO pauta_carga_feita (em, quantas) VALUES (?, ?)'),
    guardar: db.prepare('INSERT INTO pauta_carga (dia, ordem, linha) VALUES (?, ?, ?)'),
    doPeriodo: db.prepare('SELECT linha FROM pauta_carga WHERE dia >= ? AND dia <= ? ORDER BY dia, ordem'),
  };
  return {
    /** A carga já rodou? ({ em, quantas } ou null) */
    feita: () => q.feita.get() ?? null,
    /** Guarda as linhas lidas do Teable (cada uma com o `dia`) e marca a carga como feita, numa transação. */
    guardar(linhas) {
      db.exec('BEGIN');
      try {
        linhas.forEach((l, i) => q.guardar.run(l.dia, i, JSON.stringify(l)));
        q.marcar.run(new Date().toISOString(), linhas.length);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    /** As linhas copiadas destes dias (seguidos), na ordem dos dias. */
    linhas(dias) {
      if (!dias.length) return [];
      const noPeriodo = new Set(dias);
      return q.doPeriodo.all(dias[0], dias.at(-1)).map((l) => JSON.parse(l.linha)).filter((l) => noPeriodo.has(l.dia));
    },
  };
}
