/* A tabela dos filmes do PROMeiro (#312, #518): o Projeto e o Output de cada filme e a regra dos caminhos dos filmes
   (com os tokens do #244, como o tipo de projeto FILME do Padeiro). O card do filme e o card da sessão ligado ao filme
   (#283) mostram estas pastas, e a ficha, a lista do Padeiro e o "pronto para abrir" leem as mesmas.
   - O caminho de cada filme é o **automático** (a regra aplicada ao título e ao ano do cadastro, na hora da leitura:
     mudar o título muda o caminho) ou o **à mão** da ficha, cada um por si, guardado cru (com os tokens); apagar o à
     mão volta ao automático. Nada vai ao Teable.
   - A primeira gravação de cada filme (o preenchimento do cadastro inteiro, ou o filme que chega depois, quando alguém
     o pede) lê as pastas do cadastro e da regra como antes: o que dá diferente do automático fica à mão (a pasta dele
     já existe no servidor). A migração do #518 fez o mesmo com os gravados até então.
   - Ler não grava: `das` e `todas` só calculam. `titulo`, `ano`, `projeto` e `saida` guardam o filme e os caminhos da
     última sincronização (o que o espelho recebeu), feita só onde algo muda: o título pela ficha (`refazer`), a regra,
     o à mão e a primeira gravação. Ali, o caminho que mudou vai a `aoGravar` (o espelho no Teable, #315:
     servidor/espelho-dos-filmes.mjs).
   - O título antigo (#518): o filme cujo título mudou direto no cadastro antes da migração fica com a pasta de antes, à
     mão, marcado (`<caminho>_titulo_antigo`) até alguém mexer no caminho. Sem o cadastro na migração, a conferência é
     feita na primeira leitura de cada filme com o cadastro (`conferir_titulo`), antes de qualquer regravação.
   O cadastro dos filmes continua no Teable; nada vai ao Trello. */

import { lembrarPeloTexto } from '../src/modelo/lembrar.ts';
import { CAMINHOS_DO_FILME, REGRA_VAZIA, anoDe, caminhoAMao, caminhosAutomaticos, caminhosQueValem, lerRegraDosFilmes, pastasDoFilme } from '../src/modelo/caminhosDoFilme.ts';

const PREENCHIDO = 'pastas-dos-filmes-312';
const MIGRADO = 'caminhos-dos-filmes-518';
const TITULO_ANTIGO = 'caminhos-dos-filmes-518-titulo-antigo';

