/* O cadastro do PROMeiro (#423, ADR 0013): designers, editores, redatores e atrações (com as keys de cada um) vivem no
   SQLite do PROMeiro, sem depender do Teable. O Teable, quando conectado, é um conector: recebe uma cópia de cada
   mudança, e o PROMeiro continua mandando. Na primeira subida com o Teable conectado, cada tabela vazia do PROMeiro é
   preenchida a partir da do Teable, uma vez só (a carga inicial; fica marcada no SQLite).

   Cada tabela do cadastro guarda os registros como o Teable guarda (o id e os campos pelo nome), para a mesma lógica
   valer nos dois lados (servidor/cadastros.mjs, servidor/configuracao-pessoas.mjs):
     atracoes, keysAtracoes, redatores, keysRedatores, editores, keysEditores, designers
   O registro que veio do Teable (ou que foi copiado para lá) tem o mesmo id nos dois: o link de uma key para o dono
   vale igual lá e aqui. O que nasce com o Teable fora fica só aqui (`copiado` desligado), sem cópia depois. */
import { randomBytes } from 'node:crypto';

export const TABELAS_DO_CADASTRO = ['atracoes', 'keysAtracoes', 'redatores', 'keysRedatores', 'editores', 'keysEditores', 'designers'];

/** Um id novo, no formato dos do Teable (rec + letras e números), para as rotas aceitarem igual. */
export const idNovo = () => `rec${randomBytes(12).toString('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, 14).padEnd(14, '0')}`;

/**
 * O armazém do cadastro no SQLite.
 * @param db o SQLite do PROMeiro (as tabelas `cadastro_registros` e `cadastro_cargas` são criadas aqui)
 */
