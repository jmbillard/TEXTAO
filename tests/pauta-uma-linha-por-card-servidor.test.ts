// @vitest-environment node
/* Cada card na própria linha da Pauta, pelo servidor: mover, publicar, marcar e desfazer valem só para a linha mexida. A
   claquete tem card do G5 e card de SP, e o de SP não traz o "SP" no nome. Nomes fictícios. */
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
import { porProducoes } from './fixtures/producoes-falsas';

const CHEFE = 'chefe@empresa.com';
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaMes = (iso: string) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
const AMANHA = mais(hoje, 1);
const DEPOIS = mais(hoje, 2);
const FEIRA = `Feira Azul ${diaMes(DEPOIS)}`;

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function subir({ comG5 = true } = {}) {
  const db = abrirBanco(':memory:');
  const semRede = async (url: string) => {
    throw new Error(`sem rede nos testes: ${url}`);
  };
  const app = criarApp({ db, env: { CADASTRO_ADMINS: CHEFE }, buscarNoTeable: semRede, buscarNoTeams: semRede });
  await app.tabelasProntas;
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const pedir = (caminho: string, corpo?: unknown, method = corpo ? 'POST' : 'GET') => fetch(base + caminho, { method, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) });
  const cards = { g5: comG5 ? porProducoes(db, [FEIRA], { perto: hoje, praca: 'G5' })[0] : '', sp: porProducoes(db, [FEIRA], { perto: hoje, praca: 'SP' })[0] };
  const montar = async (dia: string, posicoes: [string, string, string[]][]) => {
    const corpo = { posicoes: posicoes.map(([id, editor, textos]) => ({ id, turno: 'manha', editor, horario: '6h às 15h', demandas: textos.map((texto, i) => ({ id: `${id}-d${i}`, texto })) })) };
    expect((await pedir(`/api/montar-pauta?dia=${dia}`, corpo, 'PUT')).status).toBe(200);
  };
  const publicar = async (dia: string) => expect((await pedir(`/api/montar-pauta/publicar?dia=${dia}`, {})).status).toBe(200);
  type Linha = { tipo: string; editor: string; texto: string; nome?: string; producoes: { id: string }[]; editada?: true; etiquetas?: string[] };
  const linhas = async (dia: string) => ((await (await pedir(`/api/pauta/dia?dia=${dia}`)).json()) as { linhas: Linha[] }).linhas.filter((l) => l.tipo === 'claquete');
  const vistas = async (dia: string) => (await linhas(dia)).map((l) => [l.nome ?? l.texto, l.editor, l.producoes.map((p) => (p.id === cards.sp ? 'SP' : 'G5')).join()]).sort((a, b) => a[0].length - b[0].length);
  const paraEscalar = async () => ((await (await pedir('/api/pauta/para-escalar')).json()).claquetes as { claquete: string; producoes: string[] }[]).map((c) => c.claquete);
  return { pedir, cards, montar, publicar, linhas, vistas, paraEscalar };
}

