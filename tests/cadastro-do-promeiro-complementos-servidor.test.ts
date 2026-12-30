// @vitest-environment node
import { createServer, type Server } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';

/* Os complementos do cadastro do PROMeiro (#432): remover um designer só o inativa na cópia do Teable; as pastas das
   atrações calculadas pelo PROMeiro; o membro do Trello na linha do designer; a fila de reenvio da cópia; juntar
   atrações, o reconhecimento e a carga inicial seguem o cadastro do PROMeiro. Nomes, e-mails, ids e servidores
   inventados; o Teable e o Trello são falsos. */

const CHEFE = 'chefe@exemplo.com';
const LUNA = 'luna@exemplo.com';
type Linha = { id: string; fields: Record<string, unknown> };

let fechar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await fechar?.();
  fechar = null;
});
/** Desce o servidor de agora (para subir outro com o mesmo banco). */
async function descer() {
  await fechar?.();
  fechar = null;
}

async function subir({ env = {} as Record<string, unknown>, db = abrirBanco(':memory:'), teable = null as null | ((...a: unknown[]) => unknown), trello = null as null | ((u: string, i?: RequestInit) => Promise<Response>) } = {}) {
  const app = criarApp({
    db,
    env: { CADASTRO_ADMINS: CHEFE, ...env },
    ...(teable ? { buscarNoTeable: teable, abrirPg: (teable as unknown as { abrirPg: unknown }).abrirPg } : {}),
    ...(trello ? { trello: (e: unknown, deps: Record<string, unknown>) => criarTrello(e, { ...deps, buscar: trello }) } : {}),
    agendar: () => ({ unref() {} }),
  });
  await app.tabelasProntas;
  await app.pessoasProntas;
  const servidor: Server = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  fechar = async () => {
    await new Promise<void>((ok) => servidor.close(() => ok()));
    await app.fechar();
  };
  const como = (email: string) => (caminho: string, corpo?: unknown, method = corpo === undefined ? 'GET' : 'POST') =>
    fetch(base + caminho, { method, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }) });
  const chefe = como(CHEFE);
  const lista = async () => (await chefe('/api/cadastros')).json();
  return { app, db, chefe, luna: como(LUNA), lista };
}

const NOMES = { atracoes: 'cad_a', KEY_atracoes: 'key_a', redatores: 'red_r', KEY_redatores: 'key_r', editores: 'edi_e', KEY_editores: 'key_e', designers: 'des_d' };
const ENV = { ...TEABLE_FALSO, TEABLE_PG_ESQUEMA: 'bseFalso' };
const CAMPOS = { editores: [{ name: 'email', type: 'singleLineText' }], redatores: [{ name: 'email', type: 'singleLineText' }] };
const vazias = () => ({ atracoes: [] as Linha[], KEY_atracoes: [] as Linha[], redatores: [] as Linha[], KEY_redatores: [] as Linha[], editores: [] as Linha[], KEY_editores: [] as Linha[], designers: [] as Linha[] });

describe('remover um designer', () => {
  it('sai do PROMeiro; na cópia do Teable, fica marcado inativo', async () => {
    const linhas = { ...vazias(), designers: [{ id: 'recDesNina', fields: { designer: 'Nina Inventada', email: 'nina@exemplo.com', status: 'ativo', designer_ID: 'membroNina' } }] };
    const teable = teableFalso(NOMES, { registros: linhas });
    const { chefe, lista } = await subir({ teable, env: ENV });
    expect((await lista()).designers.map((d: { nome: string }) => d.nome)).toEqual(['Nina Inventada']);
    expect((await chefe('/api/cadastros/designers/recDesNina', undefined, 'DELETE')).status).toBe(200);
    expect((await lista()).designers).toEqual([]);
    expect(linhas.designers).toEqual([expect.objectContaining({ id: 'recDesNina', fields: expect.objectContaining({ designer: 'Nina Inventada', status: 'inativo' }) })]);
  });
});

