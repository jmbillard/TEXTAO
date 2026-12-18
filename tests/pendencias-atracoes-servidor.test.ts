// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
import { darPapel } from './fixtures/papeis';
import type { EntradaDasPendencias } from '../src/modelo/pendencias';

/* A aba Atrações das Pendências (#600), com o servidor de verdade, o banco na memória e o Teable de mentira (atrações,
   keys e claquetes inventadas): a rota lista as atrações sem key ou sem categoria, com os palpites; gravar usa o
   cadastro de atrações, vira um passo dos Resolvidos, e o desfazer volta o valor de antes. A key gravada faz as
   Produções com aquela key acharem a atração. O projeto e o output (#601) vêm com a parte certa, até a pasta da
   categoria, e o caminho gravado vai ao campo digitado da atração, de onde saem as pastas que a ficha mostra. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', ARTES_acervo: 'acervo_pg' };
const CHEFE = 'chefe@empresa.com';
const ENV = { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, PASTAS_SERVIDOR_VFX: 'srv-ficticio', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_QUADRO: 'quadroFalso' };
const ARENA = 'Arena Fictícia';
const VALE = 'Copa do Vale';
/** As pastas de uma atração que não falta nada. */
const pastas = (pasta: string, categoria = 'ESPORTES') => ({ projeto: `\\\\srv-ficticio\\VFX\\PROJETOS\\${categoria}\\${pasta}`, output: `\\\\srv-ficticio\\EDIT_IN_PLACE\\OUTPUT\\${categoria}\\${pasta}` });

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

const linha = (id: string, n: number, claquete: string) => ({ id, fields: { card_ID: card(n), claquete, praca: 'SP', status: '["ENTRADA"]', designers: '[]', artes: 'VINHETA', data_entrada: ha(1), __last_modified_time: ha(1) } });

async function preparado() {
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: [linha('recUm', 1, 'ARENA 19/12 SP'), linha('recDois', 2, 'ARENA (Final) 20/12 SP'), linha('recTres', 3, 'OUTRA COISA 20/12 SP')], exibicoes: [], designers: [], ARTES_acervo: [] } });
  const abrirPg = async () => ({ query: async (sql: string, params: unknown[]) => ({ rows: await teable.consultar(sql, params) }), end: async () => {} });
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  await app.tabelasProntas;
  await app.releituraPronta;
  await app.pessoasProntas;
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const chefe = como(CHEFE);
  const post = (caminho: string, corpo: unknown, method = 'POST') => chefe(caminho, { method, body: JSON.stringify(corpo) });
  const ler = async () => (await (await chefe('/api/pendencias')).json()) as EntradaDasPendencias;
  const daAtracao = async (nome = ARENA) => (await ler()).itens.atracoes.find((a) => a.nome === nome);
  const cadastro = async () => (await (await chefe('/api/cadastros')).json()) as { atracoes: { id: string; nome: string; categoria: string; keys: { id: string; key: string }[]; campos: Record<string, string>; caminhos: Record<string, string> }[]; conflitos: { key: string }[] };
  /** Cadastra a atração; sem keys, a key de partida sai em seguida (o cadastro pede uma). */
  const cadastrar = async (nome: string, keys: string[], categoria = '', campos: Record<string, string> = {}) => {
    const feito = await (await post('/api/cadastros/atracoes', { nome, keys: keys.length ? keys : ['PROVISORIA'], categoria, outra: true, campos })).json();
    if (!keys.length) for (const k of (await cadastro()).atracoes.find((a) => a.id === feito.id)!.keys) await chefe(`/api/cadastros/atracoes/${feito.id}/keys/${k.id}`, { method: 'DELETE' });
    return feito.id as string;
  };
  await cadastrar('Copa do Bairro', ['COPA BAIRRO'], 'ESPORTES', pastas('COPA_DO_BAIRRO'));
  await cadastrar('Copa da Praia', ['COPA PRAIA'], 'ESPORTES', pastas('COPA_DA_PRAIA'));
  await cadastrar('Completa Inventada', ['COMPLETA'], 'SHOWS', pastas('COMPLETA', 'SHOWS'));
  const arena = await cadastrar(ARENA, [], '', pastas('ARENA', 'SEM'));
  return { db, como, chefe, post, ler, daAtracao, cadastro, cadastrar, arena };
}

