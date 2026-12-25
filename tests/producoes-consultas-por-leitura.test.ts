// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarClaquetes } from '../servidor/claquetes.mjs';
import { darPapel } from './fixtures/papeis';

/* As consultas ao SQLite numa leitura da tela de produções e da busca: as etiquetas automáticas dos cards leem as
   artes de todos de uma vez (antes, a janela de cada card: a Produção e as artes marcadas, uma por uma), e a busca
   confere as palavras na linha e só monta os cards da página (antes, montava o card de todo o histórico a cada tecla).
   Nada vai ao Trello nem ao Teable. Claquetes inventadas. */

const N = 120;
let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function montado() {
  const db = abrirBanco(':memory:');
  // conta quantas vezes cada consulta roda (pelo texto dela)
  const vezes = new Map<string, number>();
  const prepare = db.prepare.bind(db);
  db.prepare = (sql: string) => {
    const st = prepare(sql);
    for (const m of ['get', 'all', 'run'] as const) {
      const f = st[m].bind(st);
      st[m] = (...a: unknown[]) => (vezes.set(sql, (vezes.get(sql) ?? 0) + 1), f(...a));
    }
    return st;
  };
  const semRede = async (u: string) => {
    throw new Error(`o teste não sai para a rede: ${u}`);
  };
  const app = criarApp({ db, env: {}, teste: true, trello: criarTrello({}, { buscar: semRede, consultar: async () => [] }), buscarNoGitHub: semRede, agendar: () => ({ unref() {} }) });
  await app.tabelasProntas;
  await app.pessoasProntas;
  const agora = new Date().toISOString();
  const ins = db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, artes, artes_marcadas, entrada_em, criada_em, atualizada_em) VALUES (?, ?, 'SP', 'entrada', ?, ?, ?, ?, ?)");
  for (let i = 0; i < N; i++) ins.run(`p${i}`, `Festa Inventada ${i} SP`, JSON.stringify(['HOJE', 'AMANHÃ', 'ALTERAÇÃO: LETTERING']), JSON.stringify(i % 2 ? ['HOJE', 'AMANHÃ', 'ALTERAÇÃO: LETTERING'] : ['HOJE']), agora, agora, agora);
  const servidor = createServer((req, res) => ((req.headers['cf-access-authenticated-user-email'] = 'lia@exemplo.com'), app(req, res)));
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await new Promise((ok) => servidor.close(ok));
    db.close();
  };
  const porta = (servidor.address() as { port: number }).port;
  /** Lê o caminho e diz quantas vezes rodou cada consulta que tem o trecho. */
  const ler = async (caminho: string) => {
    vezes.clear();
    const corpo = await (await fetch(`http://localhost:${porta}${caminho}`)).json();
    const quantas = (trecho: string) => [...vezes].filter(([sql]) => sql.includes(trecho)).reduce((n, [, v]) => n + v, 0);
    return { corpo, quantas };
  };
  return { db, ler };
}

describe('as consultas por leitura da tela de produções', () => {
  it('as etiquetas automáticas dos cards não leem a janela de cada Produção', async () => {
    const { ler } = await montado();
    const { corpo, quantas } = await ler('/api/producoes/por-praca');
    const cards = corpo.blocos.flatMap((b: { colunas: Record<string, { id: string; etiquetas: { nome: string }[] }[]> }) => Object.values(b.colunas).flat());
    expect(cards).toHaveLength(N);
    // a mesma regra: a Alteração por fazer e, com tudo feito, o Em aprovação
    const nomes = (id: string) => cards.find((c: { id: string }) => c.id === id).etiquetas.map((e: { nome: string }) => e.nome);
    expect(nomes('p0')).toContain('Alteração');
    expect(nomes('p1')).toContain('Em aprovação');
    expect(quantas("tipo = 'arte-marcada'")).toBe(0);
    expect(quantas('SELECT * FROM producoes WHERE id = ?')).toBe(0);
  });

  it('as versões lidas de muitas Produções saem numa consulta só, iguais às de uma em uma', async () => {
    const { db, ler } = await montado();
    const claquetes = criarClaquetes(db);
    const ids = (db.prepare('SELECT id FROM producoes ORDER BY id').all() as { id: string }[]).map((p) => p.id);
    const roteiro = db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, n_artes, versoes_lidas, criado_em, atualizado_em) VALUES (?, 'x', 'x', '{}', '{}', 0, ?, 'x', 'x')");
    // com versões, com a lista vazia, com o texto torto e sem nada; as outras ficam sem Roteiro
    [JSON.stringify([{ codigo: 'H' }]), '[]', '{torto', null].forEach((lidas, i) => {
      roteiro.run(`lido${i}`, lidas);
      db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run(`lido${i}`, ids[i]);
    });
    const umaAUma = ids.map((id) => [id, claquetes.roteiroDaProducao(id).lidas] as const).filter(([, lidas]) => lidas.length);
    expect([...claquetes.lidasDasProducoes(ids)]).toEqual(umaAUma);
    expect(umaAUma).toEqual([[ids[0], [{ codigo: 'H' }]]]);
    // o Montar a pauta e o "para escalar" leem todas de uma vez
    darPapel(db, 'lia@exemplo.com', 'produtor-edicao');
    for (const caminho of ['/api/montar-pauta/claquetes', '/api/pauta/para-escalar']) {
      const { corpo, quantas } = await ler(caminho);
      expect(corpo.erro, caminho).toBeUndefined();
      expect(quantas('versoes_lidas FROM producoes p'), caminho).toBe(1);
      expect(quantas('r.versoes_lidas, c.apelido'), caminho).toBe(0);
    }
  });

  it('a busca monta só os cards da página', async () => {
    const { ler } = await montado();
    const { corpo, quantas } = await ler('/api/producoes/busca?q=festa');
    expect(corpo.total).toBe(N);
    expect(corpo.cards).toHaveLength(30);
    // o "pedido novo" da Entrada é conferido ao montar o card: só nos da página
    expect(quantas("tipo = 'pedido' ORDER BY quando DESC")).toBeLessThanOrEqual(30);
    expect(quantas("tipo = 'arte-marcada'")).toBe(0);
  });
});
