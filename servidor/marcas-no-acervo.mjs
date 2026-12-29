/*
 * A complexidade e o uso de IA mudados num card levam as linhas do acervo que ele criou (servidor/acervo.mjs,
 * `atualizarMarcas`). Cada mudança fica anotada no SQLite até o acervo recebê-la: os cliques seguidos se juntam no nível
 * final, numa gravação só, e a que falha (o banco fora) é tentada de novo na conferência de 10 em 10 minutos e na
 * próxima mudança. O card que ainda vai entrar no acervo espera: ele entra já com os níveis de agora.
 */
const CAMPOS = { fogo: 'complexidade', ia: 'usoDeIa' };

/**
 * @param db o SQLite do PROMeiro
 * @param o.acervo () => o acervo de agora
 * @param o.aindaVaiEntrar (card) => o card tem artes esperando para entrar no acervo
 * @param o.espera quanto esperar depois da última mudança do card, para juntar os cliques
 */
export function criarMarcasNoAcervo(db, { acervo, aindaVaiEntrar, espera }) {
  db.exec('CREATE TABLE IF NOT EXISTS acervo_marcas (card TEXT NOT NULL, chave TEXT NOT NULL, marca TEXT NOT NULL, nivel INTEGER NOT NULL, vez INTEGER NOT NULL, PRIMARY KEY (card, chave, marca))');
  const q = {
    anotar: db.prepare('INSERT INTO acervo_marcas (card, chave, marca, nivel, vez) VALUES (?, ?, ?, ?, 1) ON CONFLICT (card, chave, marca) DO UPDATE SET nivel = excluded.nivel, vez = vez + 1'),
    doCard: db.prepare('SELECT card, chave, marca, nivel, vez FROM acervo_marcas WHERE card = ?'),
    cards: db.prepare('SELECT DISTINCT card FROM acervo_marcas'),
    // pela vez: a mudança feita enquanto a gravação ia fica para a próxima
    tirar: db.prepare('DELETE FROM acervo_marcas WHERE card = ? AND chave = ? AND marca = ? AND vez = ?'),
  };
  const relogios = new Map();
  let parado = false;
  let vez = Promise.resolve();

  const foram = (linhas) => linhas.forEach((l) => q.tirar.run(l.card, l.chave, l.marca, l.vez));

  async function levarDoCard(card) {
    const linhas = q.doCard.all(card);
    if (!linhas.length || aindaVaiEntrar(card)) return;
    const marcas = new Map();
    for (const l of linhas) marcas.set(l.chave, { ...marcas.get(l.chave), [CAMPOS[l.marca]]: l.nivel });
    try {
      const n = await acervo().atualizarMarcas({ card, marcas });
      // desligando: o banco pode já estar fechado; o que ficou anotado vai na próxima subida
      if (parado) return;
      foram(linhas);
      if (n) console.log(`[acervo] a complexidade e o uso de IA de ${n} ${n === 1 ? 'arte' : 'artes'} do card ${card} atualizados`);
    } catch (e) {
      console.warn(`[acervo] não atualizei as marcas do card ${card} (tento de novo): ${e instanceof Error ? e.message : e}`);
    }
  }

  /** Leva ao acervo o que está anotado (de um card, ou de todos), uma gravação por vez. */
  function levar(card = null) {
    vez = vez.then(async () => {
      for (const c of card ? [card] : q.cards.all().map((l) => l.card)) if (!parado) await levarDoCard(c);
    });
    return vez;
  }

  return {
    levar,
    anotar(card, chave, marca, nivel) {
      q.anotar.run(card, chave, marca, nivel);
      clearTimeout(relogios.get(card));
      const relogio = setTimeout(() => {
        relogios.delete(card);
        void levar(card);
      }, espera);
      relogio.unref?.();
      relogios.set(card, relogio);
    },
    /** Sem esperar a gravação em curso: o que está anotado está no disco. */
    parar() {
      parado = true;
      for (const r of relogios.values()) clearTimeout(r);
      relogios.clear();
    },
  };
}
