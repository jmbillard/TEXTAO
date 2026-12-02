// @vitest-environment node
import { createServer, type Server } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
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