describe('as pastas das atrações calculadas pelo PROMeiro', () => {
  // os servidores das pastas vêm da configuração (inventados aqui)
  const SERVIDORES = { PASTAS_SERVIDOR_VFX: 'srv-vfx-ficticio', PASTAS_SERVIDOR_PROMO_BER: 'srv-promo-ficticio' };

  it('sem o Teable, a atração nova tem as pastas no Windows e no Mac e o ano, e mudar a pasta recalcula', async () => {
    const { chefe, lista } = await subir({ env: SERVIDORES });
    const antes = await lista();
    // sem o Teable, a ficha pede as pastas digitadas do Projeto e do Output
    expect(antes.camposCaminho.map((c: { nome: string }) => c.nome)).toEqual(['projeto', 'output']);
    expect(antes.camposDasPastas).toEqual({ projeto: ['projeto'], output: ['output'] });
    const r = await chefe('/api/cadastros/atracoes', { nome: 'Show Inventado', keys: ['SHOW INVENTADO'], categoria: 'SHOWS', campos: { projeto: '//digitado/VFX/SHOWS/SHOW INVENTADO/2026', output: '/Volumes/EDIT_IN_PLACE/SHOWS/SHOW INVENTADO' } });
    expect(r.status).toBe(200);
    const { id } = await r.json();
    const show = (await lista()).atracoes.find((a: { id: string }) => a.id === id);
    expect(show.caminhos).toEqual({ projeto_win: '\\\\srv-vfx-ficticio\\VFX\\SHOWS\\SHOW INVENTADO\\2026', output_win: '\\\\srv-vfx-ficticio\\EDIT_IN_PLACE\\SHOWS\\SHOW INVENTADO' });
    expect(show.campos).toEqual({ projeto: '//digitado/VFX/SHOWS/SHOW INVENTADO/2026', output: '/Volumes/EDIT_IN_PLACE/SHOWS/SHOW INVENTADO' });
    expect((await chefe(`/api/cadastros/atracoes/${id}`, { campos: { projeto: '/Volumes/PROMO_BER/SHOWS/SHOW INVENTADO' } }, 'PATCH')).status).toBe(200);
    const mudado = (await lista()).atracoes.find((a: { id: string }) => a.id === id);
    expect(mudado.caminhos.projeto_win).toBe('\\\\srv-promo-ficticio\\promo_ber\\SHOWS\\SHOW INVENTADO');
  });

  /** Grava as fichas direto no SQLite, como um servidor de antes as deixou. */
  const gravadas = (db: ReturnType<typeof abrirBanco>, fichas: Record<string, Record<string, string>>) => {
    for (const [id, campos] of Object.entries(fichas)) db.prepare("INSERT INTO cadastro_registros (tabela, id, campos, criado_em) VALUES ('atracoes', ?, ?, '2026-11-20T12:00:00.000Z')").run(id, JSON.stringify(campos));
  };
  /** O banco com as tabelas do cadastro já criadas (a partida as cria). */
  const bancoJaUsado = async () => {
    const db = abrirBanco(':memory:');
    await subir({ db });
    await fechar?.();
    fechar = null;
    return db;
  };
  const NA_REDE = {
    recVfx: { atracao: 'Novela Inventada', projeto: '//srv-um/VFX/NOVELAS/NOVELA INVENTADA', projeto_win: '\\\\srv-um\\VFX\\NOVELAS\\NOVELA INVENTADA', output_win: '\\\\srv-um\\EDIT_IN_PLACE\\NOVELAS' },
    recPromo: { atracao: 'Festa Inventada', projeto: '//srv-dois/promo_ber/FESTA INVENTADA', projeto_win: '\\\\srv-dois\\promo_ber\\FESTA INVENTADA' },
  };

  it('sem o servidor na configuração, o Windows usa o dos caminhos das outras atrações; a configuração manda', async () => {
    const db = await bancoJaUsado();
    gravadas(db, NA_REDE);
    const { chefe, lista } = await subir({ db });
    const novo = async (nome: string, campos: Record<string, string>) => {
      const r = await chefe('/api/cadastros/atracoes', { nome, keys: [nome.toUpperCase()], campos, outra: true });
      expect(r.status, await r.clone().text()).toBe(200);
      const { id } = await r.json();
      return (await lista()).atracoes.find((a: { id: string }) => a.id === id).caminhos;
    };
    expect(await novo('Show do Mac', { projeto: '/Volumes/VFX/SHOWS/SHOW DO MAC', output: '/Volumes/EDIT_IN_PLACE/SHOWS/SHOW DO MAC' })).toEqual({ projeto_win: '\\\\srv-um\\VFX\\SHOWS\\SHOW DO MAC', output_win: '\\\\srv-um\\EDIT_IN_PLACE\\SHOWS\\SHOW DO MAC' });
    // o promo_ber tem o servidor dele
    expect(await novo('Gincana', { projeto: '/Volumes/PROMO_BER/GINCANA' })).toMatchObject({ projeto_win: '\\\\srv-dois\\promo_ber\\GINCANA' });
    // o servidor digitado fica
    expect(await novo('Corrida', { projeto: '//srv-digitado/VFX/CORRIDA' })).toMatchObject({ projeto_win: '\\\\srv-digitado\\VFX\\CORRIDA' });
    await fechar?.();
    fechar = null;
    const comConfiguracao = await subir({ db, env: SERVIDORES });
    const r = await (await comConfiguracao.chefe('/api/cadastros/atracoes', { nome: 'Leilão', keys: ['LEILAO'], campos: { projeto: '/Volumes/VFX/LEILAO' } })).json();
    expect((await comConfiguracao.lista()).atracoes.find((a: { id: string }) => a.id === r.id).caminhos.projeto_win).toBe('\\\\srv-vfx-ficticio\\VFX\\LEILAO');
  });

  it('a partida conserta as gravadas sem servidor, só nos calculados e sem nada na fila do Teable; de novo, não muda nada', async () => {
    const db = await bancoJaUsado();
    const quebrada = { atracao: 'Show do Mac', projeto: '/Volumes/VFX/SHOWS/SHOW DO MAC', projeto_win: '\\Volumes\\VFX\\SHOWS\\SHOW DO MAC', projeto_mac: '/Volumes/VFX/SHOWS/SHOW DO MAC', output: '/Volumes/EDIT_IN_PLACE/SHOWS', output_win: '\\Volumes\\EDIT_IN_PLACE\\SHOWS', output_mac: '/Volumes/EDIT_IN_PLACE/SHOWS' };
    gravadas(db, { ...NA_REDE, recMac: quebrada });
    db.exec('UPDATE cadastro_registros SET copiado = 1, no_teable = id');
    const linhas = vazias();
    linhas.atracoes.push(...Object.entries({ ...NA_REDE, recMac: quebrada }).map(([id, fields]) => ({ id, fields: { ...fields } })));
    const teable = teableFalso(NOMES, { registros: linhas, campos: CAMPOS });
    const campos = () => db.prepare('SELECT id, campos FROM cadastro_registros ORDER BY id').all().map((l: { id: string; campos: string }) => [l.id, JSON.parse(l.campos)]);
    const antes = Object.fromEntries(campos());
    const { lista } = await subir({ db, teable: teable as never, env: ENV });
    await lista();
    await expect.poll(() => Object.fromEntries(campos()).recMac.projeto_win).toBe('\\\\srv-um\\VFX\\SHOWS\\SHOW DO MAC');
    const depois = campos();
    expect(Object.fromEntries(depois)).toEqual({ ...antes, recMac: { ...antes.recMac, projeto_win: '\\\\srv-um\\VFX\\SHOWS\\SHOW DO MAC', output_win: '\\\\srv-um\\EDIT_IN_PLACE\\SHOWS' } });
    expect(db.prepare("SELECT COUNT(*) AS n FROM cadastro_fila").get().n).toBe(0);
    expect(linhas.atracoes.find((l) => l.id === 'recMac')?.fields.projeto_win).toBe('\\Volumes\\VFX\\SHOWS\\SHOW DO MAC');
    await fechar?.();
    fechar = null;
    await (await subir({ db, teable: teable as never, env: ENV })).lista();
    expect(campos()).toEqual(depois);
  });

  const naRede = (servidor: string, nome: string, volume = 'VFX') => ({ atracao: nome, projeto: `//${servidor}/${volume}/${nome}`, projeto_win: `\\\\${servidor}\\${volume}\\${nome}` });
  const DO_MAC = { atracao: 'Quiz', projeto: '/Volumes/VFX/QUIZ', projeto_win: '\\Volumes\\VFX\\QUIZ', output: '/Volumes/EDIT_IN_PLACE/QUIZ', output_win: '\\Volumes\\EDIT_IN_PLACE\\QUIZ' };
  const campoDe = (db: ReturnType<typeof abrirBanco>, id: string, campo: string) => JSON.parse(db.prepare('SELECT campos FROM cadastro_registros WHERE id = ?').get(id).campos)[campo];
  const partir = async (fichas: Record<string, Record<string, string>>) => {
    const db = await bancoJaUsado();
    gravadas(db, fichas);
    const s = await subir({ db });
    await s.lista();
    return { ...s, db };
  };

  it('com dois servidores no mesmo volume, a partida usa o mais usado, também no Output sem servidor próprio', async () => {
    const { db } = await partir({ r1: naRede('srv-velho', 'A'), r2: naRede('srv-novo', 'B'), r3: naRede('srv-novo', 'C'), rq: DO_MAC });
    expect(campoDe(db, 'rq', 'projeto_win')).toBe('\\\\srv-novo\\VFX\\QUIZ');
    expect(campoDe(db, 'rq', 'output_win')).toBe('\\\\srv-novo\\EDIT_IN_PLACE\\QUIZ');
  });

  it('o servidor do EDIT_IN_PLACE serve ao VFX sem servidor próprio; o empate no promo_ber só segura o promo_ber', async () => {
    const noPromo = { atracao: 'Gincana', projeto: '/Volumes/PROMO_BER/GINCANA', projeto_win: '\\Volumes\\PROMO_BER\\GINCANA' };
    const { db } = await partir({ r1: { atracao: 'A', output: '//srv-um/EDIT_IN_PLACE/A' }, r2: naRede('srv-dois', 'B', 'promo_ber'), r3: naRede('srv-tres', 'C', 'promo_ber'), rq: DO_MAC, rp: noPromo });
    expect(campoDe(db, 'rq', 'projeto_win')).toBe('\\\\srv-um\\VFX\\QUIZ');
    expect(campoDe(db, 'rp', 'projeto_win')).toBe('\\Volumes\\PROMO_BER\\GINCANA');
  });

  it('no empate, a partida não conserta, e a pasta salva usa o servidor da ficha mudada por último', async () => {
    const { db, chefe } = await partir({ recAtrUm: naRede('srv-um', 'A'), recAtrDois: naRede('srv-dois', 'B'), recAtrQuiz: DO_MAC });
    expect(campoDe(db, 'recAtrQuiz', 'projeto_win')).toBe('\\Volumes\\VFX\\QUIZ');
    const salvar = () => chefe('/api/cadastros/atracoes/recAtrQuiz', { campos: { projeto: '/Volumes/VFX/QUIZ' } }, 'PATCH');
    const mudar = (id: string, categoria: string) => chefe(`/api/cadastros/atracoes/${id}`, { categoria }, 'PATCH');
    expect((await mudar('recAtrDois', 'SHOWS')).status).toBe(200);
    expect((await salvar()).status).toBe(200);
    expect(campoDe(db, 'recAtrQuiz', 'projeto_win')).toBe('\\\\srv-dois\\VFX\\QUIZ');
    // o servidor que ela mesma tinha não conta: o empate segue entre as outras
    await new Promise((ok) => setTimeout(ok, 5));
    expect((await mudar('recAtrUm', 'SHOWS')).status).toBe(200);
    expect((await chefe('/api/cadastros/atracoes/recAtrQuiz', { campos: { projeto: '/Volumes/VFX/QUIZ/2026' } }, 'PATCH')).status).toBe(200);
    expect(campoDe(db, 'recAtrQuiz', 'projeto_win')).toBe('\\\\srv-um\\VFX\\QUIZ\\2026');
  });

  it('o caminho torto //Volumes/VFX nunca vira servidor, e ganha o certo na partida', async () => {
    const { db } = await partir({ r1: naRede('Volumes', 'TORTO'), r2: naRede('Volumes', 'TORTO DOIS'), r3: naRede('srv-um', 'CERTO'), rq: DO_MAC });
    expect(campoDe(db, 'rq', 'projeto_win')).toBe('\\\\srv-um\\VFX\\QUIZ');
    expect(campoDe(db, 'r1', 'projeto_win')).toBe('\\\\srv-um\\VFX\\TORTO');
    await fechar?.();
    fechar = null;
    expect(campoDe((await partir({ r1: naRede('Volumes', 'TORTO'), rq: DO_MAC })).db, 'rq', 'projeto_win')).toBe('\\Volumes\\VFX\\QUIZ');
  });

  it('com o Teable ligado, mudar a categoria ou o nome não traz de lá o Windows sem servidor', async () => {
    const linhas = vazias();
    linhas.atracoes.push({ id: 'recCerta', fields: naRede('srv-um', 'A') }, { id: 'recMac', fields: { ...DO_MAC } });
    const teable = teableFalso(NOMES, { registros: linhas, campos: CAMPOS });
    const { db, chefe, lista } = await subir({ teable: teable as never, env: ENV });
    await lista();
    await expect.poll(() => campoDe(db, 'recMac', 'projeto_win')).toBe('\\\\srv-um\\VFX\\QUIZ');
    for (const mudanca of [{ categoria: 'SHOWS' }, { nome: 'Quiz Novo' }]) {
      expect((await chefe('/api/cadastros/atracoes/recMac', mudanca, 'PATCH')).status).toBe(200);
      expect(campoDe(db, 'recMac', 'projeto_win')).toBe('\\\\srv-um\\VFX\\QUIZ');
      expect(campoDe(db, 'recMac', 'output_win')).toBe('\\\\srv-um\\EDIT_IN_PLACE\\QUIZ');
    }
    // o que o Teable calcula com o servidor continua valendo
    linhas.atracoes.find((l) => l.id === 'recMac')!.fields.projeto_win = '\\\\srv-da-formula\\VFX\\QUIZ';
    expect((await chefe('/api/cadastros/atracoes/recMac', { categoria: 'NOVELAS' }, 'PATCH')).status).toBe(200);
    expect(campoDe(db, 'recMac', 'projeto_win')).toBe('\\\\srv-da-formula\\VFX\\QUIZ');
  });

  it('sem o Teable, o bloco Pendências do Hoje não tem a linha dos recusados', async () => {
    const { chefe } = await subir();
    expect((await chefe('/api/cadastros/redatores', { nome: 'Rui Campos' })).status).toBe(200);
    const { pendencias } = await (await chefe('/api/inicio')).json();
    expect((pendencias as { id: string }[]).map((i) => i.id)).not.toContain('recusados');
  });

  it('com o Teable conectado, a cópia leva as pastas calculadas aos campos de texto de lá (as fórmulas ficam de fora)', async () => {
    const linhas = vazias();
    const teable = teableFalso(NOMES, {
      registros: linhas,
      // como lá: projeto_win e output_win são fórmulas das pastas digitadas; projeto_mac e ano_projeto, campos de texto
      formulas: { atracoes: { projeto_win: '{projeto}', output_win: '{output}' } },
      campos: { atracoes: [{ name: 'projeto_mac', type: 'singleLineText' }, { name: 'ano_projeto', type: 'singleLineText' }, { name: 'output_mac', type: 'formula', isComputed: true }] },
    });
    const { chefe, lista } = await subir({ teable, env: { ...ENV, ...SERVIDORES } });
    expect((await chefe('/api/cadastros/atracoes', { nome: 'Show Inventado', keys: ['SHOW INVENTADO'], campos: { projeto: '\\\\digitado\\VFX\\SHOW INVENTADO\\2026' } })).status).toBe(200);
    const la = linhas.atracoes[0].fields;
    expect(la).toMatchObject({ atracao: 'Show Inventado', projeto: '\\\\digitado\\VFX\\SHOW INVENTADO\\2026', projeto_mac: '/Volumes/VFX/SHOW INVENTADO/2026', ano_projeto: '2026' });
    expect(la).not.toHaveProperty('projeto_win');
    expect(la).not.toHaveProperty('output_mac');
    // no PROMeiro, o valor calculado pela regra das fórmulas
    expect((await lista()).atracoes[0].caminhos.projeto_win).toBe('\\\\srv-vfx-ficticio\\VFX\\SHOW INVENTADO\\2026');
  });
});

