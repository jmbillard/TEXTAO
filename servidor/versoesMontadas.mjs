/* As versões montadas (#407, ADR 0012): uma Produção, várias versões. O editor da claquete (ou quem monta a pauta) marca,
   com um toque na letra da Pauta, cada versão da chamada como montada. A marca fica no SQLite do PROMeiro (entra no
   backup), por Produção e versão: a versão montada num dia continua montada quando a claquete volta na pauta de outro
   dia. Nada vai ao Trello nem ao Teable. O SQL é portável. */

/** @param db o SQLite do PROMeiro (a tabela `versoes_montadas` é criada aqui) */
export function criarVersoesMontadas(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS versoes_montadas (
    producao TEXT NOT NULL,
    versao TEXT NOT NULL,
    por_email TEXT NOT NULL,
    em TEXT NOT NULL,
    PRIMARY KEY (producao, versao)
  )`);
  const q = {
    marcar: db.prepare('INSERT INTO versoes_montadas (producao, versao, por_email, em) VALUES (?, ?, ?, ?) ON CONFLICT (producao, versao) DO UPDATE SET por_email = excluded.por_email, em = excluded.em'),
    tirar: db.prepare('DELETE FROM versoes_montadas WHERE producao = ? AND versao = ?'),
    daProducao: db.prepare('SELECT versao FROM versoes_montadas WHERE producao = ? ORDER BY versao'),
    todas: db.prepare('SELECT producao, versao FROM versoes_montadas'),
  };
  const daProducao = (producao) => q.daProducao.all(producao).map((l) => l.versao);
  return {
    /** As letras montadas da Produção. */
    daProducao,
    /** As letras montadas de cada Produção: Map(producao → letras). */
    todas() {
      const m = new Map();
      for (const l of q.todas.all()) m.set(l.producao, [...(m.get(l.producao) ?? []), l.versao]);
      return m;
    },
    /** Marca (ou desmarca) a versão da Produção; devolve se estava montada antes. */
    mudar({ producao, versao, montada, email }) {
      const antes = daProducao(producao).includes(versao);
      if (montada) q.marcar.run(producao, versao, String(email ?? '').toLowerCase(), new Date().toISOString());
      else q.tirar.run(producao, versao);
      return antes;
    },
  };
}
