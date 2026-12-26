// @vitest-environment node
/* Mover a claquete de um dia ou de um editor para outro, na própria Pauta (`de` no POST /api/pauta/escalar), com o
   desfazer. Tudo no rascunho: a publicação não muda, e só quem monta a pauta vê a claquete no lugar novo. O servidor
   confere a permissão, a praça e se alguém mexeu antes. Nomes e claquetes fictícios. */
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
import { diaDaPautaAgora } from '../src/modelo/pauta';
import { porProducoes } from './fixtures/producoes-falsas';

const CHEFE = 'chefe@empresa.com';
const LIA = 'lia.edicao@empresa.com';
const PRODUTORA = 'nara.produtora@empresa.com';
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaMes = (iso: string) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
const AMANHA = mais(hoje, 1);
const DEPOIS = mais(hoje, 2);
const NOVELA = `Novela Sol ${diaMes(DEPOIS)}`;
const SHOW = `Show da Tarde ${diaMes(DEPOIS)}`;
const GALA = `Gala ${diaMes(DEPOIS)}`;

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function subir(db = abrirBanco(':memory:')) {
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
  const como = (email: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  return { db, chefe: como(CHEFE), lia: como(LIA), produtora: como(PRODUTORA) };
}
type Pedir = Awaited<ReturnType<typeof subir>>['chefe'];

const posicao = (id: string, editor: string, demandas: { id: string; texto: string }[] = [], turno = 'manha') => ({ id, turno, editor, horario: turno === 'manha' ? '6h às 15h' : '14h às 22h53', demandas });
const montar = async (pedir: Pedir, dia: string, posicoes: unknown[], publicar = true) => {
  expect((await pedir(`/api/montar-pauta?dia=${dia}`, { method: 'PUT', body: JSON.stringify({ posicoes }) })).status).toBe(200);
  if (publicar) expect((await pedir(`/api/montar-pauta/publicar?dia=${dia}`, { method: 'POST' })).status).toBe(200);
};
/** Amanhã com a Novela sem editor (e a info dela) e a Gala com o Rui; depois de amanhã, só com a Elis. */
async function doisDias(pedir: Pedir) {
  await montar(pedir, AMANHA, [posicao('a-1', 'Rui Teixeira', [{ id: 'd-gala', texto: GALA }]), posicao('a-2', '', [{ id: 'd-novela', texto: `${NOVELA} (AH)` }, { id: 'd-info', texto: 'ENTRA SÁBADO' }, { id: 'd-show', texto: SHOW }], 'tarde')]);
  await montar(pedir, DEPOIS, [posicao('b-1', 'Elis Furtado')]);
}
type Linha = { dia: string; editor: string; texto: string; tipo: string; noRascunho?: boolean; jaTeveDia?: boolean };
const ler = async (pedir: Pedir, dia: string) => ((await (await pedir(`/api/pauta/dia?dia=${dia}`)).json()) as { linhas: Linha[] }).linhas;
const claquetes = async (pedir: Pedir, dia: string) => (await ler(pedir, dia)).filter((l) => l.tipo === 'claquete').map((l) => [l.editor, l.texto, !!l.noRascunho, !!l.jaTeveDia]);
const estado = async (pedir: Pedir, dia: string) => ((await (await pedir(`/api/montar-pauta?dia=${dia}`)).json()) as { estado: string }).estado;
const levar = (pedir: Pedir, corpo: Record<string, unknown>) => pedir('/api/pauta/escalar', { method: 'POST', body: JSON.stringify(corpo) });
const desfazer = (pedir: Pedir, corpo: Record<string, unknown>) => pedir('/api/pauta/escalar/desfazer', { method: 'POST', body: JSON.stringify(corpo) });
const SEM_EDITOR = { dia: AMANHA, editor: '' };

describe('mover a claquete na Pauta', () => {
  it('no mesmo dia, dá editor à claquete que estava sem, com a info dela; quem não monta continua vendo o publicado', async () => {
    const { db, chefe, lia } = await subir();
    porProducoes(db, [NOVELA, SHOW, GALA], { perto: hoje });
    await doisDias(chefe);
    const r = await levar(chefe, { claquete: `${NOVELA} (AH)`, dia: AMANHA, editor: 'Rui Teixeira', de: SEM_EDITOR });
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: true, editor: 'Rui Teixeira', demanda: { id: 'd-novela' } });
    expect(await claquetes(chefe, AMANHA)).toEqual([
      ['Rui Teixeira', GALA, false, false],
      ['', SHOW, false, false],
      ['Rui Teixeira', `${NOVELA} (AH)`, true, true],
    ]);
    expect((await ler(chefe, AMANHA)).filter((l) => l.tipo === 'info').map((l) => l.editor)).toEqual(['Rui Teixeira']);
    expect(await claquetes(lia, AMANHA)).toEqual([
      ['Rui Teixeira', GALA, false, false],
      ['', `${NOVELA} (AH)`, false, false],
      ['', SHOW, false, false],
    ]);
    expect(await estado(chefe, AMANHA)).toBe('alterado');
  });

  it('de um dia para outro sai de um rascunho e entra no outro; o desfazer devolve ao mesmo lugar, e os dois dias voltam a "publicado"', async () => {
    const { db, chefe } = await subir();
    porProducoes(db, [NOVELA, SHOW, GALA], { perto: hoje });
    await doisDias(chefe);
    const r = (await (await levar(chefe, { claquete: `${NOVELA} (AH)`, dia: DEPOIS, editor: 'Elis Furtado', de: SEM_EDITOR })).json()) as { demanda: { id: string }; volta: unknown };
    expect(await claquetes(chefe, AMANHA)).toEqual([['Rui Teixeira', GALA, false, false], ['', SHOW, false, false]]);
    expect(await claquetes(chefe, DEPOIS)).toEqual([['Elis Furtado', `${NOVELA} (AH)`, true, true]]);
    expect([await estado(chefe, AMANHA), await estado(chefe, DEPOIS)]).toEqual(['alterado', 'alterado']);
    expect((await desfazer(chefe, { dia: DEPOIS, demanda: r.demanda.id, editor: 'Elis Furtado', volta: r.volta })).status).toBe(200);
    expect([await estado(chefe, AMANHA), await estado(chefe, DEPOIS)]).toEqual(['publicado', 'publicado']);
    expect(await claquetes(chefe, AMANHA)).toEqual([['Rui Teixeira', GALA, false, false], ['', `${NOVELA} (AH)`, false, false], ['', SHOW, false, false]]);
  });

  it.each([['N', '(N)'], ['Manut', '(MNT)']])('a "%s" muda de dia sem se confundir com a primeira, no dia de onde sai e no dia em que entra', async (fim, codigo) => {
    const { db, chefe } = await subir();
    porProducoes(db, [NOVELA, `${NOVELA} ${fim}`, GALA], { perto: hoje });
    const outra = `${NOVELA} ${codigo}`;
    await montar(chefe, AMANHA, [posicao('a-1', '', [{ id: 'd-primeira', texto: NOVELA }, { id: 'd-outra', texto: outra }])]);
    await montar(chefe, DEPOIS, [posicao('b-1', 'Elis Furtado', [{ id: 'd-gala', texto: GALA }])]);
    const r = (await (await levar(chefe, { claquete: outra, dia: DEPOIS, editor: 'Elis Furtado', de: SEM_EDITOR })).json()) as { demanda: { id: string } };
    expect(r.demanda.id).toBe('d-outra');
    expect((await claquetes(chefe, AMANHA)).map(([, texto]) => texto)).toEqual([NOVELA]);
    // a primeira também cabe no dia em que a outra entrou
    const segunda = (await (await levar(chefe, { claquete: NOVELA, dia: DEPOIS, editor: 'Elis Furtado', de: SEM_EDITOR })).json()) as { demanda: { id: string } | null };
    expect(segunda.demanda?.id).toBe('d-primeira');
    expect((await claquetes(chefe, DEPOIS)).map(([, texto]) => texto)).toEqual([GALA, outra, NOVELA]);
  });

  it('também troca de editor', async () => {
    const { db, chefe } = await subir();
    porProducoes(db, [NOVELA, SHOW, GALA], { perto: hoje });
    await doisDias(chefe);
    expect((await levar(chefe, { claquete: GALA, dia: DEPOIS, editor: 'Elis Furtado', de: { dia: AMANHA, editor: 'Rui Teixeira' } })).status).toBe(200);
    expect(await claquetes(chefe, DEPOIS)).toEqual([['Elis Furtado', GALA, true, true]]);
    expect((await claquetes(chefe, AMANHA)).map(([, texto]) => texto)).not.toContain(GALA);
  });

  it('recusa quando alguém mexeu antes: na ida, a claquete já com outro editor; na volta, já noutro lugar', async () => {
    const { db, chefe } = await subir();
    porProducoes(db, [NOVELA, SHOW, GALA], { perto: hoje });
    await doisDias(chefe);
    const r = (await (await levar(chefe, { claquete: NOVELA, dia: AMANHA, editor: 'Rui Teixeira', de: SEM_EDITOR })).json()) as { demanda: { id: string }; volta: unknown };
    const deNovo = await levar(chefe, { claquete: NOVELA, dia: DEPOIS, editor: 'Elis Furtado', de: SEM_EDITOR });
    expect(deNovo.status).toBe(409);
    expect(((await deNovo.json()) as { erro: string }).erro).toMatch(/já está com Rui Teixeira/);
    expect(await claquetes(chefe, DEPOIS)).toEqual([]);
    await levar(chefe, { claquete: NOVELA, dia: DEPOIS, editor: 'Elis Furtado', de: { dia: AMANHA, editor: 'Rui Teixeira' } });
    expect((await desfazer(chefe, { dia: AMANHA, demanda: r.demanda.id, editor: 'Rui Teixeira', volta: r.volta })).status).toBe(409);
    expect((await claquetes(chefe, DEPOIS)).map(([e]) => e)).toEqual(['Elis Furtado']);
  });

  it('só quem monta a pauta move, e o Produtor de uma praça só na claquete dela', async () => {
    const { db, chefe, lia, produtora } = await subir();
    porProducoes(db, [NOVELA], { perto: hoje, praca: 'RJ' });
    porProducoes(db, [SHOW, GALA], { perto: hoje, praca: 'SP' });
    await doisDias(chefe);
    const papel = await chefe('/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'adicionar', email: PRODUTORA, nome: 'Nara Produtora', papel: 'produtor-edicao', pracas: ['SP'] }) });
    expect(papel.status, await papel.clone().text()).toBe(200);
    const corpo = { claquete: NOVELA, dia: DEPOIS, editor: 'Elis Furtado', de: SEM_EDITOR };
    expect((await levar(lia, corpo)).status).toBe(403);
    expect((await levar(produtora, corpo)).status).toBe(403);
    expect((await levar(produtora, { ...corpo, claquete: SHOW })).status).toBe(200);
    // publicada, a linha do card de SP diz a praça
    expect(await claquetes(chefe, DEPOIS)).toEqual([['Elis Furtado', `${SHOW} SP`, true, true]]);
  });

  it('a que já está no dia de destino não entra duas vezes, e a origem fica como estava', async () => {
    const { db, chefe } = await subir();
    porProducoes(db, [NOVELA, SHOW, GALA], { perto: hoje });
    await doisDias(chefe);
    await montar(chefe, DEPOIS, [posicao('b-1', 'Elis Furtado', [{ id: 'd-outra', texto: NOVELA }])]);
    const r = await levar(chefe, { claquete: NOVELA, dia: DEPOIS, editor: 'Elis Furtado', de: SEM_EDITOR });
    expect(await r.json()).toMatchObject({ ok: true, demanda: null, jaNoDia: { editor: 'Elis Furtado' } });
    expect((await claquetes(chefe, AMANHA)).map(([, texto]) => texto)).toContain(`${NOVELA} (AH)`);
  });

  it('a claquete da carga inicial, sem posição no rascunho, ganha editor e some do "sem editor" só para quem monta', async () => {
    const db = abrirBanco(':memory:');
    const { chefe, lia } = await subir(db);
    porProducoes(db, [NOVELA], { perto: hoje });
    const daCarga = { id: 'recC1', dia: AMANHA, editor: '', tipo: 'claquete', texto: NOVELA, turno: null, versoes: [], semVersao: NOVELA };
    (db as { prepare: (s: string) => { run: (...v: unknown[]) => void } }).prepare('INSERT INTO pauta_carga (dia, ordem, linha) VALUES (?, 0, ?)').run(AMANHA, JSON.stringify(daCarga));
    await montar(chefe, DEPOIS, [posicao('b-1', 'Elis Furtado')]);
    const r = (await (await levar(chefe, { claquete: NOVELA, dia: DEPOIS, editor: 'Elis Furtado', de: SEM_EDITOR })).json()) as { demanda: { id: string }; volta: unknown };
    expect(await claquetes(chefe, AMANHA)).toEqual([]);
    expect(await claquetes(lia, AMANHA)).toEqual([['', NOVELA, false, false]]);
    expect(await claquetes(chefe, DEPOIS)).toEqual([['Elis Furtado', NOVELA, true, true]]);
    expect((await desfazer(chefe, { dia: DEPOIS, demanda: r.demanda.id, editor: 'Elis Furtado', volta: r.volta })).status).toBe(200);
    expect(await claquetes(chefe, AMANHA)).toEqual([['', NOVELA, false, false]]);
    expect(await claquetes(chefe, DEPOIS)).toEqual([]);
  });
});

