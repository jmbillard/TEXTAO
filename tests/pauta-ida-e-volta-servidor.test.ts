// @vitest-environment node
/* A Pauta com a praça, ida e volta: ler, gravar o Montar sem mexer em nada, publicar e ler de novo dá a mesma pauta, sem
   linha que some, dobra ou troca de praça. Cada caso roda com o PROMeiro mandando no dia (a pauta veio da carga inicial) e
   com o Teable mandando, e em cada um com o dia publicado e sem publicar. Nomes fictícios. */
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
import { linhaDaPauta } from '../src/modelo/pauta';
import { porProducoes } from './fixtures/producoes-falsas';

const CHEFE = 'chefe@empresa.com';
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const D1 = mais(hoje, 1);
const D2 = mais(hoje, 2);
const daClaquete = mais(hoje, 3);
const F = `Feira Azul ${Number(daClaquete.slice(8))}/${Number(daClaquete.slice(5, 7))}`;
/** '' é o card sem a praça gravada: vale a do nome. */
type Praca = 'G5' | 'SP' | 'RJ' | 'IN' | '';
type Manda = 'PROMeiro' | 'Teable';
type NaPauta = [dia: string, editor: string, texto: string];
type Linha = { id: string; dia: string; tipo: string; editor: string; texto: string; nome?: string; producoes?: { id: string }[]; editada?: true; etiquetas?: string[] };
type Dia = { posicoes: { id: string; editor: string; demandas: { id: string; texto: string }[] }[]; paraDistribuir: { id: string; texto: string }[]; recado: string };

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