describe('a fila de reenvio da cópia', () => {
  it('o que falhou com o Teable fora vai sozinho quando ele volta, com as keys ligadas ao registro de lá', async () => {
    const linhas = vazias();
    const teable = teableFalso(NOMES, { registros: linhas, campos: CAMPOS }) as unknown as { estado: { fora: boolean } };
    const { app, chefe, lista } = await subir({ teable: teable as never, env: ENV });
    await lista();
    teable.estado.fora = true;
    const r = await chefe('/api/cadastros/atracoes', { nome: 'Novela Inventada', keys: ['NOVELA INVENTADA'], categoria: 'NOVELAS' });
    expect(r.status).toBe(200);
    const { id } = await r.json();
    expect((await chefe('/api/cadastros/redatores', { nome: 'Rui Campos' })).status).toBe(200);
    expect(linhas.atracoes).toEqual([]);
    expect((await app.reenviarOsCadastros()).pendentes).toBe(4);
    teable.estado.fora = false;
    expect(await app.reenviarOsCadastros()).toMatchObject({ pendentes: 0, presa: false });
    const atracao = linhas.atracoes.find((l) => l.fields.atracao === 'Novela Inventada')!;
    expect(atracao).toBeTruthy();
    expect(linhas.KEY_atracoes).toEqual([expect.objectContaining({ fields: expect.objectContaining({ key: 'NOVELA INVENTADA', atracoes: [{ id: atracao.id }] }) })]);
    expect(linhas.redatores.map((l) => l.fields.redator)).toEqual(['Rui Campos']);
    // no PROMeiro, a atração continua com o id dela (o do Teable fica guardado ao lado)
    expect((await lista()).atracoes.map((a: { id: string }) => a.id)).toEqual([id]);
    // a mudança depois do reenvio vai para o registro de lá
    expect((await chefe(`/api/cadastros/atracoes/${id}`, { categoria: 'SÉRIES' }, 'PATCH')).status).toBe(200);
    expect(atracao.fields.categoria).toBe('SÉRIES');
  });

  it('a cópia presa aparece no Sistema da Configuração', async () => {
    const linhas = vazias();
    const teable = teableFalso(NOMES, { registros: linhas, campos: CAMPOS }) as unknown as { estado: { fora: boolean } };
    const { app, chefe, lista } = await subir({ teable: teable as never, env: ENV });
    await lista();
    teable.estado.fora = true;
    expect((await chefe('/api/cadastros/editores', { nome: 'Edu Teixeira' })).status).toBe(200);
    const sistema = async () => (await (await chefe('/api/configuracao')).json()).copiaDosCadastros;
    expect(await sistema()).toMatchObject({ pendentes: 1, presa: false });
    await app.reenviarOsCadastros();
    await app.reenviarOsCadastros();
    expect(await sistema()).toMatchObject({ pendentes: 1, presa: true, erro: expect.stringContaining('fora do ar') });
    teable.estado.fora = false;
    await app.reenviarOsCadastros();
    expect(await sistema()).toMatchObject({ pendentes: 0, presa: false });
    expect(linhas.editores.map((l) => l.fields.editor)).toEqual(['Edu Teixeira']);
  });
});