describe('para o dia que ainda não foi publicado', () => {
  it('a que já tinha dia aparece com o editor novo, e não some da tela de quem monta', async () => {
    const { db, chefe } = await subir();
    porProducoes(db, [NOVELA, SHOW, GALA], { perto: hoje });
    await montar(chefe, AMANHA, [posicao('a-2', '', [{ id: 'd-novela', texto: NOVELA }], 'tarde')]);
    await montar(chefe, DEPOIS, [posicao('b-1', 'Elis Furtado', [{ id: 'd-gala', texto: GALA }])], false);
    expect((await levar(chefe, { claquete: NOVELA, dia: DEPOIS, editor: 'Elis Furtado', de: SEM_EDITOR })).status).toBe(200);
    expect(await claquetes(chefe, DEPOIS)).toEqual([['Elis Furtado', NOVELA, true, true]]);
  });
});

describe('o que está no rascunho sem editor', () => {
  it('a vaga e o "Para distribuir" vão à Pauta de quem monta, sem editor e no rascunho; a que entra agora nunca teve dia', async () => {
    const { db, chefe, lia } = await subir();
    porProducoes(db, [NOVELA, SHOW], { perto: hoje });
    await montar(chefe, AMANHA, [posicao('a-1', 'Rui Teixeira'), posicao('a-2', '', [{ id: 'd-novela', texto: NOVELA }], 'tarde')], false);
    expect((await chefe(`/api/montar-pauta/escolher?dia=${AMANHA}`, { method: 'POST', body: JSON.stringify({ claquete: SHOW }) })).status).toBe(200);
    expect(await claquetes(chefe, AMANHA)).toEqual([['', NOVELA, true, false], ['', SHOW, true, false]]);
    expect(await claquetes(lia, AMANHA)).toEqual([]);
    const r = (await (await levar(chefe, { claquete: SHOW, dia: AMANHA, editor: 'Rui Teixeira', de: SEM_EDITOR })).json()) as { demanda: { id: string }; volta: unknown };
    expect((await claquetes(chefe, AMANHA)).map(([, texto]) => texto)).toEqual([NOVELA]);
    expect((await desfazer(chefe, { dia: AMANHA, demanda: r.demanda.id, editor: 'Rui Teixeira', volta: r.volta })).status).toBe(200);
    expect(await claquetes(chefe, AMANHA)).toEqual([['', NOVELA, true, false], ['', SHOW, true, false]]);
  });
});

