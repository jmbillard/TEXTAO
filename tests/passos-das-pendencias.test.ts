// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarPassosDasPendencias } from '../servidor/passos-das-pendencias.mjs';

/* Os passos dos Resolvidos (#596), com o banco na memória, o relógio na mão e um tipo de mentira: cada registro é uma
   chave num mapa ("feito", "mudou", "voltou", "falha"), e o desfazer o devolve. */

type Item = { id: string; rotulo: string; verbo: string; naoDesfaz: string | null; confirma: unknown };
type Passo = { id: string; lista: string; texto: string; em: string; itens: Item[] };
type Resposta = { status: number; corpo: { erro?: string; producoes?: string[] } };

const QUEM = 'chefe@exemplo.com';
const POR = { email: QUEM, nome: 'Chefe' };

function montado(inicio = '2026-12-17T15:00:00.000Z') {
  const db = abrirBanco(':memory:');
  let agora = Date.parse(inicio);
  const relogio = () => new Date(agora);
  const registros = new Map<string, string>();
  const desfeitos: string[] = [];
  const tipo = {
    rotulo: (x: { contexto: { nome: string } }) => `apagou ${x.contexto.nome}`,
    verbo: () => 'Devolver',
    voltou: ({ alvo }: { alvo: string }) => registros.get(alvo) === 'voltou',
    conferir: ({ alvo }: { alvo: string }) => (registros.get(alvo) === 'mudou' ? 'O registro mudou.' : null),
    async desfazer({ alvo }: { alvo: string }) {
      if (registros.get(alvo) === 'falha') return { erro: 'o servidor caiu' };
      await new Promise((ok) => setTimeout(ok, 5));
      desfeitos.push(alvo);
      registros.set(alvo, 'voltou');
      return { producao: alvo };
    },
  };
  const passos = criarPassosDasPendencias({ db, relogio, tipos: { teste: tipo } });
  const registrar = (...alvos: string[]) => {
    for (const a of alvos) registros.set(a, 'feito');
    return passos.registrar({ quem: QUEM, lista: 'duplicadas', itens: alvos.map((a) => ({ tipo: 'teste', alvo: a, marca: 'm', contexto: { nome: a } })) }) as string;
  };
  const doDia = () => passos.doDia(QUEM) as Promise<Passo[]>;
  const desfazer = (id: string, item: string | null = null) => passos.desfazer(id, { item, quem: QUEM, por: POR }) as Promise<Resposta>;
  return { db, passos, registros, desfeitos, registrar, doDia, desfazer, andar: (ms: number) => void (agora += ms), irPara: (iso: string) => void (agora = Date.parse(iso)) };
}

