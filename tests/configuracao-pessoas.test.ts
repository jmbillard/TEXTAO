// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';

/* A seção Pessoas da Configuração (#77) pela API: os administradores (a chave-mestra do Portainer e o salvo na tela;
   ninguém tira a si mesmo), quem entrou e quem saiu (os designers que aparecem na produção da arte × a tabela
   designers, os dois no Teable; nada do Trello, ADR 0006), cadastrar como designer e marcar inativo (gravam no Teable
   falso), ignorar e desfazer, a verificação diária e o pontinho do menu. Trello e Teable de mentira: ids, nomes e
   e-mails inventados. */

const CHEFE = 'chefe@empresa.com';
const ANA = 'ana@empresa.com';
const BIA = 'bia@empresa.com';

type Linha = { id: string; fields: Record<string, unknown> };

/** O Trello de mentira: a seção Pessoas não pede nada a ele (cada pedido fica anotado; `estado.fora` derruba). */
function trelloFalso() {
  const pedidos: string[] = [];
  const estado = { fora: false };
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    pedidos.push(`${init.method ?? 'GET'} ${url.pathname}`);
    if (estado.fora) return { ok: false, status: 503, json: async () => ({}), text: async () => 'Service Unavailable' };
    return { ok: true, status: 200, json: async () => [], text: async () => '' };
  };
  return { buscar, pedidos, estado };
}

let fechar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await fechar?.();
  fechar = null;
});

// a produção da arte: quem aparece nas linhas dos últimos dias (o Postgres de mentira devolve as linhas inteiras)
const recente = new Date(Date.now() - 3 * 86_400_000).toISOString();
const linhaDaProducao = (id: string, designers: string[]) => ({ id, fields: { card_ID: '', claquete: `Claquete ${id} 20/11`, designers: JSON.stringify(designers), data_entrada: recente } });
const NA_PRODUCAO = ['Ana Prado', 'Bia Sampaio', 'Caio Reis'];

