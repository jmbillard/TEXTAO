// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarVocabulario } from '../servidor/vocabulario.mjs';
// @ts-expect-error módulo JS sem tipos
import { comTabelas } from '../servidor/tabelas-do-teable.mjs';

/* O vocabulário (as atrações) vem do Postgres do Teable e vale 10 minutos. A tela de produções, a busca e o Hoje leem o
   vocabulário a cada pedido: depois da validade, a lista guardada vai na hora e a releitura vai em segundo plano, sem
   nenhum pedido esperar o Teable. Só a primeira leitura, sem nada guardado, espera. A atração cadastrada pelo PROMeiro
   (o renovar) vale na hora. */

const env = { TEABLE_PG_URL: 'pg', TEABLE_PG_ESQUEMA: 'bse', ...comTabelas({ atracoes: 'atracoes' }) };
const MINUTO = 60_000;

/** O Postgres de mentira: cada consulta das atrações espera até o teste soltar (ou responde na hora). */
function postgres() {
  let nomes = ['Atração Antiga'];
  let presa = false;
  const esperando: (() => void)[] = [];
  const consultas: string[] = [];
  const consultar = async (sql: string) => {
    consultas.push(sql);
    if (!sql.includes('"atracoes"')) return [];
    const agora = nomes;
    if (presa) await new Promise<void>((ok) => esperando.push(ok));
    return agora.map((atracao) => ({ atracao, categoria: null, pattern: [] }));
  };
  return {
    consultar,
    consultas,
    mudar: (n: string[]) => (nomes = n),
    prender: () => (presa = true),
    soltar: () => {
      presa = false;
      esperando.splice(0).forEach((f) => f());
    },
  };
}
const nomesDe = (v: { programas: { nome: string }[] }) => v.programas.map((p) => p.nome);
/** Uma promessa ainda pendente depois de as tarefas da vez rodarem? */
const pendente = async (p: Promise<unknown>) => {
  let foi = false;
  void p.then(() => (foi = true));
  await new Promise((ok) => setTimeout(ok, 5));
  return !foi;
};

afterEach(() => vi.restoreAllMocks());

describe('o vocabulário não faz a tela esperar o Teable', () => {
  it('a primeira leitura, sem nada guardado, espera; depois da validade, a guardada vai na hora e a nova chega em segundo plano', async () => {
    const pg = postgres();
    let agora = Date.parse('2026-12-01T12:00:00Z');
    vi.spyOn(Date, 'now').mockImplementation(() => agora);
    const v = criarVocabulario(env, fetch, null, null, pg.consultar);
    pg.prender();
    const primeira = v.ler();
    expect(await pendente(primeira)).toBe(true);
    pg.soltar();
    expect(nomesDe(await primeira)).toEqual(['Atração Antiga']);

    // passou a validade, e o Teable está lento: a tela recebe a guardada na hora
    agora += 11 * MINUTO;
    pg.mudar(['Atração Nova']);
    pg.prender();
    const antes = pg.consultas.length;
    const lidas = await Promise.all([v.ler(), v.ler(), v.ler()]);
    expect(lidas.map(nomesDe)).toEqual([['Atração Antiga'], ['Atração Antiga'], ['Atração Antiga']]);
    // uma releitura só, em segundo plano
    expect(pg.consultas.filter((s) => s.includes('"atracoes"')).length - antes).toBeLessThanOrEqual(1);
    pg.soltar();
    await new Promise((ok) => setTimeout(ok, 5));
    expect(nomesDe(await v.ler())).toEqual(['Atração Nova']);
  });

  it('o agora() devolve a guardada sem promessa e, depois da validade, relê por trás', async () => {
    const pg = postgres();
    let agora = Date.parse('2026-12-01T12:00:00Z');
    vi.spyOn(Date, 'now').mockImplementation(() => agora);
    const v = criarVocabulario(env, fetch, null, null, pg.consultar);
    expect(v.temAtracoes()).toBe(false);
    await v.ler();
    expect(v.temAtracoes()).toBe(true);
    const leituras = () => pg.consultas.filter((s) => s.includes('"atracoes"')).length;
    expect([nomesDe(v.agora()), leituras()]).toEqual([['Atração Antiga'], 1]);

    agora += 11 * MINUTO;
    pg.mudar(['Atração Nova']);
    expect([v.agora(), v.agora()].map(nomesDe)).toEqual([['Atração Antiga'], ['Atração Antiga']]);
    await new Promise((ok) => setTimeout(ok, 5));
    expect([nomesDe(v.agora()), leituras()]).toEqual([['Atração Nova'], 2]);
  });

  it('com o cadastro do PROMeiro, a primeira leitura do Teable não faz ninguém esperar', () => {
    const doCadastro = () => ({ programas: [{ nome: 'Do Cadastro', chaves: [] }], redatores: [], editores: [] });
    const v = criarVocabulario(env, fetch, null, null, postgres().consultar, undefined, doCadastro);
    expect([v.temAtracoes(), nomesDe(v.agora())]).toEqual([true, ['Do Cadastro']]);
  });

  it('com a cópia local de antes de reiniciar, a primeira leitura também não espera', async () => {
    const pg = postgres();
    const copia = { ler: () => ({ dados: { programas: [{ nome: 'Da Cópia', chaves: [] }] }, em: '2026-11-30T10:00:00.000Z' }), guardar: () => {} };
    const v = criarVocabulario(env, fetch, null, copia, pg.consultar);
    pg.prender();
    expect(nomesDe(await v.ler())).toEqual(['Da Cópia']);
    pg.soltar();
  });

  it('a atração cadastrada pelo PROMeiro (o renovar) vale na hora: o renovar espera a leitura nova', async () => {
    const pg = postgres();
    const v = criarVocabulario(env, fetch, null, null, pg.consultar);
    expect(nomesDe(await v.ler())).toEqual(['Atração Antiga']);
    pg.mudar(['Atração Antiga', 'Cadastrada Agora']);
    pg.prender();
    const renovado = v.renovar([{ nome: 'Cadastrada Agora', chaves: ['AGORA'] }]);
    expect(await pendente(renovado)).toBe(true);
    pg.soltar();
    expect(nomesDe(await renovado)).toEqual(['Atração Antiga', 'Cadastrada Agora']);
    expect(nomesDe(await v.ler())).toEqual(['Atração Antiga', 'Cadastrada Agora']);
  });
});
