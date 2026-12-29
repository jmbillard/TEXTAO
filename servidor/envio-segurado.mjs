/*
 * O Enviar com desfazer (#645): o que sai daqui não volta (o card no Trello, a Produção, os avisos), então o servidor
 * segura o envio enquanto a caixinha do desfazer está à vista e só depois manda, pelo caminho de sempre. Desfazer é
 * soltar o que estava seguro: nada chegou a sair.
 *
 * O envio seguro fica no banco, com o texto e a claquete da hora em que a pessoa mandou: fechar a aba ou ficar sem rede
 * não o perde, e a queda do servidor também não (na subida, `retomar` agenda de novo, ou manda já o que passou do prazo).
 * Quem tira a linha manda: o envio sai uma vez só. O roteiro apagado leva o envio dele junto.
 */

/** A caixinha do desfazer fica 8 s à vista (`PRAZO_DO_DESFAZER`, src/ui/desfazer.tsx); a folga é do clique no último
    segundo. */
export const ESPERA_DO_ENVIO_MS = 10_000;
/** O desligar do servidor espera o envio em curso por este tempo. */
export const ESPERA_DO_DESLIGAR_MS = 5000;
/** Outro processo com o banco na mão na hora do prazo: o envio continua seguro e tenta de novo. */
export const TENTAR_DE_NOVO_MS = 1000;

export function criarTabelaDosEnviosSegurados(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS envios_segurados (
      roteiro_id TEXT PRIMARY KEY REFERENCES roteiros (id) ON DELETE CASCADE,
      por_email TEXT NOT NULL,
      por_nome TEXT NOT NULL,
      em TEXT NOT NULL,
      vence_em TEXT NOT NULL,
      -- o roteiro e o pedido (as artes, o texto) como estavam no Enviar
      meta TEXT NOT NULL,
      doc TEXT NOT NULL,
      corpo TEXT NOT NULL
    );
  `);
}

const agendarComTimeout = (f, ms) => {
  const t = setTimeout(f, ms);
  return () => clearTimeout(t);
};

/**
 * @param deps.mandar async ({ id, eu, meta, doc, corpo }) => { status, corpo }: o envio de verdade
 * @param deps.mudou (id, eu) => avisa as telas que o estado do envio mudou
 * @param deps.esperaMs quanto o envio espera
 */
export function criarEnvioSegurado({ db, mandar, mudou = () => {}, esperaMs = ESPERA_DO_ENVIO_MS, agendar = agendarComTimeout }) {
  criarTabelaDosEnviosSegurados(db);
  const q = {
    um: db.prepare('SELECT * FROM envios_segurados WHERE roteiro_id = ?'),
    todos: db.prepare('SELECT roteiro_id, por_nome, em, vence_em FROM envios_segurados'),
    guardar: db.prepare('INSERT INTO envios_segurados (roteiro_id, por_email, por_nome, em, vence_em, meta, doc, corpo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    tirar: db.prepare('DELETE FROM envios_segurados WHERE roteiro_id = ?'),
  };
  const agendados = new Map(); // id do roteiro → cancelar
  /** O que o envio respondeu, para a tela de quem mandou contar (o erro, os avisos do Trello). */
  const voltas = new Map();
  /** Quem desfez por último cada roteiro: o mesmo pedido outra vez (a resposta que se perdeu) ouve que desfez. */
  const desfeitos = new Map();

  const agendarOEnvio = (id, ms) => {
    agendados.get(id)?.();
    agendados.set(id, agendar(() => void executar(id), Math.max(0, ms)));
  };
  const soltar = (id) => {
    agendados.get(id)?.();
    agendados.delete(id);
    return Number(q.tirar.run(id).changes) === 1;
  };

  async function executar(id) {
    let s;
    try {
      s = q.um.get(id);
      if (!soltar(id) || !s) return null;
    } catch (e) {
      console.warn(`[roteiros] o envio de ${id} fica para daqui a pouco: ${e instanceof Error ? e.message : e}`);
      agendarOEnvio(id, TENTAR_DE_NOVO_MS);
      return null;
    }
    const eu = { email: s.por_email, nome: s.por_nome };
    const r = await mandar({ id, eu, meta: s.meta, doc: s.doc, corpo: JSON.parse(s.corpo) });
    voltas.set(id, { email: eu.email, corpo: r.corpo });
    return r;
  }

  return {
    /** O envio que espera, ou null: { por, email, em }. */
    de(id) {
      const s = q.um.get(id);
      return s ? { por: s.por_nome, email: s.por_email, em: s.em } : null;
    },
    /** Os que esperam, por roteiro. */
    todos: () => new Map(q.todos.all().map((s) => [s.roteiro_id, { por: s.por_nome, em: s.em }])),
    /** O que o último envio seguro deste roteiro respondeu a quem mandou. */
    voltaDe: (id, eu) => (voltas.get(id)?.email === eu.email ? voltas.get(id).corpo : null),
    /** O desfecho de um envio que o servidor deixou no meio, para contar a quem mandou. */
    contar: (id, email, corpo) => void voltas.set(id, { email, corpo }),
    segurar(id, eu, { meta, doc, corpo }) {
      const agora = Date.now();
      voltas.delete(id);
      desfeitos.delete(id);
      q.guardar.run(id, eu.email, eu.nome || eu.email, new Date(agora).toISOString(), new Date(agora + esperaMs).toISOString(), meta, doc, JSON.stringify(corpo));
      agendarOEnvio(id, esperaMs);
      mudou(id, eu);
    },
    /** Só quem mandou desfaz, e só enquanto espera. Quem já desfez desfez. */
    desfazer(id, eu) {
      const s = q.um.get(id);
      if (!s) return desfeitos.get(id) === eu.email;
      if (s.por_email !== eu.email || !soltar(id)) return false;
      desfeitos.set(id, eu.email);
      mudou(id, eu);
      return true;
    },
    /** O roteiro teve outro destino enquanto esperava (já estava na produção): não manda mais. */
    largar: soltar,
    executar,
    retomar() {
      // o relógio do servidor pode ter voltado: ninguém espera mais do que o prazo
      for (const s of q.todos.all()) agendarOEnvio(s.roteiro_id, Math.min(esperaMs, Date.parse(s.vence_em) - Date.now()));
    },
    /** O servidor vai desligar: o que espera fica no banco, para o `retomar`. */
    parar() {
      for (const cancelar of agendados.values()) cancelar();
      agendados.clear();
    },
  };
}
