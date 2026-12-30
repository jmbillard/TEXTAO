/* O cadastro do PROMeiro (#423, ADR 0013): designers, editores, redatores e atrações (com as keys de cada um) vivem no
   SQLite do PROMeiro, sem depender do Teable. O Teable, quando conectado, é um conector: recebe uma cópia de cada
   mudança, e o PROMeiro continua mandando. Na primeira subida com o Teable conectado, cada tabela vazia do PROMeiro é
   preenchida a partir da do Teable, uma vez só (a carga inicial; fica marcada no SQLite); a tabela já preenchida junta
   com a de lá pelo nome (#432).

   Cada tabela do cadastro guarda os registros como o Teable guarda (o id e os campos pelo nome), para a mesma lógica
   valer nos dois lados (servidor/cadastros.mjs, servidor/configuracao-pessoas.mjs):
     atracoes, keysAtracoes, redatores, keysRedatores, editores, keysEditores, designers
   O registro que veio do Teable (ou que foi copiado para lá na hora) tem o mesmo id nos dois. O que nasce com o Teable
   fora fica aqui com um id próprio e vai para a fila de reenvio (#432): quando o Teable volta, é copiado, e o id de lá
   fica guardado ao lado (`no_teable`); os vínculos das keys vão com os ids de lá. */
import { randomBytes } from 'node:crypto';
import { tudoOuNada } from './tudo-ou-nada.mjs';

export const TABELAS_DO_CADASTRO = ['atracoes', 'keysAtracoes', 'redatores', 'keysRedatores', 'editores', 'keysEditores', 'designers'];

/** Um id novo, no formato dos do Teable (rec + letras e números), para as rotas aceitarem igual. */
export const idNovo = () => `rec${randomBytes(12).toString('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, 14).padEnd(14, '0')}`;

/** O campo do nome de cada tabela (as keys, pelo texto da key): é por ele que a carga inicial junta (#432). */
export const NOMES_DO_CADASTRO = Object.freeze({ atracoes: 'atracao', keysAtracoes: 'key', redatores: 'redator', keysRedatores: 'key', editores: 'editor', keysEditores: 'key', designers: 'designer' });
/** O campo que liga cada key ao dono dela. */
export const DONOS_DAS_KEYS = Object.freeze({ keysAtracoes: 'atracoes', keysRedatores: 'redator', keysEditores: 'editor' });
/** Quantas tentativas sem sucesso fazem a cópia ficar presa (a Configuração avisa): o reenvio roda de tempos em tempos
    (REENVIO_A_CADA no app), então são uns minutos com o Teable fora. */
export const TENTATIVAS_ATE_PRESA = 3;

/** Como a tela chama cada item da fila. */
const ITENS_DO_CADASTRO = Object.freeze({ atracoes: 'a atração', keysAtracoes: 'a key', redatores: 'o redator', keysRedatores: 'a key', editores: 'o editor', keysEditores: 'a key', designers: 'o designer' });
const DE_QUEM_E_A_KEY = Object.freeze({ keysAtracoes: ['atracoes', 'da atração'], keysRedatores: ['redatores', 'do redator'], keysEditores: ['editores', 'do editor'] });

const limposDe = (fields) => Object.fromEntries(Object.entries(fields ?? {}).filter(([, v]) => v !== null && v !== undefined));
/** O nome como se compara para juntar: sem acento, maiúsculas, espaço simples. */
const comparavel = (v) =>
  textoDe(v)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
const ehVinculo = (v) => Array.isArray(v) && v.length > 0 && v.every((x) => x && typeof x === 'object' && typeof x.id === 'string');
/** Um vínculo (lista de { id }) com os ids trocados por `trocar` (o que não é vínculo fica como está). */
const comOsIds = (v, trocar) => (ehVinculo(v) ? v.map((x) => ({ id: trocar(x.id) })) : v);