describe('mexer num cadastro com o "criar" dele a caminho do Teable', () => {
  /** Cadastra com o Teable fora e deixa o "criar" do reenvio sem resposta: o Teable já gravou, e o PROMeiro ainda não sabe. */
  async function comOCriarACaminho(tipo: 'editores' | 'designers', nome: string) {
    const linhas = vazias();
    const falso = teableFalso(NOMES, { registros: linhas, campos: CAMPOS }) as unknown as { estado: { fora: boolean }; abrirPg: unknown } & ((u: string, i?: RequestInit) => Promise<unknown>);
    let gravou = () => {};
    let responder = () => {};
    let segurar = false;
    const teable = Object.assign(
      async (u: string, i?: RequestInit) => {
        const r = await falso(u, i);
        if (segurar && i?.method === 'POST') {
          segurar = false;
          await new Promise<void>((ok) => ((responder = ok), gravou()));
        }
        return r;
      },
      { abrirPg: falso.abrirPg },
    );
    const s = await subir({ teable: teable as never, env: ENV });
    await s.lista();
    falso.estado.fora = true;
    const r = await s.chefe(`/api/cadastros/${tipo}`, { nome });
    expect(r.status, await r.clone().text()).toBe(200);
    const id = (await s.lista())[tipo][0][tipo === 'designers' ? 'registro' : 'id'] as string;
    falso.estado.fora = false;
    segurar = true;
    const noTeable = new Promise<void>((ok) => (gravou = ok));
    const reenvio = s.app.reenviarOsCadastros();
    await noTeable;
    /** A resposta do "criar" chega, e o próximo ciclo da fila roda. */
    const chegar = async () => {
      responder();
      await reenvio;
      return s.app.reenviarOsCadastros();
    };
    return { ...s, linhas, id, chegar };
  }

  it('a mudança chega ao Teable', async () => {
    const { chefe, lista, linhas, id, chegar } = await comOCriarACaminho('editores', 'Edu Teixeira');
    expect((await chefe(`/api/cadastros/editores/${id}`, { email: 'edu@exemplo.com' }, 'PATCH')).status).toBe(200);
    expect(linhas.editores.map((l) => l.fields.email)).toEqual([undefined]);
    expect(await chegar()).toMatchObject({ pendentes: 0 });
    expect(linhas.editores.map((l) => l.fields)).toEqual([expect.objectContaining({ editor: 'Edu Teixeira', email: 'edu@exemplo.com' })]);
    expect((await lista()).editores).toEqual([expect.objectContaining({ id, email: 'edu@exemplo.com' })]);
  });

  it('o apagado sai do Teable', async () => {
    const { chefe, lista, linhas, id, chegar } = await comOCriarACaminho('editores', 'Edu Teixeira');
    expect((await chefe(`/api/cadastros/editores/${id}`, undefined, 'DELETE')).status).toBe(200);
    expect(linhas.editores).toHaveLength(1);
    expect(await chegar()).toMatchObject({ pendentes: 0 });
    expect(linhas.editores).toEqual([]);
    expect((await lista()).editores).toEqual([]);
  });

  it('o designer apagado fica inativo lá', async () => {
    const { chefe, linhas, id, chegar } = await comOCriarACaminho('designers', 'Nina Inventada');
    expect((await chefe(`/api/cadastros/designers/${id}`, undefined, 'DELETE')).status).toBe(200);
    expect(await chegar()).toMatchObject({ pendentes: 0 });
    expect(linhas.designers.map((l) => l.fields)).toEqual([expect.objectContaining({ designer: 'Nina Inventada', status: 'inativo' })]);
  });
});