/** Sobe o PROMeiro com os cards ({ praça: nome }) e a pauta de fora. */
async function subir({ manda, cards, pauta }: { manda: Manda; cards: Partial<Record<Praca, string>>; pauta: NaPauta[] }) {
  const db = abrirBanco(':memory:');
  const linhas = pauta.map(([dia, editor, claquete], i) => ({ id: `rec${i}`, dia, editor, claquete }));
  const semRede = async (url: string) => {
    throw new Error(`sem rede nos testes: ${url}`);
  };
  const instante = (dia: string, h: string) => new Date(`${dia}T${h}:00-03:00`).toISOString();
  const registros = linhas.map(({ id, dia, editor, claquete }) => ({ id, fields: { claquete, key: claquete.toUpperCase(), editor: { id: `e${id}`, title: editor }, data: instante(dia, '00:00'), expediente_inicio: instante(dia, '06:00'), expediente_fim: instante(dia, '15:00'), anotacao: null, alterado_em: instante(hoje, '08:00') } }));
  const teable = manda === 'Teable' ? teableFalso({ EDICAO_producao: 'pauta_pg' }, { registros: { EDICAO_producao: registros } }) : null;
  const env = { CADASTRO_ADMINS: CHEFE, ...(teable ? { ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' } : {}) };
  const app = criarApp({ db, env, buscarNoTeable: teable ?? semRede, ...(teable ? { abrirPg: teable.abrirPg } : {}), buscarNoTeams: semRede });
  await app.tabelasProntas;
  if (!teable) {
    const guardar = db.prepare('INSERT INTO pauta_carga (dia, ordem, linha) VALUES (?, ?, ?)');
    linhas.forEach(({ id, dia, editor, claquete }, i) => guardar.run(dia, i, JSON.stringify(linhaDaPauta({ id, claquete, editor, data: dia, expediente_inicio: instante(dia, '06:00'), expediente_fim: instante(dia, '15:00') }))));
  }
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const pedir = async <T,>(caminho: string, corpo?: unknown, method = corpo ? 'POST' : 'GET'): Promise<T> => {
    const r = await fetch(base + caminho, { method, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) });
    const lido = await r.json();
    if (!r.ok) throw new Error(`${r.status} ${caminho}: ${JSON.stringify(lido)}`);
    return lido as T;
  };
  const id = new Map(Object.entries(cards).map(([praca, nome]) => [porProducoes(db, [nome], { perto: hoje, praca })[0], praca]));
  /** As claquetes da Pauta: [dia, editor, nome na tela, a praça do card]. */
  const ler = (ls: Linha[]) => ls.filter((l) => l.tipo === 'claquete').map((l) => [l.dia, l.editor, l.nome ?? l.texto, (l.producoes ?? []).map((p) => id.get(p.id)).join()]).sort((a, b) => a.join().localeCompare(b.join()));
  const doDia = async (dia: string) => (await pedir<{ linhas: Linha[] }>(`/api/pauta/dia?dia=${dia}`)).linhas;
  const semanaDe = async (dia: string) => (await pedir<{ linhas: Linha[] }>(`/api/pauta/semana?inicio=${dia}`)).linhas;
  const montar = (dia: string) => pedir<Dia>(`/api/montar-pauta?dia=${dia}`);
  const gravar = (dia: string, d: Pick<Dia, 'posicoes'> & { recado?: string }) => pedir<Dia>(`/api/montar-pauta?dia=${dia}`, { posicoes: d.posicoes, recado: d.recado ?? '' }, 'PUT');
  const publicar = (dia: string) => pedir<Dia>(`/api/montar-pauta/publicar?dia=${dia}`, {});
  const publicadas = () => (db.prepare('SELECT dia, posicoes FROM escala_publicacoes WHERE desfeita_em IS NULL').all() as { dia: string; posicoes: string }[]).flatMap((p) => (JSON.parse(p.posicoes) as Dia['posicoes']).flatMap((x) => x.demandas.map((d) => d.texto)));
  return { db, pedir, ler, doDia, semanaDe, montar, gravar, publicar, publicadas };
}
const posicao = (id: string, editor: string, textos: string[]) => ({ id, turno: 'manha', editor, horario: '6h às 15h', demandas: textos.map((texto, i) => ({ id: `${id}-d${i}`, texto })) });

/** Os casos: os cards, como a pauta escreve, e o que a Pauta mostra ([nome, praça do card]). */
const CASOS: [string, Partial<Record<Praca, string>>, string, [string, Praca][]][] = [
  ['G5', { G5: F }, F, [[F, 'G5']]],
  ['G5 escrita REDE', { G5: F }, `${F} REDE`, [[F, 'G5']]],
  ['SP com a praça', { G5: F, SP: F }, `${F} SP`, [[`${F} SP`, 'SP']]],
  ['só o card de SP', { SP: F }, F, [[`${F} SP`, 'SP']]],
  ['SP e o código', { G5: F, SP: F }, `${F} SP (AH)`, [[`${F} SP (AH)`, 'SP']]],
  ['SP antes da letra', { SP: `${F} SP - D` }, `${F} SP - D`, [[`${F} SP - D`, 'SP']]],
  ['SP antes da versão', { SP: `${F} SP B V2` }, `${F} SP B V2`, [[`${F} SP B V2`, 'SP']]],
  ['a letra depois do traço', { SP: `${F} - H` }, `${F} - H`, [[`${F} SP - H`, 'SP']]],
  ['a A depois do traço', { SP: F }, `${F} - A`, [[`${F} SP`, 'SP']]],
  ['RIO', { G5: F, RJ: F }, `RIO ${F}`, [[`RIO ${F}`, 'RJ']]],
  ['o card do Rio chamado RJ', { RJ: `${F} RJ` }, `RIO ${F}`, [[`RIO ${F}`, 'RJ']]],
  ['o card do Rio só no nome', { '': `${F} RJ` }, `RIO ${F}`, [[`RIO ${F}`, '']]],
  ['o card do Rio só no nome, com o código solto', { '': `${F} AH RJ` }, `${F} AH RJ`, [[`RIO ${F} (AH)`, '']]],
  ['o card de SP só no nome', { '': `${F} SP` }, F, [[`${F} SP`, '']]],
  ['a linha do Rio escrita RJ', { RJ: F }, `${F} RJ`, [[`RIO ${F}`, 'RJ']]],
  ['IN', { G5: F, IN: F }, `${F} IN`, [[`${F} IN`, 'IN']]],
  ['PRACAS', { G5: F, SP: F }, `${F} PRACAS`, [[F, 'G5'], [`${F} SP`, 'SP']]],
  ['PRACAS com o código e três cards', { G5: F, SP: F, RJ: `${F} RJ` }, `${F} PRACAS (AH)`, [[`${F} (AH)`, 'G5'], [`${F} SP (AH)`, 'SP'], [`RIO ${F} (AH)`, 'RJ']]],
];

describe.each<Manda>(['PROMeiro', 'Teable'])('com o %s mandando no dia', (manda) => {
  const naTela = (dia: string, editor: string, esperado: [string, Praca][]) => esperado.map(([nome, praca]) => [dia, editor, nome, praca]).sort((a, b) => a.join().localeCompare(b.join()));

  it.each(CASOS)('%s: a pauta que veio de fora, sem publicar', async (_, cards, texto, esperado) => {
    const s = await subir({ manda, cards, pauta: [[D1, 'Rui Teixeira', texto]] });
    const certo = naTela(D1, 'Rui Teixeira', esperado);
    expect(s.ler(await s.doDia(D1))).toEqual(certo);
    expect(s.ler(await s.semanaDe(D1)).filter(([dia]) => dia === D1)).toEqual(certo);
  });

  it.each(CASOS)('%s: gravar sem mexer, publicar e ler de novo', async (_, cards, texto, esperado) => {
    const s = await subir({ manda, cards, pauta: [] });
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [texto, 'OBS: a trilha nova'])] as Dia['posicoes'] });
    const antes = await s.montar(D1);
    expect(antes.posicoes[0].demandas.map((d) => d.texto).filter((t) => !t.startsWith('OBS')).sort()).toEqual(texto.includes('REDE') ? [texto] : esperado.map(([nome]) => (texto === nome ? texto : nome)).sort());
    const gravado = await s.gravar(D1, antes);
    expect([gravado.posicoes, (await s.montar(D1)).posicoes]).toEqual([antes.posicoes, antes.posicoes]);
    await s.publicar(D1);
    const certo = naTela(D1, 'Rui Teixeira', esperado);
    expect(s.ler(await s.doDia(D1))).toEqual(certo);
    const primeira = s.publicadas();
    await s.gravar(D1, await s.montar(D1));
    await s.publicar(D1);
    expect(s.publicadas().slice(0, primeira.length)).toEqual(primeira);
    expect(s.ler(await s.doDia(D1))).toEqual(certo);
  });

  it('o card de SP escrito num dia e a linha sem praça no outro: ler o dia, ler a semana e publicar dão o mesmo', async () => {
    const s = await subir({ manda, cards: { SP: F }, pauta: [[D2, 'Elis Furtado', `${F} SP`]] });
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [F])] as Dia['posicoes'] });
    await s.publicar(D1);
    expect(s.publicadas()).toEqual([F]);
    const semana = [...(await s.semanaDe(D1)), ...(await s.semanaDe(D2))];
    expect(new Set(s.ler(semana).map((l) => l.join()))).toEqual(new Set([[D2, 'Elis Furtado', `${F} SP`, 'SP'].join()]));
    expect([s.ler(await s.doDia(D1)), s.ler(await s.doDia(D2))]).toEqual([[], [[D2, 'Elis Furtado', `${F} SP`, 'SP']]]);
  });

  it('a linha sem praça de outro dia só no rascunho: publicar não a troca pela do card de SP', async () => {
    const s = await subir({ manda, cards: { SP: F }, pauta: [] });
    await s.gravar(D2, { posicoes: [posicao('b', 'Elis Furtado', [`${F} SP`])] as Dia['posicoes'] });
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [F])] as Dia['posicoes'] });
    await s.publicar(D1);
    expect(s.publicadas()).toEqual([F]);
  });

  it('dar editor no mesmo dia não dobra a linha, e o desfazer a devolve', async () => {
    const s = await subir({ manda, cards: { SP: F }, pauta: [[D1, 'Rui Teixeira', `${F} SP`]] });
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [`${F} SP`]), posicao('b', 'Elis Furtado', [])] as Dia['posicoes'] });
    const antes = s.ler(await s.doDia(D1));
    const r = await s.pedir<{ demanda: { id: string }; volta: unknown }>('/api/pauta/escalar', { claquete: `${F} SP`, dia: D1, editor: 'Elis Furtado', de: { dia: D1, editor: 'Rui Teixeira' } });
    expect(s.ler(await s.doDia(D1))).toEqual([[D1, 'Elis Furtado', `${F} SP`, 'SP']]);
    await s.pedir('/api/pauta/escalar/desfazer', { dia: D1, demanda: r.demanda.id, editor: 'Elis Furtado', volta: r.volta });
    expect(s.ler(await s.doDia(D1))).toEqual(antes);
  });
});

