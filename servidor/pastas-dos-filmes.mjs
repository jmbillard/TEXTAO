/* A tabela dos filmes do PROMeiro (#312, #518): o Projeto e a Saída de cada filme e a regra dos caminhos dos filmes
   (com os tokens do #244, como o tipo de projeto FILME do Padeiro). O card do filme e o card da sessão ligado ao filme
   (#283) mostram estas pastas, e a ficha, a lista do Padeiro e o "pronto para abrir" leem as mesmas.
   - O caminho de cada filme é o **automático** (a regra aplicada ao título e ao ano de agora: mudar o título muda o
     caminho na hora) ou o **à mão** da ficha, cada um por si; apagar o à mão volta ao automático. Nada vai ao Teable.
   - A primeira gravação de cada filme (o preenchimento do cadastro inteiro, ou o filme que chega depois, quando alguém
     o pede) lê as pastas do cadastro e da regra como antes: o que dá diferente do automático fica à mão (a pasta dele
     já existe no servidor). A migração do #518 fez o mesmo com os gravados até então.
   - `projeto` e `saida` guardam o último caminho que valeu (o que o espelho recebeu): quando o que vale agora muda (o
     título, o ano, a regra, o à mão), a linha acompanha e avisa `aoGravar` (o espelho no Teable, #315:
     servidor/espelho-dos-filmes.mjs).
   O cadastro dos filmes continua no Teable; nada vai ao Trello. */

import { REGRA_VAZIA, anoDe, caminhoAMao, caminhosAutomaticos, caminhosQueValem, lerRegraDosFilmes, pastasDoFilme } from '../src/modelo/caminhosDoFilme.ts';

const PREENCHIDO = 'pastas-dos-filmes-312';
const MIGRADO = 'caminhos-dos-filmes-518';

/**
 * @param db o banco do app
 * @param lerFilmes async (ids | null) => linhas da tabela filmes do Teable ({ __id, titulo, ano_de_producao,
 *   nome_da_pasta, projeto_win, output_win }); null lê o cadastro inteiro. Lança com o Teable fora.
 * @param aoGravar (linhas [{ filme, projeto, saida }]) => void: os filmes cujo caminho acabou de mudar (o espelho, #315)
 */
