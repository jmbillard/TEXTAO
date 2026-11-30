/* A tabela dos filmes do PROMeiro (#312): o Projeto e a Saída de cada filme, gravados, e a regra dos caminhos dos
   filmes (com os tokens do #244, como o tipo de projeto FILME do Padeiro). O card do filme e o card da sessão ligado ao
   filme (#283) mostram estas pastas, e a ficha, a lista do Padeiro e o "pronto para abrir" leem as mesmas.
   - Os filmes que já existem são gravados **uma vez** (a primeira leitura do cadastro inteiro), pelo que a ficha mostra
     (as pastas do cadastro no Teable); o filme sem pasta nenhuma fica "sem regra" até a regra existir.
   - O filme que chega depois é gravado quando alguém o pede (o card, a ficha, o Padeiro): pela regra, quando há uma.
   - Mudar a regra completa só os filmes "sem regra": o gravado não muda (a pasta dele já existe no servidor).
   O cadastro dos filmes continua no Teable (só leitura aqui); nada vai ao Trello. */

import { REGRA_VAZIA, lerRegraDosFilmes, pastasDoFilme } from '../src/modelo/caminhosDoFilme.ts';

const PREENCHIDO = 'pastas-dos-filmes-312';

/**
 * @param db o banco do app
 * @param lerFilmes async (ids | null) => linhas da tabela filmes do Teable ({ __id, titulo, ano_de_producao,
 *   nome_da_pasta, projeto_win, output_win }); null lê o cadastro inteiro. Lança com o Teable fora.
 */
export function criarPastasDosFilmes(db, { lerFilmes, agora = () => new Date() }) {
  db.exec(`CREATE TABLE IF NOT EXISTS filmes_pastas (
    filme TEXT PRIMARY KEY,
    titulo TEXT NOT NULL DEFAULT '',
    ano INTEGER,
    projeto TEXT NOT NULL DEFAULT '',
    saida TEXT NOT NULL DEFAULT '',
    origem TEXT NOT NULL,
    em TEXT NOT NULL
  )`);
  db.exec('CREATE TABLE IF NOT EXISTS filmes_regra_dos_caminhos (id INTEGER PRIMARY KEY CHECK (id = 1), projeto TEXT NOT NULL, saida TEXT NOT NULL, quem TEXT, em TEXT NOT NULL)');
  db.exec('CREATE TABLE IF NOT EXISTS producoes_migracoes (nome TEXT PRIMARY KEY, em TEXT NOT NULL)');
  const q = {
    regra: db.prepare('SELECT projeto, saida FROM filmes_regra_dos_caminhos WHERE id = 1'),
    gravarRegra: db.prepare('INSERT INTO filmes_regra_dos_caminhos (id, projeto, saida, quem, em) VALUES (1, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET projeto = excluded.projeto, saida = excluded.saida, quem = excluded.quem, em = excluded.em'),
    um: db.prepare('SELECT filme, titulo, ano, projeto, saida, origem FROM filmes_pastas WHERE filme = ?'),
    semRegra: db.prepare("SELECT filme, titulo, ano FROM filmes_pastas WHERE origem = 'sem regra'"),
    gravar: db.prepare('INSERT INTO filmes_pastas (filme, titulo, ano, projeto, saida, origem, em) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (filme) DO UPDATE SET titulo = excluded.titulo, ano = excluded.ano, projeto = excluded.projeto, saida = excluded.saida, origem = excluded.origem, em = excluded.em'),
    preenchido: db.prepare('SELECT 1 FROM producoes_migracoes WHERE nome = ?'),
    marcar: db.prepare('INSERT OR IGNORE INTO producoes_migracoes (nome, em) VALUES (?, ?)'),
  };

  const regra = () => lerRegraDosFilmes(q.regra.get() ?? null) ?? REGRA_VAZIA;
  const preenchido = () => !!q.preenchido.get(PREENCHIDO);
  const anoDe = (v) => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);

  /** Grava o filme do cadastro: pelo cadastro (o preenchimento) ou pela regra primeiro (o filme que chegou depois). */
  function gravarDoCadastro(l, preferirRegra) {
    const p = pastasDoFilme(l, regra(), { preferirRegra, agora: agora() });
    q.gravar.run(String(l.__id), String(l.titulo ?? ''), anoDe(l.ano_de_producao), p.projeto, p.saida, p.origem, agora().toISOString());
    return p;
  }

  const comoSai = (l) => ({ projeto: l.projeto, saida: l.saida, origem: l.origem });

  return {
    regra,
    /** Muda a regra; os filmes "sem regra" ganham as pastas dela (os gravados não mudam). @returns quantos ganharam */
    mudarRegra(nova, quem = null) {
      const r = lerRegraDosFilmes(nova);
      if (!r) throw new Error('A regra vai com o Projeto e a Saída, em texto.');
      q.gravarRegra.run(r.projeto, r.saida, quem, agora().toISOString());
      let n = 0;
      for (const l of q.semRegra.all()) {
        const p = pastasDoFilme({ titulo: l.titulo, ano_de_producao: l.ano }, r, { preferirRegra: true, agora: agora() });
        if (p.origem === 'sem regra') continue;
        q.gravar.run(l.filme, l.titulo, l.ano, p.projeto, p.saida, p.origem, agora().toISOString());
        n++;
      }
      return n;
    },
    /**
     * As pastas gravadas dos filmes ({ id: { projeto, saida, origem } }); o filme ainda sem linha é lido do cadastro e
     * gravado agora (pela regra, se o preenchimento já passou). Com o Teable fora, só os gravados.
     */
    async das(ids) {
      const pedidos = [...new Set((ids ?? []).filter(Boolean).map(String))];
      const r = {};
      const faltam = [];
      for (const id of pedidos) {
        const l = q.um.get(id);
        if (l) r[id] = comoSai(l);
        else faltam.push(id);
      }
      if (!faltam.length) return r;
      try {
        const linhas = (await lerFilmes(faltam)) ?? [];
        const depois = preenchido();
        for (const l of linhas) if (faltam.includes(String(l.__id))) r[String(l.__id)] = gravarDoCadastro(l, depois);
      } catch (e) {
        console.warn(`[filmes] não li o cadastro para as pastas dos filmes: ${e instanceof Error ? e.message : e}`);
      }
      return r;
    },
    /** O filme mudado pela ficha (#216): grava de novo, do mesmo jeito que estava (pelo cadastro ou pela regra). */
    async refazer(id) {
      const antes = q.um.get(String(id));
      if (!antes) return;
      const [l] = ((await lerFilmes([String(id)])) ?? []).filter((x) => String(x.__id) === String(id));
      if (l) gravarDoCadastro(l, antes.origem === 'regra');
    },
    /** O preenchimento, uma vez só: todos os filmes do cadastro ganham a linha, pelo que a ficha mostra. Com o Teable
        fora, fica para a próxima partida. @returns quantos foram gravados (null quando já tinha sido feito) */
    async preencherUmaVez() {
      if (preenchido()) return null;
      const linhas = (await lerFilmes(null)) ?? [];
      let n = 0;
      for (const l of linhas) {
        if (!l?.__id || q.um.get(String(l.__id))) continue;
        gravarDoCadastro(l, false);
        n++;
      }
      q.marcar.run(PREENCHIDO, agora().toISOString());
      return n;
    },
  };
}