describe('o item que o Teable recusa não segura a fila', () => {
  const UNICOS = { atracoes: ['atracao'], KEY_atracoes: ['key'], redatores: ['redator'], designers: ['designer'] };
  type Falso = { estado: { fora: boolean; pedidos: string[]; falhar: null | ((m: string, c: string, corpo: unknown) => boolean | number) } };
  /** O PROMeiro já carregado, e a key SHOW que só o Teable tem (criada lá depois da carga), de outra atração. */
  async function comKeyDeOutra({ db = abrirBanco(':memory:') } = {}) {
    const linhas = vazias();
    const teable = teableFalso(NOMES, { registros: linhas, campos: CAMPOS, unicos: UNICOS }) as unknown as Falso;
    const s = await subir({ db, teable: teable as never, env: ENV });
    await s.lista();
    linhas.atracoes.push({ id: 'recOutra', fields: { atracao: 'Show Antigo' } });
    linhas.KEY_atracoes.push({ id: 'recKOutra', fields: { key: 'SHOW', atracoes: [{ id: 'recOutra' }] } });
    const sistema = async () => (await (await s.chefe('/api/configuracao')).json()).copiaDosCadastros;
    const nova = async (nome: string, key: string) => (await (await s.chefe('/api/cadastros/atracoes', { nome, keys: [key], categoria: 'SHOWS' })).json()).id as string;
    return { ...s, linhas, teable, sistema, nova };
  }
  const nomes = (linhas: Linha[], campo: string) => linhas.map((l) => l.fields[campo]);

  it('a key repetida fica na fila com o motivo, e o redator de trás chega', async () => {
    const { app, chefe, linhas, teable, sistema } = await comKeyDeOutra();
    teable.estado.fora = true;
    await chefe('/api/cadastros/atracoes', { nome: 'Show Inventado', keys: ['SHOW'], categoria: 'SHOWS' });
    await chefe('/api/cadastros/redatores', { nome: 'Rui Campos' });
    teable.estado.fora = false;
    await app.reenviarOsCadastros();
    expect(nomes(linhas.atracoes, 'atracao')).toEqual(['Show Antigo', 'Show Inventado']);
    expect(nomes(linhas.redatores, 'redator')).toEqual(['Rui Campos']);
    expect(nomes(linhas.KEY_redatores, 'key')).toEqual(['RUI CAMPOS']);
    expect(await sistema()).toMatchObject({
      pendentes: 1,
      presa: false,
      esperandoRecusados: 0,
      recusados: [{ item: 'a key SHOW, da atração Show Inventado', motivo: expect.stringMatching(/outro registro com o mesmo valor.*key must have a unique value/), desde: expect.any(String) }],
    });
  });

  it('o bloco Pendências do Hoje avisa o recusado, sem contar quem só espera por ele, e a linha some quando ele entra', async () => {
    const { app, chefe, linhas } = await comKeyDeOutra();
    const doHoje = async () => ((await (await chefe('/api/inicio')).json()).pendencias as { id: string }[]).find((i) => i.id === 'recusados');
    expect(await doHoje()).toBeUndefined();
    await chefe('/api/cadastros/atracoes', { nome: 'Show Antigo', keys: ['ANTIGO'], categoria: 'SHOWS' });
    await app.reenviarOsCadastros();
    expect(await doHoje()).toMatchObject({ n: 1, nomes: ['a atração Show Antigo'], ir: { t: 'configuracao', pagina: 'sistema' } });
    linhas.atracoes[0].fields.atracao = 'Show Antigo de 2019';
    await app.reenviarOsCadastros();
    expect(await doHoje()).toBeUndefined();
  });

  it('com só recusados na fila, o cadastro novo e a mudança tentam na hora, sem tentar os recusados de novo', async () => {
    const { chefe, linhas, teable, nova, sistema } = await comKeyDeOutra();
    const id = await nova('Show Inventado', 'SHOW');
    expect(await sistema()).toMatchObject({ pendentes: 1, recusados: [expect.anything()] });
    teable.estado.pedidos.length = 0;
    await chefe('/api/cadastros/redatores', { nome: 'Rui Campos' });
    await chefe(`/api/cadastros/atracoes/${id}`, { categoria: 'SÉRIES' }, 'PATCH');
    expect(nomes(linhas.redatores, 'redator')).toEqual(['Rui Campos']);
    expect(linhas.atracoes.find((l) => l.fields.atracao === 'Show Inventado')?.fields.categoria).toBe('SÉRIES');
    expect(teable.estado.pedidos.filter((p) => p.startsWith('POST') && p.includes('KEY_atracoes'))).toEqual([]);
  });

  it('a key espera a atração recusada, sem ir com o vínculo vazio, e vai quando ela entra', async () => {
    const { app, chefe, linhas, sistema } = await comKeyDeOutra();
    // o mesmo nome de uma atração que só o Teable tem
    await chefe('/api/cadastros/atracoes', { nome: 'Show Antigo', keys: ['ANTIGO'], categoria: 'SHOWS' });
    await app.reenviarOsCadastros();
    expect(nomes(linhas.KEY_atracoes, 'key')).toEqual(['SHOW']);
    expect(await sistema()).toMatchObject({ pendentes: 2, presa: false, esperandoRecusados: 1, recusados: [{ item: 'a atração Show Antigo' }] });
    // a de lá muda de nome: o ciclo seguinte leva as duas, na ordem
    linhas.atracoes[0].fields.atracao = 'Show Antigo de 2019';
    expect(await app.reenviarOsCadastros()).toMatchObject({ pendentes: 0, recusados: [], esperandoRecusados: 0 });
    const chegou = linhas.atracoes.find((l) => l.fields.atracao === 'Show Antigo')!;
    expect(linhas.KEY_atracoes.find((l) => l.fields.key === 'ANTIGO')?.fields.atracoes).toEqual([{ id: chegou.id }]);
  });

  it('a mudança do mesmo registro espera a recusada; corrigir o valor no PROMeiro solta todas na hora', async () => {
    const { chefe, linhas, nova, sistema, lista } = await comKeyDeOutra();
    const id = await nova('Show Inventado', 'INVENTADO');
    const la = linhas.atracoes.find((l) => l.fields.atracao === 'Show Inventado')!;
    const mudar = (corpo: unknown) => chefe(`/api/cadastros/atracoes/${id}`, corpo, 'PATCH');
    await mudar({ nome: 'Show Antigo' });
    expect(await sistema()).toMatchObject({ pendentes: 1, recusados: [{ item: 'a atração Show Antigo' }] });
    await mudar({ categoria: 'SÉRIES' });
    expect(la.fields.categoria).toBe('SHOWS');
    expect(await sistema()).toMatchObject({ pendentes: 2, esperandoRecusados: 1 });
    await mudar({ nome: 'Show Corrigido' });
    expect(la.fields).toMatchObject({ atracao: 'Show Corrigido', categoria: 'SÉRIES' });
    expect(await sistema()).toMatchObject({ pendentes: 0, recusados: [] });
    expect((await lista()).atracoes.map((a: { nome: string }) => a.nome)).toEqual(['Show Corrigido']);
  });

  it('o Teable fora no meio para a fila ali, e nada se perde', async () => {
    const { app, chefe, linhas, teable, sistema } = await comKeyDeOutra();
    teable.estado.fora = true;
    await chefe('/api/cadastros/atracoes', { nome: 'Show Inventado', keys: ['SHOW'], categoria: 'SHOWS' });
    await chefe('/api/cadastros/redatores', { nome: 'Rui Campos' });
    await chefe('/api/cadastros/editores', { nome: 'Edu Teixeira' });
    teable.estado.fora = false;
    for (const status of [401, 403, 429, 503]) {
      teable.estado.falhar = (m, c) => (m === 'POST' && c.includes('_redatores') ? status : false);
      await app.reenviarOsCadastros();
      expect(linhas.redatores).toEqual([]);
      expect(linhas.editores).toEqual([]);
    }
    expect(await sistema()).toMatchObject({ pendentes: 4, presa: true, erro: expect.stringContaining('503'), recusados: [{ item: expect.stringContaining('SHOW') }] });
    teable.estado.falhar = null;
    expect(await app.reenviarOsCadastros()).toMatchObject({ pendentes: 1, presa: false });
    expect(nomes(linhas.editores, 'editor')).toEqual(['Edu Teixeira']);
  });

  it('a recusa resolvida no Teable vai no ciclo seguinte, e o registro do servidor só diz a recusa uma vez', async () => {
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const { app, linhas, nova } = await comKeyDeOutra();
      await nova('Show Inventado', 'SHOW');
      for (let i = 0; i < 4; i++) await app.reenviarOsCadastros();
      expect(avisos.mock.calls.filter(([t]) => /unique value/.test(String(t)))).toHaveLength(1);
      linhas.KEY_atracoes.length = 0;
      expect(await app.reenviarOsCadastros()).toMatchObject({ pendentes: 0, recusados: [] });
      const chegou = linhas.atracoes.find((l) => l.fields.atracao === 'Show Inventado')!;
      expect(linhas.KEY_atracoes).toEqual([expect.objectContaining({ fields: expect.objectContaining({ key: 'SHOW', atracoes: [{ id: chegou.id }] }) })]);
    } finally {
      avisos.mockRestore();
    }
  });

  it('o 400 em todos os itens não perde nenhum, e o aviso aparece', async () => {
    const { app, chefe, linhas, teable, sistema } = await comKeyDeOutra();
    teable.estado.falhar = (m) => (m === 'POST' ? 400 : false);
    for (const nome of ['Rui Campos', 'Rita Lopes']) await chefe('/api/cadastros/redatores', { nome });
    await chefe('/api/cadastros/editores', { nome: 'Edu Teixeira' });
    await app.reenviarOsCadastros();
    // os dois redatores e o editor recusados; as keys dos redatores esperam por eles
    expect(await sistema()).toMatchObject({ pendentes: 5, esperandoRecusados: 2, recusados: [{ item: 'o redator Rui Campos' }, { item: 'o redator Rita Lopes' }, { item: 'o editor Edu Teixeira' }] });
    teable.estado.falhar = null;
    expect(await app.reenviarOsCadastros()).toMatchObject({ pendentes: 0 });
    expect(nomes(linhas.redatores, 'redator')).toEqual(['Rui Campos', 'Rita Lopes']);
    expect(linhas.KEY_redatores.map((l) => (l.fields.redator as { id: string }[])[0].id)).toEqual(linhas.redatores.map((l) => l.id));
  });

  it('duas mudanças do mesmo registro na fila: mandar a primeira não traz de volta o valor velho da segunda', async () => {
    const { app, chefe, linhas, teable, nova, lista } = await comKeyDeOutra();
    const id = await nova('Show Inventado', 'INVENTADO');
    teable.estado.fora = true;
    await chefe(`/api/cadastros/atracoes/${id}`, { categoria: 'SÉRIES' }, 'PATCH');
    await chefe(`/api/cadastros/atracoes/${id}`, { nome: 'Show Renomeado' }, 'PATCH');
    teable.estado.fora = false;
    expect(await app.reenviarOsCadastros()).toMatchObject({ pendentes: 0 });
    expect(linhas.atracoes.find((l) => l.id === id)?.fields).toMatchObject({ atracao: 'Show Renomeado', categoria: 'SÉRIES' });
    expect((await lista()).atracoes).toEqual([expect.objectContaining({ nome: 'Show Renomeado', categoria: 'SÉRIES' })]);
  });

  it('trocar o nome de duas atrações com o Teable fora: as mudanças vão na ordem, cada uma com o valor dela', async () => {
    const { app, chefe, linhas, teable, nova } = await comKeyDeOutra();
    const a = await nova('Show Azul', 'AZUL');
    const b = await nova('Novela Verde', 'VERDE');
    teable.estado.fora = true;
    for (const [id, nome] of [[a, 'Provisório'], [b, 'Show Azul'], [a, 'Novela Verde']]) expect((await chefe(`/api/cadastros/atracoes/${id}`, { nome }, 'PATCH')).status).toBe(200);
    teable.estado.fora = false;
    expect(await app.reenviarOsCadastros()).toMatchObject({ pendentes: 0, recusados: [] });
    const nomeLa = (id: string) => linhas.atracoes.find((l) => l.id === id)?.fields.atracao;
    expect([nomeLa(a), nomeLa(b)]).toEqual(['Novela Verde', 'Show Azul']);
  });

  it('a key ligada a uma atração que não está no Teable nem na fila fica recusada, com o motivo', async () => {
    const { app, db, linhas, sistema } = await comKeyDeOutra();
    db.prepare("INSERT INTO cadastro_registros (tabela, id, campos, copiado, criado_em, no_teable) VALUES ('atracoes', 'recSolta', ?, 0, '', ''), ('keysAtracoes', 'recKSolta', ?, 0, '', '')").run(JSON.stringify({ atracao: 'Show Solto' }), JSON.stringify({ key: 'SOLTO', atracoes: [{ id: 'recSolta' }] }));
    db.exec("INSERT INTO cadastro_fila (tabela, id, op, em) VALUES ('keysAtracoes', 'recKSolta', 'criar', '2026-12-02T12:00:00.000Z')");
    await app.reenviarOsCadastros();
    expect(nomes(linhas.KEY_atracoes, 'key')).toEqual(['SHOW']);
    expect(await sistema()).toMatchObject({ pendentes: 1, recusados: [{ item: 'a key SOLTO, da atração Show Solto', motivo: expect.stringContaining('ainda não está no Teable') }] });
  });

  it('a fila presa de antes, sem a coluna da recusa, solta os de trás na versão nova', async () => {
    const db = abrirBanco(':memory:');
    const { chefe, linhas, teable } = await comKeyDeOutra({ db });
    teable.estado.fora = true;
    await chefe('/api/cadastros/atracoes', { nome: 'Show Inventado', keys: ['SHOW'], categoria: 'SHOWS' });
    await chefe('/api/cadastros/redatores', { nome: 'Rui Campos' });
    await descer();
    // a tabela como a versão anterior a criava, com a key já recusada muitas vezes
    db.exec(`CREATE TABLE antiga (seq INTEGER PRIMARY KEY AUTOINCREMENT, tabela TEXT NOT NULL, id TEXT NOT NULL, op TEXT NOT NULL, no_teable TEXT NOT NULL DEFAULT '',
      campos TEXT NOT NULL DEFAULT '{}', tentativas INTEGER NOT NULL DEFAULT 0, erro TEXT NOT NULL DEFAULT '', em TEXT NOT NULL);
      INSERT INTO antiga SELECT seq, tabela, id, op, no_teable, campos, 900, 'O Teable respondeu 400', em FROM cadastro_fila;
      DROP TABLE cadastro_fila; ALTER TABLE antiga RENAME TO cadastro_fila;`);
    teable.estado.fora = false;
    const segundo = await subir({ db, teable: teable as never, env: ENV });
    expect(await segundo.app.reenviarOsCadastros()).toMatchObject({ pendentes: 1, presa: false, recusados: [{ item: 'a key SHOW, da atração Show Inventado' }] });
    expect(nomes(linhas.redatores, 'redator')).toEqual(['Rui Campos']);
  });
});

