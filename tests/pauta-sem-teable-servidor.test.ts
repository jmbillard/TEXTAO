// @vitest-environment node
/* A Pauta da edição sem o Teable (#424, ADR 0013): o PROMeiro manda. Sem nenhuma conexão (nem a API nem o Postgres do
   Teable), a Pauta abre com os dias publicados no Montar a pauta (o SQLite do PROMeiro), a claquete marca a editada e as
   versões montadas, e a seção "para escalar" lista as Produções sem dia, que quem monta a pauta põe no dia e no editor.
   Com o Teable conectado, a carga inicial copia a pauta recente dele para o PROMeiro, uma vez só: desligado o Teable
   depois, os dias de antes continuam na Pauta. Nada vai à rede sem o Teable: o fetch dos testes recusa tudo. Nomes,
   e-mails e claquetes fictícios. */
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
import { porProducoes } from './fixtures/producoes-falsas';

const CHEFE = 'chefe@empresa.com';
const LIA = 'lia.edicao@empresa.com';
const ENV = { CADASTRO_ADMINS: CHEFE };
const ENV_COM_TEABLE = { ...ENV, ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };

const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const mais = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaMes = (iso: string) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
const AMANHA = mais(hoje, 1);

/** O que não é do Teable falso não sai: sem o Teable, nada vai à rede. */
const pedidosParaFora: string[] = [];
const semRede = async (url: string) => {
  pedidosParaFora.push(String(url));
  throw new Error(`sem rede nos testes: ${url}`);
};

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function subir({ env = ENV, db = abrirBanco(':memory:'), teable = null as ReturnType<typeof teableFalso> | null } = {}) {
  const app = criarApp({ db, env, buscarNoTeable: teable ?? semRede, abrirPg: teable?.abrirPg, buscarNoTeams: semRede });
  await app.tabelasProntas;
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  return { app, db, chefe: como(CHEFE), lia: como(LIA) };
}

type Linha = { id: string; dia: string; editor: string; tipo: string; texto: string; editada?: boolean; editando?: boolean; noRascunho?: boolean; producoes?: { id: string }[] };
type Leitura = { linhas: Linha[]; editores: string[]; origem: string; dias?: string[] };
const textos = (ls: Linha[]) => ls.map((l) => `${l.editor || '—'}: ${l.texto}`);

const NOVELA = `Novela Sol ${diaMes(AMANHA)}`;
const SHOW = `Show da Tarde ${diaMes(AMANHA)}`;
const RASCUNHO = [
  { id: 'pos-1', turno: 'manha', editor: 'Rui Teixeira', horario: '6h às 15h', demandas: [{ id: 'd-1', texto: `${NOVELA} (AH)` }] },
  { id: 'pos-2', turno: 'tarde', editor: 'Elis Furtado', horario: '14h às 22h53', demandas: [] },
];

