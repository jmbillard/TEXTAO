// @vitest-environment node
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { esvaziarYdocsParados, estadoDoBackup, fazerBackup, limparHistoricos, tamanhosDoBanco } from '../servidor/manutencao-do-banco.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarPauta } from '../servidor/pauta.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarVocabulario } from '../servidor/vocabulario.mjs';
// @ts-expect-error módulo JS sem tipos
import { comTabelas } from '../servidor/tabelas-do-teable.mjs';

/* O banco enxuto (#205): cada limpeza (o que sai e o que fica), a medição, a pauta guardada uma vez só e o backup de
   7 dias com a cópia fora da máquina. Tudo com dados inventados. */

const CHEFE = 'chefe@empresa.com';
const ANA = 'ana@empresa.com';
const AGORA = new Date('2026-11-28T12:00:00.000Z');
const diasAtras = (n: number) => new Date(AGORA.getTime() - n * 86_400_000).toISOString();

type Banco = { prepare: (s: string) => { run: (...a: unknown[]) => unknown; get: (...a: unknown[]) => Record<string, unknown> | undefined; all: (...a: unknown[]) => Record<string, unknown>[] }; exec: (s: string) => void; close: () => void };

let fechar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await fechar?.();
  fechar = null;
});

/** Um banco com todas as tabelas (o app as cria), e o app. */
async function comApp(env: Record<string, string> = {}, opcoes: Record<string, unknown> = {}) {
  const db = abrirBanco(':memory:') as Banco;
  const app = criarApp({ db, env: { CADASTRO_ADMINS: CHEFE, ...env }, relogio: () => AGORA, ...opcoes });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  fechar = async () => {
    await new Promise<void>((ok) => servidor.close(() => ok()));
    await app.fechar();
  };
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
    fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  return { db, app, como, chefe: como(CHEFE), ana: como(ANA) };
}

const ROTEIRO = { meta: { titulo: 'Festa na Praça', claquete: 'FESTA 28 11' }, doc: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'A GRANDE FESTA' }] }] } };
function roteiro(db: Banco, id: string, { atualizado = diasAtras(40), escrito = null as string | null, enviado = true, ydoc = true } = {}) {
  db.prepare('INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, criado_em, atualizado_em, escrito) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?)').run(id, ANA, 'Ana', JSON.stringify(ROTEIRO.meta), JSON.stringify(ROTEIRO.doc), diasAtras(60), atualizado, escrito);
  if (ydoc) {
    const d = new Y.Doc();
    d.getMap('meta').set('titulo', 'Festa na Praça');
    db.prepare('UPDATE roteiros SET ydoc = ? WHERE id = ?').run(Y.encodeStateAsUpdate(d), id);
  }
  if (enviado) db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, url, em) VALUES (?, 'enviado', 'card1', 'https://trello.com/c/X', ?)").run(id, diasAtras(39));
}
const temYdoc = (db: Banco, id: string) => !!db.prepare('SELECT ydoc IS NOT NULL AS tem FROM roteiros WHERE id = ?').get(id)?.tem;