describe('o criar que pode ter gravado no Teable sem a resposta chegar (#648)', () => {
  type Falso = { estado: { fora: boolean; pedidos: string[]; falhar: null | ((m: string, c: string) => boolean | number); perderResposta: null | ((m: string, c: string) => boolean) } };
  async function comResposta({ db = abrirBanco(':memory:') } = {}) {
    const linhas = vazias();
    const teable = teableFalso(NOMES, { registros: linhas, campos: CAMPOS }) as unknown as Falso;
    const s = await subir({ db, teable: teable as never, env: ENV });
    await s.lista();
    const sistema = async () => (await (await s.chefe('/api/configuracao')).json()).copiaDosCadastros;
    const editor = async (nome: string) => expect((await s.chefe('/api/cadastros/editores', { nome })).status).toBe(200);
    return { ...s, linhas, teable, sistema, editor };
  }
  const editores = (linhas: { editores: Linha[] }) => linhas.editores.map((l) => l.fields.editor);
  /** Perde a resposta do primeiro criar nesta tabela. */
  const perderUma = (teable: Falso, tabela: string) => {
    teable.estado.perderResposta = (m, c) => {
      const perde = m === 'POST' && c.includes(tabela);
      if (perde) teable.estado.perderResposta = null;
      return perde;
    };
  };

  it('o ciclo seguinte liga ao registro que ficou lá, e a mudança feita no meio chega a ele', async () => {
    const { app, chefe, lista, linhas, teable } = await comResposta();
    perderUma(teable, '_atracoes');
    const { id } = await (await chefe('/api/cadastros/atracoes', { nome: 'Show Inventado', keys: ['SHOW'], categoria: 'SHOWS' })).json();
    expect((await chefe(`/api/cadastros/atracoes/${id}`, { nome: 'Show Renomeado', categoria: 'SÉRIES' }, 'PATCH')).status).toBe(200);
    await app.reenviarOsCadastros();
    expect(await app.reenviarOsCadastros()).toMatchObject({ pendentes: 0 });
    expect(linhas.atracoes.map((l) => l.fields)).toEqual([expect.objectContaining({ atracao: 'Show Renomeado', categoria: 'SÉRIES' })]);
    expect(linhas.KEY_atracoes.map((l) => l.fields.atracoes)).toEqual([[{ id: linhas.atracoes[0].id }]]);
    expect((await lista()).atracoes).toEqual([expect.objectContaining({ id, nome: 'Show Renomeado' })]);
  });

  it('a key se compara com o dono: liga à da atração dela, mesmo com o vínculo de lá fora de uma lista', async () => {
    const { app, chefe, linhas, teable } = await comResposta();
    linhas.KEY_atracoes.push({ id: 'recKOutra', fields: { key: 'SHOW', atracoes: [{ id: 'recOutra' }] } });
    perderUma(teable, '_KEY_atracoes');
    await chefe('/api/cadastros/atracoes', { nome: 'Show Inventado', keys: ['SHOW'], categoria: 'SHOWS' });
    const daAtracao = linhas.KEY_atracoes[1];
    daAtracao.fields.atracoes = (daAtracao.fields.atracoes as { id: string }[])[0];
    await app.reenviarOsCadastros();
    expect(await app.reenviarOsCadastros()).toMatchObject({ pendentes: 0 });
    expect(linhas.KEY_atracoes.map((l) => l.id)).toEqual(['recKOutra', daAtracao.id]);
  });

  it('o 408 e o 5xx também procuram antes de repetir; sem achar, criam', async () => {
    const { app, linhas, teable, editor } = await comResposta();
    for (const [status, nome] of [[408, 'Edu Teixeira'], [503, 'Bia Prado']] as const) {
      teable.estado.falhar = (m) => (m === 'POST' ? status : false);
      await editor(nome);
      teable.estado.falhar = null;
      teable.estado.pedidos.length = 0;
      expect(await app.reenviarOsCadastros()).toMatchObject({ pendentes: 0 });
      const daTabela = teable.estado.pedidos.filter((p) => p.endsWith('_editores/record'));
      expect(daTabela).toEqual([expect.stringMatching(/^GET/), expect.stringMatching(/^POST/)]);
    }
    expect(editores(linhas)).toEqual(['Edu Teixeira', 'Bia Prado']);
  });

  it('a marca sobrevive ao reinício, também na fila de um banco de antes dela', async () => {
    for (const antigo of [false, true]) {
      const db = abrirBanco(':memory:');
      const { linhas, teable, editor } = await comResposta({ db });
      perderUma(teable, '_editores');
      await editor('Edu Teixeira');
      await descer();
      if (antigo) db.exec("ALTER TABLE cadastro_fila DROP COLUMN talvez_gravou; UPDATE cadastro_fila SET campos = '{}'");
      const segundo = await subir({ db, teable: teable as never, env: ENV });
      await segundo.app.reenviarOsCadastros();
      expect(await segundo.app.reenviarOsCadastros()).toMatchObject({ pendentes: 0 });
      expect(editores(linhas)).toEqual(['Edu Teixeira']);
      await descer();
    }
  });

  it('com mais de um igual lá, não cria, mostra na Configuração, e liga quando fica um só', async () => {
    const { app, linhas, teable, sistema, editor } = await comResposta();
    perderUma(teable, '_editores');
    await editor('Edu Teixeira');
    linhas.editores.push({ id: 'recEduDeLa', fields: { editor: 'EDU  TEIXEIRA' } });
    await app.reenviarOsCadastros();
    await editor('Bia Prado');
    expect(editores(linhas)).toEqual(['Edu Teixeira', 'EDU  TEIXEIRA', 'Bia Prado']);
    expect(await sistema()).toMatchObject({ pendentes: 1, presa: false, recusados: [{ item: 'o editor Edu Teixeira', motivo: 'a tabela da cópia tem 2 registros iguais a este. Deixe só um lá, e a cópia vai em alguns minutos', conferir: true }] });
    linhas.editores.splice(0, 1);
    await app.reenviarOsCadastros();
    expect(await app.reenviarOsCadastros()).toMatchObject({ pendentes: 0, recusados: [] });
    expect(editores(linhas)).toEqual(['Edu Teixeira', 'Bia Prado']);
  });

  it('o registro de lá que já é de outro cadastro daqui não conta', async () => {
    const { app, chefe, linhas, teable } = await comResposta();
    const nova = async (nome: string, key: string) => expect((await chefe('/api/cadastros/atracoes', { nome, keys: [key], categoria: 'SHOWS', outra: true })).status).toBe(200);
    await nova('Show da Avó', 'AVO UM');
    teable.estado.fora = true;
    // o mesmo nome para a comparação, que não olha o acento
    await nova('Show da Avô', 'AVO DOIS');
    teable.estado.fora = false;
    expect(await app.reenviarOsCadastros()).toMatchObject({ pendentes: 0 });
    expect(linhas.atracoes.map((l) => l.fields.atracao)).toEqual(['Show da Avó', 'Show da Avô']);
  });
});