describe('a Pauta da edição sem o Teable (#424)', () => {
  it('abre com o dia publicado no PROMeiro: os dias, as linhas e a origem; nada vai à rede', async () => {
    const { db, chefe, lia } = await subir();
    porProducoes(db, [NOVELA, SHOW], { perto: AMANHA });
    expect((await chefe(`/api/montar-pauta?dia=${AMANHA}`, { method: 'PUT', body: JSON.stringify({ posicoes: RASCUNHO }) })).status).toBe(200);
    // antes de publicar, o dia está vazio na Pauta (o rascunho não aparece), mas a Pauta abre
    const antes = await lia(`/api/pauta/dia?dia=${AMANHA}`);
    expect(antes.status).toBe(200);
    expect(((await antes.json()) as Leitura).linhas).toEqual([]);
    expect((await chefe(`/api/montar-pauta/publicar?dia=${AMANHA}`, { method: 'POST' })).status).toBe(200);
    const dia = (await (await lia(`/api/pauta/dia?dia=${AMANHA}`)).json()) as Leitura;
    expect(dia.origem).toBe('promeiro');
    expect(textos(dia.linhas)).toEqual([`Rui Teixeira: ${NOVELA} (AH)`]);
    expect(dia.linhas[0].producoes?.length).toBe(1);
    const semana = await lia(`/api/pauta/semana?inicio=${AMANHA}`);
    expect(semana.status).toBe(200);
    const s = (await semana.json()) as Leitura;
    expect(s.dias).toContain(AMANHA);
    expect(textos(s.linhas)).toEqual([`Rui Teixeira: ${NOVELA} (AH)`]);
    expect(pedidosParaFora).toEqual([]);
  });

  it('marca a editada e as versões montadas da claquete, sem o Teable', async () => {
    const { db, chefe } = await subir();
    const [producao] = porProducoes(db, [NOVELA], { perto: AMANHA });
    await chefe(`/api/montar-pauta?dia=${AMANHA}`, { method: 'PUT', body: JSON.stringify({ posicoes: RASCUNHO }) });
    await chefe(`/api/montar-pauta/publicar?dia=${AMANHA}`, { method: 'POST' });
    const claquete = `${NOVELA} (AH)`;
    const versao = await chefe('/api/pauta/versao', { method: 'POST', body: JSON.stringify({ producao, versao: 'A', montada: true, dia: AMANHA, claquete, versoes: ['A', 'H'] }) });
    expect(versao.status).toBe(200);
    expect(await versao.json()).toMatchObject({ montadas: ['A'], edicao: 'editando' });
    const editada = await chefe('/api/pauta/editada', { method: 'POST', body: JSON.stringify({ producao, dia: AMANHA, claquete, estado: 'editada', versoes: ['A', 'H'] }) });
    expect(editada.status).toBe(200);
    const dia = (await (await chefe(`/api/pauta/dia?dia=${AMANHA}`)).json()) as Leitura;
    expect(dia.linhas[0]).toMatchObject({ texto: claquete, editada: true });
    expect(pedidosParaFora).toEqual([]);
  });
});

/* A carga inicial (#424, o mesmo padrão do cadastro do #423): com o Teable conectado, a pauta recente do Postgres dele
   vem para o PROMeiro uma vez só; sem o Teable depois, os dias que vieram continuam na Pauta, e o dia publicado no
   PROMeiro vale por cima deles. */
describe('a carga inicial da pauta do Teable (#424)', () => {
  const sp = (d: string, h: string) => new Date(`${d}T${h}:00-03:00`).toISOString();
  const linhaDoTeable = (id: string, claquete: string, quem: string, dia: string) => ({
    id,
    fields: { claquete, key: claquete.toUpperCase(), editor: { id: `rec${quem.replace(/\W/g, '')}`, title: quem }, data: sp(dia, '00:00'), expediente_inicio: sp(dia, '06:00'), expediente_fim: sp(dia, '15:00'), anotacao: null, alterado_em: sp(hoje, '08:00') },
  });
  const ONTEM = mais(hoje, -1);
  const SHOW_ONTEM = `Show da Tarde ${diaMes(ONTEM)}`;

  it('copia a pauta recente uma vez; sem o Teable, os dias copiados continuam na Pauta', async () => {
    const db = abrirBanco(':memory:');
    const registros = { EDICAO_producao: [linhaDoTeable('recC1', SHOW_ONTEM, 'Gil Moura', ONTEM)] };
    const teable = teableFalso({ EDICAO_producao: 'pauta_pg' }, { registros });
    const com = await subir({ env: ENV_COM_TEABLE, db, teable });
    porProducoes(db, [SHOW_ONTEM], { perto: ONTEM });
    await (com.app as { pautaCarregada: Promise<unknown> }).pautaCarregada;
    expect(db.prepare('SELECT quantas FROM pauta_carga_feita').get()).toEqual({ quantas: 1 });
    // a carga não roda de novo: a linha nova do Teable não vem
    registros.EDICAO_producao.push(linhaDoTeable('recC2', `Novela Sol ${diaMes(ONTEM)}`, 'Gil Moura', ONTEM));
    await parar?.();
    const deNovo = await subir({ env: ENV_COM_TEABLE, db, teable });
    await (deNovo.app as { pautaCarregada: Promise<unknown> }).pautaCarregada;
    expect(db.prepare('SELECT quantas FROM pauta_carga_feita').get()).toEqual({ quantas: 1 });
    await parar?.();
    parar = null;
    // sem o Teable, o dia copiado continua na Pauta
    const sem = await subir({ db });
    const dia = (await (await sem.lia(`/api/pauta/dia?dia=${ONTEM}`)).json()) as Leitura;
    expect(dia.origem).toBe('promeiro');
    expect(textos(dia.linhas)).toEqual([`Gil Moura: ${SHOW_ONTEM}`]);
    // o dia publicado no PROMeiro vale por cima do que veio da carga
    porProducoes(db, [`Novela Sol ${diaMes(ONTEM)}`], { perto: ONTEM });
    await sem.chefe(`/api/montar-pauta?dia=${ONTEM}`, { method: 'PUT', body: JSON.stringify({ posicoes: [{ id: 'pos-9', turno: 'manha', editor: 'Rui Teixeira', horario: '6h às 15h', demandas: [{ id: 'd-9', texto: `Novela Sol ${diaMes(ONTEM)}` }] }] }) });
    await sem.chefe(`/api/montar-pauta/publicar?dia=${ONTEM}`, { method: 'POST' });
    const depois = (await (await sem.lia(`/api/pauta/dia?dia=${ONTEM}`)).json()) as Leitura;
    expect(textos(depois.linhas)).toEqual([`Rui Teixeira: Novela Sol ${diaMes(ONTEM)}`]);
  });
});