/**
 * O armazém do cadastro no SQLite.
 * @param db o SQLite do PROMeiro (as tabelas `cadastro_registros`, `cadastro_cargas` e `cadastro_fila` são criadas aqui)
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
  // #432: o id do registro no Teable ('' enquanto não foi copiado). É o mesmo id daqui, a não ser no que foi copiado
  // depois (a fila de reenvio) ou juntado pelo nome na carga inicial
  if (!db.prepare('PRAGMA table_info(cadastro_registros)').all().some((c) => c.name === 'no_teable')) {
    db.exec("ALTER TABLE cadastro_registros ADD COLUMN no_teable TEXT NOT NULL DEFAULT ''");
    db.exec('UPDATE cadastro_registros SET no_teable = id WHERE copiado = 1');
  }
  db.exec('CREATE TABLE IF NOT EXISTS cadastro_cargas (tabela TEXT PRIMARY KEY, teable TEXT NOT NULL, em TEXT NOT NULL, quantos INTEGER NOT NULL)');
  // #432: a fila de reenvio da cópia: o que não chegou ao Teable, na ordem em que aconteceu
  db.exec(`CREATE TABLE IF NOT EXISTS cadastro_fila (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    tabela TEXT NOT NULL,
    id TEXT NOT NULL,
    op TEXT NOT NULL,
    no_teable TEXT NOT NULL DEFAULT '',
    campos TEXT NOT NULL DEFAULT '{}',
    tentativas INTEGER NOT NULL DEFAULT 0,
    erro TEXT NOT NULL DEFAULT '',
    em TEXT NOT NULL,
    recusado INTEGER NOT NULL DEFAULT 0
  )`);
  // o Teable respondeu e recusou este item (o `erro` diz o motivo): os outros da fila seguem sem ele
  if (!db.prepare('PRAGMA table_info(cadastro_fila)').all().some((c) => c.name === 'recusado')) db.exec('ALTER TABLE cadastro_fila ADD COLUMN recusado INTEGER NOT NULL DEFAULT 0');
  // #648: o "criar" que foi ao Teable e ficou sem resposta pode ter gravado lá: antes de repetir, a fila procura. Os que já
  // tinham falhado quando a coluna nasceu contam como sem resposta
  if (!db.prepare('PRAGMA table_info(cadastro_fila)').all().some((c) => c.name === 'talvez_gravou')) {
    db.exec('ALTER TABLE cadastro_fila ADD COLUMN talvez_gravou INTEGER NOT NULL DEFAULT 0');
    db.exec("UPDATE cadastro_fila SET talvez_gravou = 1 WHERE op = 'criar' AND tentativas > 0 AND recusado = 0");
  }
  // quando alguém mudou o cadastro por último ('' sem mudança desde que a coluna existe)
  if (!db.prepare('PRAGMA table_info(cadastro_registros)').all().some((c) => c.name === 'mudado_em')) db.exec("ALTER TABLE cadastro_registros ADD COLUMN mudado_em TEXT NOT NULL DEFAULT ''");
  // #432: a varredura dos cadastros que nunca chegaram ao Teable (os de antes da fila), feita uma vez por tabela
  db.exec('CREATE TABLE IF NOT EXISTS cadastro_varreduras (tabela TEXT PRIMARY KEY, em TEXT NOT NULL, quantos INTEGER NOT NULL)');
  const q = {
    varredura: db.prepare('SELECT 1 FROM cadastro_varreduras WHERE tabela = ?'),
    marcarVarredura: db.prepare('INSERT OR REPLACE INTO cadastro_varreduras (tabela, em, quantos) VALUES (?, ?, ?)'),
    todos: db.prepare('SELECT id, campos, no_teable, criado_em, mudado_em FROM cadastro_registros WHERE tabela = ? ORDER BY criado_em, id'),
    um: db.prepare('SELECT id, campos, no_teable, criado_em, mudado_em FROM cadastro_registros WHERE tabela = ? AND id = ?'),
    quantos: db.prepare('SELECT COUNT(*) AS n FROM cadastro_registros WHERE tabela = ?'),
    criar: db.prepare('INSERT INTO cadastro_registros (tabela, id, campos, copiado, criado_em, no_teable) VALUES (?, ?, ?, ?, ?, ?)'),
    mudar: db.prepare('UPDATE cadastro_registros SET campos = ? WHERE tabela = ? AND id = ?'),
    mexeram: db.prepare('UPDATE cadastro_registros SET mudado_em = ? WHERE tabela = ? AND id = ?'),
    ligar: db.prepare('UPDATE cadastro_registros SET no_teable = ?, copiado = 1 WHERE tabela = ? AND id = ?'),
    apagar: db.prepare('DELETE FROM cadastro_registros WHERE tabela = ? AND id = ?'),
    apagarTodos: db.prepare('DELETE FROM cadastro_registros WHERE tabela = ?'),
    noTeable: db.prepare("SELECT no_teable FROM cadastro_registros WHERE id = ? AND no_teable <> '' LIMIT 1"),
    semCopia: db.prepare("SELECT 1 FROM cadastro_registros WHERE id = ? AND no_teable = '' LIMIT 1"),
    local: db.prepare('SELECT id FROM cadastro_registros WHERE no_teable = ? LIMIT 1'),
    carga: db.prepare('SELECT tabela, teable, em, quantos FROM cadastro_cargas WHERE tabela = ?'),
    marcar: db.prepare('INSERT OR REPLACE INTO cadastro_cargas (tabela, teable, em, quantos) VALUES (?, ?, ?, ?)'),
    fila: db.prepare('SELECT seq, tabela, id, op, no_teable, campos, tentativas, erro, em, recusado, talvez_gravou FROM cadastro_fila ORDER BY seq'),
    enfileirar: db.prepare('INSERT INTO cadastro_fila (tabela, id, op, no_teable, campos, tentativas, erro, em, recusado, talvez_gravou) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    talvezGravou: db.prepare('UPDATE cadastro_fila SET talvez_gravou = ?, campos = ? WHERE seq = ?'),
    tirar: db.prepare('DELETE FROM cadastro_fila WHERE seq = ?'),
    tirarDe: db.prepare('DELETE FROM cadastro_fila WHERE tabela = ? AND id = ?'),
    // as tentativas contam as falhas seguidas do mesmo tipo (o Teable fora ou a recusa)
    falhou: db.prepare('UPDATE cadastro_fila SET tentativas = CASE WHEN recusado = ?1 THEN tentativas + 1 ELSE 1 END, recusado = ?1, erro = ?2 WHERE seq = ?3'),
  };
  const comoLinha = (l) => ({ id: l.id, f: JSON.parse(l.campos || '{}'), copiado: !!l.no_teable, noTeable: l.no_teable || '', criadoEm: l.criado_em, mudadoEm: l.mudado_em || l.criado_em });
  const exigirTabela = (tabela) => {
    if (!TABELAS_DO_CADASTRO.includes(tabela)) throw new Error(`tabela do cadastro desconhecida: ${tabela}`);
  };
  const quandoDe = (l) => (l.createdTime && Date.parse(l.createdTime) ? new Date(l.createdTime).toISOString() : '');
  // uma vez por vez: o reenvio da fila (duas instâncias do cadastro não mandam o mesmo registro duas vezes)
  let vez = Promise.resolve();

  return {
    /** Os registros com o "criar" a caminho do Teable: id → o que fazer lá com o que foi apagado aqui nesse meio (null
        enquanto ninguém o apaga). */
    criando: new Map(),
    /** Os registros da tabela, na ordem em que entraram: [{ id, f, copiado, noTeable, criadoEm, mudadoEm }]. */
    registros(tabela) {
      exigirTabela(tabela);
      return q.todos.all(tabela).map(comoLinha);
    },
    um(tabela, id) {
      const l = q.um.get(tabela, id);
      return l ? comoLinha(l) : null;
    },
    quantos: (tabela) => q.quantos.get(tabela).n,
    /** Grava um registro novo (o id é o do Teable, quando foi copiado na hora; senão, um novo). */
    criar(tabela, fields, { id = idNovo(), copiado = false, noTeable = copiado ? id : '' } = {}) {
      exigirTabela(tabela);
      const limpos = limposDe(fields);
      q.criar.run(tabela, id, JSON.stringify(limpos), noTeable ? 1 : 0, new Date().toISOString(), noTeable);
      return { id, f: limpos, copiado: !!noTeable, noTeable };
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
    /** Alguém mudou o cadastro agora (o que o PROMeiro acerta sozinho não conta). */
    mexeram: (tabela, id) => q.mexeram.run(new Date().toISOString(), tabela, id),
    /** O que `fazer` grava no SQLite entra inteiro ou não entra. */
    tudoOuNada: (fazer) => tudoOuNada(db, fazer),
    apagar: (tabela, id) => q.apagar.run(tabela, id).changes > 0,
    /** Guarda o id que o registro ganhou no Teable. */
    ligar: (tabela, id, noTeable) => q.ligar.run(String(noTeable), tabela, id),
    /** O id no Teable de um registro daqui ('' se ele não foi copiado). */
    idNoTeable: (id) => q.noTeable.get(id)?.no_teable ?? '',
    /** O registro existe aqui e ainda não chegou ao Teable? */
    semCopia: (id) => !!q.semCopia.get(id),
    /** O id daqui do registro que tem este id no Teable (null se nenhum). */
    idLocal: (noTeable) => q.local.get(noTeable)?.id ?? null,
    /** A carga inicial desta tabela já foi feita? { teable, em, quantos } ou null. */
    carga: (tabela) => q.carga.get(tabela) ?? null,
    /**
     * A carga inicial (uma vez). Com a tabela do PROMeiro vazia, entram as linhas do Teable, com o mesmo id. Com ela já
     * preenchida (o PROMeiro usado antes de ligar o Teable, #432), junta pelo nome (`chaveDe`): o registro daqui com o
     * mesmo nome fica ligado ao de lá (os campos daqui mandam; os que só lá tem entram), a linha de lá sem par entra, e
     * o que só o PROMeiro tem fica para ser copiado. Sem `chaveDe`, nada entra. `traduzir` troca os vínculos de lá
     * pelos ids daqui. A carga fica marcada do mesmo jeito.
     * @returns { entraram, juntadas: [{ id, campos }], soAqui: [id] }
     */
    carregar(tabela, linhas, teable, { chaveDe = null, traduzir = (f) => f } = {}) {
      exigirTabela(tabela);
      let entraram = 0;
      const juntadas = [];
      let soAqui = [];
      db.exec('BEGIN');
      try {
        const vazia = !q.quantos.get(tabela).n;
        const locais = vazia ? [] : q.todos.all(tabela).map(comoLinha);
        const porChave = new Map();
        if (chaveDe)
          for (const l of locais) {
            const k = !l.noTeable && chaveDe(l.f);
            if (k && !porChave.has(k)) porChave.set(k, l);
          }
        const jaLigados = new Set(locais.map((l) => l.noTeable).filter(Boolean));
        const idsDaqui = new Set(locais.map((l) => l.id));
        for (const l of linhas) {
          if (!l?.id) continue;
          const tid = String(l.id);
          const f = traduzir(limposDe(l.fields ?? l.f));
          if (!vazia) {
            if (!chaveDe || jaLigados.has(tid)) continue;
            const k = chaveDe(f);
            const par = k ? porChave.get(k) : null;
            if (par) {
              porChave.delete(k);
              q.mudar.run(JSON.stringify({ ...f, ...par.f }), tabela, par.id);
              q.ligar.run(tid, tabela, par.id);
              juntadas.push({ id: par.id, campos: par.f });
              continue;
            }
            if (idsDaqui.has(tid)) continue;
          }
          q.criar.run(tabela, tid, JSON.stringify(f), 1, quandoDe(l), tid);
          entraram++;
        }
        if (!vazia && chaveDe) soAqui = locais.filter((l) => !l.noTeable && !juntadas.some((j) => j.id === l.id)).map((l) => l.id);
        q.marcar.run(tabela, String(teable), new Date().toISOString(), entraram + juntadas.length);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      return { entraram, juntadas, soAqui };
    },
    /* ---------- a fila de reenvio (#432) ---------- */
    /** O que espera ir ao Teable, na ordem (só destas tabelas, quando dadas). */
    fila(tabelas = null) {
      const todas = q.fila.all().map((l) => ({ seq: l.seq, tabela: l.tabela, id: l.id, op: l.op, noTeable: l.no_teable, campos: JSON.parse(l.campos || '{}'), tentativas: l.tentativas, erro: l.erro, em: l.em, recusado: !!l.recusado, talvezGravou: !!l.talvez_gravou }));
      return tabelas ? todas.filter((e) => tabelas.includes(e.tabela)) : todas;
    },
    /** Põe na fila: criar (o registro inteiro, na hora do envio), mudar (os campos dados) ou apagar. */
    enfileirar({ tabela, id, op, noTeable = '', campos = {}, tentativas = 0, erro = '', recusado = false, talvezGravou = false }) {
      exigirTabela(tabela);
      q.enfileirar.run(tabela, id, op, noTeable, JSON.stringify(campos ?? {}), tentativas, erro, new Date().toISOString(), recusado ? 1 : 0, talvezGravou ? 1 : 0);
    },
    tirarDaFila: (seq) => q.tirar.run(seq),
    /** Marca o "criar" que pode ter gravado no Teable sem o PROMeiro saber (#648), com os campos que foram; null desmarca. */
    marcarTalvezGravou: (seq, campos) => q.talvezGravou.run(campos ? 1 : 0, JSON.stringify(campos ?? {}), seq),
    /** A varredura desta tabela já foi feita? */
    varrida: (tabela) => !!q.varredura.get(tabela),
    marcarVarredura: (tabela, quantos) => q.marcarVarredura.run(tabela, new Date().toISOString(), quantos),
    /** Tira da fila tudo de um registro (o que nunca chegou lá e foi apagado aqui). */
    tirarDaFilaDe: (tabela, id) => q.tirarDe.run(tabela, id),
    falhouNaFila: (seq, erro, recusado = false) => q.falhou.run(recusado ? 1 : 0, String(erro ?? '').slice(0, 300), seq),
    /** Roda `fazer` depois do que já está rodando (o reenvio é um por vez). */
    naVez(fazer) {
      const p = vez.then(fazer, fazer);
      vez = p.catch(() => {});
      return p;
    },
  };
}