describe('a varredura dos cadastros que nunca chegaram ao Teable', () => {
  it('na subida com o Teable conectado, os de antes da fila entram nela, uma vez só', async () => {
    const db = abrirBanco(':memory:');
    const linhas = vazias();
    const teable = teableFalso(NOMES, { registros: linhas, campos: CAMPOS });
    const primeiro = await subir({ db, teable, env: ENV });
    await primeiro.lista();
    await descer();
    // o banco como era antes da fila (#423): a carga feita, nenhuma varredura, e um editor e um designer que ficaram
    // só no PROMeiro, sem o id do Teable e sem nada na fila
    db.exec('DELETE FROM cadastro_varreduras');
    const antigo = (tabela: string, id: string, campos: Record<string, unknown>) =>
      db.prepare("INSERT INTO cadastro_registros (tabela, id, campos, copiado, criado_em, no_teable) VALUES (?, ?, ?, 0, ?, '')").run(tabela, id, JSON.stringify(campos), new Date().toISOString());
    antigo('editores', 'recAntigoEdu', { editor: 'Edu Antigo' });
    antigo('designers', 'recAntigaLia', { designer: 'Lia Antiga', status: 'ativo' });
    const segundo = await subir({ db, teable, env: ENV });
    await segundo.lista();
    expect(linhas.editores.map((l) => l.fields.editor)).toEqual(['Edu Antigo']);
    expect(linhas.designers.map((l) => l.fields.designer)).toEqual(['Lia Antiga']);
    await descer();
    // a varredura ficou marcada: o que aparecer sem o id do Teable depois disso não é varrido de novo
    antigo('editores', 'recOutroAntigo', { editor: 'Outro Antigo' });
    const terceiro = await subir({ db, teable, env: ENV });
    await terceiro.lista();
    expect(linhas.editores.map((l) => l.fields.editor)).toEqual(['Edu Antigo']);
  });
});

describe('o membro do Trello na linha do designer', () => {
  const TRELLO = { TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroFalso', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP' };
  const trelloFalso = (pedidos: string[]) => async (endereco: string, init: RequestInit = {}) => {
    const u = new URL(endereco);
    const metodo = init.method ?? 'GET';
    pedidos.push(`${metodo} ${u.pathname}${u.searchParams.get('value') ? `=${u.searchParams.get('value')}` : ''}`);
    if (metodo === 'GET' && u.pathname === '/1/boards/quadroFalso/members')
      return Response.json([
        { id: 'membroLuna', fullName: 'Luna Prado', username: 'lunaprado' },
        { id: 'membroCaio', fullName: 'Caio Inventado', username: 'caioinv' },
      ]);
    return Response.json([]);
  };

  it('sem o Trello, a lista dos membros não aparece', async () => {
    const { chefe } = await subir();
    expect(await (await chefe('/api/cadastros/membros-do-trello')).json()).toEqual({ ligado: false, membros: [] });
  });

  it('com o Trello, a linha escolhe o membro do quadro, e o Pegar de um card com Trello põe esse membro no card', async () => {
    const pedidos: string[] = [];
    const { db, chefe, luna } = await subir({ env: TRELLO, trello: trelloFalso(pedidos) });
    expect(await (await chefe('/api/cadastros/membros-do-trello')).json()).toEqual({
      ligado: true,
      membros: [
        { id: 'membroCaio', nome: 'Caio Inventado', usuario: 'caioinv' },
        { id: 'membroLuna', nome: 'Luna Prado', usuario: 'lunaprado' },
      ],
    });
    const { registro } = await (await chefe('/api/cadastros/designers', { nome: 'Luna Prado', email: LUNA })).json();
    expect((await chefe(`/api/cadastros/designers/${registro}`, { membro: 'membroLuna' }, 'PATCH')).status).toBe(200);
    expect((await (await chefe('/api/cadastros')).json()).designers).toEqual([expect.objectContaining({ nome: 'Luna Prado', idNoTrello: 'membroLuna' })]);
    const agora = new Date().toISOString();
    db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, designers, card_id, entrada_em, criada_em, atualizada_em) VALUES ('prodComCard', 'INVENTADA 02/12', 'SP', 'entrada', '[]', 'c0ffee000000000000000432', ?, ?, ?)").run(agora, agora, agora);
    const r = await luna('/api/producoes/etapa', { producao: 'prodComCard', etapa: 'produzindo' });
    expect(r.status, await r.clone().text()).toBe(200);
    expect(pedidos).toContain('POST /1/cards/c0ffee000000000000000432/idMembers=membroLuna');
  });
});