/* "Para escalar" (#424): as Produções sem dia, só para quem monta a pauta. Levar para o dia e o editor põe a claquete só
   no rascunho (decisão do usuário: a publicação, o histórico e o Teams não mudam); na Pauta, quem monta a pauta a vê no
   bloco do editor com a marca "no rascunho", e quem não monta não vê. O desfazer a devolve ao "para escalar". */
describe('"para escalar" na Pauta (#424)', () => {
  type ParaEscalar = { claquetes: { claquete: string; producoes: string[] }[] };
  type Montado = { estado: string; historico: unknown[]; posicoes: { demandas: { id: string; texto: string }[] }[] };
  const montar = async (chefe: (c: string, i?: RequestInit) => Promise<Response>) => {
    await chefe(`/api/montar-pauta?dia=${AMANHA}`, { method: 'PUT', body: JSON.stringify({ posicoes: RASCUNHO }) });
    await chefe(`/api/montar-pauta/publicar?dia=${AMANHA}`, { method: 'POST' });
  };

  /** O roteiro da Produção, direto no SQLite, com as versões lidas dele. */
  const porRoteiro = (db: ReturnType<typeof abrirBanco>, producao: string, lidas: unknown[] = []) => {
    db.prepare('INSERT INTO roteiros (id, meta, doc, versoes_lidas, n_artes, publico, dono_email, dono_nome, criado_em, atualizado_em) VALUES (?, ?, ?, ?, 0, 0, ?, ?, ?, ?)').run(`rot-${producao}`, '{}', '{}', JSON.stringify(lidas), CHEFE, 'Chefe', `${hoje}T12:00:00Z`, `${hoje}T12:00:00Z`);
    db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run(`rot-${producao}`, producao);
  };

  it('lista as Produções sem dia; a que já está no dia não; só quem monta a pauta vê', async () => {
    const { db, chefe, lia } = await subir();
    porProducoes(db, [NOVELA, SHOW], { perto: hoje });
    await montar(chefe);
    const r = await chefe('/api/pauta/para-escalar');
    expect(r.status).toBe(200);
    expect(((await r.json()) as ParaEscalar).claquetes.map((c) => c.claquete)).toEqual([SHOW]);
    expect((await lia('/api/pauta/para-escalar')).status).toBe(403);
  });

  it('cada claquete leva as versões lidas do roteiro dela, no "para escalar" e no Montar a pauta (o código das versões)', async () => {
    const { db, chefe } = await subir();
    const [producao] = porProducoes(db, [SHOW], { perto: hoje });
    const lidas = [{ codigo: 'H', rotulo: 'hoje', conhecida: true }];
    porRoteiro(db, producao, lidas);
    type ComVersoes = { claquetes: { versoesLidas: unknown; producoes: string[] }[] };
    const paraEscalar = (await (await chefe('/api/pauta/para-escalar')).json()) as ComVersoes;
    expect(paraEscalar.claquetes[0]).toMatchObject({ versoesLidas: lidas, producoes: [producao] });
    const montar = (await (await chefe(`/api/montar-pauta/claquetes?dia=${AMANHA}`)).json()) as ComVersoes & { producoesDoDia: { id: string; versoesLidas?: unknown }[] };
    expect(montar.claquetes[0]).toMatchObject({ versoesLidas: lidas, producoes: [producao] });
    expect(montar.producoesDoDia.find((p) => p.id === producao)).toMatchObject({ versoesLidas: lidas });
  });

  it('o Montar a pauta recebe só os campos que usa, das Produções que cruzam com o dia', async () => {
    const { db, chefe } = await subir();
    const [show] = porProducoes(db, [SHOW], { perto: hoje });
    const [semData] = porProducoes(db, ['Bastidores do Verao'], { perto: hoje });
    const duas = [...porProducoes(db, [`${NOVELA} SP`], { perto: hoje, praca: 'SP' }), ...porProducoes(db, [NOVELA], { perto: mais(hoje, -1), praca: 'RJ' })];
    porProducoes(db, ['Velha 1/1'], { perto: mais(hoje, -95) });
    for (const id of [show, semData]) porRoteiro(db, id);
    const r = await chefe(`/api/montar-pauta/claquetes?dia=${AMANHA}`);
    // o JSON cresce com as Produções de meses: vai comprimido
    expect(r.headers.get('content-encoding')).toBe('gzip');
    const montar = (await r.json()) as { claquetes: Record<string, unknown>[]; producoesDoDia: Record<string, unknown>[] };
    const daShow = montar.claquetes.find((c) => c.claquete === SHOW)!;
    expect(Object.keys(daShow).sort()).toEqual(['chave', 'claquete', 'etapa', 'noTrello', 'pracas', 'producoes']);
    // com mais de uma Produção, a que dá o apelido vai escrita
    expect(montar.claquetes.find((c) => (c.producoes as string[]).length === 2)).toMatchObject({ comApelido: duas[0] });
    expect(montar.producoesDoDia.map((p) => p.id).sort()).toEqual([show, semData, ...duas].sort());
    expect(Object.keys(montar.producoesDoDia.find((p) => p.id === show)!).sort()).toEqual(['claquete', 'entradaEm', 'id', 'praca', 'roteiro']);
    // o texto sem data só é claquete pelo Roteiro da Produção (#515)
    expect(montar.producoesDoDia.find((p) => p.id === semData)).toMatchObject({ roteiro: `rot-${semData}` });
  });

  it('a grafia da planilha da edição vai com a claquete, no Montar a pauta e no "para escalar" (#334)', async () => {
    // a linha da planilha é de semanas atrás: a claquete ainda está sem dia, e o código dela vale
    const VELHO = mais(hoje, -30);
    const { db, chefe } = await subir();
    db.prepare("INSERT INTO teable_copia (chave, dados, em) VALUES ('pauta-pg-linhas', ?, ?)").run(JSON.stringify({ dias: { [VELHO]: `${VELHO}T12:00:00Z` }, linhas: [{ id: 'recP1', claquete: `${SHOW} (NAH)`, dia: VELHO }] }), `${hoje}T12:00:00Z`);
    porProducoes(db, [SHOW], { perto: hoje });
    for (const rota of [`/api/montar-pauta/claquetes?dia=${AMANHA}`, '/api/pauta/para-escalar']) {
      const { claquetes } = (await (await chefe(rota)).json()) as { claquetes: { claquete: string; planilha?: string }[] };
      expect(claquetes.map((c) => [c.claquete, c.planilha]), rota).toEqual([[SHOW, `${SHOW} (NAH)`]]);
    }
  });

  it('a claquete de código solto no nome, posta no dia, fica ligada à Produção: na Pauta, no Montar e fora do "para escalar"', async () => {
    const { db, chefe, lia } = await subir();
    const CIRCO = `Circo Verde ${diaMes(AMANHA)}`;
    const [id] = porProducoes(db, [`${CIRCO} AH`], { perto: hoje });
    porProducoes(db, [NOVELA], { perto: hoje });
    await montar(chefe);
    expect((await chefe('/api/pauta/escalar', { method: 'POST', body: JSON.stringify({ claquete: `${CIRCO} AH`, dia: AMANHA, editor: 'Elis Furtado' }) })).status).toBe(200);
    const naPauta = async (quem: typeof chefe) => ((await (await quem(`/api/pauta/dia?dia=${AMANHA}`)).json()) as Leitura).linhas.filter((l) => l.editor === 'Elis Furtado').map((l) => [l.texto, l.producoes?.map((p) => p.id)]);
    const foraDasListas = async () => {
      for (const rota of ['/api/pauta/para-escalar', `/api/montar-pauta/claquetes?dia=${AMANHA}`]) expect(((await (await chefe(rota)).json()) as ParaEscalar).claquetes, rota).toEqual([]);
    };
    // o texto que a equipe recebe continua no padrão
    expect(await naPauta(chefe)).toEqual([[`${CIRCO} (AH)`, [id]]]);
    await foraDasListas();
    await chefe(`/api/montar-pauta/publicar?dia=${AMANHA}`, { method: 'POST' });
    expect(await naPauta(lia)).toEqual([[`${CIRCO} (AH)`, [id]]]);
    await foraDasListas();
  });

  it('a quarta chamada ("… D"), posta no dia ao lado da primeira, continua a quarta no texto gravado e na Pauta', async () => {
    const { db, chefe, lia } = await subir();
    const LUTA = `Luta Livre ${diaMes(AMANHA)}`;
    const [, quarta] = porProducoes(db, [LUTA, `${LUTA} D`, NOVELA], { perto: hoje });
    await montar(chefe);
    expect((await chefe('/api/pauta/escalar', { method: 'POST', body: JSON.stringify({ claquete: `${LUTA} D`, dia: AMANHA, editor: 'Elis Furtado' }) })).status).toBe(200);
    await chefe(`/api/montar-pauta/publicar?dia=${AMANHA}`, { method: 'POST' });
    const dia = (await (await lia(`/api/pauta/dia?dia=${AMANHA}`)).json()) as Leitura;
    expect(dia.linhas.filter((l) => l.editor === 'Elis Furtado').map((l) => [l.texto, l.producoes?.map((p) => p.id)])).toEqual([[`${LUTA} D`, [quarta]]]);
    // a primeira segue sem dia
    expect(((await (await chefe('/api/pauta/para-escalar')).json()) as ParaEscalar).claquetes.map((c) => c.claquete)).toEqual([LUTA]);
  });

  it('a chamada "… N", posta no dia ao lado da primeira: a linha "(N)" é dela, com a versão da pauta, e a primeira segue sem dia', async () => {
    const { db, chefe, lia } = await subir();
    const LUTA = `Luta Livre ${diaMes(AMANHA)}`;
    const [, letraN] = porProducoes(db, [LUTA, `${LUTA} N`, NOVELA], { perto: hoje });
    await montar(chefe);
    expect((await chefe('/api/pauta/escalar', { method: 'POST', body: JSON.stringify({ claquete: `${LUTA} N`, dia: AMANHA, editor: 'Elis Furtado' }) })).status).toBe(200);
    await chefe(`/api/montar-pauta/publicar?dia=${AMANHA}`, { method: 'POST' });
    const dia = (await (await lia(`/api/pauta/dia?dia=${AMANHA}`)).json()) as Leitura;
    expect(dia.linhas.filter((l) => l.editor === 'Elis Furtado').map((l) => [l.texto, l.producoes?.map((p) => p.id)])).toEqual([[`${LUTA} (N)`, [letraN]]]);
    expect(((await (await chefe('/api/pauta/para-escalar')).json()) as ParaEscalar).claquetes.map((c) => c.claquete)).toEqual([LUTA]);
  });

  it('levar para o dia publicado grava só no rascunho: a publicação e o histórico ficam; a Pauta mostra "no rascunho" só a quem monta', async () => {
    const { db, chefe, lia } = await subir();
    porProducoes(db, [NOVELA, SHOW], { perto: hoje });
    await montar(chefe);
    const r = await chefe('/api/pauta/escalar', { method: 'POST', body: JSON.stringify({ claquete: SHOW, dia: AMANHA, editor: 'rui teixeira' }) });
    expect(r.status).toBe(200);
    const levada = (await r.json()) as { demanda: { id: string; texto: string } };
    expect(levada).toMatchObject({ ok: true, editor: 'Rui Teixeira', demanda: { texto: SHOW } });
    expect(levada).not.toHaveProperty('publicado');
    // o rascunho tem a claquete; a publicação não mudou (o dia fica "alterado", com uma publicação só)
    const montado = (await (await chefe(`/api/montar-pauta?dia=${AMANHA}`)).json()) as Montado;
    expect(montado.posicoes[0].demandas.map((d) => d.texto)).toEqual([`${NOVELA} (AH)`, SHOW]);
    expect(montado.estado).toBe('alterado');
    expect(montado.historico).toHaveLength(1);
    // quem monta a pauta vê a claquete no bloco do Rui, marcada "no rascunho"; a Lia vê só o publicado
    const doChefe = (await (await chefe(`/api/pauta/dia?dia=${AMANHA}`)).json()) as Leitura & { linhas: (Linha & { noRascunho?: boolean })[] };
    expect(doChefe.linhas.map((l) => [l.editor, l.texto, !!l.noRascunho])).toEqual([
      ['Rui Teixeira', `${NOVELA} (AH)`, false],
      ['Rui Teixeira', SHOW, true],
    ]);
    expect(textos(((await (await lia(`/api/pauta/dia?dia=${AMANHA}`)).json()) as Leitura).linhas)).toEqual([`Rui Teixeira: ${NOVELA} (AH)`]);
    // a semana também
    const semana = (await (await chefe(`/api/pauta/semana?inicio=${AMANHA}`)).json()) as Leitura & { linhas: (Linha & { noRascunho?: boolean })[] };
    expect(semana.linhas.filter((l) => l.noRascunho).map((l) => l.texto)).toEqual([SHOW]);
    // ela saiu do "para escalar"
    expect(((await (await chefe('/api/pauta/para-escalar')).json()) as ParaEscalar).claquetes).toEqual([]);

    // o desfazer devolve a claquete ao "para escalar": sai do rascunho, e o dia volta a "publicado"
    const desfeito = await chefe('/api/pauta/escalar/desfazer', { method: 'POST', body: JSON.stringify({ dia: AMANHA, demanda: levada.demanda.id }) });
    expect(desfeito.status).toBe(200);
    expect(((await (await chefe(`/api/montar-pauta?dia=${AMANHA}`)).json()) as Montado).estado).toBe('publicado');
    expect(((await (await chefe('/api/pauta/para-escalar')).json()) as ParaEscalar).claquetes.map((c) => c.claquete)).toEqual([SHOW]);
    // de novo não acha; quem não monta a pauta não desfaz
    expect((await chefe('/api/pauta/escalar/desfazer', { method: 'POST', body: JSON.stringify({ dia: AMANHA, demanda: levada.demanda.id }) })).status).toBe(404);
    expect((await lia('/api/pauta/escalar/desfazer', { method: 'POST', body: JSON.stringify({ dia: AMANHA, demanda: levada.demanda.id }) })).status).toBe(403);
  });

  it('o editor sem posição no dia é recusado; quem não monta a pauta não leva; a claquete sem Produção não entra', async () => {
    const { db, chefe, lia } = await subir();
    porProducoes(db, [NOVELA, SHOW], { perto: hoje });
    await montar(chefe);
    expect((await chefe('/api/pauta/escalar', { method: 'POST', body: JSON.stringify({ claquete: SHOW, dia: AMANHA, editor: 'Ninguém Escalado' }) })).status).toBe(409);
    expect((await lia('/api/pauta/escalar', { method: 'POST', body: JSON.stringify({ claquete: SHOW, dia: AMANHA, editor: 'Rui Teixeira' }) })).status).toBe(403);
    expect((await chefe('/api/pauta/escalar', { method: 'POST', body: JSON.stringify({ claquete: 'Sem Produção 9/12', dia: AMANHA, editor: 'Rui Teixeira' }) })).status).toBe(422);
    expect((await chefe('/api/pauta/escalar', { method: 'POST', body: JSON.stringify({ claquete: SHOW, dia: 'ontem', editor: 'Rui Teixeira' }) })).status).toBe(400);
  });

  it('#515: a claquete sem data que veio de um roteiro é claquete na Pauta, publicada ou levada do "para escalar"', async () => {
    const { db, chefe } = await subir();
    const FESTIVAL = 'Festival Fict 2027 V2';
    const MOSTRA = 'Mostra Fict 2027';
    const ids = porProducoes(db, [FESTIVAL, MOSTRA], { perto: hoje });
    // as duas Produções vieram de um roteiro (o Roteiro ligado a elas)
    for (const [i, claquete] of [FESTIVAL, MOSTRA].entries()) {
      const rot = `rotFict${i}`;
      const meta = { claquete, titulo: '', programa: '', tipoPrograma: 'outro', dataExibicao: '', capitulo: null, edicao: '', praca: '', redator: '', editor: '', locutor: '', selo: '', duracaoAlvoSeg: null, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
      const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: fala inventada' }] }] };
      const agora = new Date().toISOString();
      expect((await chefe(`/api/roteiros/${rot}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: rot, meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora }, nArtes: 0 }) })).ok).toBe(true);
      db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run(rot, ids[i]);
    }
    await chefe(`/api/montar-pauta?dia=${AMANHA}`, { method: 'PUT', body: JSON.stringify({ posicoes: [{ ...RASCUNHO[0], demandas: [{ id: 'd-1', texto: FESTIVAL }] }, RASCUNHO[1]] }) });
    await chefe(`/api/montar-pauta/publicar?dia=${AMANHA}`, { method: 'POST' });
    // a sem data que ainda não está no dia aparece no "para escalar"; a publicada, não
    expect(((await (await chefe('/api/pauta/para-escalar')).json()) as ParaEscalar).claquetes.map((c) => c.claquete)).toEqual([MOSTRA]);
    expect((await chefe('/api/pauta/escalar', { method: 'POST', body: JSON.stringify({ claquete: MOSTRA, dia: AMANHA, editor: 'Rui Teixeira' }) })).status).toBe(200);
    const doChefe = (await (await chefe(`/api/pauta/dia?dia=${AMANHA}`)).json()) as Leitura;
    expect(doChefe.linhas.map((l) => [l.editor, l.texto, l.tipo, !!l.noRascunho, l.producoes?.length])).toEqual([
      ['Rui Teixeira', FESTIVAL, 'claquete', false, 1],
      ['Rui Teixeira', MOSTRA, 'claquete', true, 1],
    ]);
  });

  it('#515: a tarefa que está só no rascunho não aparece na Pauta, nem como continuação da info publicada', async () => {
    const { db, chefe } = await subir();
    porProducoes(db, [NOVELA], { perto: hoje });
    const INFO = 'INFORMAÇÕES COM A ANA,';
    const publicadas = [{ id: 'd-1', texto: `${NOVELA} (AH)` }, { id: 'd-2', texto: INFO }];
    await chefe(`/api/montar-pauta?dia=${AMANHA}`, { method: 'PUT', body: JSON.stringify({ posicoes: [{ ...RASCUNHO[0], demandas: publicadas }, RASCUNHO[1]] }) });
    await chefe(`/api/montar-pauta/publicar?dia=${AMANHA}`, { method: 'POST' });
    const comATarefa = [{ ...RASCUNHO[0], demandas: [...publicadas, { id: 'd-3', texto: 'COMUNICAÇÃO' }] }, RASCUNHO[1]];
    expect((await chefe(`/api/montar-pauta?dia=${AMANHA}`, { method: 'PUT', body: JSON.stringify({ posicoes: comATarefa }) })).status).toBe(200);
    const doChefe = (await (await chefe(`/api/pauta/dia?dia=${AMANHA}`)).json()) as Leitura;
    expect(doChefe.linhas.map((l) => [l.texto, l.tipo])).toEqual([
      [`${NOVELA} (AH)`, 'claquete'],
      [INFO, 'info'],
    ]);
  });

  it('no dia sem publicação, a claquete fica no rascunho', async () => {
    const { db, chefe } = await subir();
    porProducoes(db, [SHOW], { perto: hoje });
    await chefe(`/api/montar-pauta?dia=${AMANHA}`, { method: 'PUT', body: JSON.stringify({ posicoes: RASCUNHO }) });
    const r = await chefe('/api/pauta/escalar', { method: 'POST', body: JSON.stringify({ claquete: SHOW, dia: AMANHA, editor: 'Elis Furtado' }) });
    expect(await r.json()).toMatchObject({ ok: true, editor: 'Elis Furtado' });
    expect(((await (await chefe('/api/pauta/para-escalar')).json()) as ParaEscalar).claquetes).toEqual([]);
  });
});