describe('o "para escalar" de quem monta', () => {
  it('traz também as que têm dia e estão sem editor, de hoje em diante; a que ganhou editor no rascunho sai', async () => {
    const { db, chefe } = await subir();
    porProducoes(db, [NOVELA, SHOW, GALA], { perto: hoje });
    await doisDias(chefe);
    await montar(chefe, mais(diaDaPautaAgora(), -1), [posicao('o-1', '', [{ id: 'd-ontem', texto: GALA }])]);
    const lerComDia = async () => ((await (await chefe('/api/pauta/para-escalar')).json()) as { comDia: Linha[] }).comDia.map((l) => [l.dia, l.texto]);
    expect(await lerComDia()).toEqual([[AMANHA, `${NOVELA} (AH)`], [AMANHA, SHOW]]);
    await levar(chefe, { claquete: SHOW, dia: DEPOIS, editor: 'Elis Furtado', de: SEM_EDITOR });
    expect(await lerComDia()).toEqual([[AMANHA, `${NOVELA} (AH)`]]);
  });
});

describe('as artes de cada designer na leitura da Pauta', () => {
  it('a Produção diz quantas artes são de cada um; a arte sem ninguém não conta para nenhum', async () => {
    const { db, lia, chefe } = await subir();
    const [id] = porProducoes(db, [GALA], { perto: hoje });
    (db as { prepare: (s: string) => { run: (...v: unknown[]) => void } })
      .prepare('UPDATE producoes SET designers = ?, artes = ?, designers_das_artes = ? WHERE id = ?')
      .run(JSON.stringify(['Lia Moraes', 'Davi Rocha']), JSON.stringify(['CHAMADA', 'VINHETA', 'LOGO']), JSON.stringify({ CHAMADA: ['Lia Moraes'], VINHETA: ['Lia Moraes', 'Davi Rocha'], FANTASMA: ['Davi Rocha'] }), id);
    await montar(chefe, AMANHA, [posicao('a-1', 'Rui Teixeira', [{ id: 'd-gala', texto: GALA }])]);
    const [linha] = (await ler(lia, AMANHA)) as unknown as { producoes: { artesDe?: Record<string, number> }[] }[];
    expect(linha.producoes[0].artesDe).toEqual({ 'Lia Moraes': 2, 'Davi Rocha': 1 });
  });
});
