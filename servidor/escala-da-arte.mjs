/* A escala da arte (#224), no SQLite do PROMeiro (e por isso no backup). Nada vai ao Teable nem ao Trello.
   - arte_padroes: o padrão de cada pessoa da arte, pelo e-mail: o turno da arte (o id da Configuração) e os dias da
     semana (em JSON, 0 domingo … 6 sábado), quem mudou e quando;
   - arte_excecoes: as exceções por data (folga, férias, troca e plantão), com o período (as duas pontas incluídas), o
     turno da troca e do plantão e a observação. Nada é apagado de verdade: apagar marca quem e quando (e o desfazer
     desmarca). A exceção de um dia (folga, troca, plantão) troca a que já havia no mesmo dia para a mesma pessoa.
   As regras (o pedido, quem trabalhou no dia) ficam em src/modelo/escalaDaArte.ts. O SQL é portável. */
import { randomUUID } from 'node:crypto';

const minusculo = (email) => String(email ?? '').trim().toLowerCase();
const lerDias = (texto) => {
  try {
    const d = JSON.parse(texto);
    return Array.isArray(d) ? d.filter((x) => Number.isInteger(x) && x >= 0 && x <= 6) : [];
  } catch {
    return [];
  }
};

/**
 * @param db o SQLite do PROMeiro
 * @param o.relogio () => Date
 */
export function criarEscalaDaArte(db, { relogio = () => new Date() } = {}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS arte_padroes (
      email TEXT PRIMARY KEY,
      turno TEXT,
      dias TEXT NOT NULL,
      por TEXT,
      em TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS arte_excecoes (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      tipo TEXT NOT NULL,
      de TEXT NOT NULL,
      ate TEXT NOT NULL,
      turno TEXT,
      observacao TEXT NOT NULL,
      por TEXT,
      em TEXT NOT NULL,
      apagada_por TEXT,
      apagada_em TEXT
    );
    CREATE INDEX IF NOT EXISTS arte_excecoes_periodo ON arte_excecoes (ate, de);
  `);
  const COLUNAS = 'id, email, tipo, de, ate, turno, observacao';
  const q = {
    padroes: db.prepare('SELECT email, turno, dias FROM arte_padroes ORDER BY email'),
    padrao: db.prepare('SELECT email, turno, dias FROM arte_padroes WHERE email = ?'),
    inserirPadrao: db.prepare('INSERT INTO arte_padroes (email, turno, dias, por, em) VALUES (?, ?, ?, ?, ?)'),
    mudarPadrao: db.prepare('UPDATE arte_padroes SET turno = ?, dias = ?, por = ?, em = ? WHERE email = ?'),
    // as que tocam o período (de <= último e até >= primeiro), na ordem em que foram marcadas
    noPeriodo: db.prepare(`SELECT ${COLUNAS} FROM arte_excecoes WHERE apagada_em IS NULL AND de <= ? AND ate >= ? ORDER BY em, rowid`),
    daPessoaNoDia: db.prepare(`SELECT id FROM arte_excecoes WHERE apagada_em IS NULL AND email = ? AND de = ? AND tipo <> 'ferias'`),
    marcar: db.prepare('INSERT INTO arte_excecoes (id, email, tipo, de, ate, turno, observacao, por, em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    uma: db.prepare(`SELECT ${COLUNAS}, apagada_em FROM arte_excecoes WHERE id = ?`),
    apagar: db.prepare('UPDATE arte_excecoes SET apagada_por = ?, apagada_em = ? WHERE id = ?'),
    voltar: db.prepare('UPDATE arte_excecoes SET apagada_por = NULL, apagada_em = NULL WHERE id = ?'),
  };
  const agora = () => relogio().toISOString();
  const comoPadrao = (l) => ({ email: l.email, turno: l.turno ?? null, dias: lerDias(l.dias) });
  const comoExcecao = (l) => ({ id: l.id, email: l.email, tipo: l.tipo, de: l.de, ate: l.ate, turno: l.turno ?? null, observacao: l.observacao });
  const emTransacao = (f) => {
    db.exec('BEGIN');
    try {
      const r = f();
      db.exec('COMMIT');
      return r;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  };

  return {
    /** O padrão de todos e as exceções que tocam o período (AAAA-MM-DD, as duas pontas). */
    escala(de, ate) {
      return { padroes: q.padroes.all().map(comoPadrao), excecoes: q.noPeriodo.all(ate, de).map(comoExcecao) };
    },
    padraoDe: (email) => {
      const l = q.padrao.get(minusculo(email));
      return l ? comoPadrao(l) : null;
    },
    /** Grava o padrão (já conferido) da pessoa; devolve o de antes e o de agora. */
    mudarPadrao(email, { turno, dias }, por) {
      const e = minusculo(email);
      const antes = this.padraoDe(e);
      if (antes) q.mudarPadrao.run(turno, JSON.stringify(dias), por, agora(), e);
      else q.inserirPadrao.run(e, turno, JSON.stringify(dias), por, agora());
      return { antes, depois: this.padraoDe(e) };
    },
    /** Marca a exceção (já conferida). A de um dia troca a que a pessoa já tinha naquele dia: devolve as trocadas. */
    marcar(email, x, por) {
      const e = minusculo(email);
      return emTransacao(() => {
        const substituidas = x.tipo === 'ferias' ? [] : q.daPessoaNoDia.all(e, x.de).map((l) => l.id);
        for (const id of substituidas) q.apagar.run(por, agora(), id);
        const id = randomUUID();
        q.marcar.run(id, e, x.tipo, x.de, x.ate, x.turno ?? null, x.observacao ?? '', por, agora());
        return { excecao: comoExcecao(q.uma.get(id)), substituidas };
      });
    },
    /** A exceção pelo id (apagada ou não), ou null. */
    uma(id) {
      const l = q.uma.get(String(id));
      return l ? { ...comoExcecao(l), apagada: !!l.apagada_em } : null;
    },
    apagar: (id, por) => q.apagar.run(por, agora(), String(id)),
    voltar: (id) => q.voltar.run(String(id)),
  };
}