describe('a aba Atrações das Pendências', () => {
  it('lista as atrações sem key ou sem categoria, com o palpite, as claquetes e as Produções que a key liga', async () => {
    const { ler, daAtracao } = await preparado();
    expect((await ler()).itens.atracoes.map((a) => a.nome)).toEqual([ARENA]);
    const a = (await daAtracao())!;
    expect(a.faltas).toEqual([{ campo: 'keys', palpite: { valor: ['ARENA'] } }, { campo: 'categoria' }]);
    expect(a.claquetes.sort()).toEqual(['ARENA (Final) 20/12 SP', 'ARENA 19/12 SP']);
    expect(a.ligaveis.map((p) => p.claquete).sort()).toEqual(['ARENA (Final) 20/12 SP', 'ARENA 19/12 SP']);
  });

  it('a key gravada tira a falta, liga as Produções da key e vira um passo; o desfazer tira a key', async () => {
    const { post, ler, daAtracao, cadastro, arena, chefe } = await preparado();
    const r = await post('/api/pendencias/atracao', { atracao: arena, campo: 'keys', valor: ['arena'] });
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ feito: true, passo: expect.any(String) });
    // a atração com outra falta continua na lista, só com ela
    expect((await daAtracao())!.faltas.map((f) => f.campo)).toEqual(['categoria']);
    expect((await cadastro()).atracoes.find((a) => a.id === arena)!.keys.map((k) => k.key)).toEqual(['ARENA']);
    // as Produções com a key acham a atração na leitura seguinte: saem das que a key liga e das sem atração
    expect((await daAtracao())!.ligaveis).toEqual([]);
    const blocos = (await (await chefe('/api/producoes/por-praca')).json()).blocos as { colunas: Record<string, { claquete: string; atracao: string }[]> }[];
    const cards = blocos.flatMap((b) => Object.values(b.colunas).flat());
    expect(cards.filter((c) => c.claquete.startsWith('ARENA')).map((c) => c.atracao)).toEqual([ARENA, ARENA]);
    expect(cards.find((c) => c.claquete.startsWith('OUTRA'))!.atracao).toBe('');

    const [passo] = (await ler()).itens.resolvidos;
    expect(passo).toMatchObject({ lista: 'atracoes', texto: `${ARENA}: keys ARENA`, itens: [{ verbo: 'Tirar as keys', naoDesfaz: null }] });
    expect((await post('/api/pendencias/desfazer', { passo: passo.id })).status).toBe(200);
    expect((await daAtracao())!.faltas.map((f) => f.campo)).toEqual(['keys', 'categoria']);
    expect((await cadastro()).atracoes.find((a) => a.id === arena)!.keys).toEqual([]);
    expect((await ler()).itens.resolvidos).toEqual([]);
  });

  it('a categoria gravada tira a atração da lista quando é a última falta; o desfazer volta a de antes', async () => {
    const { post, ler, daAtracao, arena } = await preparado();
    await post('/api/pendencias/atracao', { atracao: arena, campo: 'keys', valor: ['ARENA'] });
    expect((await post('/api/pendencias/atracao', { atracao: arena, campo: 'categoria', valor: 'ESPORTES' })).status).toBe(200);
    expect(await daAtracao()).toBeUndefined();
    const passo = (await ler()).itens.resolvidos.find((p) => p.texto.includes('categoria'))!;
    expect(passo.itens[0].verbo).toBe('Voltar sem categoria');
    expect((await post('/api/pendencias/desfazer', { passo: passo.id })).status).toBe(200);
    expect((await daAtracao())!.faltas.map((f) => f.campo)).toEqual(['categoria']);
  });

  it('a categoria trocada depois por outro caminho não se desfaz pelo passo', async () => {
    const { post, ler, arena } = await preparado();
    await post('/api/pendencias/atracao', { atracao: arena, campo: 'categoria', valor: 'ESPORTES' });
    expect((await post(`/api/cadastros/atracoes/${arena}`, { categoria: 'SHOWS' }, 'PATCH')).status).toBe(200);
    const [passo] = (await ler()).itens.resolvidos;
    expect(passo.itens[0].naoDesfaz).toMatch(/mudou/);
    expect((await post('/api/pendencias/desfazer', { passo: passo.id })).status).toBe(409);
  });

  it('a key que já é de outra atração pede a conferência; com o "Usar mesmo assim", grava e o conflito aparece no cadastro', async () => {
    const { post, cadastro, arena } = await preparado();
    const r = await post('/api/pendencias/atracao', { atracao: arena, campo: 'keys', valor: ['COPA BAIRRO'] });
    expect(await r.json()).toEqual({ conferir: 'COPA BAIRRO já é key de Copa do Bairro. Com a key em duas atrações, as Produções dessa key ficam em dúvida até o "fica com" da Configuração.' });
    expect((await cadastro()).atracoes.find((a) => a.id === arena)!.keys).toEqual([]);
    expect((await post('/api/pendencias/atracao', { atracao: arena, campo: 'keys', valor: ['COPA BAIRRO'], mesmoAssim: true })).status).toBe(200);
    expect((await cadastro()).conflitos.map((c) => c.key)).toEqual(['COPA BAIRRO']);
  });

  it('recusa o pedido sem valor e quem não é Administrador', async () => {
    const { post, db, como, arena } = await preparado();
    expect((await post('/api/pendencias/atracao', { atracao: arena, campo: 'keys', valor: [' '] })).status).toBe(400);
    expect((await post('/api/pendencias/atracao', { atracao: arena, campo: 'acervo', valor: 'sem' })).status).toBe(400);
    expect((await post('/api/pendencias/atracao', { atracao: 'recNaoExiste', campo: 'categoria', valor: 'SHOWS' })).status).toBe(404);
    darPapel(db, 'ana@empresa.com', 'designer');
    expect((await como('ana@empresa.com')('/api/pendencias/atracao', { method: 'POST', body: JSON.stringify({ atracao: arena, campo: 'categoria', valor: 'SHOWS' }) })).status).toBe(403);
  });
  it('o "Usar mesmo assim" avisa todas as keys que já são de outra atração, e não grava nenhuma antes', async () => {
    const { post, cadastro, arena } = await preparado();
    const r = await post('/api/pendencias/atracao', { atracao: arena, campo: 'keys', valor: ['ARENA', 'COPA BAIRRO', 'COPA PRAIA'] });
    expect(await r.json()).toEqual({ conferir: 'COPA BAIRRO já é key de Copa do Bairro; COPA PRAIA, de Copa da Praia. Com a key em duas atrações, as Produções dessas keys ficam em dúvida até o "fica com" da Configuração.' });
    expect((await cadastro()).atracoes.find((a) => a.id === arena)!.keys).toEqual([]);
  });

  it('a key escrita com "&" se compara pela regra única: a que já é de outra atração cai no "Usar mesmo assim", não numa recusa', async () => {
    const { post, chefe, cadastro, arena } = await preparado();
    const outra = (await cadastro()).atracoes.find((a) => a.nome === 'Completa Inventada')!.id;
    expect((await chefe(`/api/cadastros/atracoes/${outra}/keys`, { method: 'POST', body: JSON.stringify({ key: 'A&B' }) })).status).toBe(200);
    const r = await post('/api/pendencias/atracao', { atracao: arena, campo: 'keys', valor: ['a&b'] });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ conferir: expect.stringMatching(/^AEB já é key de Completa Inventada\./) });
  });

  it('o passo guarda as keys como o cadastro gravou, não como foram escritas', async () => {
    const { post, ler, arena } = await preparado();
    await post('/api/pendencias/atracao', { atracao: arena, campo: 'keys', valor: ['arêna', ' ARENA '] });
    const [passo] = (await ler()).itens.resolvidos;
    expect(passo.texto).toBe(`${ARENA}: keys ARENA`);
  });

  it('depois do "fica com" da Configuração, o desfazer das keys gravadas em conflito não tira a key de todo mundo', async () => {
    const { post, ler, cadastro, arena } = await preparado();
    await post('/api/pendencias/atracao', { atracao: arena, campo: 'keys', valor: ['COPA BAIRRO'], mesmoAssim: true });
    expect((await post('/api/cadastros/atracoes/ficar-com', { key: 'COPA BAIRRO', atracao: arena })).status).toBe(200);
    const [passo] = (await ler()).itens.resolvidos;
    expect(passo.itens[0].naoDesfaz).toMatch(/conflito da key COPA BAIRRO já foi resolvido/);
    expect((await post('/api/pendencias/desfazer', { passo: passo.id })).status).toBe(409);
    expect((await cadastro()).atracoes.find((a) => a.id === arena)!.keys.map((k) => k.key)).toEqual(['COPA BAIRRO']);
  });

  it('gravar pelas Pendências deixa no log a mesma linha que a Configuração deixa', async () => {
    const { post, arena } = await preparado();
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      await post('/api/pendencias/atracao', { atracao: arena, campo: 'keys', valor: ['ARENA'] });
      await post('/api/pendencias/atracao', { atracao: arena, campo: 'categoria', valor: 'ESPORTES' });
      const linhas = log.mock.calls.map((c) => String(c[0]));
      expect(linhas).toContain(`[cadastros] ${CHEFE} deu a key ARENA para ${arena}`);
      expect(linhas).toContain(`[cadastros] ${CHEFE} mudou a atração ${ARENA}: categoria`);
    } finally {
      log.mockRestore();
    }
  });

  it('o projeto e o output que faltam vêm com a parte certa, até a pasta da categoria; sem categoria, vazios', async () => {
    const { ler, daAtracao, cadastrar } = await preparado();
    await cadastrar(VALE, ['COPA VALE'], 'ESPORTES', { output: '' });
    await cadastrar('Festa Sem Categoria', ['FESTA SEM'], '', { projeto: '\\\\srv-ficticio\\VFX\\PROJETOS\\FESTA' });
    expect((await daAtracao(VALE))!.faltas).toEqual([
      { campo: 'projeto', palpite: { valor: '\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\', aviso: 'Complete o caminho' } },
      { campo: 'output', palpite: { valor: '\\\\srv-ficticio\\EDIT_IN_PLACE\\OUTPUT\\ESPORTES\\', aviso: 'Complete o caminho' } },
    ]);
    expect((await daAtracao('Festa Sem Categoria'))!.faltas).toEqual([{ campo: 'output' }, { campo: 'categoria' }]);
    // os caminhos de todas as atrações vão na entrada: o autocompletar e o servidor de cada volume
    expect((await ler()).caminhos).toContain('\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\COPA_DO_BAIRRO');
  });

  it('o caminho gravado vai ao campo digitado, a ficha mostra as pastas novas, e o desfazer volta sem o caminho', async () => {
    const { post, ler, daAtracao, cadastro, cadastrar } = await preparado();
    const vale = await cadastrar(VALE, ['COPA VALE'], 'ESPORTES');
    // no Mac: o cadastro calcula as pastas do Windows e do Mac
    const r = await post('/api/pendencias/atracao', { atracao: vale, campo: 'projeto', valor: ' /Volumes/VFX/PROJETOS/ESPORTES/COPA_DO_VALE ' });
    expect(r.status).toBe(200);
    // o cartão mostra o caminho de rede que o cadastro calculou
    expect(await r.json()).toMatchObject({ feito: true, passo: expect.any(String), gravado: '\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\COPA_DO_VALE' });
    expect((await daAtracao(VALE))!.faltas.map((f) => f.campo)).toEqual(['output']);
    const ficha = (await cadastro()).atracoes.find((a) => a.id === vale)!;
    expect(ficha.campos.projeto).toBe('/Volumes/VFX/PROJETOS/ESPORTES/COPA_DO_VALE');
    expect(ficha.caminhos.projeto_win).toBe('\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\COPA_DO_VALE');

    const [passo] = (await ler()).itens.resolvidos;
    expect(passo).toMatchObject({ lista: 'atracoes', texto: `${VALE}: projeto /Volumes/VFX/PROJETOS/ESPORTES/COPA_DO_VALE`, itens: [{ verbo: 'Voltar sem projeto', naoDesfaz: null }] });
    expect((await post('/api/pendencias/desfazer', { passo: passo.id })).status).toBe(200);
    expect((await daAtracao(VALE))!.faltas.map((f) => f.campo)).toEqual(['projeto', 'output']);
    const desfeita = (await cadastro()).atracoes.find((a) => a.id === vale)!;
    expect(desfeita.campos.projeto).toBe('');
    expect(desfeita.caminhos.projeto_win).toBe('');
  });

  it('o caminho sem servidor, volume ou letra de disco é recusado; o mudado depois não se desfaz pelo passo', async () => {
    const { post, ler, cadastrar, cadastro } = await preparado();
    const vale = await cadastrar(VALE, ['COPA VALE'], 'ESPORTES');
    const sem = await post('/api/pendencias/atracao', { atracao: vale, campo: 'output', valor: 'OUTPUT\\ESPORTES\\COPA' });
    expect(sem.status).toBe(400);
    expect((await sem.json()).erro).toMatch(/caminho inteiro/);
    expect((await cadastro()).atracoes.find((a) => a.id === vale)!.campos.output).toBe('');

    expect((await post('/api/pendencias/atracao', { atracao: vale, campo: 'output', valor: 'Z:\\OUTPUT\\ESPORTES\\COPA_DO_VALE' })).status).toBe(200);
    expect((await post(`/api/cadastros/atracoes/${vale}`, { campos: { output: 'Z:\\OUTPUT\\OUTRA' } }, 'PATCH')).status).toBe(200);
    const [passo] = (await ler()).itens.resolvidos;
    expect(passo.itens[0].naoDesfaz).toMatch(/O output mudou desde então/);
    expect((await post('/api/pendencias/desfazer', { passo: passo.id })).status).toBe(409);
  });

  it('a pasta local e o caminho que começa numa pasta são recusados, como na tela', async () => {
    const { post, cadastrar } = await preparado();
    const vale = await cadastrar(VALE, ['COPA VALE'], 'ESPORTES');
    for (const valor of ['/Users/fulano/Desktop/COPA_DO_VALE', '/VFX/PROJETOS/ESPORTES/COPA_DO_VALE', '\\VFX\\PROJETOS\\ESPORTES\\COPA_DO_VALE']) {
      const r = await post('/api/pendencias/atracao', { atracao: vale, campo: 'projeto', valor });
      expect(r.status, valor).toBe(400);
      expect((await r.json()).erro).toBe('O projeto é o caminho inteiro, desde o servidor, o volume ou a letra do disco.');
    }
  });

  it('não grava por cima do caminho que outra pessoa gravou na ficha com a tela aberta', async () => {
    const { post, cadastrar, cadastro } = await preparado();
    const vale = await cadastrar(VALE, ['COPA VALE'], 'ESPORTES');
    const daFicha = '\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\COPA_VALE_DA_FICHA';
    expect((await post(`/api/cadastros/atracoes/${vale}`, { campos: { projeto: daFicha } }, 'PATCH')).status).toBe(200);
    const r = await post('/api/pendencias/atracao', { atracao: vale, campo: 'projeto', valor: '\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\COPA_DO_VALE' });
    expect(r.status).toBe(409);
    expect((await r.json()).erro).toBe(`A atração já tem projeto: ${daFicha}.`);
    expect((await cadastro()).atracoes.find((a) => a.id === vale)!.campos.projeto).toBe(daFicha);
  });

  it('o caminho vai como veio, com os dois espaços de dentro; o longo demais é recusado, sem cortar', async () => {
    const { post, cadastrar, cadastro } = await preparado();
    const vale = await cadastrar(VALE, ['COPA VALE'], 'ESPORTES');
    const comDois = '\\\\srv-ficticio\\EDIT_IN_PLACE\\OUTPUT\\ESPORTES\\C#  ABERTA';
    expect((await post('/api/pendencias/atracao', { atracao: vale, campo: 'output', valor: comDois })).status).toBe(200);
    expect((await cadastro()).atracoes.find((a) => a.id === vale)!.campos.output).toBe(comDois);
    const longo = await post('/api/pendencias/atracao', { atracao: vale, campo: 'projeto', valor: `\\\\srv-ficticio\\VFX\\${'X'.repeat(200)}` });
    expect(longo.status).toBe(400);
    expect((await cadastro()).atracoes.find((a) => a.id === vale)!.campos.projeto).toBe('');
  });

  it('gravar o caminho deixa no log a mesma linha que a ficha da atração deixa', async () => {
    const { post, cadastrar } = await preparado();
    const vale = await cadastrar(VALE, ['COPA VALE'], 'ESPORTES');
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      await post('/api/pendencias/atracao', { atracao: vale, campo: 'projeto', valor: '\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\COPA_DO_VALE' });
      expect(log.mock.calls.map((c) => String(c[0]))).toContain(`[cadastros] ${CHEFE} mudou a atração ${VALE}: campos`);
    } finally {
      log.mockRestore();
    }
  });

  it('a contagem conta as atrações com falta sem montar os palpites', async () => {
    const { chefe } = await preparado();
    // a Arena (sem key e sem categoria) e as três Produções sem atração
    expect(await (await chefe('/api/pendencias/contagem')).json()).toEqual({ total: 4 });
  });
});
