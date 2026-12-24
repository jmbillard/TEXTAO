// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { dasAtracoes } from '../servidor/indice-do-buscar.mjs';
import { darPapel } from './fixtures/papeis';

/* Os caminhos do card editáveis, só neste card (#249): o ajuste guardado na Produção (a atração não muda), com o evento
   na linha do tempo e a permissão conferida no servidor; as subpastas do output como padrão da atração, na Configuração;
   e o índice do buscar do Padeiro, que manda a base como hoje e acrescenta as subpastas. Trello e Teable de mentira,
   servidores e atrações inventados. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };
const SAIDA = '\\\\arte-srv\\PROMO\\OUTPUT\\NOVELA DAS NOVE';

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Ajuste = { bases?: string; saida?: string; projeto?: string; subpastas?: { rotulo: string; caminho: string; solta?: true }[] };
type Aberta = { ajusteDosCaminhos: Ajuste | null; pastas: { saida: string; subpastas?: Ajuste['subpastas'] } | null; eventos: { tipo: string; campo?: string; antes: string | null; depois: string | null; quem: string | null; origem?: string }[] };

async function preparado() {
  const pedidosAoTrello: string[] = [];
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [registro('recCa1', { card_ID: card(31), claquete: 'Novela Sinfonia 20/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'HOJE', data_entrada: ha(2), __last_modified_time: ha(2) })],
      exibicoes: [],
      designers: [registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' })],
      atracoes: [registro('recAtrNovela', { atracao: 'Novela das Nove', categoria: 'Novelas', projeto_win: '\\\\arte-srv\\PROMO\\PROJETOS\\NOVELA DAS NOVE', output_win: SAIDA })],
    },
  });
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    pedidosAoTrello.push(`${init.method ?? 'GET'} ${new URL(endereco).pathname}`);
    return Response.json([]);
  };
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar }) });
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
  const ana = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': 'ana@empresa.com', 'content-type': 'application/json', ...init.headers } });
  const blocos = (await (await ana('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, { id: string }[]> }[] };
  const novela = blocos.blocos.flatMap((b) => Object.values(b.colunas).flat())[0].id;
  const ajustar = (qual: string, valor: unknown, producao = novela) => ana('/api/producoes/caminhos', { method: 'POST', body: JSON.stringify({ producao, qual, valor }) });
  const aberta = async () => (await (await ana(`/api/producoes/aberta?producao=${novela}`)).json()) as Aberta;
  return { db, ana, novela, ajustar, aberta, pedidosAoTrello };
}

describe('o ajuste dos caminhos no card (#249)', () => {
  it('quem mexe na Produção ajusta um caminho por vez, só neste card: o evento vai à linha do tempo, nada vai ao Trello', async () => {
    const { db, ajustar, aberta, pedidosAoTrello, novela } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const antes = pedidosAoTrello.length;
    const r = await ajustar('saida', '\\\\arte-srv\\PROMO\\ESPECIAL\\{atracao}');
    expect(r.status).toBe(200);
    const corpo = await r.json();
    expect(corpo.aberta.ajusteDosCaminhos).toEqual({ saida: '\\\\arte-srv\\PROMO\\ESPECIAL\\{atracao}' });
    expect(corpo.producao.id).toBe(novela);
    // duas subpastas, com rótulo
    const duas = [
      { rotulo: 'SERVIÇO', caminho: 'SERVIÇO' },
      { rotulo: 'CRÉDITOS', caminho: '{ano}\\CRÉDITOS' },
    ];
    expect((await ajustar('subpastas', duas)).status).toBe(200);
    expect((await aberta()).ajusteDosCaminhos).toEqual({ saida: '\\\\arte-srv\\PROMO\\ESPECIAL\\{atracao}', subpastas: duas });
    // o mesmo de novo não grava nada
    expect((await (await ajustar('subpastas', duas)).json()).feito.eventos).toEqual([]);
    // voltar ao da atração tira só aquele
    expect((await ajustar('saida', null)).status).toBe(200);
    const depois = await aberta();
    expect(depois.ajusteDosCaminhos).toEqual({ subpastas: duas });
    const doAjuste = depois.eventos.filter((e) => e.campo === 'caminhos');
    expect(doAjuste.map((e) => [e.quem, e.origem, e.antes && JSON.parse(e.antes), e.depois && JSON.parse(e.depois)])).toEqual([
      ['Ana Souza', 'PROMeiro', null, { saida: '\\\\arte-srv\\PROMO\\ESPECIAL\\{atracao}' }],
      ['Ana Souza', 'PROMeiro', { saida: '\\\\arte-srv\\PROMO\\ESPECIAL\\{atracao}' }, { saida: '\\\\arte-srv\\PROMO\\ESPECIAL\\{atracao}', subpastas: duas }],
      ['Ana Souza', 'PROMeiro', { saida: '\\\\arte-srv\\PROMO\\ESPECIAL\\{atracao}', subpastas: duas }, { subpastas: duas }],
    ]);
    // o ajuste fica guardado na Produção; nada foi ao Trello
    expect(pedidosAoTrello.slice(antes).filter((p) => !p.startsWith('GET'))).toEqual([]);
    expect(JSON.parse((db.prepare('SELECT caminhos_a_mao FROM producoes WHERE id = ?').get(novela) as { caminhos_a_mao: string }).caminhos_a_mao)).toEqual({ subpastas: duas });
  });

  it('o editor só lê e quem não tem a Produção é recusado; o pedido torto também', async () => {
    const { db, ajustar, aberta, novela } = await preparado();
    // #395: o designer do card ajusta mesmo sem a permissão: aqui, a Ana não é do card
    db.prepare("UPDATE producoes SET designers = '[]' WHERE id = ?").run(novela);
    darPapel(db, 'ana@empresa.com', 'editor');
    expect((await ajustar('saida', 'Z:\\S')).status).toBe(403);
    darPapel(db, 'ana@empresa.com', 'convidado');
    expect((await ajustar('saida', 'Z:\\S')).status).toBe(403);
    darPapel(db, 'ana@empresa.com', 'designer');
    expect((await ajustar('nada', 'Z:\\S')).status).toBe(400);
    expect((await ajustar('saida', 42)).status).toBe(400);
    expect((await ajustar('subpastas', 'SERVIÇO')).status).toBe(400);
    expect((await ajustar('saida', 'Z:\\S', 'nao-existe')).status).toBe(404);
    expect((await aberta()).ajusteDosCaminhos).toBeNull();
  });
});

describe('as subpastas do output como padrão da atração (#249)', () => {
  it('a ficha da atração grava a lista; o card aberto e os cadastros a recebem; quem não muda o Output é recusado', async () => {
    const { db, ana, novela, aberta } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const gravar = (subpastas: unknown) => ana('/api/cadastros/atracoes/recAtrNovela/subpastas', { method: 'PUT', body: JSON.stringify({ subpastas }) });
    const lista = [{ rotulo: 'SERVIÇO', caminho: 'SERVIÇO' }, { rotulo: 'REDES', caminho: '\\\\outro-srv\\SOCIAL\\{atracao}', solta: true }];
    const r = await gravar(lista);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ id: 'recAtrNovela', subpastas: lista });
    const cad = (await (await ana('/api/cadastros')).json()) as { atracoes: { id: string; subpastas?: unknown }[] };
    expect(cad.atracoes.find((a) => a.id === 'recAtrNovela')?.subpastas).toEqual(lista);
    // ligada a atração, o card recebe as subpastas dela
    expect((await ana('/api/producoes/atracao', { method: 'POST', body: JSON.stringify({ producao: novela, atracao: 'Novela das Nove' }) })).status).toBe(200);
    expect((await aberta()).pastas).toMatchObject({ saida: SAIDA, subpastas: lista });
    // a lista vazia tira todas
    expect((await gravar([])).status).toBe(200);
    expect((await aberta()).pastas?.subpastas ?? []).toEqual([]);
    expect((await gravar('lixo')).status).toBe(400);
    expect((await ana('/api/cadastros/atracoes/recNaoExiste/subpastas', { method: 'PUT', body: JSON.stringify({ subpastas: lista }) })).status).toBe(404);
    darPapel(db, 'ana@empresa.com', 'convidado');
    expect((await gravar(lista)).status).toBe(403);
  });
});

describe('o índice do buscar do Padeiro com as subpastas (#249)', () => {
  it('a base vai no `out` como hoje; as subpastas entram em `outs`, já inteiras e resolvidas', () => {
    const [a] = dasAtracoes([{ nome: 'Arena Domingo', categoria: 'Esporte', keys: [{ key: 'ARENA' }], caminhos: { output_win: '\\\\arte-srv\\OUT\\{atracao}' }, subpastas: [{ rotulo: 'SERVIÇO', caminho: 'SERVIÇO' }, { rotulo: 'REDES', caminho: '\\\\outro-srv\\SOCIAL\\{atracao}', solta: true }] }]);
    expect(a.out).toBe('//arte-srv/OUT/ARENA DOMINGO');
    expect(a.outs).toEqual([
      { name: 'SERVIÇO', out: '//arte-srv/OUT/ARENA DOMINGO/SERVIÇO' },
      { name: 'REDES', out: '//outro-srv/SOCIAL/ARENA DOMINGO' },
    ]);
    // sem subpastas, a atração fica como sempre
    expect(dasAtracoes([{ nome: 'X', categoria: '', keys: [], caminhos: { output_win: 'Z:\\OUT\\X' } }])[0]).not.toHaveProperty('outs');
  });
});