/** A mensagem do corpo de erro do Teable ({ message }); o corpo inteiro quando ele não é esse JSON. */
function mensagemDoTeable(corpo) {
  try {
    const { message } = JSON.parse(corpo);
    return typeof message === 'string' && message ? message : corpo;
  } catch {
    return corpo;
  }
}

/** O Teable respondeu e recusou o dado (400 ou 422). O resto (a rede, o tempo esgotado, 401, 403, 429, 5xx) é o Teable
    fora ou sem deixar, e vale para a fila inteira. */
const ehRecusa = (e) => e?.http === 400 || e?.http === 422;
/** O "criar" que falhou assim pode ter gravado no Teable (#648): não veio resposta, ela não trouxe o registro, ou veio 408 ou 5xx. */
const talvezTenhaGravado = (e) => !e?.http || e.http === 408 || e.http >= 500;

/**
 * A cópia no Teable: o cliente da API de registros que o cadastro usa para copiar cada mudança (e ler a carga
 * inicial). Os campos que a tabela do Teable não tem, e os que lá são calculados (as fórmulas), ficam de fora da cópia
 * (o PROMeiro guarda mais do que o Teable).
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
      const msg = mensagemDoTeable(await r.text().catch(() => '')).slice(0, 200);
      throw Object.assign(new Error(r.status === 403 || r.status === 401 ? 'O token do Teable não tem permissão nesta tabela.' : `O Teable respondeu ${r.status}: ${msg}`), { status: 422, http: r.status });
    }
    return r.status === 204 ? {} : r.json().catch(() => ({}));
  }
  const nomes = new Map();
  /** Os nomes dos campos que se gravam na tabela (lidos uma vez; as fórmulas ficam de fora); null quando não deu
      para ler (a cópia vai com todos). */
  async function camposDa(tabela) {
    if (nomes.has(tabela)) return nomes.get(tabela);
    const lista = await pedir('GET', `/table/${encodeURIComponent(tabela)}/field`).catch(() => null);
    const conjunto = Array.isArray(lista) && lista.length ? new Set(lista.filter((c) => !c.isComputed && c.type !== 'formula').map((c) => c.name)) : null;
    if (conjunto) nomes.set(tabela, conjunto);
    return conjunto;
  }
  const soOsDaTabela = async (tabela, fields) => {
    const conhecidos = await camposDa(tabela);
    return conhecidos ? Object.fromEntries(Object.entries(fields).filter(([k]) => conhecidos.has(k))) : fields;
  };
  /** O registro que já não existe lá (404) conta como feito: não há o que mudar nem apagar. */
  const semOQueNaoExiste = (e) => {
    if (e?.http !== 404) throw e;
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
      const r = await pedir('POST', `/table/${encodeURIComponent(tabela)}/record`, { fieldKeyType: 'name', typecast: true, records: [{ fields: await soOsDaTabela(tabela, limposDe(fields)) }] });
      const id = r.records?.[0]?.id;
      if (!id) throw Object.assign(new Error('O Teable não devolveu o registro criado.'), { status: 422 });
      return id;
    },
    async mudar(tabela, id, fields) {
      const f = await soOsDaTabela(tabela, fields);
      if (!Object.keys(f).length) return;
      await pedir('PATCH', `/table/${encodeURIComponent(tabela)}/record/${encodeURIComponent(id)}`, { fieldKeyType: 'name', typecast: true, record: { fields: f } }).catch(semOQueNaoExiste);
    },
    apagar: (tabela, id) => pedir('DELETE', `/table/${encodeURIComponent(tabela)}/record/${encodeURIComponent(id)}`).catch(semOQueNaoExiste),
  };
}

