// @vitest-environment node
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { StatementSync, type DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/* A leitura guardada das Produções (a pauta e o histórico do prazo, servidor/leitura-guardada.mjs) nunca fica velha.
   A primeira parte lê o próprio código: cada consulta que roda dentro de uma leitura guardada passa pelo EXPLAIN do
   SQLite, que diz as tabelas e as colunas que ela lê, e cada uma delas tem de subir a versão das mudanças. Quem fizer a
   leitura usar uma coluna ou tabela sem gatilho em servidor/mudancas.mjs vê o teste cair, com o nome dela. A segunda
   compara a leitura guardada com a lida de novo depois de cada caminho que muda a Produção. */

const espia = vi.hoisted(() => ({ dentro: false, noBancoInteiro: false, chaves: new Set<string>() }));
vi.mock('../servidor/leitura-guardada.mjs', async (original) => {
  type Guardada = { ligar: (v: unknown) => void; ler: (chave: string, conta: () => unknown) => unknown };
  const real = (await original()) as Record<'criarLeituraGuardada' | 'criarLeituraDoBancoInteiro', (...a: unknown[]) => Guardada>;
  // o resultado é repartido entre os pedidos: congelado, quem mexer nele falha aqui
  const congelar = (x: unknown): unknown => {
    if (x && typeof x === 'object' && !Object.isFrozen(x)) Object.values(Object.freeze(x)).forEach(congelar);
    return x;
  };
  return {
    ...real,
    criarLeituraGuardada: (...a: unknown[]) => {
      const guardada = real.criarLeituraGuardada(...a);
      return {
        ligar: guardada.ligar,
        ler: (chave: string, conta: () => unknown) => {
          espia.chaves.add(chave.split('|')[0]);
          return guardada.ler(chave, () => {
            espia.dentro = true;
            try {
              return congelar(conta());
            } finally {
              espia.dentro = false;
            }
          });
        },
      };
    },
    criarLeituraDoBancoInteiro: (...a: unknown[]) => {
      const guardada = real.criarLeituraDoBancoInteiro(...a);
      return {
        ...guardada,
        ler: (chave: string, conta: () => unknown) =>
          guardada.ler(chave, () => {
            // uma leitura guardada lê por dentro de outra
            const antes = espia.noBancoInteiro;
            espia.noBancoInteiro = true;
            try {
              return congelar(conta());
            } finally {
              espia.noBancoInteiro = antes;
            }
          }),
      };
    },
  };
});

// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { atracaoPelaClaquete, criarAtracaoDaProducao } from '../servidor/atracao-da-producao.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarVersaoDoBanco } from '../servidor/leitura-guardada.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProducoes } from '../servidor/producoes.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
import { PRACAS_DE_FABRICA, registrarPracas } from '../src/modelo/pracas';
import { registrarCodigosDeVersao } from '../src/modelo/codigosDeVersao';
import { registrarVocabulario } from '../src/modelo/vocabularios';
import { atracaoPelaEstrutura } from '../src/modelo/estruturaDaClaquete';
import { lembrarPeloTexto } from '../src/modelo/lembrar';
import { darPapel } from './fixtures/papeis';

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = { TRELLO_AVISO: '0', CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };

type Producoes = {
  naPauta: (desde: string) => { id: string; claquete: string }[];
  naPautaRepartida: (desde: string) => { id: string; claquete: string }[];
  sugerirPrazo: (o: { praca: string; artes: number | null; exibe: string }) => unknown;
  guardarPelaVersao: (v: () => number) => void;
  anotar: (eventos: unknown[], pracas?: unknown, o?: unknown) => unknown;
};

const montarAsProducoes = (db: DatabaseSync): Producoes => criarProducoes(db, { atracao: criarAtracaoDaProducao({ programas: () => [], pracas: () => PRACAS_DE_FABRICA }) });

let parar: (() => Promise<void>) | null = null;
beforeEach(() => espia.chaves.clear());
afterEach(async () => {
  vi.useRealTimers();
  await parar?.();
  parar = null;
  registrarPracas(null);
  registrarCodigosDeVersao(null);
  registrarVocabulario(null);
});

async function subir() {
  const db: DatabaseSync = abrirBanco(':memory:');
  const linha = { card_ID: card(31), claquete: 'Novela Sinfonia 20/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'HOJE | AMANHÃ', data_entrada: ha(2), __last_modified_time: ha(2) };
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: [{ id: 'recCa1', fields: linha }], exibicoes: [], designers: [{ id: 'recAna', fields: { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' } }], atracoes: [{ id: 'recAtr', fields: { atracao: 'Novela Sinfonia', key: 'NOVELA SINFONIA' } }] } });
  const itens = [{ id: 'item1', name: 'HOJE', state: 'incomplete' }, { id: 'item2', name: 'AMANHÃ', state: 'incomplete' }];
  const noTrello = { recusar: false };
  const buscar = async (u: string, init: RequestInit = {}) => {
    if (noTrello.recusar && (init.method ?? 'GET') !== 'GET') return new Response('recusado de mentira', { status: 400 });
    return Response.json(/^\/1\/cards\/[0-9a-f]{24}$/.test(new URL(u).pathname) ? { closed: false, checklists: [{ id: 'lista', name: 'ARTES PRODUZIDAS', checkItems: itens }] } : /checklists$/.test(new URL(u).pathname) ? [{ id: 'lista', name: 'ARTES PRODUZIDAS', checkItems: itens }] : {});
  };
  const app = criarApp({ db, env: ENV, teste: true, agendar: () => ({ unref() {} }), buscarNoTeable: teable, abrirPg: teable.abrirPg, trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar }) });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  await app.tabelasProntas;
  await app.releituraPronta;
  await app.pessoasProntas;
  darPapel(db as never, 'ana@empresa.com', 'produtor');
  // três entregues de SP com a exibição: sem elas não há prazo a sugerir
  const inserir = db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, artes, entrega_em, exibicao_em, criada_em, atualizada_em) VALUES (?, ?, 'SP', 'entregue', '[]', ?, ?, ?, ?)");
  for (const n of [1, 2, 3]) inserir.run(`antiga${n}`, `Antiga ${n}`, ha(10 + n), ha(8 + n).slice(0, 10), ha(20), ha(20));
  const base = `http://localhost:${(servidor.address() as AddressInfo).port}`;
  const como = (email: string) => (caminho: string, corpo?: unknown, method = 'POST') => fetch(base + caminho, { ...(corpo ? { method, body: JSON.stringify(corpo) } : {}), headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' } });
  const guardada: Producoes = montarAsProducoes(db);
  guardada.guardarPelaVersao(app.mudancas.versaoDasProducoes);
  const nova: Producoes = montarAsProducoes(db);
  const ler = (p: Producoes) => ({ pauta: p.naPauta(ha(120)), repartida: p.naPautaRepartida(`${ha(120).slice(0, 10)}T12:00:00.000Z`), prazo: p.sugerirPrazo({ praca: 'SP', artes: null, exibe: new Date(Date.now() + 20 * DIA).toISOString().slice(0, 10) }) });
  const emDia = (passo: string) => expect(ler(guardada), passo).toEqual(ler(nova));
  return { db, app, linha, noTrello, como, ana: como('ana@empresa.com'), guardada, nova, ler, emDia, novela: String(nova.naPauta('').find((p) => p.claquete.startsWith('Novela'))?.id) };
}

/* ---------- o que uma consulta lê, pelo EXPLAIN ---------- */

/** As colunas que a consulta lê, por tabela, pelos cursores do programa que o SQLite monta para ela. */
function oQueLe(db: DatabaseSync, sql: string): Map<string, Set<string>> {
  const raizes = new Map((db.prepare("SELECT type, name, tbl_name, rootpage FROM sqlite_master WHERE rootpage > 0").all() as { type: string; name: string; tbl_name: string; rootpage: number }[]).map((r) => [r.rootpage, r]));
  const cursores = new Map<number, { tabela: string; colunas: (string | null)[] }>();
  const lidas = new Map<string, Set<string>>();
  const passos = db.prepare(`EXPLAIN ${sql}`).all() as { opcode: string; p1: number; p2: number }[];
  for (const { opcode, p1, p2 } of passos) {
    if (opcode !== 'OpenRead') continue;
    const raiz = raizes.get(p2);
    if (!raiz) throw new Error(`cursor numa página sem dono: ${p2}`);
    const colunas = (db.prepare(raiz.type === 'index' ? `PRAGMA index_xinfo("${raiz.name}")` : `PRAGMA table_info("${raiz.name}")`).all() as { name: string | null }[]).map((c) => c.name);
    cursores.set(p1, { tabela: raiz.tbl_name, colunas });
    if (!lidas.has(raiz.tbl_name)) lidas.set(raiz.tbl_name, new Set());
  }
  for (const { opcode, p1, p2 } of passos) {
    const c = cursores.get(p1);
    const coluna = opcode === 'Column' ? c?.colunas[p2] : null;
    if (c && coluna) lidas.get(c.tabela)!.add(coluna);
  }
  // a coluna que só filtra ou ordena pelo índice não aparece como leitura: conta a do índice inteiro
  for (const { opcode, p1 } of passos) if (/^(Seek|Idx|Found|NotFound|NoConflict)/.test(opcode)) for (const x of (raizesDeIndice(p1) ?? [])) lidas.get(cursores.get(p1)!.tabela)!.add(x);
  function raizesDeIndice(cursor: number) {
    const abre = passos.find((x) => x.opcode === 'OpenRead' && x.p1 === cursor);
    return abre && raizes.get(abre.p2)?.type === 'index' ? cursores.get(cursor)!.colunas.filter((x): x is string => !!x) : null;
  }
  return lidas;
}

/** Uma linha qualquer na tabela, só com o que ela exige: o que importa é o gatilho. */
function porUmaLinha(db: DatabaseSync, tabela: string) {
  const colunas = db.prepare(`PRAGMA table_info("${tabela}")`).all() as { name: string; type: string; notnull: number; dflt_value: unknown; pk: number }[];
  const postas = colunas.filter((c) => c.pk || (c.notnull && c.dflt_value === null));
  const valor = (c: { type: string }): SQLInputValue => (/INT|REAL|NUM/i.test(c.type) ? 1 : 'linha-de-teste');
  db.prepare(`INSERT INTO "${tabela}" (${postas.map((c) => `"${c.name}"`).join(', ')}) VALUES (${postas.map(() => '?').join(', ')})`).run(...postas.map(valor));
}

/** O que a consulta lê e pode mudar sem subir a versão: "tabela" (a linha que entra ou sai) ou "tabela.coluna". */
function semGatilho(db: DatabaseSync, versao: () => number, sql: string): string[] {
  const falta: string[] = [];
  const conferir = (nome: string, mudar: () => void) => {
    const antes = versao();
    mudar();
    if (versao() === antes) falta.push(nome);
  };
  db.exec('PRAGMA foreign_keys = OFF; PRAGMA ignore_check_constraints = ON');
  for (const [tabela, colunas] of oQueLe(db, sql)) {
    db.exec('BEGIN');
    try {
      conferir(`${tabela} (a linha que entra)`, () => porUmaLinha(db, tabela));
      const id = Number((db.prepare(`SELECT max(rowid) AS id FROM "${tabela}"`).get() as { id: number }).id);
      // a chave é o nome da linha: nenhum código a troca, a linha só entra e sai
      const chaves = new Set((db.prepare(`PRAGMA table_info("${tabela}")`).all() as { name: string; pk: number }[]).filter((c) => c.pk).map((c) => c.name));
      for (const c of colunas) if (!chaves.has(c)) conferir(`${tabela}.${c}`, () => db.prepare(`UPDATE "${tabela}" SET "${c}" = COALESCE("${c}", '') || '7' WHERE rowid = ?`).run(id));
      conferir(`${tabela} (a linha que sai)`, () => db.prepare(`DELETE FROM "${tabela}" WHERE rowid = ?`).run(id));
    } finally {
      db.exec('ROLLBACK');
    }
  }
  db.exec('PRAGMA foreign_keys = ON; PRAGMA ignore_check_constraints = OFF');
  return falta;
}

describe('a leitura guardada das Produções e os gatilhos das mudanças', () => {
  it('toda coluna e toda tabela que ela lê sobe a versão quando muda', async () => {
    const { db, app, nova, ler } = await subir();
    const lidas = new Set<string>();
    // o banco dá as consultas que rodam de dentro da leitura guardada
    const prepare = db.prepare.bind(db);
    db.prepare = (sql: string) => {
      const st = prepare(sql);
      for (const m of ['get', 'all', 'iterate'] as const) {
        const f = st[m].bind(st) as (...a: SQLInputValue[]) => unknown;
        (st as unknown as Record<string, unknown>)[m] = (...a: SQLInputValue[]) => (espia.dentro && lidas.add(sql), f(...a));
      }
      return st;
    };
    espia.chaves.clear();
    ler(montarAsProducoes(db));
    expect(nova.naPauta('').length).toBeGreaterThan(0);
    db.prepare = prepare;
    // nenhuma leitura guardada do código ficou sem rodar aqui
    const noCodigo = [...readFileSync('servidor/producoes.mjs', 'utf8').matchAll(/guardada\.ler\(\s*`(\w+)/g)].map((m) => m[1]);
    expect(noCodigo.length).toBeGreaterThan(0);
    expect([...espia.chaves].sort()).toEqual([...new Set(noCodigo)].sort());
    // a `naPautaRepartida` lê pela `naPauta`: a consulta das duas é uma só
    expect(lidas.size).toBeGreaterThanOrEqual(noCodigo.filter((c) => c !== 'naPautaRepartida').length);
    for (const sql of lidas) expect(semGatilho(db, app.mudancas.versao, sql), `sem gatilho em servidor/mudancas.mjs, a leitura guardada mostraria o dado velho:\n${sql}`).toEqual([]);
  });

  it('a do banco inteiro (os caminhos dos cards e dos filmes): o que ela lê sobe a versão do banco, e ninguém mexe no resultado', async () => {
    const { db, ana, novela } = await subir();
    const lidas = new Set<string>();
    const all = StatementSync.prototype.all;
    const espiao = vi.spyOn(StatementSync.prototype, 'all').mockImplementation(function (this: StatementSync, ...a: Parameters<typeof all>) {
      if (espia.noBancoInteiro) lidas.add(this.sourceSQL);
      return all.apply(this, a);
    });
    try {
      // a segunda volta usa o resultado guardado, congelado
      for (const caminho of ['/api/cadastros', `/api/producoes/aberta?producao=${novela}`, '/api/cadastros', `/api/producoes/aberta?producao=${novela}`]) expect((await ana(caminho)).status, caminho).toBe(200);
    } finally {
      espiao.mockRestore();
    }
    expect([...lidas].some((sql) => sql.includes('FROM producoes'))).toBe(true);
    expect([...lidas].some((sql) => sql.includes('FROM filmes_pastas'))).toBe(true);
    for (const sql of lidas) expect(semGatilho(db, criarVersaoDoBanco(db), sql), sql).toEqual([]);
  });

  it('a conferência acusa a coluna de fora dos gatilhos, a tabela nova e o que só filtra ou ordena', async () => {
    const { db, app } = await subir();
    const falta = (sql: string) => semGatilho(db, app.mudancas.versao, sql);
    expect(falta('SELECT p.claquete FROM producoes p')).toEqual([]);
    expect(falta('SELECT p.claquete, r.atualizado_em FROM producoes p JOIN roteiros r ON r.id = p.roteiro_id')).toEqual(['roteiros.atualizado_em']);
    expect(falta('SELECT id FROM producoes ORDER BY atualizada_em')).toEqual(['producoes.atualizada_em']);
    db.exec('CREATE TABLE tabela_nova (producao TEXT PRIMARY KEY, cor TEXT NOT NULL); CREATE INDEX da_cor ON tabela_nova (cor)');
    expect(falta("SELECT p.id FROM producoes p WHERE EXISTS (SELECT 1 FROM tabela_nova t WHERE t.cor = 'azul' AND t.producao = p.id)")).toEqual(expect.arrayContaining(['tabela_nova (a linha que entra)', 'tabela_nova.cor', 'tabela_nova (a linha que sai)']));
  });
});

describe('a leitura guardada depois de cada caminho que muda a Produção', () => {
  it('pela tela: a etapa, o prazo, a atração, os designers, as artes e o desfazer; o Trello que recusa não muda nada', async () => {
    const { db, emDia, ana, novela, noTrello, nova } = await subir();
    emDia('antes');
    const passo = async (o: string, corpo: Record<string, unknown>, status = 200) => {
      const r = await ana(`/api/producoes/${o}`, { producao: novela, ...corpo });
      expect(r.status, `${o} ${JSON.stringify(corpo)} ${await r.clone().text()}`).toBe(status);
      emDia(`${o} ${JSON.stringify(corpo)}`);
    };
    await passo('arte', { arte: 'HOJE', acao: 'marcar' });
    await passo('arte', { arte: 'AMANHÃ', acao: 'apagar' });
    await passo('arte', { arte: 'AMANHÃ', acao: 'voltar' });
    await passo('designer', { designer: 'Ana Souza', entra: false });
    await passo('designer', { designer: 'Ana Souza', entra: true });
    await passo('atracao', { atracao: 'Novela Sinfonia' });
    await passo('prazo', { prazo: '2026-12-04T18:00:00.000Z' });
    await passo('etapa', { etapa: 'entregue' });
    await passo('desfazer', {});
    noTrello.recusar = true;
    const antes = nova.naPauta('');
    await ana('/api/producoes/etapa', { producao: novela, etapa: 'entregue' });
    emDia('o Trello recusou');
    expect(nova.naPauta('')).toEqual(antes);
    noTrello.recusar = false;
    db.prepare("UPDATE producoes SET apagada = 'agora' WHERE id = ?").run(novela);
    emDia('apagada');
    db.prepare('UPDATE producoes SET apagada = NULL WHERE id = ?').run(novela);
    emDia('de volta');
  });

  it('pelo aviso do Trello e pela releitura do Teable', async () => {
    const { app, emDia, nova, guardada, linha } = await subir();
    emDia('antes');
    nova.anotar([{ tipo: 'criada', cardId: card(90), claquete: 'Festa da Vila 3/12 SP', antes: null, depois: 'entrada', quem: null, quando: ha(1), acao: 'acao1' }], PRACAS_DE_FABRICA, { criar: true });
    emDia('o card novo');
    expect(guardada.naPauta('').some((p) => p.claquete.startsWith('Festa da Vila'))).toBe(true);
    nova.anotar([{ tipo: 'etapa', cardId: card(90), claquete: 'Festa da Vila 3/12 SP', antes: 'entrada', depois: 'produzindo', quem: null, quando: ha(0), acao: 'acao2' }], PRACAS_DE_FABRICA);
    emDia('o card andou');
    Object.assign(linha, { claquete: 'Novela Sinfonia 21/12 SP', artes: 'HOJE | AMANHÃ | DOMINGO', __last_modified_time: new Date().toISOString() });
    await app.relerAProducao();
    emDia('a releitura');
    expect(guardada.naPauta('').some((p) => p.claquete.includes('21/12'))).toBe(true);
  });

  it('pelo Roteiro ligado e pelo envio: a ficha, a cópia mais nova do card e o envio que sai', async () => {
    const { db, emDia, novela } = await subir();
    const roteiro = db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, n_artes, escrito_de, criado_em, atualizado_em) VALUES (?, 'ana@empresa.com', 'Ana', ?, '{}', 0, ?, 'x', 'x')");
    roteiro.run('r1', '{"programa":"Novela Sinfonia","letra":"B","versao":2}', null);
    db.prepare("UPDATE producoes SET roteiro_id = 'r1' WHERE id = ?").run(novela);
    emDia('o roteiro ligado');
    db.prepare('UPDATE roteiros SET meta = \'{"programa":"Outra","letra":"C","versao":1}\' WHERE id = \'r1\'').run();
    emDia('a ficha mudou');
    roteiro.run('r2', '{}', 'escrito-1');
    db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, em) VALUES ('r2', 'enviado', ?, '2026-12-01')").run(card(31));
    emDia('a cópia enviada');
    db.prepare("DELETE FROM envios WHERE roteiro_id = 'r2'").run();
    emDia('o envio saiu');
  });

  it('a transação que falha no meio: lida dentro dela, nada do que foi desfeito fica', async () => {
    const { db, emDia, ler, guardada, novela } = await subir();
    emDia('antes');
    db.exec('BEGIN');
    db.prepare("UPDATE producoes SET claquete = 'Desfeita 1/1' WHERE id = ?").run(novela);
    expect(ler(guardada).pauta.some((p) => p.claquete === 'Desfeita 1/1')).toBe(true);
    db.exec('ROLLBACK');
    // a mudança seguinte ganha o mesmo número que a desfeita tinha
    db.prepare("UPDATE producoes SET claquete = 'Outra 2/1' WHERE id = ?").run(novela);
    emDia('a seguinte');
    db.exec("BEGIN; UPDATE producoes SET claquete = 'Desfeita 3/1'; ROLLBACK");
    emDia('desfeita');
  });

  it('a virada do dia: o ano da claquete sem ano muda com ela', async () => {
    const { db, nova, guardada } = await subir();
    vi.useFakeTimers({ toFake: ['Date'] });
    // o dia que faz 183 dias na virada troca de ano, e com ele a versão que a arte com o dia da semana diz
    const inserir = db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, artes, entrega_em, criada_em, atualizada_em) VALUES (?, 'Arraial 25/6 RJ', 'RJ', 'entregue', '[\"SEXTA\",\"QUINTA\"]', '2026-12-20T15:00:00.000Z', 'x', 'x')");
    for (const id of ['v1', 'v2', 'v3']) inserir.run(id);
    const ler = (p: Producoes) => ({ pauta: p.naPauta(''), repartida: p.naPautaRepartida(''), prazo: p.sugerirPrazo({ praca: 'RJ', artes: null, exibe: '2027-12-01' }) });
    const vistas = new Set<string>();
    // 24/12 em São Paulo e no servidor (UTC); 25/12 só no servidor; 25/12 nos dois
    for (const t of ['2026-12-24T23:30:00Z', '2026-12-25T00:30:00Z', '2026-12-25T03:30:00Z']) {
      vi.setSystemTime(new Date(t));
      expect(ler(guardada), t).toEqual(ler(nova));
      vistas.add(JSON.stringify(ler(nova)));
    }
    // sem mudança de verdade na virada, o teste não provaria nada
    expect(vistas.size).toBe(2);
  });

  /* Nos três seguintes, o esperado vai escrito: a leitura nova passa pelo mesmo código, e o erro sairia igual nela. */
  it('o corte é no instante pedido, não no dia dele: a que entrou às 9h fica fora de quem pede desde as 10h', async () => {
    const { db, guardada } = await subir();
    db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, artes, entrada_em, criada_em, atualizada_em) VALUES ('das9', 'Festa 3/12 RJ', 'RJ', 'entrada', '[]', '2026-11-30T09:00:00.000Z', 'x', 'x')").run();
    const vem = (desde: string) => guardada.naPauta(desde).some((p) => p.id === 'das9');
    expect(vem('2026-11-30T10:00:00.000Z')).toBe(false);
    expect(vem('2026-11-30T08:00:00.000Z')).toBe(true);
    expect(vem('2026-11-30T10:00:00.000Z')).toBe(false);
  });

  it('a entrega que passa dos 180 dias no meio do dia sai do prazo sugerido', async () => {
    const { db, guardada } = await subir();
    vi.useFakeTimers({ toFake: ['Date'] });
    const inserir = db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, artes, entrega_em, exibicao_em, criada_em, atualizada_em) VALUES (?, 'Festa RJ', 'RJ', 'entregue', '[]', ?, ?, 'x', 'x')");
    // três entregues 10 dias antes de ir ao ar, que fazem 180 dias às 16h (UTC) de 24/12, e três entregues 2 dias antes
    for (const n of [1, 2, 3]) {
      inserir.run(`velha${n}`, '2026-06-27T16:00:00.000Z', '2026-07-07');
      inserir.run(`nova${n}`, '2026-12-01T16:00:00.000Z', '2026-12-03');
    }
    const prazo = () => guardada.sugerirPrazo({ praca: 'RJ', artes: null, exibe: '2027-03-19' });
    vi.setSystemTime(new Date('2026-12-24T15:00:00Z'));
    expect(prazo()).toBe('2027-03-09T21:00:00.000Z');
    vi.setSystemTime(new Date('2026-12-24T17:00:00Z'));
    expect(prazo()).toBe('2027-03-17T21:00:00.000Z');
  });

  it('o ano da claquete no histórico do prazo vira com o dia de São Paulo, e não com o do servidor (UTC)', async () => {
    const { db, guardada } = await subir();
    const fuso = process.env.TZ;
    process.env.TZ = 'UTC';
    try {
      vi.useFakeTimers({ toFake: ['Date'] });
      // sem a entrada nem a criação, o ano de 25/6 sai do relógio: 2026 até 24/12, 2027 a partir de 25/12. A entrega adiante no tempo é
      // o único dado em que a troca do ano mexe na folga (de não contar para 15 dias)
      const inserir = db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, artes, entrega_em, criada_em, atualizada_em) VALUES (?, 'Arraial 25/6 RJ', 'RJ', 'entregue', '[]', '2027-06-10T15:00:00.000Z', 'x', 'x')");
      for (const id of ['v1', 'v2', 'v3']) inserir.run(id);
      db.exec("DELETE FROM producoes WHERE id LIKE 'antiga%'");
      const prazo = () => guardada.sugerirPrazo({ praca: 'RJ', artes: null, exibe: '2027-12-01' });
      vi.setSystemTime(new Date('2026-12-24T23:30:00Z'));
      expect(prazo()).toBeNull();
      vi.setSystemTime(new Date('2026-12-25T00:30:00Z'));
      expect(prazo()).toBeNull();
      vi.setSystemTime(new Date('2026-12-25T03:30:00Z'));
      expect(prazo()).toBe('2027-11-16T21:00:00.000Z');
    } finally {
      if (fuso === undefined) delete process.env.TZ;
      else process.env.TZ = fuso;
    }
  });

  it('a hora que passa: a virada do dia, a entrega que sai da janela do prazo e a entrada que sai dos 120 dias', async () => {
    const { db, emDia, guardada, novela } = await subir();
    const agora = Date.now();
    vi.useFakeTimers({ toFake: ['Date'] });
    // a arte "HOJE" muda de versão com o dia; a sem entrada nem criação tira o ano da claquete do relógio
    db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, artes, entrega_em, criada_em, atualizada_em) VALUES ('semEntrada', 'Festa 24/6 SP', 'SP', 'entregue', '[]', ?, 'x', 'x')").run(new Date(agora).toISOString());
    // de 3 em 3 horas pela virada do dia de São Paulo e do servidor, e depois aos saltos até tudo sair das janelas
    const instantes = [...Array.from({ length: 17 }, (_, i) => agora + i * 3 * 3_600_000), ...[30, 100, 117, 118, 119, 160, 170, 181, 190, 400].map((d) => agora + d * DIA)];
    for (const t of instantes) {
      vi.setSystemTime(t);
      emDia(new Date(t).toISOString());
    }
    expect(guardada.naPauta(ha(120)).some((p) => p.id === novela)).toBe(false);
  });

  it('as praças, os códigos de versão e as atrações mudados na Configuração', async () => {
    const { emDia } = await subir();
    emDia('antes');
    registrarPracas([{ ...PRACAS_DE_FABRICA[0], nome: 'Praça Nova' }]);
    emDia('as praças');
    registrarCodigosDeVersao([{ codigo: 'H', significado: 'hoje' }]);
    emDia('os códigos');
    registrarVocabulario({ programas: [{ nome: 'Novela Sinfonia 20/12', chaves: ['NOVELA'], categoria: '' }], redatores: [], editores: [], pauta: [] } as never);
    emDia('as atrações');
  });

  it('nada de uma pessoa aparece para outra, com papel e praça diferentes, em qualquer ordem', async () => {
    const { db, como, novela } = await subir();
    darPapel(db as never, 'edu@empresa.com', 'editor');
    db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, artes, entrada_em, criada_em, atualizada_em) VALUES ('doRio', 'Jogo do Rio 22/12 RJ', 'RJ', 'entrada', '[]', ?, 'x', 'x')").run(ha(1));
    const caminhos = ['/api/producoes/por-praca', '/api/inicio', '/api/pauta/para-escalar', `/api/producoes/aberta?producao=${novela}`, '/api/andamento', '/api/roteiros'];
    const pessoas = ['chefe@empresa.com', 'edu@empresa.com', 'ana@empresa.com'];
    // a primeira vez cria a pessoa; o que vale é o que vem depois
    for (const p of pessoas) for (const c of caminhos) await (await como(p)(c)).text();
    const esquecer = () => db.prepare("UPDATE producoes SET marcador = CASE marcador WHEN 'x' THEN 'y' ELSE 'x' END WHERE id = 'antiga1'").run();
    const ler = async (ordem: string[], cadaUma = () => {}) => {
      esquecer();
      const r: Record<string, string> = {};
      for (const p of ordem) {
        cadaUma();
        for (const c of caminhos) r[`${p} ${c}`] = await (await como(p)(c)).text();
      }
      return r;
    };
    // cada uma sozinha, com a leitura guardada recomeçada, é o que ela tem de ver sempre
    const sozinhas = await ler(pessoas, esquecer);
    const ida = await ler(pessoas);
    expect(ida).toEqual(sozinhas);
    expect(await ler([...pessoas].reverse())).toEqual(sozinhas);
    expect(ida['chefe@empresa.com /api/inicio']).not.toBe(ida['edu@empresa.com /api/inicio']);
  });
});

describe('a memória das contas pelo texto', () => {
  it('a atração da claquete segue as atrações, as praças e os códigos de versão mudados na Configuração', () => {
    const claquetes = ['Novela (AH) 3/12', 'Novela (ZQ) 3/12', '(ZQ) Novela 3/12', 'Novela ZQ 3/12 (Rio)', 'Rio Novela 3/12', 'Vila Nova Novela 3/12'];
    const atracoes = [{ nome: 'Novela das Nove', chaves: ['NOVELA'] }, { nome: 'Novela ZQ', chaves: ['NOVELA ZQ', 'ZQ'] }];
    const conferir = (lista: typeof atracoes) => expect(claquetes.map((c) => atracaoPelaClaquete(c, lista))).toEqual(claquetes.map((c) => atracaoPelaEstrutura(c, lista as never).naCabeca[0] ?? ''));
    conferir(atracoes);
    registrarCodigosDeVersao([{ codigo: 'ZQ', significado: 'hoje' }]);
    conferir(atracoes);
    registrarPracas([{ ...PRACAS_DE_FABRICA[0], nome: 'Vila Nova' }]);
    conferir(atracoes);
    conferir([{ nome: 'Outra', chaves: ['NOVELA'] }]);
  });

  it('tem teto: esquece tudo quando enche, não guarda o texto maior que ele, e o resultado é sempre o da conta', () => {
    let contas = 0;
    const lembrar = lembrarPeloTexto((t) => (contas++, t.toUpperCase()), 1000);
    expect([lembrar('a'), lembrar('a')]).toEqual(['A', 'A']);
    expect(contas).toBe(1);
    const grande = 'x'.repeat(2000);
    lembrar(grande);
    lembrar(grande);
    expect(contas).toBe(3);
    lembrar('a');
    expect(contas).toBe(3);
    for (let i = 0; i < 20; i++) lembrar(`texto ${i}`);
    expect(lembrar('a')).toBe('A');
    expect(contas).toBe(24);
  });
});

describe('publicar a pauta não faz reler as Produções', () => {
  it('a lista repartida é a mesma depois de publicar, e outra depois de uma Produção mudar', async () => {
    const db = abrirBanco(':memory:');
    const app = criarApp({ db, env: {} });
    await app.tabelasProntas;
    await app.releituraPronta;
    await app.pessoasProntas;
    const desde = `${ha(120).slice(0, 10)}T12:00:00.000Z`;
    const producoes: Producoes = montarAsProducoes(db);
    producoes.guardarPelaVersao(app.mudancas.versaoDasProducoes);
    const antes = producoes.naPautaRepartida(desde);
    db.prepare("INSERT INTO escala_publicacoes (id, dia, em, pendencias, posicoes) VALUES ('x', '2026-12-26', 'x', 0, '[]')").run();
    expect(producoes.naPautaRepartida(desde)).toBe(antes);
    db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, entrada_em, criada_em, atualizada_em) VALUES ('p-nova', 'Festa Azul 26/12', 'SP', 'entrada', ?, ?, ?)").run(ha(1), ha(1), ha(1));
    expect(producoes.naPautaRepartida(desde).map((p: { id: string }) => p.id)).toEqual(['p-nova']);
    await app.fechar();
  });
});