describe('a marca de editada e as etiquetas', () => {
  const marcadas = async (s: Awaited<ReturnType<typeof subir>>) => (await s.doDia(D1)).filter((l) => l.tipo === 'claquete').map((l) => [l.nome ?? l.texto, !!l.editada, (l.etiquetas ?? []).length] as const).sort((a, b) => a[0].length - b[0].length);
  /** Um dia publicado antes de o servidor separar, com a marca e a etiqueta no nome de antes. */
  async function publicadoAntes(cards: Partial<Record<Praca, string>>, texto: string) {
    const s = await subir({ manda: 'PROMeiro', cards, pauta: [] });
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [texto])] as Dia['posicoes'] });
    await s.publicar(D1);
    s.db.prepare('UPDATE escala_publicacoes SET posicoes = ?').run(JSON.stringify([{ ...posicao('a', 'Rui Teixeira', [texto]), ilha: '', avisos: [] }]));
    s.db.prepare("DELETE FROM escala_demandas WHERE id <> 'a-d0'").run();
    s.db.prepare('UPDATE escala_demandas SET texto = ?').run(texto);
    s.db.prepare("INSERT INTO editadas (dia, claquete, estado, por_email, em) VALUES (?, ?, 'editada', 'x', 'x')").run(D1, texto.toUpperCase());
    s.db.prepare("INSERT INTO etiquetas_da_edicao (dia, claquete, etiqueta, por_email, em) VALUES (?, ?, 'aprovado', 'x', 'x')").run(D1, texto.toUpperCase());
    return s;
  }

  it('as da "PRACAS" valem nas duas linhas; desmarcar uma não mexe na outra, e publicar de novo as guarda', async () => {
    const s = await publicadoAntes({ G5: F, SP: F }, `${F} PRACAS`);
    expect(await marcadas(s)).toEqual([[F, true, 1], [`${F} SP`, true, 1]]);
    await s.pedir('/api/pauta/editada', { dia: D1, claquete: `${F} SP`, estado: 'entrada' });
    expect(await marcadas(s)).toEqual([[F, true, 1], [`${F} SP`, false, 1]]);
    await s.publicar(D1);
    expect(await marcadas(s)).toEqual([[F, true, 1], [`${F} SP`, false, 1]]);
  });

  it('só com o card de SP, gravar o recado no Montar e publicar não perdem as da linha sem praça', async () => {
    const s = await publicadoAntes({ SP: F }, F);
    const certo = [[`${F} SP`, true, 1]];
    expect(await marcadas(s)).toEqual(certo);
    await s.gravar(D1, { ...(await s.montar(D1)), recado: 'Reunião às 10h' });
    expect(await marcadas(s)).toEqual(certo);
    await s.publicar(D1);
    expect(await marcadas(s)).toEqual(certo);
    await s.pedir(`/api/montar-pauta/desfazer?dia=${D1}`, {});
    expect(await marcadas(s)).toEqual(certo);
    await s.pedir('/api/pauta/editada', { dia: D1, claquete: F, estado: 'entrada' });
    expect(await marcadas(s)).toEqual([[`${F} SP`, false, 1]]);
  });
});