describe('cada card na própria linha', () => {
  it('sem dia, são duas claquetes; escalar a do G5 deixa a de SP no Para escalar, e a de SP entra com o "SP"', async () => {
    const { pedir, montar, publicar, vistas, paraEscalar } = await subir();
    await montar(AMANHA, [['a', 'Rui Teixeira', []], ['b', 'Elis Furtado', []]]);
    await publicar(AMANHA);
    expect((await paraEscalar()).sort()).toEqual([FEIRA, `${FEIRA} SP`].sort());
    expect((await (await pedir('/api/pauta/escalar', { claquete: FEIRA, dia: AMANHA, editor: 'Rui Teixeira' })).json()).demanda.texto).toBe(FEIRA);
    expect(await paraEscalar()).toEqual([`${FEIRA} SP`]);
    expect((await (await pedir('/api/pauta/escalar', { claquete: `${FEIRA} SP`, dia: AMANHA, editor: 'Elis Furtado' })).json()).demanda.texto).toBe(`${FEIRA} SP`);
    expect(await paraEscalar()).toEqual([]);
    expect(await vistas(AMANHA)).toEqual([[FEIRA, 'Rui Teixeira', 'G5'], [`${FEIRA} SP`, 'Elis Furtado', 'SP']]);
  });

  it('com as duas no mesmo editor, mudar a de SP não leva a do G5, e o desfazer devolve só ela', async () => {
    const { pedir, montar, publicar, vistas } = await subir();
    await montar(AMANHA, [['a', 'Rui Teixeira', [FEIRA, `${FEIRA} SP (AH)`]]]);
    await montar(DEPOIS, [['b', 'Elis Furtado', []]]);
    await publicar(AMANHA);
    await publicar(DEPOIS);
    const antes = await vistas(AMANHA);
    const r = await (await pedir('/api/pauta/escalar', { claquete: `${FEIRA} SP (AH)`, dia: DEPOIS, editor: 'Elis Furtado', de: { dia: AMANHA, editor: 'Rui Teixeira' } })).json();
    expect(await vistas(AMANHA)).toEqual([[FEIRA, 'Rui Teixeira', 'G5']]);
    expect(await vistas(DEPOIS)).toEqual([[`${FEIRA} SP (AH)`, 'Elis Furtado', 'SP']]);
    expect((await pedir('/api/pauta/escalar/desfazer', { dia: DEPOIS, demanda: r.demanda.id, editor: 'Elis Furtado', volta: r.volta })).status).toBe(200);
    expect([await vistas(AMANHA), await vistas(DEPOIS)]).toEqual([antes, []]);
  });

  it('duas pessoas ao mesmo tempo, uma em cada praça: as duas mudanças ficam', async () => {
    const { pedir, montar, vistas } = await subir();
    await montar(AMANHA, [['a', 'Rui Teixeira', [FEIRA, `${FEIRA} SP`]], ['b', 'Elis Furtado', []], ['c', 'Gil Moura', []]]);
    const de = { dia: AMANHA, editor: 'Rui Teixeira' };
    const rs = await Promise.all([pedir('/api/pauta/escalar', { claquete: FEIRA, dia: AMANHA, editor: 'Elis Furtado', de }), pedir('/api/pauta/escalar', { claquete: `${FEIRA} SP`, dia: AMANHA, editor: 'Gil Moura', de })]);
    expect(rs.map((r) => r.status)).toEqual([200, 200]);
    // o dia sem publicação só mostra as que estavam na pauta: aqui, o rascunho diz onde cada uma está
    const { posicoes } = await (await pedir(`/api/montar-pauta?dia=${AMANHA}`)).json();
    expect(posicoes.map((p: { editor: string; demandas: { texto: string }[] }) => [p.editor, p.demandas.map((d) => d.texto)])).toEqual([['Rui Teixeira', []], ['Elis Furtado', [FEIRA]], ['Gil Moura', [`${FEIRA} SP`]]]);
    expect(await vistas(AMANHA)).toHaveLength(0);
  });

  it('entregar e etiquetar a de SP não mexe na do G5', async () => {
    const { pedir, cards, montar, publicar, linhas } = await subir();
    await montar(AMANHA, [['a', 'Rui Teixeira', [FEIRA, `${FEIRA} SP`]]]);
    await publicar(AMANHA);
    const daSp = { producao: cards.sp, dia: AMANHA, claquete: `${FEIRA} SP` };
    expect((await pedir('/api/pauta/editada', { ...daSp, estado: 'editada' })).status).toBe(200);
    const [etiqueta] = ((await (await pedir('/api/etiquetas-da-edicao')).json()).lista as { id: string; automatica?: boolean }[]).filter((e) => !e.automatica);
    expect((await pedir('/api/pauta/etiqueta', { ...daSp, etiqueta: etiqueta.id, poe: true })).status).toBe(200);
    expect((await linhas(AMANHA)).map((l) => [l.texto, !!l.editada, l.etiquetas ?? []])).toEqual([[FEIRA, false, []], [`${FEIRA} SP`, true, [etiqueta.id]]]);
  });
});

describe('publicar com a praça', () => {
  it('só com o card de SP, a linha sem praça ganha o "SP" ao publicar, com a marca e a etiqueta dela', async () => {
    const { pedir, cards, montar, publicar, linhas, vistas } = await subir({ comG5: false });
    await montar(AMANHA, [['a', 'Rui Teixeira', [`${FEIRA} (AH)`]]]);
    const aDela = { producao: cards.sp, dia: AMANHA, claquete: `${FEIRA} (AH)` };
    const [etiqueta] = ((await (await pedir('/api/etiquetas-da-edicao')).json()).lista as { id: string; automatica?: boolean }[]).filter((e) => !e.automatica);
    await pedir('/api/pauta/editada', { ...aDela, estado: 'editada' });
    await pedir('/api/pauta/etiqueta', { ...aDela, etiqueta: etiqueta.id, poe: true });
    await publicar(AMANHA);
    await publicar(AMANHA);
    expect((await linhas(AMANHA)).map((l) => [l.texto, !!l.editada, l.etiquetas])).toEqual([[`${FEIRA} SP (AH)`, true, [etiqueta.id]]]);
    expect(await vistas(AMANHA)).toEqual([[`${FEIRA} SP (AH)`, 'Rui Teixeira', 'SP']]);
    expect((await (await pedir(`/api/montar-pauta?dia=${AMANHA}`)).json()).estado).toBe('publicado');
  });

  it('com os dois cards, publicar de novo não dobra nem troca as linhas', async () => {
    const { montar, publicar, linhas, vistas } = await subir();
    await montar(AMANHA, [['a', 'Rui Teixeira', [FEIRA]], ['b', 'Elis Furtado', [`${FEIRA} SP`]]]);
    await publicar(AMANHA);
    await publicar(AMANHA);
    expect((await linhas(AMANHA)).map((l) => l.texto)).toEqual([FEIRA, `${FEIRA} SP`]);
    expect(await vistas(AMANHA)).toEqual([[FEIRA, 'Rui Teixeira', 'G5'], [`${FEIRA} SP`, 'Elis Furtado', 'SP']]);
  });
});