/**
 * O cadastro com a cópia: lê e grava no armazém do PROMeiro e copia cada mudança para a tabela do Teable dela (quando
 * há). A cópia que falha não desfaz nada aqui: vai para a fila de reenvio (#432), que tenta de novo, na ordem, até o
 * Teable voltar (`reenviar`, de tempos em tempos no app); a que não sai depois de algumas tentativas fica presa, e a
 * Configuração avisa (`estadoDaFila`). O item que o Teable recusa (`ehRecusa`) fica na fila com o motivo e é tentado de
 * novo a cada ciclo; os outros seguem, menos os que dependem dele (o mesmo registro, ou um vínculo com ele). O "criar"
 * que pode ter gravado sem a resposta chegar procura o registro lá antes de repetir (#648).
 * @param armazem criarArmazemDosCadastros(db)
 * @param copia criarCopiaNoTeable(...) (ou null, sem o Teable)
 * @param doTeable { [tabela do cadastro]: id da tabela no Teable ('' sem ela) }
 * @param trazer (tabela, campo, valor) => o valor que o Teable devolveu vale aqui
 * @param calcular (tabela, mudados, registro inteiro, id) => campos calculados pelo PROMeiro ({} sem nenhum): as pastas
 *   das atrações (#432)
 * @param nomes os campos do nome de cada tabela, quando não são os de NOMES_DO_CADASTRO; donos, os das keys
 */