type CampoAMais = { name: string; type: string; ligaA?: string };
async function comServidor({ env: extra = {} as Record<string, string>, naProducao = NA_PRODUCAO, designers = [] as Linha[], db = abrirBanco(':memory:'), producao: linhasDaProducao = null as Linha[] | null, campos = {} as Record<string, CampoAMais[]>, foraNaSubida = false } = {}) {
  const falso = trelloFalso();
  const linhas: Linha[] = designers.length
    ? designers
    : [
        { id: 'recAna', fields: { designer: 'Ana Prado', status: 'ativo', email: ANA, designer_ID: 'mAna' } },
        { id: 'recCaio', fields: { designer: 'Caio Reis', status: 'ativo', designer_ID: 'mCaio' } },
        { id: 'recOtavio', fields: { designer: 'Otávio Lins', status: 'ativo', email: 'otavio@empresa.com', designer_ID: 'mOtavio' } },
        { id: 'recEva', fields: { designer: 'Eva Luz', status: 'inativo', designer_ID: 'mEva' } },
      ];
  const producao = linhasDaProducao ?? naProducao.map((nome, i) => linhaDaProducao(`recP${i}`, [nome]));
  const teable = teableFalso({ designers: 'designers_d1', ARTE_producao: 'producao_p1' }, { base: 'bseFalso', registros: { designers: linhas, ARTE_producao: producao }, campos });
  // #423: a tabela designers do Teable não responde (a carga inicial dos designers falha)
  if (foraNaSubida) teable.estado.falhar = (_m: string, c: string) => c.includes('tblFalso_bseFalso_designers/record');
  const agendados: { f: () => unknown; ms: number }[] = [];
  const env = { CADASTRO_ADMINS: CHEFE, TRELLO_KEY: 'k', TRELLO_TOKEN: 't', TRELLO_QUADRO: 'qFalso', TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', ...TEABLE_FALSO, ...extra };
  const app = criarApp({
    db,
    env,
    buscarNoTeable: teable,
    trello: (e: Record<string, string>) => criarTrello(e, { buscar: falso.buscar, consultar: teable.consultar }),
    agendar: (f: () => unknown, ms: number) => (agendados.push({ f, ms }), { unref() {} }),
  });
  await app.tabelasProntas;
  await app.pessoasProntas;
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  fechar = async () => {
    await new Promise<void>((ok) => servidor.close(() => ok()));
    await app.fechar();
  };
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => (caminho: string, corpo?: unknown) =>
    fetch(base + caminho, {
      method: corpo === undefined ? 'GET' : 'POST',
      headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
  return { app, db, linhas, falso, teable, agendados, chefe: como(CHEFE), ana: como(ANA), bia: como(BIA) };
}

type Pessoas = {
  administradores: { email: string; nome: string; mestra: boolean }[];
  novidades: { chave: string; tipo: string; nome: string; email: string; administrador?: boolean; vezes?: number }[];
  ignoradas: { chave: string; nome: string }[];
  quemJaEntrou: { email: string; nome: string }[];
  verificadoEm: string;
  erro?: string;
  foraDoAr?: { servico: string; desde: string };
};
const ler = async (r: Promise<Response>) => (await (await r).json()) as Pessoas;
const titulos = (p: Pessoas) => p.novidades.map((n) => `${n.tipo} ${n.nome}`);

const BIA_ENTROU = 'entrou:BIA SAMPAIO';

describe('quem entrou e quem saiu, pela produção da arte', () => {
  it('ao abrir: quem aparece na produção e não é designer, e o designer ativo sem produção (o inativo não conta)', async () => {
    const { chefe, falso } = await comServidor();
    const p = await ler(chefe('/api/configuracao/pessoas'));
    expect(titulos(p)).toEqual(['entrou Bia Sampaio', 'saiu Otávio Lins']);
    expect(p.novidades[0]).toMatchObject({ chave: BIA_ENTROU, email: '' });
    expect(p.verificadoEm).toBeTruthy();
    // nada do Trello
    expect(falso.pedidos).toEqual([]);
  });

  it('a novidade não cadastra nem marca inativo (#219): o cadastro dos designers fica nos Cadastros (#423)', async () => {
    const { chefe, linhas } = await comServidor();
    const antes = JSON.stringify(linhas);
    expect((await chefe('/api/configuracao/pessoas', { acao: 'cadastrar', chave: BIA_ENTROU })).status).toBe(400);
    expect((await chefe('/api/configuracao/pessoas', { acao: 'inativar', chave: 'saiu:recOtavio' })).status).toBe(400);
    expect(JSON.stringify(linhas)).toBe(antes);
    // a novidade continua, com o endereço da tabela designers para abrir no Teable
    const p = (await ler(chefe('/api/configuracao/pessoas'))) as Pessoas & { teable: string };
    expect(titulos(p)).toEqual(['entrou Bia Sampaio', 'saiu Otávio Lins']);
    expect(p.teable).toBe('http://teable-falso/base/bseFalso/tblFalso_bseFalso_designers');
  });

  it('o endereço do Teable no navegador (TEABLE_LINK) vale por cima do TEABLE_URL; sem a tabela, nenhum', async () => {
    const { chefe } = await comServidor({ env: { TEABLE_LINK: 'https://teable.exemplo.com/' } });
    expect(((await ler(chefe('/api/configuracao/pessoas'))) as Pessoas & { teable: string }).teable).toBe('https://teable.exemplo.com/base/bseFalso/tblFalso_bseFalso_designers');
  });

  it('ignorar tira da lista até desfazer (também depois de reiniciar)', async () => {
    const { chefe, db } = await comServidor();
    let p = await ler(chefe('/api/configuracao/pessoas', { acao: 'ignorar', chave: BIA_ENTROU }));
    expect(titulos(p)).toEqual(['saiu Otávio Lins']);
    expect(p.ignoradas.map((i) => i.nome)).toEqual(['Bia Sampaio']);
    await fechar?.();
    fechar = null;
    const outra = await comServidor({ db });
    p = await ler(outra.chefe('/api/configuracao/pessoas'));
    expect(titulos(p)).toEqual(['saiu Otávio Lins']);
    p = await ler(outra.chefe('/api/configuracao/pessoas', { acao: 'desfazer', chave: BIA_ENTROU }));
    expect(titulos(p)).toEqual(['entrou Bia Sampaio', 'saiu Otávio Lins']);
    expect(p.ignoradas).toEqual([]);
  });

  it('a chave que não é novidade agora é recusada, sem gravar nada', async () => {
    const { chefe, linhas } = await comServidor();
    const antes = JSON.stringify(linhas);
    expect((await chefe('/api/configuracao/pessoas', { acao: 'ignorar', chave: 'entrou:ANA PRADO' })).status).toBe(404);
    expect((await chefe('/api/configuracao/pessoas', { acao: 'qualquer' })).status).toBe(400);
    expect(JSON.stringify(linhas)).toBe(antes);
  });

  it('#423: com o Teable fora do ar depois da carga, nada muda: as Pessoas leem do PROMeiro', async () => {
    const { chefe, teable } = await comServidor();
    teable.estado.fora = true;
    const p = await ler(chefe('/api/configuracao/pessoas'));
    expect(p.erro).toBeUndefined();
    expect(p.foraDoAr).toBeUndefined();
    expect(titulos(p)).toEqual(['entrou Bia Sampaio', 'saiu Otávio Lins']);
  });

  it('#423: com o Teable fora do ar na carga inicial dos designers, a tela diz, e a próxima verificação carrega', async () => {
    const db = abrirBanco(':memory:');
    const primeiro = await comServidor({ db });
    // a carga foi feita: num banco novo, com o Teable fora na subida, ela falta
    expect((await ler(primeiro.chefe('/api/configuracao/pessoas'))).erro).toBeUndefined();
    await fechar?.();
    fechar = null;
    const { chefe, teable } = await comServidor({ foraNaSubida: true });
    const p = await ler(chefe('/api/configuracao/pessoas'));
    expect(p.erro).toMatch(/Teable/);
    // #79: diz qual está fora e desde quando
    expect(p.foraDoAr).toMatchObject({ servico: 'Teable' });
    expect(Date.parse(p.foraDoAr!.desde)).not.toBeNaN();
    teable.estado.falhar = null;
    const depois = await ler(chefe('/api/configuracao/pessoas'));
    expect(depois.foraDoAr).toBeUndefined();
    expect(titulos(depois)).toContain('saiu Otávio Lins');
  });

  it('com o Trello fora do ar, nada muda: as Pessoas não dependem dele', async () => {
    const { chefe, falso } = await comServidor();
    falso.estado.fora = true;
    const p = await ler(chefe('/api/configuracao/pessoas'));
    expect(p.foraDoAr).toBeUndefined();
    expect(p.erro).toBeUndefined();
    expect(titulos(p)).toEqual(['entrou Bia Sampaio', 'saiu Otávio Lins']);
    await chefe('/api/configuracao/pessoas', { acao: 'ignorar', chave: 'saiu:recOtavio' });
    expect(titulos(await ler(chefe('/api/configuracao/pessoas')))).toEqual(['entrou Bia Sampaio']);
    expect(falso.pedidos).toEqual([]);
  });
});

describe('cada pessoa uma vez, pela lista dos designers (#176)', () => {
  const linha = (id: string, fields: Record<string, unknown>) => ({ id, fields: { card_ID: '', claquete: `Claquete ${id} 20/11`, data_entrada: recente, ...fields } });

  it('o texto com os nomes juntados (dados antigos) vira pessoas: cada uma uma vez, com quantas vezes apareceu; a designer não', async () => {
    const producao = [linha('recP1', { designers: 'Bia Sampaio, Duda Lima' }), linha('recP2', { designers: 'Duda Lima e Bia Sampaio' }), linha('recP3', { designers: 'ana prado; Duda Lima' })];
    const { chefe } = await comServidor({ producao });
    const p = await ler(chefe('/api/configuracao/pessoas'));
    expect(p.novidades.filter((n) => n.tipo === 'entrou').map((n) => [n.nome, n.vezes])).toEqual([
      ['Bia Sampaio', 2],
      ['Duda Lima', 3],
    ]);
    // o pontinho do menu conta as pessoas, não as combinações: Bia e Duda, mais Caio e Otávio sem produção
    expect(titulos(p)).toEqual(['entrou Bia Sampaio', 'entrou Duda Lima', 'saiu Caio Reis', 'saiu Otávio Lins']);
    expect(((await (await chefe('/api/eu')).json()) as { novidades: number }).novidades).toBe(4);
  });

  it('o link para a tabela designers vale antes do texto juntado; o texto só na linha com a lista vazia', async () => {
    const campos = { ARTE_producao: [{ name: 'designers', type: 'formula' }, { name: 'designers_link', type: 'link', ligaA: 'designers' }] };
    const producao = [
      linha('recP1', { designers_link: JSON.stringify([{ id: 'recX1', title: 'Bia Sampaio' }, { id: 'recX2', title: 'Duda Lima' }]), designers: 'Nome Velho Errado' }),
      linha('recP2', { designers_link: null, designers: 'Gil Novo, Ana Prado' }),
    ];
    const { chefe, teable } = await comServidor({ producao, campos });
    const p = await ler(chefe('/api/configuracao/pessoas'));
    expect(p.novidades.filter((n) => n.tipo === 'entrou').map((n) => n.nome)).toEqual(['Bia Sampaio', 'Duda Lima', 'Gil Novo']);
    // #423: os nomes vêm das Produções do PROMeiro, que a carga leu do link
    expect(teable.estado.consultas.some((x: string) => x.includes('"designers_link"'))).toBe(true);
  });

  it('ignorar tira a pessoa da lista inteira (ela é uma só)', async () => {
    const producao = [linha('recP1', { designers: 'Bia Sampaio, Duda Lima' }), linha('recP2', { designers: 'Bia Sampaio' })];
    const { chefe } = await comServidor({ producao });
    const p = await ler(chefe('/api/configuracao/pessoas', { acao: 'ignorar', chave: BIA_ENTROU }));
    expect(titulos(p).filter((t) => t.startsWith('entrou'))).toEqual(['entrou Duda Lima']);
  });
});

describe('os administradores', () => {
  it('pôr pelo e-mail vale na hora no app inteiro; a chave-mestra fica sempre', async () => {
    const { chefe, ana } = await comServidor();
    expect((await ana('/api/configuracao/pessoas')).status).toBe(403);
    expect(((await (await ana('/api/eu')).json()) as { admin: boolean }).admin).toBe(false);
    const p = await ler(chefe('/api/configuracao/pessoas', { acao: 'administrador', email: 'Ana@Empresa.com' }));
    // o nome de quem entrou no PROMeiro (#203: as pessoas ficam numa tabela só, a de quem entrou)
    expect(p.administradores).toEqual([
      { email: ANA, nome: 'Ana', mestra: false },
      { email: CHEFE, nome: 'Chefe', mestra: true },
    ]);
    expect(((await (await ana('/api/eu')).json()) as { admin: boolean }).admin).toBe(true);
    // o resto do app também: as duplicadas e a Configuração, que são só de administradores
    expect((await ana('/api/duplicadas')).status).not.toBe(403);
    expect((await ana('/api/configuracao/pessoas')).status).toBe(200);
  });

  it('quem já entrou no PROMeiro aparece para escolher; ninguém tira a si mesmo; a chave-mestra não sai pela tela', async () => {
    const { chefe, ana, bia } = await comServidor();
    await bia('/api/eu');
    expect((await ler(chefe('/api/configuracao/pessoas'))).quemJaEntrou).toEqual([{ email: BIA, nome: 'Bia' }]);
    await chefe('/api/configuracao/pessoas', { acao: 'administrador', email: ANA });
    const eu = await ana('/api/configuracao/pessoas', { acao: 'tirar', email: ANA });
    expect(eu.status).toBe(422);
    expect(((await eu.json()) as { erro: string }).erro).toBe('Não dá para mudar o seu próprio papel.');
    expect((await ana('/api/configuracao/pessoas', { acao: 'tirar', email: CHEFE })).status).toBe(422);
    const p = await ler(chefe('/api/configuracao/pessoas', { acao: 'tirar', email: ANA }));
    expect(p.administradores.map((a) => a.email)).toEqual([CHEFE]);
    expect((await ana('/api/configuracao/pessoas')).status).toBe(403);
  });

  it('tornar administradora quem entrou, e tirar de administrador quem saiu', async () => {
    const { chefe } = await comServidor();
    let p = await ler(chefe('/api/configuracao/pessoas', { acao: 'administrador', chave: BIA_ENTROU, email: BIA }));
    expect(p.administradores.map((a) => a.email)).toContain(BIA);
    // #176: quem já é administradora sai da lista (tornar admin a tira)
    expect(titulos(p)).toEqual(['saiu Otávio Lins']);
    await chefe('/api/configuracao/pessoas', { acao: 'administrador', email: 'otavio@empresa.com' });
    p = await ler(chefe('/api/configuracao/pessoas'));
    expect(p.novidades.find((n) => n.tipo === 'saiu')).toMatchObject({ administrador: true });
    // quem não entrou no PROMeiro aparece com o nome da tabela designers
    expect(p.administradores.find((a) => a.email === 'otavio@empresa.com')?.nome).toBe('Otávio Lins');
    p = await ler(chefe('/api/configuracao/pessoas', { acao: 'tirar', email: 'otavio@empresa.com' }));
    expect(p.novidades.find((n) => n.tipo === 'saiu')).toMatchObject({ administrador: false });
  });
});

describe('a ação em grupo (#219): o papel ou as praças de várias pessoas de uma vez', () => {
  type ComPessoas = Pessoas & { pessoas: { email: string; papel: string; pracas: string[] | null }[] };
  const da = (p: ComPessoas, email: string) => p.pessoas.find((x) => x.email === email);

  it('muda todas juntas, cada uma com o seu valor (a volta do desfazer), e entra no histórico', async () => {
    const { chefe } = await comServidor();
    await chefe('/api/configuracao/pessoas', { acao: 'adicionar', email: ANA, nome: 'Ana', papel: 'editor' });
    await chefe('/api/configuracao/pessoas', { acao: 'adicionar', email: BIA, nome: 'Bia', papel: 'redator' });
    let p = (await ler(chefe('/api/configuracao/pessoas', { acao: 'grupo', mudancas: [{ email: ANA, papel: 'designer' }, { email: BIA, papel: 'designer' }] }))) as ComPessoas;
    expect([da(p, ANA)?.papel, da(p, BIA)?.papel]).toEqual(['designer', 'designer']);
    // a volta: cada uma com o de antes
    p = (await ler(chefe('/api/configuracao/pessoas', { acao: 'grupo', mudancas: [{ email: ANA, papel: 'editor' }, { email: BIA, papel: 'redator' }] }))) as ComPessoas;
    expect([da(p, ANA)?.papel, da(p, BIA)?.papel]).toEqual(['editor', 'redator']);
    // as praças
    p = (await ler(chefe('/api/configuracao/pessoas', { acao: 'grupo', mudancas: [{ email: ANA, pracas: ['SP'] }, { email: BIA, pracas: null }] }))) as ComPessoas;
    expect([da(p, ANA)?.pracas, da(p, BIA)?.pracas]).toEqual([['SP'], null]);
    const { entradas } = (await (await chefe('/api/configuracao/historico')).json()) as { entradas: { linhas: { oque: string; antes: string; depois: string }[] }[] };
    const linhas = entradas.flatMap((e) => e.linhas).map((l) => `${l.oque}: ${l.antes} → ${l.depois}`);
    expect(linhas).toContain('Pessoas · papel de Bia: Redator → Designer');
    expect(linhas).toContain('Pessoas · papel de Bia: Designer → Redator');
    expect(linhas.filter((l) => l.startsWith('Pessoas · praças de Ana'))).toEqual(['Pessoas · praças de Ana Prado: todas → SP']);
  });

  it('uma recusa no meio não muda ninguém: o próprio papel e a chave-mestra não mudam', async () => {
    const { chefe } = await comServidor();
    await chefe('/api/configuracao/pessoas', { acao: 'adicionar', email: ANA, nome: 'Ana', papel: 'editor' });
    const r = await chefe('/api/configuracao/pessoas', { acao: 'grupo', mudancas: [{ email: ANA, papel: 'designer' }, { email: CHEFE, papel: 'designer' }] });
    expect(r.status).toBe(422);
    const p = (await ler(chefe('/api/configuracao/pessoas'))) as ComPessoas;
    expect(da(p, ANA)?.papel).toBe('editor');
    expect((await chefe('/api/configuracao/pessoas', { acao: 'grupo', mudancas: [] })).status).toBe(400);
    expect((await chefe('/api/configuracao/pessoas', { acao: 'grupo', mudancas: [{ email: ANA }] })).status).toBe(400);
  });
});

describe('a verificação diária e o pontinho', () => {
  it('o servidor agenda a verificação uma vez por dia; o /api/eu dos administradores diz quantas novidades há', async () => {
    const { chefe, ana, agendados, teable } = await comServidor();
    const diaria = agendados.find((a) => a.ms === 24 * 60 * 60 * 1000);
    expect(diaria).toBeTruthy();
    // #423: a verificação lê só o PROMeiro (as Produções e o cadastro dos designers): nada do Teable
    const antes = teable.estado.pedidos.length + teable.estado.consultas.length;
    await diaria!.f();
    expect(teable.estado.pedidos.length + teable.estado.consultas.length).toBe(antes);
    expect(((await (await chefe('/api/eu')).json()) as { novidades: number }).novidades).toBe(2);
    // quem não é administrador não recebe o número
    expect(((await (await ana('/api/eu')).json()) as { novidades?: number }).novidades).toBeUndefined();
    // ignorar uma tira do pontinho
    await chefe('/api/configuracao/pessoas', { acao: 'ignorar', chave: 'saiu:recOtavio' });
    expect(((await (await chefe('/api/eu')).json()) as { novidades: number }).novidades).toBe(1);
  });
});