export function criarArmazemDosCadastros(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS cadastro_registros (
    tabela TEXT NOT NULL,
    id TEXT NOT NULL,
    campos TEXT NOT NULL DEFAULT '{}',
    copiado INTEGER NOT NULL DEFAULT 0,
    -- quando entrou ('' quando veio da carga do Teable sem a data: não conta como novo)
    criado_em TEXT NOT NULL,
    PRIMARY KEY (tabela, id)
  )`);
  db.exec('CREATE TABLE IF NOT EXISTS cadastro_cargas (tabela TEXT PRIMARY KEY, teable TEXT NOT NULL, em TEXT NOT NULL, quantos INTEGER NOT NULL)');
  const q = {
    todos: db.prepare('SELECT id, campos, copiado, criado_em FROM cadastro_registros WHERE tabela = ? ORDER BY criado_em, id'),
    um: db.prepare('SELECT id, campos, copiado, criado_em FROM cadastro_registros WHERE tabela = ? AND id = ?'),
    quantos: db.prepare('SELECT COUNT(*) AS n FROM cadastro_registros WHERE tabela = ?'),
    criar: db.prepare('INSERT INTO cadastro_registros (tabela, id, campos, copiado, criado_em) VALUES (?, ?, ?, ?, ?)'),
    mudar: db.prepare('UPDATE cadastro_registros SET campos = ? WHERE tabela = ? AND id = ?'),
    apagar: db.prepare('DELETE FROM cadastro_registros WHERE tabela = ? AND id = ?'),
    apagarTodos: db.prepare('DELETE FROM cadastro_registros WHERE tabela = ?'),
    carga: db.prepare('SELECT tabela, teable, em, quantos FROM cadastro_cargas WHERE tabela = ?'),
    marcar: db.prepare('INSERT OR REPLACE INTO cadastro_cargas (tabela, teable, em, quantos) VALUES (?, ?, ?, ?)'),
  };
  const comoLinha = (l) => ({ id: l.id, f: JSON.parse(l.campos || '{}'), copiado: !!l.copiado, criadoEm: l.criado_em });
  const exigirTabela = (tabela) => {
    if (!TABELAS_DO_CADASTRO.includes(tabela)) throw new Error(`tabela do cadastro desconhecida: ${tabela}`);
  };

  return {
    /** Os registros da tabela, na ordem em que entraram: [{ id, f, copiado, criadoEm }]. */
    registros(tabela) {
      exigirTabela(tabela);
      return q.todos.all(tabela).map(comoLinha);
    },
    um(tabela, id) {
      const l = q.um.get(tabela, id);
      return l ? comoLinha(l) : null;
    },
    quantos: (tabela) => q.quantos.get(tabela).n,
    /** Grava um registro novo (o id é o do Teable, quando foi copiado; senão, um novo). */
    criar(tabela, fields, { id = idNovo(), copiado = false } = {}) {
      exigirTabela(tabela);
      const limpos = Object.fromEntries(Object.entries(fields ?? {}).filter(([, v]) => v !== null && v !== undefined));
      q.criar.run(tabela, id, JSON.stringify(limpos), copiado ? 1 : 0, new Date().toISOString());
      return { id, f: limpos, copiado };
    },
    /** Muda os campos dados (null tira o campo); devolve o registro novo, ou null se ele não existe. */
    mudar(tabela, id, fields) {
      const atual = this.um(tabela, id);
      if (!atual) return null;
      const f = { ...atual.f };
      for (const [k, v] of Object.entries(fields ?? {})) {
        if (v === null || v === undefined) delete f[k];
        else f[k] = v;
      }
      q.mudar.run(JSON.stringify(f), tabela, id);
      return { ...atual, f };
    },
    apagar: (tabela, id) => q.apagar.run(tabela, id).changes > 0,
    /** A carga inicial desta tabela já foi feita? { teable, em, quantos } ou null. */
    carga: (tabela) => q.carga.get(tabela) ?? null,
    /**
     * A carga inicial (uma vez): com a tabela do PROMeiro vazia, entram as linhas do Teable, com o mesmo id; com ela
     * já preenchida (o PROMeiro usado antes de ligar o Teable), nada entra, e a carga fica marcada do mesmo jeito.
     * @returns quantas entraram
     */
    carregar(tabela, linhas, teable) {
      exigirTabela(tabela);
      let entraram = 0;
      db.exec('BEGIN');
      try {
        if (!q.quantos.get(tabela).n)
          for (const l of linhas) {
            if (!l?.id) continue;
            const limpos = Object.fromEntries(Object.entries(l.fields ?? l.f ?? {}).filter(([, v]) => v !== null && v !== undefined));
            q.criar.run(tabela, String(l.id), JSON.stringify(limpos), 1, l.createdTime && Date.parse(l.createdTime) ? new Date(l.createdTime).toISOString() : '');
            entraram++;
          }
        q.marcar.run(tabela, String(teable), new Date().toISOString(), entraram);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      return entraram;
    },
    /** Troca a tabela inteira pelas linhas dadas (o que mudou no Teable por fora do cadastro, como juntar atrações). */
    trocarTudo(tabela, linhas) {
      exigirTabela(tabela);
      db.exec('BEGIN');
      try {
        const antes = new Map(q.todos.all(tabela).map((l) => [l.id, l.criado_em]));
        q.apagarTodos.run(tabela);
        for (const l of linhas) {
          if (!l?.id) continue;
          const limpos = Object.fromEntries(Object.entries(l.fields ?? l.f ?? {}).filter(([, v]) => v !== null && v !== undefined));
          q.criar.run(tabela, String(l.id), JSON.stringify(limpos), 1, antes.get(String(l.id)) ?? new Date().toISOString());
        }
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

/**
 * A cópia no Teable: o cliente da API de registros que o cadastro usa para copiar cada mudança (e ler a carga
 * inicial). Os campos que a tabela do Teable não tem ficam de fora da cópia (o PROMeiro guarda mais do que o Teable).
 * @param url o TEABLE_URL; token o TEABLE_TOKEN; buscar o fetch (o Teable de verdade ou um falso)
 */
export function criarCopiaNoTeable({ url, token, buscar = fetch }) {
  const base = String(url ?? '').replace(/\/+$/, '');
  const ligada = !!(base && token);
  async function pedir(metodo, caminho, corpo) {
    const r = await buscar(`${base}/api${caminho}`, {
      method: metodo,
      headers: { authorization: `Bearer ${token}`, ...(corpo ? { 'content-type': 'application/json' } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) {
      const msg = (await r.text().catch(() => '')).slice(0, 200);
      throw Object.assign(new Error(r.status === 403 || r.status === 401 ? 'O token do Teable não tem permissão nesta tabela.' : `O Teable respondeu ${r.status}: ${msg}`), { status: 422 });
    }
    return r.status === 204 ? {} : r.json().catch(() => ({}));
  }
  const nomes = new Map();
  /** Os nomes dos campos da tabela (lidos uma vez); null quando não deu para ler (a cópia vai com todos). */
  async function camposDa(tabela) {
    if (nomes.has(tabela)) return nomes.get(tabela);
    const lista = await pedir('GET', `/table/${encodeURIComponent(tabela)}/field`).catch(() => null);
    const conjunto = Array.isArray(lista) && lista.length ? new Set(lista.map((c) => c.name)) : null;
    if (conjunto) nomes.set(tabela, conjunto);
    return conjunto;
  }
  const soOsDaTabela = async (tabela, fields) => {
    const conhecidos = await camposDa(tabela);
    return conhecidos ? Object.fromEntries(Object.entries(fields).filter(([k]) => conhecidos.has(k))) : fields;
  };
  const POR_PAGINA = 1000;
  return {
    ligada,
    pedir,
    camposDa,
    /** Todas as linhas da tabela: [{ id, fields, createdTime }]. */
    async registros(tabela) {
      const todos = [];
      for (let pular = 0; pular < 20 * POR_PAGINA; pular += POR_PAGINA) {
        const r = await pedir('GET', `/table/${encodeURIComponent(tabela)}/record?fieldKeyType=name&take=${POR_PAGINA}&skip=${pular}`);
        const pagina = r.records ?? [];
        todos.push(...pagina);
        if (pagina.length < POR_PAGINA) break;
      }
      return todos;
    },
    async um(tabela, id) {
      return pedir('GET', `/table/${encodeURIComponent(tabela)}/record/${encodeURIComponent(id)}?fieldKeyType=name`);
    },
    /** Cria e devolve o id do Teable. */
    async criar(tabela, fields) {
      const r = await pedir('POST', `/table/${encodeURIComponent(tabela)}/record`, { fieldKeyType: 'name', typecast: true, records: [{ fields: await soOsDaTabela(tabela, fields) }] });
      const id = r.records?.[0]?.id;
      if (!id) throw Object.assign(new Error('O Teable não devolveu o registro criado.'), { status: 422 });
      return id;
    },
    async mudar(tabela, id, fields) {
      const f = await soOsDaTabela(tabela, fields);
      if (!Object.keys(f).length) return;
      await pedir('PATCH', `/table/${encodeURIComponent(tabela)}/record/${encodeURIComponent(id)}`, { fieldKeyType: 'name', typecast: true, record: { fields: f } });
    },
    apagar: (tabela, id) => pedir('DELETE', `/table/${encodeURIComponent(tabela)}/record/${encodeURIComponent(id)}`),
  };
}

/**
 * O cadastro com a cópia: lê e grava no armazém do PROMeiro e copia cada mudança para a tabela do Teable dela (quando
 * há). A cópia que falha não desfaz nada aqui: fica no log, e o registro novo fica só no PROMeiro.
 * @param armazem criarArmazemDosCadastros(db)
 * @param copia criarCopiaNoTeable(...) (ou null, sem o Teable)
 * @param doTeable { [tabela do cadastro]: id da tabela no Teable ('' sem ela) }
 */
export function criarCadastroComCopia({ armazem, copia, doTeable }) {
  const noTeable = (tabela) => (copia?.ligada ? doTeable[tabela] || '' : '');
  const avisar = (oque, tabela, e) => console.warn(`[cadastros] a cópia no Teable falhou (${oque} em ${tabela}): ${e instanceof Error ? e.message : e}`);
  /** Os campos que o Teable calcula (as fórmulas dos caminhos) voltam para o PROMeiro depois de cada cópia: tudo o
      que o Teable devolve, menos o que o PROMeiro acabou de gravar (esse continua o daqui). */
  async function trazerCalculados(tabela, id, escritos) {
    const tid = noTeable(tabela);
    if (!tid) return;
    const r = await copia.um(tid, id).catch(() => null);
    if (!r?.fields || !armazem.um(tabela, id)) return;
    const calculados = Object.fromEntries(Object.entries(r.fields).filter(([k]) => !(k in escritos)));
    if (Object.keys(calculados).length) armazem.mudar(tabela, id, calculados);
  }
  return {
    /** A carga inicial das tabelas ainda não carregadas (uma vez cada). Devolve { [tabela]: quantas entraram }. */
    async carregar(tabelas = TABELAS_DO_CADASTRO) {
      const feitas = {};
      for (const tabela of tabelas) {
        const tid = noTeable(tabela);
        if (!tid || armazem.carga(tabela)) continue;
        const linhas = await copia.registros(tid);
        feitas[tabela] = armazem.carregar(tabela, linhas, tid);
        console.log(`[cadastros] carga inicial de ${tabela} a partir do Teable: ${feitas[tabela]} registro(s)`);
      }
      return feitas;
    },
    /** Falta a carga inicial de alguma tabela que o Teable tem? */
    faltaCarga: (tabelas = TABELAS_DO_CADASTRO) => tabelas.some((t) => noTeable(t) && !armazem.carga(t)),
    registros: (tabela) => armazem.registros(tabela),
    async criar(tabela, fields) {
      const tid = noTeable(tabela);
      let id = null;
      if (tid)
        try {
          id = await copia.criar(tid, fields);
        } catch (e) {
          avisar('criar', tabela, e);
        }
      const rec = armazem.criar(tabela, fields, id ? { id, copiado: true } : {});
      if (id) await trazerCalculados(tabela, id, fields);
      return rec;
    },
    async mudar(tabela, id, fields) {
      const feito = armazem.mudar(tabela, id, fields);
      if (!feito) throw Object.assign(new Error('Este cadastro não existe mais.'), { status: 404 });
      const tid = noTeable(tabela);
      if (tid && feito.copiado) {
        try {
          await copia.mudar(tid, id, fields);
          await trazerCalculados(tabela, id, fields);
        } catch (e) {
          avisar('mudar', tabela, e);
        }
      }
      return feito;
    },
    async apagar(tabela, id) {
      const antes = armazem.um(tabela, id);
      armazem.apagar(tabela, id);
      const tid = noTeable(tabela);
      if (tid && antes?.copiado)
        try {
          await copia.apagar(tid, id);
        } catch (e) {
          avisar('apagar', tabela, e);
        }
    },
    /** Relê a tabela inteira do Teable (o que mudou lá por fora do cadastro: juntar atrações). */
    async reler(tabela) {
      const tid = noTeable(tabela);
      if (!tid) return false;
      armazem.trocarTudo(tabela, await copia.registros(tid));
      return true;
    },
  };
}

const textoDe = (v) => (Array.isArray(v) ? v.map(textoDe).filter(Boolean).join(', ') : v == null ? '' : String(typeof v === 'object' ? (v.title ?? v.name ?? '') : v)).trim();
const idsDoLink = (v) => (Array.isArray(v) ? v : v ? [v] : []).map((x) => (typeof x === 'object' ? x?.id : null)).filter(Boolean);

/**
 * O vocabulário de reconhecimento (as atrações com as keys, os redatores e os editores) tirado do cadastro do PROMeiro,
 * no formato do servidor/vocabulario.mjs: é o que vale sem o Teable (#423).
 * @param env os nomes dos campos (TEABLE_CAMPO_NOME, TEABLE_CAMPO_CATEGORIA, TEABLE_CAMPO_ATRACAO), como no cadastro
 */
export function vocabularioDoCadastro(armazem, env = {}) {
  const campoNome = env.TEABLE_CAMPO_NOME || 'atracao';
  const campoCategoria = env.TEABLE_CAMPO_CATEGORIA || 'categoria';
  const campoLink = env.TEABLE_CAMPO_ATRACAO || 'atracoes';
  const keysPor = (tabela, campo) => {
    const m = new Map();
    for (const k of armazem.registros(tabela)) for (const id of idsDoLink(k.f[campo])) (m.get(id) ?? m.set(id, []).get(id)).push(textoDe(k.f.key));
    return m;
  };
  const porNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
  const kA = keysPor('keysAtracoes', campoLink);
  const kR = keysPor('keysRedatores', 'redator');
  const programas = armazem
    .registros('atracoes')
    .map((l) => ({ nome: textoDe(l.f[campoNome]), chaves: (kA.get(l.id) ?? []).filter(Boolean), categoria: textoDe(l.f[campoCategoria]) }))
    .filter((p) => p.nome)
    .map(({ categoria, ...p }) => (categoria ? { ...p, categoria } : p))
    .sort(porNome);
  const redatores = armazem
    .registros('redatores')
    .map((l) => ({ nome: textoDe(l.f.redator), keys: (kR.get(l.id) ?? []).filter(Boolean), ativo: true }))
    .filter((r) => r.nome)
    .sort(porNome);
  const editores = [...new Set(armazem.registros('editores').map((l) => textoDe(l.f.editor)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return { programas, redatores, editores };
}