describe('juntar atrações, o reconhecimento e a carga inicial seguem o cadastro do PROMeiro', () => {
  it('sem o Teable, juntar atrações grava no cadastro do PROMeiro: as keys passam, a que sai some', async () => {
    const { chefe, lista } = await subir();
    const a = await (await chefe('/api/cadastros/atracoes', { nome: 'A Clínica', keys: ['A CLINICA'], categoria: 'NOVELAS' })).json();
    const b = await (await chefe('/api/cadastros/atracoes', { nome: 'Clinica', keys: ['CLINICA'], categoria: 'NOVELAS', outra: true })).json();
    const r = await chefe('/api/correcoes/atracoes/juntar', { ids: [a.id, b.id], fica: a.id, nome: 'A Clínica' });
    expect(r.status, await r.clone().text()).toBe(200);
    const depois = await lista();
    expect(depois.atracoes).toEqual([expect.objectContaining({ id: a.id, nome: 'A Clínica', keys: [expect.objectContaining({ key: 'A CLINICA' }), expect.objectContaining({ key: 'CLINICA' })] })]);
    const v = await (await chefe('/api/vocabulario')).json();
    expect(v.programas).toEqual([expect.objectContaining({ nome: 'A Clínica', chaves: ['A CLINICA', 'CLINICA'] })]);
    // o desfazer recria a que saiu, no cadastro do PROMeiro, com a key dela
    const { registro } = await r.json();
    const d = await chefe('/api/correcoes/desfazer', { ids: [registro] });
    expect(d.status, await d.clone().text()).toBe(200);
    expect((await d.json()).certas).toHaveLength(1);
    expect((await lista()).atracoes.map((x: { nome: string; keys: { key: string }[] }) => [x.nome, x.keys.map((k) => k.key)])).toEqual([
      ['A Clínica', ['A CLINICA']],
      ['Clinica', ['CLINICA']],
    ]);
  });

  it('com o Teable, juntar grava no PROMeiro e copia para lá', async () => {
    const linhas = {
      ...vazias(),
      atracoes: [
        { id: 'recAtrA', fields: { atracao: 'A Clínica', categoria: 'NOVELAS' } },
        { id: 'recAtrB', fields: { atracao: 'Clinica', categoria: 'NOVELAS' } },
      ],
      KEY_atracoes: [
        { id: 'recKA', fields: { key: 'A CLINICA', atracoes: [{ id: 'recAtrA' }] } },
        { id: 'recKB', fields: { key: 'CLINICA', atracoes: [{ id: 'recAtrB' }] } },
      ],
    };
    const teable = teableFalso(NOMES, { registros: linhas });
    const { chefe, lista } = await subir({ teable, env: ENV });
    await lista();
    const r = await chefe('/api/correcoes/atracoes/juntar', { ids: ['recAtrA', 'recAtrB'], fica: 'recAtrA', nome: 'A Clínica' });
    expect(r.status, await r.clone().text()).toBe(200);
    expect((await lista()).atracoes.map((x: { nome: string; keys: { key: string }[] }) => [x.nome, x.keys.map((k) => k.key)])).toEqual([['A Clínica', ['A CLINICA', 'CLINICA']]]);
    expect(linhas.atracoes.map((l) => l.id)).toEqual(['recAtrA']);
    expect(linhas.KEY_atracoes.find((l) => l.id === 'recKB')?.fields.atracoes).toEqual([{ id: 'recAtrA' }]);
  });

  it('com o Teable conectado, o reconhecimento lê o cadastro do PROMeiro', async () => {
    const linhas = { ...vazias(), atracoes: [{ id: 'recAtrN', fields: { atracao: 'Novela Inventada', categoria: 'NOVELAS' } }], KEY_atracoes: [{ id: 'recKN', fields: { key: 'NOVELA INVENTADA', atracoes: [{ id: 'recAtrN' }] } }] };
    const teable = teableFalso(NOMES, { registros: linhas }) as unknown as { estado: { fora: boolean } };
    const { chefe, lista } = await subir({ teable: teable as never, env: ENV });
    await lista();
    // a mudança fica no PROMeiro mesmo com o Teable fora: o reconhecimento já a vê
    teable.estado.fora = true;
    expect((await chefe('/api/cadastros/atracoes/recAtrN', { nome: 'Novela Renomeada' }, 'PATCH')).status).toBe(200);
    expect((await chefe('/api/cadastros/redatores', { nome: 'Rui Campos' })).status).toBe(200);
    const v = await (await chefe('/api/vocabulario')).json();
    expect(v.programas.map((p: { nome: string }) => p.nome)).toEqual(['Novela Renomeada']);
    expect(v.redatores).toEqual([{ nome: 'Rui Campos', keys: ['RUI CAMPOS'], ativo: true }]);
  });

  it('a carga inicial com o PROMeiro já preenchido junta pelo nome', async () => {
    const db = abrirBanco(':memory:');
    // antes de ligar o Teable: o editor e o designer no PROMeiro
    const primeiro = await subir({ db });
    const caio = await (await primeiro.chefe('/api/cadastros/editores', { nome: 'Caio Prado', keys: ['CAIO'] })).json();
    expect((await primeiro.chefe(`/api/cadastros/editores/${caio.id}`, { email: 'caio@exemplo.com' }, 'PATCH')).status).toBe(200);
    expect((await primeiro.chefe('/api/cadastros/editores', { nome: 'Davi Local' })).status).toBe(200);
    expect((await primeiro.chefe('/api/cadastros/designers', { nome: 'Luna Prado', email: LUNA })).status).toBe(200);
    await fechar?.();
    fechar = null;
    const linhas = {
      ...vazias(),
      editores: [
        { id: 'recEdiCaio', fields: { editor: 'caio prado', editor_ID: 'opcaoCaio' } },
        { id: 'recEdiBia', fields: { editor: 'Bia Teable' } },
      ],
      KEY_editores: [{ id: 'recKBia', fields: { key: 'BIA', editor: [{ id: 'recEdiBia' }] } }],
      designers: [{ id: 'recDesLuna', fields: { designer: 'Luna Prado', status: 'ativo', designer_ID: 'membroLuna' } }],
    };
    const teable = teableFalso(NOMES, { registros: linhas, campos: CAMPOS });
    const segundo = await subir({ db, teable, env: ENV });
    const lido = await segundo.lista();
    // juntou o Caio (o do PROMeiro manda no nome e no e-mail), trouxe a Bia, ficou com o Davi
    expect(lido.editores.map((e: { nome: string; email: string; keys: { key: string }[] }) => [e.nome, e.email, e.keys.map((k) => k.key)])).toEqual([
      ['Bia Teable', '', ['BIA']],
      ['Caio Prado', 'caio@exemplo.com', ['CAIO']],
      ['Davi Local', '', []],
    ]);
    expect(lido.editores.find((e: { nome: string }) => e.nome === 'Caio Prado').id).toBe(caio.id);
    // o designer juntado ganha o membro do Trello que estava lá
    expect(lido.designers).toEqual([expect.objectContaining({ nome: 'Luna Prado', email: LUNA, idNoTrello: 'membroLuna' })]);
    // o que só o PROMeiro tinha vai para o Teable; o juntado recebe os campos do PROMeiro
    await segundo.app.reenviarOsCadastros();
    expect(linhas.editores.map((l) => l.fields.editor).sort()).toEqual(['Bia Teable', 'Caio Prado', 'Davi Local']);
    expect(linhas.editores.find((l) => l.id === 'recEdiCaio')?.fields).toMatchObject({ editor: 'Caio Prado', email: 'caio@exemplo.com', editor_ID: 'opcaoCaio' });
    expect(linhas.KEY_editores.some((l) => l.fields.key === 'CAIO' && (l.fields.editor as { id: string }[])[0].id === 'recEdiCaio')).toBe(true);
    expect(linhas.designers.find((l) => l.id === 'recDesLuna')?.fields).toMatchObject({ designer: 'Luna Prado', email: LUNA });
  });
});

describe('o reconhecimento pelo cadastro guarda o "ativo" dos redatores', () => {
  it('o redator inativo que veio do Teable continua inativo', async () => {
    // @ts-expect-error módulo JS sem tipos
    const { criarArmazemDosCadastros, vocabularioDoCadastro } = await import('../servidor/cadastro-do-promeiro.mjs');
    const armazem = criarArmazemDosCadastros(abrirBanco(':memory:'));
    armazem.criar('redatores', { redator: 'Rita Lopes', ativo: 'inativo' });
    armazem.criar('redatores', { redator: 'Rui Campos' });
    expect(vocabularioDoCadastro(armazem).redatores.map((r: { nome: string; ativo: boolean }) => [r.nome, r.ativo])).toEqual([
      ['Rita Lopes', false],
      ['Rui Campos', true],
    ]);
  });
});