describe('a "PRACAS" com as claquetes também escritas à parte', () => {
  it('a info dela passa às que estão à parte, sem repetir a igual, e fica gravada', async () => {
    const s = await subir({ manda: 'PROMeiro', cards: { G5: F, SP: F }, pauta: [] });
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [`${F} PRACAS`, 'OBS: a trilha nova']), posicao('b', 'Elis Furtado', [F, 'OBS: a trilha nova', `${F} SP`, 'OBS: versão curta'])] as Dia['posicoes'] });
    const certo = [[], [F, 'OBS: a trilha nova', `${F} SP`, 'OBS: versão curta', 'OBS: a trilha nova']];
    const textos = (d: Dia) => d.posicoes.map((p) => p.demandas.map((x) => x.texto));
    const lido = await s.montar(D1);
    expect(textos(lido)).toEqual(certo);
    expect(textos(await s.gravar(D1, lido))).toEqual(certo);
    expect(textos(await s.montar(D1))).toEqual(certo);
  });

  it('em "Para distribuir", com a mesma claquete na lista ou numa posição, cada card aparece uma vez', async () => {
    const s = await subir({ manda: 'PROMeiro', cards: { G5: F, SP: F }, pauta: [] });
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [])] as Dia['posicoes'] });
    await s.pedir(`/api/montar-pauta/para-distribuir?dia=${D1}`, { texto: `${F} PRACAS\n${F}` });
    const lista = async () => (await s.montar(D1)).paraDistribuir.map((d) => d.texto).sort();
    expect(await lista()).toEqual([F, `${F} SP`]);
    const [aSP] = (await s.montar(D1)).paraDistribuir.filter((d) => d.texto.endsWith('SP'));
    await s.pedir(`/api/montar-pauta/levar?dia=${D1}`, { id: aSP.id, posicao: 'a' });
    expect(await lista()).toEqual([F]);
    await s.pedir(`/api/montar-pauta/para-distribuir?dia=${D1}`, { texto: `${F} PRACAS` });
    expect(await lista()).toEqual([F]);
  });
});