/** Numa transação: o que falha não deixa nada pela metade. */
function emTransacao(db, fazer) {
  db.exec('BEGIN');
  try {
    const r = fazer();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

/** A migração do título antigo (#518), uma vez: as colunas da marca e da conferência, todo filme gravado a conferir
    na primeira leitura com o cadastro, e a coluna `origem`, que ninguém lê, sai. */
function migrarOTituloAntigo(db, agora) {
  if (db.prepare('SELECT 1 FROM producoes_migracoes WHERE nome = ?').get(TITULO_ANTIGO)) return;
  const n = emTransacao(db, () => {
    const colunas = new Set(db.prepare('PRAGMA table_info(filmes_pastas)').all().map((c) => c.name));
    if (!colunas.has('conferir_titulo')) db.exec('ALTER TABLE filmes_pastas ADD COLUMN conferir_titulo INTEGER NOT NULL DEFAULT 0');
    if (!colunas.has('projeto_titulo_antigo')) db.exec('ALTER TABLE filmes_pastas ADD COLUMN projeto_titulo_antigo TEXT');
    if (!colunas.has('saida_titulo_antigo')) db.exec('ALTER TABLE filmes_pastas ADD COLUMN saida_titulo_antigo TEXT');
    if (colunas.has('origem')) db.exec('ALTER TABLE filmes_pastas DROP COLUMN origem');
    const { changes } = db.prepare('UPDATE filmes_pastas SET conferir_titulo = 1').run();
    db.prepare('INSERT OR IGNORE INTO producoes_migracoes (nome, em) VALUES (?, ?)').run(TITULO_ANTIGO, agora().toISOString());
    return Number(changes);
  });
  if (n) console.log(`[filmes] #518: ${n} filmes gravados conferem o título com o cadastro na primeira leitura`);
}

/**
 * @param db o banco do app
 * @param lerFilmes async (ids | null) => linhas da tabela filmes do Teable ({ __id, titulo, ano_de_producao,
 *   nome_da_pasta, projeto_win, projeto_mac, output_win, output_mac }); null lê o cadastro inteiro. Lança com o Teable fora.
 * @param aoGravar (linhas [{ filme, projeto, saida }]) => void: os filmes cujo caminho acabou de mudar (o espelho, #315)
 */
export function criarPastasDosFilmes(db, { lerFilmes, aoGravar = () => {}, agora = () => new Date() }) {
  db.exec(`CREATE TABLE IF NOT EXISTS filmes_pastas (
    filme TEXT PRIMARY KEY,
    titulo TEXT NOT NULL DEFAULT '',
    ano INTEGER,
    projeto TEXT NOT NULL DEFAULT '',
    saida TEXT NOT NULL DEFAULT '',
    em TEXT NOT NULL
  )`);
  const colunas = new Set(db.prepare('PRAGMA table_info(filmes_pastas)').all().map((c) => c.name));
  if (!colunas.has('projeto_a_mao')) db.exec('ALTER TABLE filmes_pastas ADD COLUMN projeto_a_mao TEXT');
  if (!colunas.has('saida_a_mao')) db.exec('ALTER TABLE filmes_pastas ADD COLUMN saida_a_mao TEXT');
  db.exec('CREATE TABLE IF NOT EXISTS filmes_regra_dos_caminhos (id INTEGER PRIMARY KEY CHECK (id = 1), projeto TEXT NOT NULL, saida TEXT NOT NULL, quem TEXT, em TEXT NOT NULL)');
  db.exec('CREATE TABLE IF NOT EXISTS producoes_migracoes (nome TEXT PRIMARY KEY, em TEXT NOT NULL)');
  migrarOTituloAntigo(db, agora);
  const LINHA = 'filme, titulo, ano, projeto, saida, projeto_a_mao, saida_a_mao, projeto_titulo_antigo, saida_titulo_antigo, conferir_titulo';
  const q = {
    regra: db.prepare('SELECT projeto, saida FROM filmes_regra_dos_caminhos WHERE id = 1'),
    gravarRegra: db.prepare('INSERT INTO filmes_regra_dos_caminhos (id, projeto, saida, quem, em) VALUES (1, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET projeto = excluded.projeto, saida = excluded.saida, quem = excluded.quem, em = excluded.em'),
    um: db.prepare(`SELECT ${LINHA} FROM filmes_pastas WHERE filme = ?`),
    todas: db.prepare(`SELECT ${LINHA} FROM filmes_pastas ORDER BY filme LIMIT ?`),
    inserir: db.prepare('INSERT INTO filmes_pastas (filme, titulo, ano, projeto, saida, em, projeto_a_mao, saida_a_mao) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    sincronizar: db.prepare('UPDATE filmes_pastas SET titulo = ?, ano = ?, projeto = ?, saida = ?, em = ? WHERE filme = ?'),
    aMao: db.prepare('UPDATE filmes_pastas SET projeto_a_mao = ?, saida_a_mao = ?, projeto_titulo_antigo = ?, saida_titulo_antigo = ?, conferir_titulo = ? WHERE filme = ?'),
    feito: db.prepare('SELECT 1 FROM producoes_migracoes WHERE nome = ?'),
    marcar: db.prepare('INSERT OR IGNORE INTO producoes_migracoes (nome, em) VALUES (?, ?)'),
  };
  const gravarAMao = (l) => q.aMao.run(l.projeto_a_mao, l.saida_a_mao, l.projeto_titulo_antigo, l.saida_titulo_antigo, l.conferir_titulo, l.filme);

  const regra = () => lerRegraDosFilmes(q.regra.get() ?? null) ?? REGRA_VAZIA;
  const preenchido = () => !!q.feito.get(PREENCHIDO);
  /** O título e o ano que valem: os do cadastro (a linha do Teable), ou os gravados sem ela. */
  const oFilme = (l, f) => (f ? { titulo: String(f.titulo ?? ''), ano: anoDe(f.ano_de_producao) } : { titulo: l.titulo, ano: l.ano });
  const comoNoCadastro = ({ titulo, ano }) => ({ titulo, ano_de_producao: ano });

  /** Os caminhos que valem para a linha, pelo filme do cadastro `f` (sem ele, o gravado). Só calcula. */
  function valem(l, f, r = regra()) {
    const c = caminhosQueValem(comoNoCadastro(oFilme(l, f)), { projeto: l.projeto_a_mao, saida: l.saida_a_mao }, r, agora());
    for (const k of CAMINHOS_DO_FILME) if (l[`${k}_titulo_antigo`]) c[k].tituloAntigo = l[`${k}_titulo_antigo`];
    return c;
  }

  /** Os caminhos do filme gravado, lembrados pelo que os decide: o card aberto, o Hoje e a busca leem os de todos os
      filmes, e quase nenhum mudou. */
  const caminhosGravados = lembrarPeloTexto((decide) => {
    const [titulo, ano, projeto_a_mao, saida_a_mao, projeto, saida] = JSON.parse(decide);
    const c = valem({ titulo, ano, projeto_a_mao, saida_a_mao }, null, { projeto, saida });
    return { projeto: c.projeto.caminho, saida: c.saida.caminho };
  });

  /** Avisa quem espelha; o aviso que falha não desfaz a gravação. */
  const avisar = (linhas) => {
    if (!linhas.length) return;
    try {
      aoGravar(linhas);
    } catch (e) {
      console.warn(`[filmes] o aviso das pastas gravadas falhou: ${e instanceof Error ? e.message : e}`);
    }
  };

  /** A sincronização (só onde algo mudou): o filme e os caminhos que valem agora vão para a linha, e o filme cujo
      caminho mudou vai ao espelho. @param pares [{ l: a linha, f: o filme do cadastro (ou nada) }] */
  function acompanhar(pares, r = regra()) {
    const caminhos = new Map();
    const mudadas = [];
    for (const { l, f } of pares) {
      const c = valem(l, f, r);
      caminhos.set(l.filme, c);
      const { titulo, ano } = oFilme(l, f);
      const outroCaminho = c.projeto.caminho !== l.projeto || c.saida.caminho !== l.saida;
      if (!outroCaminho && titulo === l.titulo && ano === l.ano) continue;
      q.sincronizar.run(titulo, ano, c.projeto.caminho, c.saida.caminho, agora().toISOString(), l.filme);
      if (outroCaminho) mudadas.push({ filme: l.filme, projeto: c.projeto.caminho, saida: c.saida.caminho });
    }
    avisar(mudadas);
    return { caminhos, mudadas };
  }

  /**
   * A conferência do título antigo (#518), uma vez por filme gravado antes dela, com o filme do cadastro `f`: se o
   * título (ou o ano) gravado não é mais o do cadastro, o caminho automático que mudaria com ele fica à mão, como
   * estava, com a marca do título de então. Sem `f` (o Teable fora), fica para a próxima leitura. @returns a linha
   */
  function conferirOTitulo(l, f) {
    if (!l.conferir_titulo || !f) return l;
    const antes = { titulo: l.titulo, ano: l.ano };
    const agoraNoCadastro = oFilme(l, f);
    const conferida = { ...l, conferir_titulo: 0 };
    if (antes.titulo !== agoraNoCadastro.titulo || antes.ano !== agoraNoCadastro.ano) {
      const auto = caminhosAutomaticos(comoNoCadastro(agoraNoCadastro), regra(), agora());
      const nome = antes.ano === null ? antes.titulo : `${antes.titulo} (${antes.ano})`;
      for (const k of CAMINHOS_DO_FILME) {
        if (l[`${k}_a_mao`] || !l[k] || auto[k] === l[k]) continue;
        conferida[`${k}_a_mao`] = l[k];
        conferida[`${k}_titulo_antigo`] = nome;
      }
    }
    gravarAMao(conferida);
    return conferida;
  }

  /** A primeira gravação do filme do cadastro: pelo cadastro (o preenchimento) ou pela regra primeiro (o filme que
      chegou depois); o que der diferente do automático fica à mão. */
  function gravarNovo(f, preferirRegra) {
    const r = regra();
    const p = pastasDoFilme(f, r, { preferirRegra, agora: agora() });
    const auto = caminhosAutomaticos(f, r, agora());
    const linha = { filme: String(f.__id), titulo: String(f.titulo ?? ''), ano: anoDe(f.ano_de_producao), projeto_a_mao: caminhoAMao(p.projeto, auto.projeto, f, agora()), saida_a_mao: caminhoAMao(p.saida, auto.saida, f, agora()) };
    const c = valem(linha, f, r);
    q.inserir.run(linha.filme, linha.titulo, linha.ano, c.projeto.caminho, c.saida.caminho, agora().toISOString(), linha.projeto_a_mao, linha.saida_a_mao);
    return c;
  }

  /** A migração do #518, uma vez: o caminho gravado igual ao automático passa a ser o automático; o diferente fica à
      mão (a pasta de ninguém muda sem querer). @returns as contagens, por caminho e por filme (null quando já foi) */
  function migrar() {
    if (q.feito.get(MIGRADO)) return null;
    const r = regra();
    const conta = { filmes: 0, automaticos: 0, comAMao: 0, projeto: { automatico: 0, aMao: 0 }, saida: { automatico: 0, aMao: 0 } };
    emTransacao(db, () => {
      for (const l of q.todas.all(-1)) {
        const f = comoNoCadastro(oFilme(l, null));
        const auto = caminhosAutomaticos(f, r, agora());
        const projeto = caminhoAMao(l.projeto, auto.projeto, f, agora());
        const saida = caminhoAMao(l.saida, auto.saida, f, agora());
        gravarAMao({ ...l, projeto_a_mao: projeto, saida_a_mao: saida });
        conta.filmes++;
        conta.projeto[projeto ? 'aMao' : 'automatico']++;
        conta.saida[saida ? 'aMao' : 'automatico']++;
        if (projeto || saida) conta.comAMao++;
        else conta.automaticos++;
      }
      q.marcar.run(MIGRADO, agora().toISOString());
    });
    console.log(`[filmes] #518: dos ${conta.filmes} filmes, ${conta.automaticos} seguem a regra e ${conta.comAMao} ficaram com caminho à mão (projeto: ${conta.projeto.aMao} à mão; output: ${conta.saida.aMao} à mão)`);
    return conta;
  }
  const migracao = migrar();

  const api = {
    regra,
    /** As contagens da migração do #518 nesta partida (null quando ela já tinha sido feita). */
    migracao,
    /** As linhas do cadastro dos filmes pedidos, para `das`; [] com o Teable fora (valem os gravados). */
    async lerCadastro(ids) {
      const pedidos = [...new Set((ids ?? []).filter(Boolean).map(String))];
      if (!pedidos.length) return [];
      try {
        return ((await lerFilmes(pedidos)) ?? []).filter((l) => pedidos.includes(String(l?.__id)));
      } catch (e) {
        console.warn(`[filmes] não li o cadastro para as pastas dos filmes: ${e instanceof Error ? e.message : e}`);
        return [];
      }
    },
    /** Todos os filmes gravados, com o caminho que vale pelo filme gravado: [{ filme, projeto, saida }] (o espelho
        inteiro, #315, e o autocompletar). Só calcula. @param ate quantos, no máximo (-1: sem limite) */
    todas: (ate = -1) => {
      const r = regra();
      // os tokens do dia são o mês e o ano
      const mes = agora().toLocaleDateString('sv').slice(0, 7);
      return q.todas.all(ate).map((l) => ({ filme: l.filme, ...caminhosGravados(JSON.stringify([l.titulo, l.ano, l.projeto_a_mao, l.saida_a_mao, r.projeto, r.saida, mes])) }));
    },
    /** Muda a regra: o caminho automático de todos os filmes acompanha (o à mão fica). @returns quantos mudaram */
    mudarRegra(nova, quem = null) {
      const r = lerRegraDosFilmes(nova);
      if (!r) throw new Error('A regra vai com o Projeto e o Output, em texto.');
      q.gravarRegra.run(r.projeto, r.saida, quem, agora().toISOString());
      return acompanhar(q.todas.all(-1).map((l) => ({ l })), r).mudadas.length;
    },
    /**
     * Os caminhos dos filmes que valem agora ({ id: CaminhosDoFilme }), pelo título e pelo ano de `doCadastro` (as
     * linhas do Teable, de `lerCadastro`; [] com o Teable fora: valem os gravados). Só calcula; grava só o filme ainda
     * sem linha (a primeira gravação, que vai ao espelho) e a conferência do título antigo.
     */
    das(ids, doCadastro) {
      if (!Array.isArray(doCadastro)) throw new TypeError('As pastas dos filmes saem com as linhas do cadastro (lerCadastro).');
      const lidas = new Map(doCadastro.filter((l) => l?.__id).map((l) => [String(l.__id), l]));
      const r = {};
      const gravadas = [];
      for (const id of new Set((ids ?? []).filter(Boolean).map(String))) {
        const l = q.um.get(id);
        const f = lidas.get(id);
        if (l) r[id] = valem(conferirOTitulo(l, f), f);
        else if (f) {
          r[id] = gravarNovo(f, preenchido());
          gravadas.push({ filme: id, projeto: r[id].projeto.caminho, saida: r[id].saida.caminho });
        }
      }
      avisar(gravadas);
      return r;
    },
    /** O filme mudado pela ficha (#216), com a linha do cadastro já mudada: o título e o ano novos valem no
        automático na hora, e a linha acompanha. @returns os caminhos (null sem o filme) */
    refazer(id, f) {
      const filme = String(id);
      if (!f) return null;
      const l = q.um.get(filme);
      if (!l) return api.das([filme], [f])[filme] ?? null;
      return acompanhar([{ l: conferirOTitulo(l, f), f }]).caminhos.get(filme);
    },
    /**
     * O caminho à mão da ficha (#518): `{ projeto?, saida? }`, cada um por si, cru (com os tokens); o vazio (e o que dá
     * o automático) volta ao automático. Mexer no caminho tira a marca do título antigo. `f` é a linha do cadastro
     * (null com o Teable fora). @returns { caminhos, antes, depois } (o à mão cru de antes e de agora, '' no
     * automático, só dos caminhos pedidos), ou null sem o filme
     */
    mudarAMao(id, novo, f = null) {
      const filme = String(id);
      if (!q.um.get(filme) && f) api.das([filme], [f]);
      const gravada = q.um.get(filme);
      if (!gravada) return null;
      const l = conferirOTitulo(gravada, f);
      const doFilme = comoNoCadastro(oFilme(l, f));
      const auto = caminhosAutomaticos(doFilme, regra(), agora());
      const antes = {};
      const depois = {};
      const nova = { ...l };
      for (const k of CAMINHOS_DO_FILME) {
        if (typeof novo?.[k] !== 'string') continue;
        antes[k] = l[`${k}_a_mao`] ?? '';
        depois[k] = caminhoAMao(novo[k], auto[k], doFilme, agora()) ?? '';
        nova[`${k}_a_mao`] = depois[k] || null;
        if (depois[k] !== antes[k]) nova[`${k}_titulo_antigo`] = null;
      }
      gravarAMao(nova);
      return { caminhos: acompanhar([{ l: nova, f }]).caminhos.get(filme), antes, depois };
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
        gravadas.push({ filme: String(l.__id), projeto: c.projeto.caminho, saida: c.saida.caminho });
      }
      q.marcar.run(PREENCHIDO, agora().toISOString());
      avisar(gravadas);
      return gravadas.length;
    },
  };
  return api;
}