describe('os passos dos Resolvidos', () => {
  it('o passo com vários itens: a frase do primeiro e quantos mais; cada item com o id fixo, a frase e o verbo', async () => {
    const m = montado();
    const id = m.registrar('a', 'b', 'c');
    const [passo] = (await m.doDia());
    expect(passo).toEqual({ id, lista: 'duplicadas', texto: 'apagou a e mais 2', em: '2026-12-17T15:00:00.000Z', itens: ['a', 'b', 'c'].map((a) => ({ id: expect.stringMatching(/^\d+$/), rotulo: `apagou ${a}`, verbo: 'Devolver', naoDesfaz: null, confirma: null })) });
    expect(new Set(passo.itens.map((i) => i.id)).size).toBe(3);
  });

  it('desfaz um item pelo id; o id dos outros não anda, e o que outra aba desfez não leva o vizinho junto', async () => {
    const m = montado();
    const id = m.registrar('a', 'b', 'c');
    const [b, c] = (await m.doDia())[0].itens.slice(1);
    expect((await m.desfazer(id, b.id)).status).toBe(200);
    expect(m.desfeitos).toEqual(['b']);
    expect((await m.doDia())[0].itens.map((i) => i.id)).toEqual([(await m.doDia())[0].itens[0].id, c.id]);
    // a outra aba pede de novo o mesmo item: nada mais se desfaz
    expect(await m.desfazer(id, b.id)).toEqual({ status: 409, corpo: { erro: 'Este passo já foi desfeito.' } });
    expect(m.desfeitos).toEqual(['b']);
    expect((await m.desfazer(id, c.id)).status).toBe(200);
    expect(m.desfeitos).toEqual(['b', 'c']);
  });

  it('o item de outro passo não vale', async () => {
    const m = montado();
    const um = m.registrar('a');
    m.registrar('b');
    const deOutro = (await m.doDia()).find((p) => p.id !== um)!.itens[0].id;
    expect(await m.desfazer(um, deOutro)).toEqual({ status: 404, corpo: { erro: 'Este registro não é deste passo.' } });
    expect(m.desfeitos).toEqual([]);
  });

  it('o passo inteiro só se desfaz se nenhum registro mudou; o que falha no meio para e diz quantos foram', async () => {
    const m = montado();
    const id = m.registrar('a', 'b', 'c');
    m.registros.set('b', 'mudou');
    expect(await m.desfazer(id)).toEqual({ status: 409, corpo: { erro: 'Não desfiz. apagou b: O registro mudou.' } });
    expect((await m.doDia())[0].itens.map((i) => i.naoDesfaz)).toEqual([null, 'O registro mudou.', null]);
    m.registros.set('b', 'feito');
    m.registros.set('c', 'falha');
    const r = await m.desfazer(id);
    expect(r).toEqual({ status: 409, corpo: { erro: 'Desfiz 2 de 3 e parei: o servidor caiu', producoes: ['a', 'b'], recriados: [] } });
    expect((await m.doDia())[0].itens.map((i) => i.rotulo)).toEqual(['apagou c']);
  });

  it('o registro que voltou por fora conta como desfeito; sem item vivo, o passo sai', async () => {
    const m = montado();
    const id = m.registrar('a', 'b');
    m.registros.set('a', 'voltou');
    expect((await m.doDia())[0]).toMatchObject({ texto: 'apagou b', itens: [{ rotulo: 'apagou b' }] });
    m.registros.set('b', 'voltou');
    expect((await m.doDia())).toEqual([]);
    expect(await m.desfazer(id)).toEqual({ status: 409, corpo: { erro: 'Este passo já foi desfeito.' } });
  });

  it('dois desfazer ao mesmo tempo: o segundo recusa, e o registro se desfaz uma vez', async () => {
    const m = montado();
    const id = m.registrar('a');
    const [um, dois] = await Promise.all([m.desfazer(id), m.desfazer(id)]);
    expect([um.status, dois.status].sort()).toEqual([200, 409]);
    expect(m.desfeitos).toEqual(['a']);
  });

  it('a virada do dia é a de São Paulo: às 23h30 de lá (02:30Z) ainda é hoje; meia hora depois da meia-noite, não', async () => {
    const m = montado('2026-12-17T02:30:00.000Z');
    const id = m.registrar('a');
    m.irPara('2026-12-17T02:59:00.000Z');
    expect((await m.doDia())).toHaveLength(1);
    m.irPara('2026-12-17T03:30:00.000Z');
    expect((await m.doDia())).toEqual([]);
    expect(await m.desfazer(id)).toEqual({ status: 409, corpo: { erro: 'Este passo é de outro dia: o desfazer vale só até o fim do dia do passo.' } });
    expect(m.desfeitos).toEqual([]);
  });

  it('só os passos de quem pede, e o id que não é número não acha nada', async () => {
    const m = montado();
    const id = m.registrar('a');
    expect(await m.passos.doDia('outra@exemplo.com')).toEqual([]);
    expect((await m.passos.desfazer(id, { item: null, quem: 'outra@exemplo.com', por: POR })).status).toBe(404);
    expect((await m.desfazer('1; DROP')).status).toBe(404);
  });

  it('a tabela de antes (a frase e os itens num JSON) passa para a dos itens, sem perder nada', async () => {
    const db = abrirBanco(':memory:');
    db.exec('CREATE TABLE pendencias_passos (id INTEGER PRIMARY KEY AUTOINCREMENT, quem TEXT NOT NULL, lista TEXT NOT NULL, texto TEXT NOT NULL, verbo TEXT NOT NULL, em TEXT NOT NULL, itens TEXT NOT NULL)');
    const inserir = db.prepare('INSERT INTO pendencias_passos (quem, lista, texto, verbo, em, itens) VALUES (?, ?, ?, ?, ?, ?)');
    const em = '2026-12-17T14:00:00.000Z';
    inserir.run(QUEM, 'duplicadas', 'X: apagado o card 0001. Fica o card 0002', 'Recriar a Produção', em, JSON.stringify([{ tipo: 'teste', alvo: 'a', marca: 'm', rotulo: 'X: apagado o card 0001', desfeito: null }]));
    inserir.run(QUEM, 'duplicadas', 'Lote', 'Recriar a Produção', em, JSON.stringify([
      { tipo: 'teste', alvo: 'b', marca: 'm', rotulo: 'um', desfeito: '2026-12-17T14:10:00.000Z' },
      { tipo: 'teste', alvo: 'c', marca: 'm', rotulo: 'dois', desfeito: true },
      { tipo: 'teste', alvo: 'd', marca: 'm', rotulo: 'três', desfeito: null },
    ]));
    const passos = criarPassosDasPendencias({ db, relogio: () => new Date('2026-12-17T15:00:00.000Z'), tipos: { teste: { rotulo: () => 'novo', verbo: () => 'Devolver', voltou: () => false, conferir: () => null, desfazer: async () => ({}) } } });
    expect((await passos.doDia(QUEM)).map((p: Passo) => [p.id, p.texto, p.itens.map((i) => i.rotulo)])).toEqual([
      ['2', 'três', ['três']],
      ['1', 'X: apagado o card 0001. Fica o card 0002', ['X: apagado o card 0001. Fica o card 0002']],
    ]);
    const itens = db.prepare('SELECT passo_id, posicao, alvo, desfeito_em FROM pendencias_passos_itens ORDER BY id').all();
    expect(itens).toEqual([
      { passo_id: 1, posicao: 0, alvo: 'a', desfeito_em: null },
      { passo_id: 2, posicao: 0, alvo: 'b', desfeito_em: '2026-12-17T14:10:00.000Z' },
      { passo_id: 2, posicao: 1, alvo: 'c', desfeito_em: '2026-12-17T15:00:00.000Z' },
      { passo_id: 2, posicao: 2, alvo: 'd', desfeito_em: null },
    ]);
    expect(db.prepare('PRAGMA table_info(pendencias_passos)').all().map((c: { name: string }) => c.name)).toEqual(['id', 'quem', 'lista', 'em']);
    // abrir de novo não migra outra vez
    criarPassosDasPendencias({ db, tipos: {} });
    expect(db.prepare('SELECT COUNT(*) AS n FROM pendencias_passos_itens').get()).toEqual({ n: 4 });
  });

  it('o preparar do tipo roda uma vez por leitura e por desfazer, só quando há item dele, e o lido vai ao tipo', async () => {
    const db = abrirBanco(':memory:');
    const leituras: string[] = [];
    const lento = {
      preparar: async () => (leituras.push('lido'), { mudou: new Set(['y']) }),
      rotulo: ({ alvo }: { alvo: string }) => alvo,
      verbo: () => 'Voltar',
      voltou: () => false,
      conferir: ({ alvo }: { alvo: string }, lido: { mudou: Set<string> }) => (lido.mudou.has(alvo) ? 'mudou' : null),
      desfazer: async (_x: unknown, _por: unknown, lido: { mudou: Set<string> }) => (lido ? {} : { erro: 'sem o lido' }),
    };
    const simples = { rotulo: () => 's', verbo: () => 'Voltar', voltou: () => false, conferir: () => null, desfazer: async () => ({}) };
    const passos = criarPassosDasPendencias({ db, relogio: () => new Date('2026-12-17T15:00:00.000Z'), tipos: { lento, simples } });
    const so = passos.registrar({ quem: QUEM, lista: 'producoes', itens: [{ tipo: 'simples', alvo: 'a', marca: 'm' }] });
    await passos.doDia(QUEM);
    expect(await passos.desfazer(so, { item: null, quem: QUEM, por: POR })).toMatchObject({ status: 200 });
    expect(leituras).toEqual([]);
    const id = passos.registrar({ quem: QUEM, lista: 'atracoes', itens: [{ tipo: 'lento', alvo: 'x', marca: 'm' }, { tipo: 'lento', alvo: 'y', marca: 'm' }] });
    const [passo] = (await passos.doDia(QUEM)) as Passo[];
    expect(passo.itens.map((i) => i.naoDesfaz)).toEqual([null, 'mudou']);
    expect(leituras).toEqual(['lido']);
    expect(await passos.desfazer(id, { item: passo.itens[0].id, quem: QUEM, por: POR })).toMatchObject({ status: 200 });
    expect(leituras).toEqual(['lido', 'lido']);
  });
});
