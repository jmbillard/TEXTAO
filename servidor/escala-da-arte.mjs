/* A escala da arte (#224), no SQLite do PROMeiro (e por isso no backup). Nada vai ao Teable nem ao Trello.
   - arte_padroes: o padrão de cada pessoa da arte, pelo e-mail: o turno da arte (o id da Configuração) e os dias da
     semana (em JSON, 0 domingo … 6 sábado), quem mudou e quando;
   - arte_excecoes: as exceções por data (folga, férias, troca e plantão), com o período (as duas pontas incluídas), o
     turno da troca e do plantão e a observação. Nada é apagado de verdade: apagar marca quem e quando (e o desfazer
     desmarca). A exceção de um dia (folga, troca, plantão) troca a que já havia no mesmo dia para a mesma pessoa. O
     plantão guarda o horário da pessoa no dia (#384): o do turno de plantão quando foi marcado, ou o escrito à mão;
   - arte_supervisao: a supervisão do plantão (#384), uma linha só: as pessoas marcadas que supervisionam, na ordem do
     rodízio (em JSON), e o dia de início;
   - arte_supervisao_trocas: as exceções à mão da supervisão (o sábado do fim de semana, ou o feriado, e quem
     supervisiona), com o apagar que marca quem e quando, como as exceções;
   - arte_plantao_confirmacoes: os plantões confirmados (#389), pela chave do plantão (o sábado do fim de semana, ou o
     feriado), com quem confirmou (o e-mail, ou "API") e quando. Até ser confirmado, o plantão é rascunho, e o cartão
     do plantão não vai ao Teams. O desfazer da tela tira a confirmação.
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
    CREATE TABLE IF NOT EXISTS arte_supervisao (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      ordem TEXT NOT NULL,
      inicio TEXT,
      por TEXT,
      em TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS arte_supervisao_trocas (
      id TEXT PRIMARY KEY,
      dia TEXT NOT NULL,
      email TEXT NOT NULL,
      por TEXT,
      em TEXT NOT NULL,
      apagada_por TEXT,
      apagada_em TEXT
    );
    CREATE INDEX IF NOT EXISTS arte_supervisao_trocas_dia ON arte_supervisao_trocas (dia);
    CREATE TABLE IF NOT EXISTS arte_plantao_confirmacoes (
      chave TEXT PRIMARY KEY,
      por TEXT,
      em TEXT NOT NULL
    );
  `);
  // #384: o horário da pessoa no plantão
  if (!db.prepare('PRAGMA table_info(arte_excecoes)').all().some((c) => c.name === 'horario')) db.exec('ALTER TABLE arte_excecoes ADD COLUMN horario TEXT');
  const COLUNAS = 'id, email, tipo, de, ate, turno, horario, observacao';
  const q = {
    padroes: db.prepare('SELECT email, turno, dias FROM arte_padroes ORDER BY email'),
    padrao: db.prepare('SELECT email, turno, dias FROM arte_padroes WHERE email = ?'),
    inserirPadrao: db.prepare('INSERT INTO arte_padroes (email, turno, dias, por, em) VALUES (?, ?, ?, ?, ?)'),
    mudarPadrao: db.prepare('UPDATE arte_padroes SET turno = ?, dias = ?, por = ?, em = ? WHERE email = ?'),
    // as que tocam o período (de <= último e até >= primeiro), na ordem em que foram marcadas
    noPeriodo: db.prepare(`SELECT ${COLUNAS} FROM arte_excecoes WHERE apagada_em IS NULL AND de <= ? AND ate >= ? ORDER BY em, rowid`),
    daPessoaNoDia: db.prepare(`SELECT id FROM arte_excecoes WHERE apagada_em IS NULL AND email = ? AND de = ? AND tipo <> 'ferias'`),
    marcar: db.prepare('INSERT INTO arte_excecoes (id, email, tipo, de, ate, turno, horario, observacao, por, em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    uma: db.prepare(`SELECT ${COLUNAS}, apagada_em FROM arte_excecoes WHERE id = ?`),
    apagar: db.prepare('UPDATE arte_excecoes SET apagada_por = ?, apagada_em = ? WHERE id = ?'),
    voltar: db.prepare('UPDATE arte_excecoes SET apagada_por = NULL, apagada_em = NULL WHERE id = ?'),
    rodizio: db.prepare('SELECT ordem, inicio FROM arte_supervisao WHERE id = 1'),
    gravarRodizio: db.prepare('INSERT INTO arte_supervisao (id, ordem, inicio, por, em) VALUES (1, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET ordem = excluded.ordem, inicio = excluded.inicio, por = excluded.por, em = excluded.em'),
    // as trocas da supervisão que caem no período, na ordem em que foram marcadas
    trocasNoPeriodo: db.prepare('SELECT id, dia, email FROM arte_supervisao_trocas WHERE apagada_em IS NULL AND dia >= ? AND dia <= ? ORDER BY em, rowid'),
    trocasDoDia: db.prepare('SELECT id FROM arte_supervisao_trocas WHERE apagada_em IS NULL AND dia = ?'),
    marcarTroca: db.prepare('INSERT INTO arte_supervisao_trocas (id, dia, email, por, em) VALUES (?, ?, ?, ?, ?)'),
    umaTroca: db.prepare('SELECT id, dia, email, apagada_em FROM arte_supervisao_trocas WHERE id = ?'),
    apagarTroca: db.prepare('UPDATE arte_supervisao_trocas SET apagada_por = ?, apagada_em = ? WHERE id = ?'),
    voltarTroca: db.prepare('UPDATE arte_supervisao_trocas SET apagada_por = NULL, apagada_em = NULL WHERE id = ?'),
    confirmacao: db.prepare('SELECT chave, por, em FROM arte_plantao_confirmacoes WHERE chave = ?'),
    confirmacoes: db.prepare('SELECT chave, por, em FROM arte_plantao_confirmacoes WHERE chave >= ? AND chave <= ? ORDER BY chave'),
    confirmar: db.prepare('INSERT INTO arte_plantao_confirmacoes (chave, por, em) VALUES (?, ?, ?) ON CONFLICT (chave) DO NOTHING'),
    desconfirmar: db.prepare('DELETE FROM arte_plantao_confirmacoes WHERE chave = ?'),
  };
  const agora = () => relogio().toISOString();
  const comoPadrao = (l) => ({ email: l.email, turno: l.turno ?? null, dias: lerDias(l.dias) });
  const comoExcecao = (l) => ({ id: l.id, email: l.email, tipo: l.tipo, de: l.de, ate: l.ate, turno: l.turno ?? null, ...(l.horario ? { horario: l.horario } : {}), observacao: l.observacao });
  const lerOrdem = (texto) => {
    try {
      const o = JSON.parse(texto);
      return Array.isArray(o) ? o.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  };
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

  const marcarSemTransacao = (email, x, por) => {
    const e = minusculo(email);
    const substituidas = x.tipo === 'ferias' ? [] : q.daPessoaNoDia.all(e, x.de).map((l) => l.id);
    for (const id of substituidas) q.apagar.run(por, agora(), id);
    const id = randomUUID();
    q.marcar.run(id, e, x.tipo, x.de, x.ate, x.turno ?? null, x.horario ?? null, x.observacao ?? '', por, agora());
    return { excecao: comoExcecao(q.uma.get(id)), substituidas };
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
      return emTransacao(() => marcarSemTransacao(email, x, por));
    },
    /** Muda a exceção (#385, a API): tira a de antes e marca a nova (já conferida), juntas; devolve como `marcar`, com a
        de antes entre as trocadas. */
    trocar(id, email, x, por) {
      return emTransacao(() => {
        q.apagar.run(por, agora(), String(id));
        const feito = marcarSemTransacao(email, x, por);
        return { ...feito, substituidas: [String(id), ...feito.substituidas] };
      });
    },
    /** A exceção pelo id (apagada ou não), ou null. */
    uma(id) {
      const l = q.uma.get(String(id));
      return l ? { ...comoExcecao(l), apagada: !!l.apagada_em } : null;
    },
    apagar: (id, por) => q.apagar.run(por, agora(), String(id)),
    voltar: (id) => q.voltar.run(String(id)),

    /* ---------- a supervisão do plantão (#384) ---------- */

    /** O rodízio: as pessoas marcadas, na ordem, e o início (sem nada gravado: ninguém, sem início). */
    rodizio() {
      const l = q.rodizio.get();
      return l ? { ordem: lerOrdem(l.ordem), inicio: l.inicio ?? null } : { ordem: [], inicio: null };
    },
    /** Grava o rodízio (já conferido); devolve o de antes e o de agora. */
    mudarRodizio({ ordem, inicio }, por) {
      const antes = this.rodizio();
      q.gravarRodizio.run(JSON.stringify(ordem), inicio ?? null, por, agora());
      return { antes, depois: this.rodizio() };
    },
    /** O rodízio e as trocas que caem no período (AAAA-MM-DD, as duas pontas; o sábado antes do domingo, junto). */
    supervisao(de, ate) {
      return { rodizio: this.rodizio(), trocas: q.trocasNoPeriodo.all(de, ate).map((l) => ({ id: l.id, dia: l.dia, email: l.email })) };
    },
    /** Marca a troca (já conferida). A do mesmo dia é trocada: devolve as trocadas. */
    marcarTroca({ dia, email }, por) {
      return emTransacao(() => {
        const substituidas = q.trocasDoDia.all(dia).map((l) => l.id);
        for (const id of substituidas) q.apagarTroca.run(por, agora(), id);
        const id = randomUUID();
        q.marcarTroca.run(id, dia, minusculo(email), por, agora());
        return { troca: { id, dia, email: minusculo(email) }, substituidas };
      });
    },
    umaTroca(id) {
      const l = q.umaTroca.get(String(id));
      return l ? { id: l.id, dia: l.dia, email: l.email, apagada: !!l.apagada_em } : null;
    },
    apagarTroca: (id, por) => q.apagarTroca.run(por, agora(), String(id)),
    voltarTroca: (id) => q.voltarTroca.run(String(id)),

    /* ---------- o plantão confirmado (#389) ---------- */

    /** A confirmação do plantão pela chave ({ chave, por, em }), ou null (rascunho). */
    confirmacao: (chave) => q.confirmacao.get(String(chave)) ?? null,
    /** As confirmações com a chave no período (AAAA-MM-DD, as duas pontas). */
    confirmacoes: (de, ate) => q.confirmacoes.all(de, ate),
    /** Confirma o plantão (o que já estava confirmado fica com quem confirmou primeiro). Diz se confirmou agora. */
    confirmar: (chave, por) => q.confirmar.run(String(chave), por, agora()).changes > 0,
    /** Tira a confirmação (o desfazer da tela). Diz se havia. */
    desconfirmar: (chave) => q.desconfirmar.run(String(chave)).changes > 0,
  };
}