export function criarPastasDosFilmes(db, { lerFilmes, aoGravar = () => {}, agora = () => new Date() }) {
  db.exec(`CREATE TABLE IF NOT EXISTS filmes_pastas (
    filme TEXT PRIMARY KEY,
    titulo TEXT NOT NULL DEFAULT '',
    ano INTEGER,
    projeto TEXT NOT NULL DEFAULT '',
    saida TEXT NOT NULL DEFAULT '',
    origem TEXT NOT NULL,
    em TEXT NOT NULL
  )`);
  const colunas = new Set(db.prepare('PRAGMA table_info(filmes_pastas)').all().map((c) => c.name));
  if (!colunas.has('projeto_a_mao')) db.exec('ALTER TABLE filmes_pastas ADD COLUMN projeto_a_mao TEXT');
  if (!colunas.has('saida_a_mao')) db.exec('ALTER TABLE filmes_pastas ADD COLUMN saida_a_mao TEXT');
  db.exec('CREATE TABLE IF NOT EXISTS filmes_regra_dos_caminhos (id INTEGER PRIMARY KEY CHECK (id = 1), projeto TEXT NOT NULL, saida TEXT NOT NULL, quem TEXT, em TEXT NOT NULL)');
  db.exec('CREATE TABLE IF NOT EXISTS producoes_migracoes (nome TEXT PRIMARY KEY, em TEXT NOT NULL)');
  const LINHA = 'filme, titulo, ano, projeto, saida, projeto_a_mao, saida_a_mao';
  const q = {
    regra: db.prepare('SELECT projeto, saida FROM filmes_regra_dos_caminhos WHERE id = 1'),
    gravarRegra: db.prepare('INSERT INTO filmes_regra_dos_caminhos (id, projeto, saida, quem, em) VALUES (1, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET projeto = excluded.projeto, saida = excluded.saida, quem = excluded.quem, em = excluded.em'),
    um: db.prepare(`SELECT ${LINHA} FROM filmes_pastas WHERE filme = ?`),
    todas: db.prepare(`SELECT ${LINHA} FROM filmes_pastas ORDER BY filme`),
    inserir: db.prepare('INSERT INTO filmes_pastas (filme, titulo, ano, projeto, saida, origem, em, projeto_a_mao, saida_a_mao) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    oQueVale: db.prepare('UPDATE filmes_pastas SET projeto = ?, saida = ?, origem = ?, em = ? WHERE filme = ?'),
    oFilme: db.prepare('UPDATE filmes_pastas SET titulo = ?, ano = ? WHERE filme = ?'),
    aMao: db.prepare('UPDATE filmes_pastas SET projeto_a_mao = ?, saida_a_mao = ? WHERE filme = ?'),
    feito: db.prepare('SELECT 1 FROM producoes_migracoes WHERE nome = ?'),
    marcar: db.prepare('INSERT OR IGNORE INTO producoes_migracoes (nome, em) VALUES (?, ?)'),
  };

  const regra = () => lerRegraDosFilmes(q.regra.get() ?? null) ?? REGRA_VAZIA;
  const preenchido = () => !!q.feito.get(PREENCHIDO);
  const doFilme = (l) => ({ titulo: l.titulo, ano_de_producao: l.ano });
  /** Os caminhos que valem agora para a linha da tabela. */
  const valem = (l, r = regra()) => caminhosQueValem({ ...doFilme(l), projetoAMao: l.projeto_a_mao, saidaAMao: l.saida_a_mao }, r, agora());
  const origemDe = (c) => (c.projetoAMao && c.saidaAMao ? 'à mão' : !c.projeto && !c.saida ? 'sem regra' : 'regra');

  /** Avisa quem espelha; o aviso que falha não desfaz a gravação. */
  const avisar = (linhas) => {
    if (!linhas.length) return;
    try {
      aoGravar(linhas);
    } catch (e) {
      console.warn(`[filmes] o aviso das pastas gravadas falhou: ${e instanceof Error ? e.message : e}`);
    }
  };

  /** O que vale agora para cada linha; a linha cujo caminho mudou desde a última vez é regravada e vai ao espelho. */
  function acompanhar(linhas, r = regra()) {
    const mudadas = [];
    const saida = new Map();
    for (const l of linhas) {
      const c = valem(l, r);
      saida.set(l.filme, c);
      if (c.projeto === l.projeto && c.saida === l.saida) continue;
      q.oQueVale.run(c.projeto, c.saida, origemDe(c), agora().toISOString(), l.filme);
      mudadas.push({ filme: l.filme, projeto: c.projeto, saida: c.saida });
    }
    avisar(mudadas);
    return saida;
  }

  /** A primeira gravação do filme do cadastro: pelo cadastro (o preenchimento) ou pela regra primeiro (o filme que
      chegou depois); o que der diferente do automático fica à mão. */
  function gravarNovo(l, preferirRegra) {
    const r = regra();
    const p = pastasDoFilme(l, r, { preferirRegra, agora: agora() });
    const auto = caminhosAutomaticos(l, r, agora());
    const linha = { filme: String(l.__id), titulo: String(l.titulo ?? ''), ano: anoDe(l.ano_de_producao), projeto_a_mao: caminhoAMao(p.projeto, auto.projeto), saida_a_mao: caminhoAMao(p.saida, auto.saida) };
    const c = valem(linha, r);
    q.inserir.run(linha.filme, linha.titulo, linha.ano, c.projeto, c.saida, origemDe(c), agora().toISOString(), linha.projeto_a_mao, linha.saida_a_mao);
    return c;
  }

  /** O título e o ano do cadastro na linha, quando mudaram. */
  function atualizarOFilme(l, doCadastro) {
    const titulo = String(doCadastro.titulo ?? '');
    const ano = anoDe(doCadastro.ano_de_producao);
    if (titulo === l.titulo && ano === l.ano) return l;
    q.oFilme.run(titulo, ano, l.filme);
    return { ...l, titulo, ano };
  }

  /** A migração do #518, uma vez: o caminho gravado igual ao automático passa a ser o automático; o diferente fica à
      mão (a pasta de ninguém muda sem querer). @returns as contagens, por caminho e por filme (null quando já foi) */
  function migrar() {
    if (q.feito.get(MIGRADO)) return null;
    const r = regra();
    const conta = { filmes: 0, automaticos: 0, comAMao: 0, projeto: { automatico: 0, aMao: 0 }, saida: { automatico: 0, aMao: 0 } };
    db.exec('BEGIN');
    try {
      for (const l of q.todas.all()) {
        const auto = caminhosAutomaticos(doFilme(l), r, agora());
        const projeto = caminhoAMao(l.projeto, auto.projeto);
        const saida = caminhoAMao(l.saida, auto.saida);
        q.aMao.run(projeto, saida, l.filme);
        conta.filmes++;
        conta.projeto[projeto ? 'aMao' : 'automatico']++;
        conta.saida[saida ? 'aMao' : 'automatico']++;
        if (projeto || saida) conta.comAMao++;
        else conta.automaticos++;
      }
      q.marcar.run(MIGRADO, agora().toISOString());
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    console.log(`[filmes] #518: dos ${conta.filmes} filmes, ${conta.automaticos} seguem a regra e ${conta.comAMao} ficaram com caminho à mão (projeto: ${conta.projeto.aMao} à mão; saída: ${conta.saida.aMao} à mão)`);
    return conta;
  }
  const migracao = migrar();

  const api = {
    regra,
    /** As contagens da migração do #518 nesta partida (null quando ela já tinha sido feita). */
    migracao,
    /** Todos os filmes gravados, com o caminho que vale agora: [{ filme, projeto, saida }] (o espelho inteiro, #315). */
    todas: () => {
      const r = regra();
      return q.todas.all().map((l) => {
        const c = valem(l, r);
        return { filme: l.filme, projeto: c.projeto, saida: c.saida };
      });
    },
    /** Muda a regra: o caminho automático de todos os filmes acompanha (o à mão fica). @returns quantos mudaram */
    mudarRegra(nova, quem = null) {
      const r = lerRegraDosFilmes(nova);
      if (!r) throw new Error('A regra vai com o Projeto e a Saída, em texto.');
      q.gravarRegra.run(r.projeto, r.saida, quem, agora().toISOString());
      const linhas = q.todas.all();
      const valiam = new Map(linhas.map((l) => [l.filme, `${l.projeto}\n${l.saida}`]));
      return [...acompanhar(linhas, r)].filter(([filme, c]) => valiam.get(filme) !== `${c.projeto}\n${c.saida}`).length;
    },
    /**
     * Os caminhos dos filmes que valem agora ({ id: { projeto, saida, projetoAMao, saidaAMao } }); o filme ainda sem
     * linha é lido do cadastro e gravado agora. `doCadastro` (as linhas do Teable que quem pede já leu) atualiza o
     * título e o ano gravados, para o automático seguir o cadastro. Com o Teable fora, só os gravados.
     */
    async das(ids, doCadastro = []) {
      const pedidos = [...new Set((ids ?? []).filter(Boolean).map(String))];
      const lidas = new Map(doCadastro.filter((l) => l?.__id).map((l) => [String(l.__id), l]));
      const r = {};
      const achadas = [];
      const faltam = [];
      for (const id of pedidos) {
        const l = q.um.get(id);
        if (l) achadas.push(lidas.has(id) ? atualizarOFilme(l, lidas.get(id)) : l);
        else faltam.push(id);
      }
      for (const [id, c] of acompanhar(achadas)) r[id] = c;
      if (!faltam.length) return r;
      try {
        const linhas = (await lerFilmes(faltam)) ?? [];
        const depois = preenchido();
        const gravadas = [];
        for (const l of linhas) {
          const id = String(l.__id);
          if (!faltam.includes(id) || r[id]) continue;
          r[id] = gravarNovo(l, depois);
          gravadas.push({ filme: id, projeto: r[id].projeto, saida: r[id].saida });
        }
        avisar(gravadas);
      } catch (e) {
        console.warn(`[filmes] não li o cadastro para as pastas dos filmes: ${e instanceof Error ? e.message : e}`);
      }
      return r;
    },
    /** O filme mudado pela ficha (#216): o título e o ano novos valem no automático na hora. @returns os caminhos */
    async refazer(id) {
      const [l] = ((await lerFilmes([String(id)])) ?? []).filter((x) => String(x.__id) === String(id));
      if (!l) return null;
      return (await api.das([String(id)], [l]))[String(id)] ?? null;
    },
    /**
     * O caminho à mão da ficha (#518): `{ projeto?, saida? }`, cada um por si; o vazio (e o igual ao automático) volta
     * ao automático. @returns { caminhos, antes: { projeto?, saida? } } (o à mão de antes, '' no automático), ou null sem
     * o filme
     */
    async mudarAMao(id, novo) {
      const filme = String(id);
      if (!q.um.get(filme)) await api.das([filme]);
      const l = q.um.get(filme);
      if (!l) return null;
      const auto = caminhosAutomaticos(doFilme(l), regra(), agora());
      const antes = {};
      const depois = { projeto: l.projeto_a_mao, saida: l.saida_a_mao };
      for (const k of ['projeto', 'saida']) {
        if (typeof novo?.[k] !== 'string') continue;
        antes[k] = l[`${k}_a_mao`] ?? '';
        depois[k] = caminhoAMao(novo[k], auto[k]);
      }
      q.aMao.run(depois.projeto, depois.saida, filme);
      const caminhos = acompanhar([q.um.get(filme)]).get(filme);
      return { caminhos, antes };
    },
    /** O preenchimento, uma vez só: todos os filmes do cadastro ganham a linha, pelo que a ficha mostrava (o diferente
        da regra fica à mão). Com o Teable fora, fica para a próxima partida. @returns quantos foram gravados (null
        quando já tinha sido feito) */
    async preencherUmaVez() {
      if (preenchido()) return null;
      const linhas = (await lerFilmes(null)) ?? [];
      const gravadas = [];
      for (const l of linhas) {
        if (!l?.__id || q.um.get(String(l.__id))) continue;
        const c = gravarNovo(l, false);
        gravadas.push({ filme: String(l.__id), projeto: c.projeto, saida: c.saida });
      }
      q.marcar.run(PREENCHIDO, agora().toISOString());
      avisar(gravadas);
      return gravadas.length;
    },
  };
  return api;
}