describe('os históricos sem leitura', () => {
  it('o aviso de comentário visto há mais de 30 dias sai; o visto há pouco e o não visto ficam', async () => {
    const { db, app } = await comApp();
    roteiro(db, 'r1', { escrito: 'sendo-escrito', enviado: false });
    db.prepare("INSERT INTO comentarios (id, roteiro_id, autor_email, autor_nome, texto, criado_em) VALUES ('c1', 'r1', ?, 'Ana', 'oi', ?)").run(ANA, diasAtras(50));
    const avisar = db.prepare("INSERT INTO avisos_de_comentario (email, comentario_id, roteiro_id, motivo, criado_em, visto_em) VALUES (?, 'c1', 'r1', 'mencao', ?, ?)");
    avisar.run('velho@empresa.com', diasAtras(50), diasAtras(31));
    avisar.run('recente@empresa.com', diasAtras(50), diasAtras(29));
    avisar.run('nao-viu@empresa.com', diasAtras(50), null);
    expect(app.limpar(AGORA).avisosDeComentario).toBe(1);
    expect(db.prepare('SELECT email FROM avisos_de_comentario ORDER BY email').all().map((l) => l.email)).toEqual(['nao-viu@empresa.com', 'recente@empresa.com']);
  });

  it('o aviso do Padeiro aberto há mais de 45 dias sai; o mais novo fica', async () => {
    const { db } = await comApp();
    const aviso = db.prepare("INSERT INTO avisos_do_padeiro (padeiro_id, aviso, producao_id, aberto_em, recebido_em) VALUES ('p1', ?, 'prod1', ?, ?)");
    aviso.run('velho', diasAtras(46), diasAtras(46));
    aviso.run('novo', diasAtras(44), diasAtras(44));
    expect(limparHistoricos(db, AGORA).avisosDoPadeiro).toBe(1);
    expect(db.prepare('SELECT aviso FROM avisos_do_padeiro').all().map((l) => l.aviso)).toEqual(['novo']);
  });

  it('o cartão do Teams com mais de 30 dias sai, menos o último mandado de cada dia; os recentes ficam', async () => {
    const { db } = await comApp();
    const envio = db.prepare("INSERT INTO teams_envios (id, chave, dia, tipo, estado, em, pauta) VALUES (?, ?, ?, 'pauta', ?, ?, '{}')");
    envio.run('a1', 'a1', '2026-10-01', 'enviado', '2026-10-01T10:00:00.000Z');
    envio.run('a2', 'a2', '2026-10-01', 'enviado', '2026-10-01T15:00:00.000Z'); // o último mandado do dia
    envio.run('a3', 'a3', '2026-10-01', 'falhou', '2026-10-01T18:00:00.000Z');
    envio.run('b1', 'b1', '2026-10-02', 'falhou', '2026-10-02T10:00:00.000Z'); // o dia sem nenhum mandado
    envio.run('c1', 'c1', '2026-11-20', 'enviado', '2026-11-20T10:00:00.000Z');
    envio.run('c2', 'c2', '2026-11-20', 'enviado', '2026-11-20T11:00:00.000Z');
    expect(limparHistoricos(db, AGORA).cartoesDoTeams).toBe(3);
    expect(db.prepare('SELECT id FROM teams_envios ORDER BY id').all().map((l) => l.id)).toEqual(['a2', 'c1', 'c2']);
  });

  it('a cópia da pauta por chave, que não é mais gravada, sai; o resto da cópia do Teable fica', async () => {
    const { db } = await comApp();
    const copia = db.prepare('INSERT OR REPLACE INTO teable_copia (chave, dados, em) VALUES (?, ?, ?)');
    for (const chave of ['pauta-pg', 'pauta-pg-linhas', 'vocabulario', 'fora-do-ar']) copia.run(chave, '{}', diasAtras(1));
    expect(limparHistoricos(db, AGORA).copias).toBe(1);
    // (a última verificação das Pessoas, que o PROMeiro grava na subida desde o #423, também fica)
    expect(db.prepare('SELECT chave FROM teable_copia ORDER BY chave').all().map((l) => l.chave)).toEqual(['fora-do-ar', 'pauta-pg-linhas', 'pessoas-do-quadro', 'vocabulario']);
  });

  it('os roteiros, as versões e os originais ficam, por mais velhos que sejam', async () => {
    const { db, app } = await comApp();
    roteiro(db, 'antigo', { atualizado: diasAtras(900) });
    db.prepare("INSERT INTO versoes (roteiro_id, n, criado_em, por_email, por_nome, motivo, meta, doc) VALUES ('antigo', 1, ?, ?, 'Ana', '', '{}', '{}')").run(diasAtras(900), ANA);
    const antes = ['roteiros', 'versoes', 'originais'].map((t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get()?.n);
    app.limpar(AGORA);
    expect(['roteiros', 'versoes', 'originais'].map((t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get()?.n)).toEqual(antes);
  });
});

describe('o ydoc dos roteiros de fora parados', () => {
  it('sai do roteiro de fora enviado e parado há mais de 30 dias; fica no recente, no não enviado, no escrito e no de sala aberta', async () => {
    const { db } = await comApp();
    roteiro(db, 'parado');
    roteiro(db, 'recente', { atualizado: diasAtras(29) });
    roteiro(db, 'nao-enviado', { enviado: false });
    roteiro(db, 'escrito', { escrito: 'enviado' });
    roteiro(db, 'aberto');
    expect(esvaziarYdocsParados(db, { agora: AGORA, ocupado: (id: string) => id === 'aberto' })).toEqual(['parado']);
    expect(['parado', 'recente', 'nao-enviado', 'escrito', 'aberto'].map((id) => temYdoc(db, id))).toEqual([false, true, true, true, true]);
    // o texto do roteiro continua o mesmo
    expect(JSON.parse(String(db.prepare("SELECT doc FROM roteiros WHERE id = 'parado'").get()?.doc))).toEqual(ROTEIRO.doc);
  });

  it('fica no que tem um texto que o roteiro ainda não tem (o escrito sem rede, entregue depois)', async () => {
    const { db } = await comApp();
    for (const [id, texto] of [['igual', 'A GRANDE FESTA'], ['a-mais', 'A GRANDE FESTA NA PRAÇA']]) {
      roteiro(db, id);
      const d = new Y.Doc();
      const p = new Y.XmlElement('paragraph');
      p.insert(0, [new Y.XmlText(texto)]);
      d.getXmlFragment('doc').insert(0, [p]);
      db.prepare('UPDATE roteiros SET ydoc = ? WHERE id = ?').run(Y.encodeStateAsUpdate(d), id);
    }
    expect(esvaziarYdocsParados(db, { agora: AGORA })).toEqual(['igual']);
  });

  it('a reabertura do roteiro esvaziado preenche a sala de novo a partir do texto (semear)', async () => {
    const { db, app, ana } = await comApp();
    roteiro(db, 'parado');
    // antes da limpeza, o documento compartilhado existe: ninguém semeia
    expect((await (await ana('/api/roteiros/parado')).json()).semear).toBeUndefined();
    expect(app.limpar(AGORA).ydocs).toBe(1);
    const aberto = await (await ana('/api/roteiros/parado', { headers: { 'x-aba-do-editor': 'aba1' } })).json();
    expect(aberto.semear).toBe(true);
    expect(aberto.doc).toEqual(ROTEIRO.doc);
    expect(aberto.meta.titulo).toBe('Festa na Praça');
  });
});

describe('quem só lê o roteiro esvaziado', () => {
  it('lê o texto guardado, sem a sala, e não espera quem edita', async () => {
    const { db, app, como } = await comApp({ ACESSO: 'privado' });
    roteiro(db, 'parado');
    db.prepare("INSERT INTO compartilhamentos (roteiro_id, email, pode_editar) VALUES ('parado', 'beto@empresa.com', 0)").run();
    app.limpar(AGORA);
    const lido = await (await como('beto@empresa.com')('/api/roteiros/parado')).json();
    expect(lido).toMatchObject({ podeEditar: false, semSala: true, doc: ROTEIRO.doc });
    expect(lido.semear).toBeUndefined();
  });
});

describe('medir o banco', () => {
  it('só administradores; o tamanho de cada tabela e de cada chave da cópia do Teable', async () => {
    const { db, chefe, ana } = await comApp();
    roteiro(db, 'r1');
    db.prepare('INSERT OR REPLACE INTO teable_copia (chave, dados, em) VALUES (?, ?, ?)').run('vocabulario', JSON.stringify({ programas: ['x'.repeat(5000)] }), diasAtras(0));
    expect((await ana('/api/configuracao/banco')).status).toBe(403);
    const r = await (await chefe('/api/configuracao/banco')).json();
    expect(r.bytes).toBeGreaterThan(0);
    const roteiros = r.tabelas.find((t: { nome: string }) => t.nome === 'roteiros');
    expect(roteiros).toMatchObject({ linhas: 1 });
    expect(roteiros.bytes).toBeGreaterThan(0);
    // da maior para a menor; o índice não aparece sozinho (conta na tabela dele)
    expect(r.tabelas.map((t: { bytes: number }) => t.bytes)).toEqual([...r.tabelas.map((t: { bytes: number }) => t.bytes)].sort((a: number, b: number) => b - a));
    expect(r.tabelas.some((t: { nome: string }) => t.nome === 'roteiros_dono')).toBe(false);
    expect(r.copia[0]).toMatchObject({ chave: 'vocabulario' });
    expect(r.copia[0].bytes).toBeGreaterThan(5000);
    expect(r.backup).toBeNull();
  });

  it('a função mede um banco vazio sem quebrar', () => {
    const db = abrirBanco(':memory:') as Banco;
    const t = tamanhosDoBanco(db);
    expect(t.tabelas.find((x: { nome: string }) => x.nome === 'roteiros')).toMatchObject({ linhas: 0 });
    db.close();
  });
});

describe('o backup: 7 dias e a cópia fora da máquina', () => {
  const pastas: string[] = [];
  afterEach(() => pastas.splice(0).forEach((p) => rmSync(p, { recursive: true, force: true })));
  const pasta = () => {
    const p = mkdtempSync(join(tmpdir(), 'promeiro-backup-'));
    pastas.push(p);
    return p;
  };
  const dia = (n: number) => new Date(Date.UTC(2026, 10, n, 12));

  it('guarda os 7 dias mais novos, no volume e fora; um dia por vez', () => {
    const db = abrirBanco(':memory:') as Banco;
    const local = join(pasta(), 'backup');
    const fora = pasta();
    for (let n = 1; n <= 9; n++) expect(fazerBackup(db, local, 7, dia(n), fora)).toMatch(/roteirista-2026-11-0\d\.db$/);
    // o mesmo dia de novo: nada novo
    expect(fazerBackup(db, local, 7, dia(9), fora)).toBeNull();
    const esperados = [3, 4, 5, 6, 7, 8, 9].map((n) => `roteirista-2026-11-0${n}.db`);
    expect(readdirSync(local).sort()).toEqual(esperados);
    expect(readdirSync(fora).sort()).toEqual(esperados);
    expect(estadoDoBackup({ pasta: local, fora, manter: 7 })).toMatchObject({ manter: 7, local: { quantos: 7, ultimo: '2026-11-09' }, fora: { quantos: 7, ultimo: '2026-11-09', emDia: true } });
    db.close();
  });

  it('o padrão é 7, e a cópia é aberta como um banco', () => {
    const db = abrirBanco(':memory:') as Banco;
    const local = pasta();
    for (let n = 1; n <= 10; n++) fazerBackup(db, local, undefined, dia(n));
    expect(readdirSync(local)).toHaveLength(7);
    const copia = abrirBanco(join(local, 'roteirista-2026-11-10.db')) as Banco;
    expect(copia.prepare('SELECT COUNT(*) AS n FROM roteiros').get()?.n).toBe(0);
    copia.close();
    db.close();
  });

  it('sem o destino, fica só local; com o destino desmontado, o local sai e a Configuração diz que fora não está em dia', () => {
    const db = abrirBanco(':memory:') as Banco;
    const local = pasta();
    expect(fazerBackup(db, local, 7, dia(1))).toBeTruthy();
    expect(estadoDoBackup({ pasta: local, fora: '' })).toMatchObject({ fora: null, local: { quantos: 1 } });
    const desmontado = join(pasta(), 'nao-montado');
    expect(fazerBackup(db, local, 7, dia(2), desmontado)).toBeTruthy();
    // o caminho que não está montado não é criado (seria uma pasta dentro do próprio container)
    expect(existsSync(desmontado)).toBe(false);
    expect(estadoDoBackup({ pasta: local, fora: desmontado }).fora).toMatchObject({ emDia: false, erro: expect.stringMatching(/não está montado/) });
    // montado depois: a próxima rodada leva o de hoje, mesmo sem backup novo
    mkdirSync(desmontado);
    expect(fazerBackup(db, local, 7, dia(2), desmontado)).toBeNull();
    expect(readdirSync(desmontado)).toEqual(['roteirista-2026-11-02.db']);
    db.close();
  });

  it('não apaga o que não é backup no destino', () => {
    const db = abrirBanco(':memory:') as Banco;
    const fora = pasta();
    writeFileSync(join(fora, 'leia-me.txt'), 'outra coisa');
    for (let n = 1; n <= 8; n++) fazerBackup(db, pasta(), 1, dia(n), fora);
    expect(readdirSync(fora).sort()).toEqual(['leia-me.txt', 'roteirista-2026-11-08.db']);
    db.close();
  });

  it('a Configuração mostra o backup e avisa sem o destino fora', async () => {
    const local = pasta();
    const { db, chefe } = await comApp({}, { backup: { pasta: local, fora: '', manter: 7 } });
    fazerBackup(db, local, 7, AGORA);
    const s = await (await chefe('/api/configuracao')).json();
    expect(s.banco.backup).toMatchObject({ manter: 7, fora: null, local: { quantos: 1, ultimo: '2026-11-28' } });
    expect(s.banco.bytes).toBeGreaterThan(0);
  });
});

describe('a pauta guardada uma vez só', () => {
  const copiaEmMemoria = () => {
    const m = new Map<string, { dados: unknown; em: string }>();
    let leituras = 0;
    return {
      ler: (k: string) => {
        leituras++;
        return m.get(k) ?? null;
      },
      guardar: (k: string, d: unknown) => void m.set(k, { dados: JSON.parse(JSON.stringify(d)), em: '2026-11-19T10:00:00.000Z' }),
      chaves: () => [...m.keys()],
      leituras: () => leituras,
    };
  };
  const ENV = { TEABLE_PG_URL: 'postgres://x', TEABLE_PG_ESQUEMA: 'bseA', ...comTabelas({ EDICAO_producao: 'demandasB' }) };
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const linha = (key: string, data: string, editor: string, claquete: string) => ({ id: `rec${key}${data}`, key, claquete, editor: { title: editor }, data: `${data}T12:00:00.000Z`, expediente_inicio: null, expediente_fim: null, anotacao: null, alterado_em: null });

  it('com o Postgres fora, o editor da claquete sai da cópia das linhas (a mais recente com a chave)', async () => {
    const copia = copiaEmMemoria();
    let fora = false;
    const rows = [linha('FESTA 26 10', '2026-01-01', 'Velho', 'Festa velha'), linha('festa 26 10', hoje, 'Fulano Silva', 'Festa 26/10 (AH)')];
    const abrir = async () => ({
      query: async () => {
        if (fora) throw new Error('conexão recusada');
        return { rows };
      },
      end: async () => {},
    });
    const pauta = criarPauta(ENV, { ler: async () => ({ pauta: [] }) }, abrir, null, copia);
    try {
      // uma leitura boa do dia copia as linhas
      await pauta.dia(hoje);
      expect(copia.chaves()).toEqual(['pauta-pg-linhas']);
      fora = true;
      expect(await pauta.consultar('FESTA 26 10')).toEqual({ editor: 'Fulano Silva', claquete: 'Festa 26/10 (AH)' });
      expect(await pauta.consultar('OUTRA 1 1')).toEqual({ editor: '', claquete: '' });
    } finally {
      await pauta.parar();
    }
  });

  it('a leitura boa não abre a cópia inteira a cada vez para saber se renova', async () => {
    const copia = copiaEmMemoria();
    const abrir = async () => ({ query: async () => ({ rows: [linha('FESTA 26 10', hoje, 'Fulano', 'Festa')] }), end: async () => {} });
    const pauta = criarPauta(ENV, { ler: async () => ({ pauta: [] }) }, abrir, null, copia);
    try {
      await pauta.dia(hoje);
      const depoisDaPrimeira = copia.leituras();
      for (let i = 0; i < 5; i++) await pauta.dia(hoje);
      expect(copia.leituras()).toBe(depoisDaPrimeira);
    } finally {
      await pauta.parar();
    }
  });

  it('com a pauta no Postgres, a cópia do vocabulário não leva a pauta da API; sem ele, leva', async () => {
    const buscar = (async (url: string) => ({
      ok: true,
      json: async () => (String(url).includes('/field') ? [] : { records: String(url).includes('tblPauta') ? [{ fields: { key: 'FESTA', editor: 'Fulano', data: `${hoje}T12:00:00.000Z` } }] : [{ fields: { key: 'CASA', atracoes: 'É de Casa' } }] }),
    })) as unknown as typeof fetch;
    const api = { TEABLE_URL: 'http://teable', TEABLE_TOKEN: 't', TEABLE_ATRACOES: 'tblA', TEABLE_PAUTA: 'tblPauta' };
    const semPg = copiaEmMemoria();
    expect((await criarVocabulario(api, buscar, null, semPg).ler()).pauta).toHaveLength(1);
    expect((semPg.ler('vocabulario')?.dados as { pauta?: unknown[] }).pauta).toHaveLength(1);
    const comPg = copiaEmMemoria();
    const lido = await criarVocabulario({ ...api, ...ENV }, buscar, null, comPg, async () => []).ler();
    // a pauta continua lida (vale na memória), mas não vai para a cópia
    expect(lido.pauta).toHaveLength(1);
    expect((comPg.ler('vocabulario')?.dados as { pauta?: unknown[] }).pauta).toBeUndefined();
  });
});
