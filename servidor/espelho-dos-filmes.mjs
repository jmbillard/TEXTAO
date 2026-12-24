/* O espelho dos caminhos dos filmes no Teable (#315). Toda vez que a tabela dos filmes do PROMeiro (#312,
   servidor/pastas-dos-filmes.mjs) grava o Projeto e o Output de um filme, eles vão também aos dois campos de texto da
   tabela filmes do Teable ligados na Configuração › Filmes (as regras em src/modelo/espelhoDosFilmes.ts). O que o
   PROMeiro grava vale; o Teable é espelho: a escrita que falha fica no log e não muda nada no PROMeiro.
   - Sem os campos ligados (ou sem passar na conferência), nada vai ao Teable.
   - Na primeira vez com os campos ligados (e sempre que eles mudam), todos os filmes gravados vão, uma vez. A marca
     guarda para quais campos o espelho inteiro já foi; uma escrita que falha tira a marca, e o espelho inteiro vai de
     novo na próxima partida (ou na próxima ligação).
   As escritas vão em fila, uma depois da outra, em lotes (o PATCH de vários registros do Teable). */

const LOTE = 100;
const REGISTRO = /^rec[A-Za-z0-9]{1,40}$/;

/**
 * @param db o banco do app
 * @param o.campos () => { projeto, saida }: os nomes dos campos no Teable que recebem o espelho ('' no não ligado)
 * @param o.escrever async (registros [{ id, fields }]) => grava no Teable (o PATCH de vários, pelo nome do campo)
 * @param o.todas () => [{ filme, projeto, saida }]: todos os filmes gravados na tabela dos filmes do PROMeiro
 */
export function criarEspelhoDosFilmes(db, { campos, escrever, todas, agora = () => new Date() }) {
  db.exec('CREATE TABLE IF NOT EXISTS filmes_espelho (id INTEGER PRIMARY KEY CHECK (id = 1), campos TEXT NOT NULL, filmes INTEGER NOT NULL, em TEXT NOT NULL)');
  const q = {
    marca: db.prepare('SELECT campos, filmes, em FROM filmes_espelho WHERE id = 1'),
    marcar: db.prepare('INSERT INTO filmes_espelho (id, campos, filmes, em) VALUES (1, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET campos = excluded.campos, filmes = excluded.filmes, em = excluded.em'),
    tirar: db.prepare('DELETE FROM filmes_espelho WHERE id = 1'),
  };
  const ligados = () => {
    const c = campos() ?? {};
    return { projeto: String(c.projeto ?? ''), saida: String(c.saida ?? '') };
  };
  const algum = (c) => !!(c.projeto || c.saida);
  const chave = (c) => JSON.stringify([c.projeto, c.saida]);
  let fila = Promise.resolve();
  const enfileirar = (f) => {
    const vez = fila.then(f);
    fila = vez.catch(() => {});
    return vez;
  };

  /** Os registros do PATCH: o id do filme e só os campos ligados. */
  const registros = (linhas, c) =>
    linhas
      .filter((l) => REGISTRO.test(String(l?.filme ?? '')))
      .map((l) => ({ id: String(l.filme), fields: { ...(c.projeto ? { [c.projeto]: String(l.projeto ?? '') } : {}), ...(c.saida ? { [c.saida]: String(l.saida ?? '') } : {}) } }));

  async function mandar(linhas, c) {
    const todos = registros(linhas, c);
    for (let i = 0; i < todos.length; i += LOTE) await escrever(todos.slice(i, i + LOTE));
    return todos.length;
  }

  /** Todos os filmes gravados vão ao Teable, e a marca guarda para quais campos. Nunca lança (0 na falha). */
  async function inteiro(c) {
    try {
      const n = await mandar(todas(), c);
      q.marcar.run(chave(c), n, agora().toISOString());
      console.log(`[filmes] o Projeto e o Output de ${n} filmes foram espelhados no Teable (#315)`);
      return n;
    } catch (e) {
      q.tirar.run();
      console.warn(`[filmes] o Teable não recebeu o espelho das pastas dos filmes (vai de novo na próxima vez): ${e instanceof Error ? e.message : e}`);
      return 0;
    }
  }

  return {
    /** Os campos ligados e a última vez que o espelho inteiro foi ({ campos, filmes, em } ou null). */
    estado() {
      const m = q.marca.get();
      const c = ligados();
      return { ligado: algum(c), inteiro: m && m.campos === chave(c) ? { filmes: m.filmes, em: m.em } : null };
    },
    /**
     * Espelha os filmes que acabaram de ser gravados ([{ filme, projeto, saida }]). Nunca lança: a falha fica no log e
     * tira a marca (o espelho inteiro vai de novo). @returns quantos foram (0 sem os campos ligados ou na falha)
     */
    espelhar(linhas) {
      return enfileirar(async () => {
        const c = ligados();
        if (!algum(c) || !linhas?.length) return 0;
        // enquanto o espelho inteiro não foi para estes campos, a gravação manda todos (e marca)
        if (q.marca.get()?.campos !== chave(c)) return (await inteiro(c)) ?? 0;
        try {
          return await mandar(linhas, c);
        } catch (e) {
          q.tirar.run();
          console.warn(`[filmes] o Teable não recebeu o espelho das pastas de ${linhas.length} filme(s): ${e instanceof Error ? e.message : e}`);
          return 0;
        }
      });
    },
    /**
     * O espelho inteiro, uma vez para os campos ligados: todos os filmes gravados vão ao Teable. Nunca lança.
     * @returns quantos foram (null quando não precisava: sem os campos, ou já feito para estes campos; 0 na falha)
     */
    espelharTodosSePreciso() {
      return enfileirar(async () => {
        const c = ligados();
        if (!algum(c)) return null;
        if (q.marca.get()?.campos === chave(c)) return null;
        return inteiro(c);
      });
    },
    /** Espera a fila das escritas acabar (os testes; o fechar do app). */
    ocioso: () => fila,
  };
}