export function criarCadastroComCopia({ armazem, copia, doTeable, calcular = null, trazer = () => true, nomes = {}, donos = {} }) {
  const noTeable = (tabela) => (copia?.ligada ? doTeable[tabela] || '' : '');
  const minhas = () => TABELAS_DO_CADASTRO.filter((t) => noTeable(t));
  const pendentes = () => armazem.fila(minhas());
  const msg = (e) => (e instanceof Error ? e.message : String(e));
  const avisar = (oque, tabela, e) => console.warn(`[cadastros] a cópia no Teable falhou (${oque} em ${tabela}): ${msg(e)}`);
  const campoDoNome = { ...NOMES_DO_CADASTRO, ...nomes };
  const campoDoDono = { ...DONOS_DAS_KEYS, ...donos };
  /** Os campos como vão ao Teable: os vínculos com os ids de lá. */
  const paraOTeable = (f) => Object.fromEntries(Object.entries(f ?? {}).map(([k, v]) => [k, comOsIds(v, (id) => armazem.idNoTeable(id) || id)]));
  /** Os campos de lá com os vínculos nos ids daqui (a carga inicial). */
  const daqui = (f) => Object.fromEntries(Object.entries(f ?? {}).map(([k, v]) => [k, comOsIds(v, (id) => armazem.idLocal(id) ?? id)]));
  /** Pelo que a carga inicial junta: o nome (a key, com o dono). */
  const chaveDe = (tabela) => (f) => {
    const nome = comparavel(f[campoDoNome[tabela]]);
    if (!nome) return '';
    const dono = campoDoDono[tabela];
    return dono ? `${nome}|${idsDoLink(f[dono]).sort().join(',')}` : nome;
  };

  /** Os campos que o Teable calcula voltam para o PROMeiro depois de cada cópia: tudo o que o Teable devolve, menos o
      que o PROMeiro acabou de gravar e o que ainda espera na fila (esses continuam os daqui). */
  async function trazerCalculados(tabela, id, escritos) {
    const tid = noTeable(tabela);
    const rec = armazem.um(tabela, id);
    if (!tid || !rec?.noTeable) return;
    const r = await copia.um(tid, rec.noTeable).catch(() => null);
    if (!r?.fields) return;
    const daFila = new Set(pendentes().flatMap((e) => (e.tabela === tabela && e.id === id ? Object.keys(e.campos) : [])));
    const calculados = daqui(Object.fromEntries(Object.entries(r.fields).filter(([k, v]) => !(k in escritos) && !daFila.has(k) && trazer(tabela, k, v))));
    if (Object.keys(calculados).length) armazem.mudar(tabela, id, calculados);
  }

  /** Os campos com que um item da fila vai: o registro inteiro no "criar"; no "mudar", os dele. A
      mudança que o Teable recusou leva o valor mais novo que a fila tem: é a correção feita no PROMeiro que a solta. As
      outras vão com o valor delas, na ordem (trocar o nome de dois cadastros passa por um nome provisório). */
  function camposDoEnvio(e, lista) {
    if (e.op === 'criar') return armazem.um(e.tabela, e.id)?.f ?? {};
    if (!e.recusado) return e.campos;
    const campos = { ...e.campos };
    for (const x of lista) {
      if (x.seq <= e.seq || x.op !== 'mudar' || x.tabela !== e.tabela || x.id !== e.id) continue;
      for (const k of Object.keys(campos)) if (k in x.campos) campos[k] = x.campos[k];
    }
    return campos;
  }
  /** Os registros daqui a que estes campos se ligam e que ainda não chegaram ao Teable. */
  const vinculosSemCopia = (campos) =>
    Object.values(campos)
      .filter(ehVinculo)
      .flatMap((v) => v.map((x) => x.id))
      .filter((id) => armazem.semCopia(id));

  /** Os itens que uma recusa segura: os recusados e, atrás, os que dependem deles. */
  function seguradosPelaRecusa(lista) {
    const ids = new Set();
    return lista.filter((e) => {
      const segurado = e.recusado || ids.has(e.id) || vinculosSemCopia(camposDoEnvio(e, lista)).some((id) => ids.has(id));
      if (segurado) ids.add(e.id);
      return segurado;
    });
  }

  /** O id do registro que um "criar" sem resposta deixou no Teable, achado pelo nome (a key, com o dono), como a carga
      inicial junta (#648); null sem nenhum. Vale o nome que foi no pedido, mesmo que aqui já seja outro. Não contam os
      que já são de outro registro daqui, nem os que a fila ainda vai mudar ou apagar por outro. Com mais de um, lança: o
      item fica na fila até alguém deixar um só. */
  async function acharLa(tid, { tabela, id }, enviados) {
    // a comparação é com os ids de lá: o vínculo que vem do Teable pode não ser uma lista
    const chave = chaveDe(tabela)(paraOTeable(enviados));
    if (!chave) return null;
    const deOutros = new Set(pendentes().filter((x) => x.id !== id).map((x) => x.noTeable));
    const achados = (await copia.registros(tid)).filter((l) => chaveDe(tabela)(l.fields ?? {}) === chave && !deOutros.has(l.id) && !armazem.idLocal(l.id));
    if (achados.length > 1) throw Object.assign(new Error(`a tabela da cópia tem ${achados.length} registros iguais a este. Deixe só um lá, e a cópia vai em alguns minutos`), { http: 422 });
    return achados[0]?.id ?? null;
  }

  /** O pedido de criar de um item da fila, marcado antes de ir (#648): a marca só sai quando o Teable diz que não gravou. */
  async function pedirParaCriar(tid, { seq }, campos) {
    armazem.marcarTalvezGravou(seq, campos);
    try {
      return await copia.criar(tid, paraOTeable(campos));
    } catch (e) {
      if (!talvezTenhaGravado(e)) armazem.marcarTalvezGravou(seq, null);
      throw e;
    }
  }

  /** Cria no Teable um registro daqui, ou liga ao que um "criar" sem resposta deixou lá. O que mudou aqui enquanto o
      "criar" estava a caminho entra na fila: os campos que ficaram diferentes (no achado, todos: o PROMeiro manda) ou, no
      que foi apagado, a saída de lá. */
  async function criarLa(tid, e, campos) {
    const { tabela, id } = e;
    armazem.criando.set(id, null);
    try {
      // os que já tinham falhado antes da marca existir não têm os campos do pedido
      const enviados = Object.keys(e.campos).length ? e.campos : campos;
      const achado = e.talvezGravou ? await acharLa(tid, e, enviados) : null;
      const la = achado ?? (await pedirParaCriar(tid, e, campos));
      const agora = armazem.um(tabela, id)?.f;
      if (!agora) return void armazem.enfileirar({ tabela, id, op: 'apagar', ...armazem.criando.get(id), noTeable: la });
      armazem.ligar(tabela, id, la);
      const mudados = Object.keys({ ...enviados, ...campos, ...agora }).filter((k) => achado || JSON.stringify(campos[k]) !== JSON.stringify(agora[k]));
      if (mudados.length) armazem.enfileirar({ tabela, id, op: 'mudar', noTeable: la, campos: Object.fromEntries(mudados.map((k) => [k, agora[k] ?? null])) });
    } finally {
      armazem.criando.delete(id);
    }
    await trazerCalculados(tabela, id, campos);
  }

  /** Manda ao Teable um item da fila, com os campos dados. */
  async function enviar(e, campos) {
    const tid = noTeable(e.tabela);
    const [solto] = vinculosSemCopia(campos);
    if (solto) throw Object.assign(new Error('O cadastro a que este se liga ainda não está no Teable nem na fila.'), { http: 422 });
    if (e.op === 'criar') {
      const rec = armazem.um(e.tabela, e.id);
      if (!rec || rec.noTeable) return;
      return criarLa(tid, e, campos);
    }
    const no = e.noTeable || armazem.um(e.tabela, e.id)?.noTeable;
    if (!no) return;
    if (e.op === 'apagar') return void (await copia.apagar(tid, no));
    await copia.mudar(tid, no, paraOTeable(campos));
    if (armazem.um(e.tabela, e.id)) await trazerCalculados(e.tabela, e.id, campos);
  }

  const nomeDe = (tabela, rec) => textoDe(rec?.f[campoDoNome[tabela]]);
  /** O item da fila como a tela o chama: "a key SHOW, da atração Show Inventado". */
  function descrever(e) {
    const rec = armazem.um(e.tabela, e.id);
    if (!rec) return `${ITENS_DO_CADASTRO[e.tabela]} que saiu do PROMeiro`;
    const [tabelaDoDono, deQuem] = DE_QUEM_E_A_KEY[e.tabela] ?? [];
    const dono = tabelaDoDono && nomeDe(tabelaDoDono, armazem.um(tabelaDoDono, idsDoLink(rec.f[campoDoDono[e.tabela]])[0] ?? ''));
    return `${ITENS_DO_CADASTRO[e.tabela]} ${nomeDe(e.tabela, rec)}${dono ? `, ${deQuem} ${dono}` : ''}`;
  }
  const motivoDe = (e) => (/unique value/i.test(msg(e)) ? `já existe no Teable outro registro com o mesmo valor (${msg(e)})` : msg(e));

  /**
   * O estado da fila destas tabelas. `presa`, `desde` e `erro` são dos que esperam o Teable; os que ele recusou vêm em
   * `recusados`, com o item e o motivo; o que tem mais de um registro igual lá (#648) vem com `conferir`.
   * @returns { pendentes, presa, desde, erro, recusados: [{ item, motivo, desde, conferir? }], esperandoRecusados }
   */
  function estadoDaFila() {
    const lista = pendentes();
    const segurados = seguradosPelaRecusa(lista);
    const esperando = lista.filter((e) => !segurados.includes(e));
    const falhou = esperando.find((e) => e.tentativas);
    const recusados = segurados.filter((e) => e.recusado).map((e) => ({ item: descrever(e), motivo: e.erro, desde: e.em, ...(e.talvezGravou ? { conferir: true } : {}) }));
    return {
      pendentes: lista.length,
      presa: esperando.some((e) => e.tentativas >= TENTATIVAS_ATE_PRESA),
      desde: esperando[0]?.em ?? null,
      erro: falhou?.erro ?? '',
      recusados,
      esperandoRecusados: segurados.length - recusados.length,
    };
  }

  /**
   * Tenta mandar a fila, na ordem. O item recusado fica com o motivo, e os que dependem dele esperam; os outros seguem.
   * Com o Teable fora, para no primeiro que falha, que ganha uma tentativa.
   * @param tentar (item) => false para deixar o item (e os que dependem dele) para o próximo ciclo
   */
  const reenviar = (tentar = () => true) =>
    armazem.naVez(async () => {
      const lista = pendentes();
      const parados = new Set();
      for (const e of lista) {
        const campos = camposDoEnvio(e, lista);
        const esperaOutro = parados.has(e.id) || vinculosSemCopia(campos).some((id) => lista.some((x) => x.op === 'criar' && x.id === id));
        if (esperaOutro || !tentar(e)) {
          parados.add(e.id);
          continue;
        }
        try {
          await enviar(e, campos);
          armazem.tirarDaFila(e.seq);
        } catch (erro) {
          const recusado = ehRecusa(erro);
          armazem.falhouNaFila(e.seq, recusado ? motivoDe(erro) : msg(erro), recusado);
          // a recusa que se repete a cada ciclo vai uma vez só ao registro do servidor
          if (!recusado || !e.recusado) avisar(`reenviar ${e.op}`, e.tabela, erro);
          if (!recusado) break;
          parados.add(e.id);
        }
      }
      return estadoDaFila();
    });

  /** Nada na fila espera o Teable (só há recusados e o que depende deles): o que chega agora pode ir na hora. */
  function filaLivre() {
    const lista = pendentes();
    return seguradosPelaRecusa(lista).length === lista.length;
  }

  /** Põe na fila e, se ela está livre, já tenta (o que entra atrás de outro espera a vez dele). Os recusados ficam para o
      próximo ciclo, menos os do mesmo registro: esta mudança pode ser a correção deles. */
  async function copiar(item) {
    const livre = filaLivre();
    armazem.enfileirar(item);
    if (livre) await reenviar((e) => !e.recusado || e.id === item.id);
  }

  return {
    /** A carga inicial das tabelas ainda não carregadas (uma vez cada). Devolve { [tabela]: quantas entraram }. */
    async carregar(tabelas = TABELAS_DO_CADASTRO) {
      const feitas = {};
      for (const tabela of tabelas) {
        const tid = noTeable(tabela);
        if (!tid || armazem.carga(tabela)) continue;
        const linhas = await copia.registros(tid);
        const r = armazem.carregar(tabela, linhas, tid, { chaveDe: chaveDe(tabela), traduzir: daqui });
        // #432: o que só o PROMeiro tinha vai para lá, e o juntado recebe os campos daqui (o PROMeiro manda)
        for (const id of r.soAqui) armazem.enfileirar({ tabela, id, op: 'criar' });
        for (const j of r.juntadas) armazem.enfileirar({ tabela, id: j.id, op: 'mudar', noTeable: armazem.um(tabela, j.id)?.noTeable ?? '', campos: j.campos });
        feitas[tabela] = r.entraram;
        console.log(`[cadastros] carga inicial de ${tabela} a partir do Teable: ${r.entraram} registro(s)${r.juntadas.length ? `, ${r.juntadas.length} juntado(s) pelo nome` : ''}${r.soAqui.length ? `, ${r.soAqui.length} só do PROMeiro (vão para lá)` : ''}`);
      }
      return feitas;
    },
    /**
     * A varredura (#432), uma vez por tabela, com o Teable conectado e a carga inicial feita: o cadastro que nasceu antes
     * da fila de reenvio e nunca chegou ao Teable (sem o id de lá e sem nada na fila) entra na fila; a varredura fica
     * marcada. Devolve { [tabela]: quantos entraram na fila }.
     */
    async varrer() {
      const feitas = {};
      for (const tabela of minhas()) {
        if (armazem.varrida(tabela) || !armazem.carga(tabela)) continue;
        const naFila = new Set(armazem.fila([tabela]).map((e) => e.id));
        const nunca = armazem.registros(tabela).filter((r) => !r.noTeable && !naFila.has(r.id));
        for (const r of nunca) armazem.enfileirar({ tabela, id: r.id, op: 'criar' });
        armazem.marcarVarredura(tabela, nunca.length);
        feitas[tabela] = nunca.length;
        if (nunca.length) console.log(`[cadastros] varredura de ${tabela}: ${nunca.length} cadastro(s) que nunca chegaram ao Teable foram para a fila`);
      }
      if (Object.values(feitas).some(Boolean)) await reenviar();
      return feitas;
    },
    /** Falta a carga inicial de alguma tabela que o Teable tem? */
    faltaCarga: (tabelas = TABELAS_DO_CADASTRO) => tabelas.some((t) => noTeable(t) && !armazem.carga(t)),
    registros: (tabela) => armazem.registros(tabela),
    um: (tabela, id) => armazem.um(tabela, id),
    async criar(tabela, fields) {
      const f = { ...fields, ...(calcular?.(tabela, fields, fields) ?? {}) };
      const tid = noTeable(tabela);
      if (!tid) return armazem.criar(tabela, f);
      // com a fila andando, o novo entra atrás (o vínculo de uma key pode depender de um registro ainda na fila)
      if (!filaLivre() || vinculosSemCopia(f).length) {
        const rec = armazem.criar(tabela, f);
        armazem.enfileirar({ tabela, id: rec.id, op: 'criar' });
        return rec;
      }
      let id = null;
      let falha = null;
      let talvezGravou = false;
      try {
        id = await copia.criar(tid, paraOTeable(f));
      } catch (e) {
        avisar('criar', tabela, e);
        falha = e;
        talvezGravou = talvezTenhaGravado(e);
      }
      const rec = armazem.criar(tabela, f, id ? { id, noTeable: id } : {});
      if (id) await trazerCalculados(tabela, id, f);
      else armazem.enfileirar({ tabela, id: rec.id, op: 'criar', tentativas: 1, erro: ehRecusa(falha) ? motivoDe(falha) : msg(falha), recusado: ehRecusa(falha), talvezGravou, campos: talvezGravou ? f : {} });
      return rec;
    },
    /** Muda os campos dados. `junto` grava na mesma transação do SQLite, antes da cópia, e devolve o que fazer (ou nada)
        depois de ela fechar. */
    async mudar(tabela, id, fields, { junto = null } = {}) {
      const { feito, campos, depois } = armazem.tudoOuNada(() => {
        let feito = armazem.mudar(tabela, id, fields);
        if (!feito) throw Object.assign(new Error('Este cadastro não existe mais.'), { status: 404 });
        let campos = fields;
        const extra = calcular?.(tabela, fields, feito.f, id) ?? {};
        armazem.mexeram(tabela, id);
        if (Object.keys(extra).length) {
          feito = armazem.mudar(tabela, id, extra);
          campos = { ...fields, ...extra };
        }
        return { feito, campos, depois: junto?.() };
      });
      depois?.();
      // o que ainda espera o "criar" na fila vai inteiro com ele; com o "criar" a caminho, a mudança vai quando ele chega
      if (noTeable(tabela) && feito.noTeable) await copiar({ tabela, id, op: 'mudar', noTeable: feito.noTeable, campos });
      return feito;
    },
    /** Tira daqui. Na cópia, apaga; com `naCopia` (os campos), só muda (o designer removido fica inativo lá, #432). */
    async apagar(tabela, id, { naCopia = null } = {}) {
      const antes = armazem.um(tabela, id);
      armazem.apagar(tabela, id);
      armazem.tirarDaFilaDe(tabela, id);
      const la = naCopia ? { op: 'mudar', campos: naCopia } : { op: 'apagar' };
      if (armazem.criando.has(id)) armazem.criando.set(id, la);
      if (noTeable(tabela) && antes?.noTeable) await copiar({ tabela, id, ...la, noTeable: antes.noTeable });
    },
    reenviar: () => reenviar(),
    estadoDaFila,
  };
}

const textoDe = (v) => (Array.isArray(v) ? v.map(textoDe).filter(Boolean).join(', ') : v == null ? '' : String(typeof v === 'object' ? (v.title ?? v.name ?? '') : v)).trim();
/** O campo "ativo" dos redatores, como o vocabulário do Teable lê (a lista ativo/inativo ou um checkbox; sem ele, ativo):
    com o Teable conectado, o reconhecimento lê o cadastro (#432), e o redator inativo de lá continua inativo. */
const ehAtivo = (v) => {
  const t = Array.isArray(v) ? textoDe(v[0]) : typeof v === 'boolean' ? (v ? 'ativo' : 'inativo') : textoDe(v);
  return !/^(inativ|false|0$|nao|não)/i.test(t);
};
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
    .map((l) => ({ nome: textoDe(l.f.redator), keys: (kR.get(l.id) ?? []).filter(Boolean), ativo: ehAtivo(l.f.ativo) }))
    .filter((r) => r.nome)
    .sort(porNome);
  const editores = [...new Set(armazem.registros('editores').map((l) => textoDe(l.f.editor)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return { programas, redatores, editores };
}
