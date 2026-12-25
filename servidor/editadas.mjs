/* O estado da edição da claquete (#233): quem edita marca, no card aberto, a claquete daquela posição da Pauta como
   "editando" ou "editada" (a Entrada, "na pauta", é não ter marca). A marca fica no SQLite do PROMeiro (entra no backup)
   e a editada vale mais que a estimativa ("provavelmente editada", #207). A posição é o dia e a claquete como a Pauta a
   escreve (sem caixa e sem espaço repetido); a Produção vai junto, para a linha do tempo. O SQL é portável. */

/** A claquete como a marca a guarda: em maiúsculas, sem espaço repetido. */
export const chaveDaEditada = (claquete) => String(claquete ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
/** Os estados da edição: a Entrada (na pauta, sem marca), editando e editada. */
export const ESTADOS_DA_EDICAO = ['entrada', 'editando', 'editada'];

/** @param db o SQLite do PROMeiro (a tabela `editadas` é criada aqui) */
export function criarEditadas(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS editadas (
    dia TEXT NOT NULL,
    claquete TEXT NOT NULL,
    estado TEXT NOT NULL DEFAULT 'editada',
    producao TEXT,
    por_email TEXT NOT NULL,
    em TEXT NOT NULL,
    PRIMARY KEY (dia, claquete)
  )`);
  const q = {
    marcar: db.prepare('INSERT INTO editadas (dia, claquete, estado, producao, por_email, em) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (dia, claquete) DO UPDATE SET estado = excluded.estado, producao = excluded.producao, por_email = excluded.por_email, em = excluded.em'),
    tirar: db.prepare('DELETE FROM editadas WHERE dia = ? AND claquete = ?'),
    uma: db.prepare('SELECT estado FROM editadas WHERE dia = ? AND claquete = ?'),
    copiar: db.prepare('INSERT INTO editadas (dia, claquete, estado, producao, por_email, em) SELECT dia, ?, estado, producao, por_email, em FROM editadas WHERE dia = ? AND claquete = ? ON CONFLICT (dia, claquete) DO NOTHING'),
    doPeriodo: db.prepare('SELECT dia, claquete, estado FROM editadas WHERE dia >= ? AND dia <= ?'),
  };
  return {
    /** O estado da edição da claquete do dia ('entrada' sem marca). */
    estado: (dia, claquete) => q.uma.get(dia, chaveDaEditada(claquete))?.estado ?? 'entrada',
    /** Muda o estado da edição da claquete do dia; devolve o de antes. */
    mudar({ dia, claquete, producao = null, email, estado }) {
      const c = chaveDaEditada(claquete);
      const antes = q.uma.get(dia, c)?.estado ?? 'entrada';
      if (estado === 'entrada') q.tirar.run(dia, c);
      else q.marcar.run(dia, c, estado, producao, String(email ?? '').toLowerCase(), new Date().toISOString());
      return antes;
    },
    /** A claquete do dia passou a se chamar `para` (com a "PRACAS" separada, vários nomes): a marca vai junto. A do nome
        novo, se já houver, fica. */
    levar(dia, de, para) {
      for (const nome of para) q.copiar.run(chaveDaEditada(nome), dia, chaveDaEditada(de));
      q.tirar.run(dia, chaveDaEditada(de));
    },
    /** Os estados de um período: { "dia|CLAQUETE": 'editando' | 'editada' }. */
    doPeriodo: (de, ate) => new Map(q.doPeriodo.all(de, ate).map((l) => [`${l.dia}|${l.claquete}`, l.estado])),
  };
}
