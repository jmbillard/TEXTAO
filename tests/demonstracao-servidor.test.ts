// @vitest-environment node
/* A instância de demonstração (#428, spec #421, ADR 0013): o PROMeiro sem conectores, com os dados de partida
   fictícios postos pelo próprio app (as rotas das telas, cada pedido como uma das pessoas fictícias) e o recomeçar.
   Nada sai para a rede, nenhum nome é de verdade, e o banco é um arquivo à parte. */
import { createServer, type Server } from 'node:http';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';
import WebSocket from 'ws';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { ADMIN_DA_DEMO, MARCA_DA_DEMO, PESSOAS_DA_DEMO } from '../servidor/demonstracao.mjs';
// @ts-expect-error módulo JS sem tipos
import { ATRACOES_DA_DEMO } from '../servidor/demonstracao-dados.mjs';
import { exportar, pendencias } from '../src/modelo/exportar';
import type { Roteiro } from '../src/modelo/tipos';
import { pedeRevisao } from '../src/ui/fila';
// @ts-expect-error módulo JS sem tipos
import { comORelogioAndando, criarInstanciaDaDemo, pedirAoApp } from '../servidor/demonstracao-instancia.mjs';

const SENHA = 'senha-inventada-da-demo';
const HELENA = 'helena.sarmento@exemplo.com';
const MARINA = 'marina.lobo@exemplo.com';
const TEO = 'teo.arantes@exemplo.com';
const PAULA = 'paula.viana@exemplo.com';
const NARA = 'nara.queiroz@exemplo.com';

type Instancia = Awaited<ReturnType<typeof criarInstanciaDaDemo>>;
// as variáveis de conector do stack ficam de propósito: a demonstração tem de ignorá-las
const ENV = { DEMO: '1', DEMO_SENHA: SENHA, TRELLO_KEY: 'chave-que-nao-vale', TRELLO_TOKEN: 'token-que-nao-vale', TEABLE_URL: 'http://teable.invalido:3000', TEABLE_TOKEN: 'x', TEABLE_PG_URL: 'postgres://x@invalido/x', REDIS_URL: 'redis://invalido:6379', N8N_FILMES_LER: 'http://n8n.invalido/webhook' };

/** Pede ao app da instância como uma pessoa da demonstração (uma sessão dela, por dentro). */
const como = (inst: Instancia, email: string) => {
  const id = inst.sessoes.abrir(email, MARCA_DA_DEMO);
  return async (caminho: string, metodo = 'GET', corpo?: unknown) => pedirAoApp(inst.app(), { metodo, caminho, corpo, cookie: `promeiro_sessao=${id}` }) as Promise<{ status: number; corpo: any }>;
};

describe('o relógio da semeadura (#428)', () => {
  it('anda enquanto a função roda e volta ao de verdade no fim, mesmo com erro', async () => {
    const DeVerdade = Date;
    const visto = await comORelogioAndando(async ({ irPara }: { irPara: (d: Date) => void }) => {
      irPara(new DeVerdade('2020-03-04T12:00:00Z'));
      return [new Date().toISOString().slice(0, 10), new Date(Date.now()).getUTCFullYear(), new Date('2021-01-01T00:00:00Z').toISOString(), new Date() instanceof DeVerdade];
    });
    expect(visto).toEqual(['2020-03-04', 2020, '2021-01-01T00:00:00.000Z', true]);
    expect(Date).toBe(DeVerdade);
    await expect(comORelogioAndando(async () => Promise.reject(new Error('falhou')))).rejects.toThrow('falhou');
    expect(Date).toBe(DeVerdade);
    expect(Math.abs(Date.now() - performance.timeOrigin - performance.now())).toBeLessThan(5000);
  });
});

describe('os dados de partida da demonstração (#428)', () => {
  let inst: Instancia;
  let saidas = 0;
  const fetchDeVerdade = globalThis.fetch;
  beforeAll(async () => {
    // nada sai para a rede: qualquer pedido conta (e falha)
    globalThis.fetch = (async (...a: unknown[]) => {
      saidas += 1;
      throw new Error(`a demonstração saiu para a rede: ${String(a[0])}`);
    }) as typeof fetch;
    inst = await criarInstanciaDaDemo({ pasta: '', env: ENV, abrirBanco, criarApp, memoria: true, log: () => {} });
  }, 60_000);
  afterAll(async () => {
    await inst.fechar();
    globalThis.fetch = fetchDeVerdade;
  });

  it('sobe sem nenhum conector, e nada saiu para a rede', async () => {
    const admin = como(inst, ADMIN_DA_DEMO);
    const eu = (await admin('/api/eu')).corpo;
    expect(eu).toMatchObject({ email: ADMIN_DA_DEMO, trello: false, filmes: false, papel: { id: 'admin' } });
    // #436: sem conectores, o servidor diz que não há nenhum (o navegador não fala deles), também na Configuração
    expect(eu.conectores).toEqual({ trello: false, teable: false, n8n: false, github: false, teams: false });
    expect((await admin('/api/configuracao')).corpo.conexoes.conectores).toEqual({ trello: false, teable: false, n8n: false, github: false, teams: false });
    expect((await admin('/api/producoes')).corpo).toMatchObject({ ligado: false, comCard: 0 });
    expect((await admin('/api/cadastros')).corpo).toMatchObject({ ligado: true, teable: false });
    expect(saidas).toBe(0);
  });

  it('as Pendências ficam fechadas também para o administrador (#594, #595): a rota, a contagem da Configuração e as linhas das listas no Hoje', async () => {
    const admin = como(inst, ADMIN_DA_DEMO);
    expect((await admin('/api/pendencias')).status).toBe(403);
    expect((await admin('/api/pendencias/contagem')).status).toBe(403);
    const { pendencias } = (await admin('/api/inicio')).corpo as { pendencias?: { ir: { t: string } }[] };
    expect(pendencias?.filter((l) => l.ir.t === 'pendencias')).toEqual([]);
  });

  it('os cadastros: as atrações com a categoria e as pastas, os redatores, os designers e os editores', async () => {
    const c = (await como(inst, ADMIN_DA_DEMO)('/api/cadastros')).corpo;
    expect(c.atracoes.map((a: { nome: string }) => a.nome).sort()).toEqual(ATRACOES_DA_DEMO.map((a: { nome: string }) => a.nome).sort());
    for (const a of c.atracoes) {
      expect(a.categoria, a.nome).toBeTruthy();
      expect(a.keys.length, a.nome).toBeGreaterThan(0);
      // as pastas calculadas pelo PROMeiro (#432), em servidores inventados
      expect(a.caminhos.projeto_win, a.nome).toMatch(/^\\\\srv-demo-vfx\\VFX\\/);
      expect(a.caminhos.output_win, a.nome).toMatch(/^\\\\srv-demo-vfx\\EDIT_IN_PLACE\\/);
    }
    const doCadastro = (tipo: string) => PESSOAS_DA_DEMO.filter((p: { cadastro?: string }) => p.cadastro === tipo).map((p: { nome: string }) => p.nome).sort();
    expect(c.redatores.map((r: { nome: string }) => r.nome).sort()).toEqual(doCadastro('redatores'));
    expect(c.editores.map((r: { nome: string }) => r.nome).sort()).toEqual(doCadastro('editores'));
    expect(c.designers.map((r: { nome: string }) => r.nome).sort()).toEqual(doCadastro('designers'));
    for (const d of [...c.redatores, ...c.editores, ...c.designers]) expect(d.email, d.nome).toMatch(/@exemplo\.com$/);
  });

  it('as pessoas com os papéis, incluindo o Coordenador de promo; ninguém esperando', async () => {
    const { pessoas } = (await como(inst, ADMIN_DA_DEMO)('/api/configuracao/pessoas')).corpo;
    const papelDe = Object.fromEntries(pessoas.map((p: { email: string; papel: { id: string } | string }) => [p.email, typeof p.papel === 'string' ? p.papel : p.papel?.id]));
    for (const p of PESSOAS_DA_DEMO as { email: string; papel: string }[]) expect(papelDe[p.email], p.email).toBe(p.papel);
    expect(papelDe[HELENA]).toBe('coordenador-de-promo');
    expect(pessoas.filter((p: { grupo: string }) => p.grupo === 'esperando')).toEqual([]);
  });

  it('a escala da arte: o padrão de cada designer e uma exceção', async () => {
    const e = (await como(inst, NARA)('/api/escala-da-arte')).corpo;
    expect(e.padroes.map((p: { email: string }) => p.email).sort()).toEqual(PESSOAS_DA_DEMO.filter((p: { cadastro?: string }) => p.cadastro === 'designers').map((p: { email: string }) => p.email).sort());
    expect(e.podeMudar).toBe(true);
    expect(inst.db().prepare('SELECT COUNT(*) AS n FROM arte_excecoes').get().n).toBeGreaterThan(0);
  });

  it('os roteiros em todos os estados do ciclo: escrevendo, em aprovação (a ida e a volta), para corrigir e os aprovados', async () => {
    const helena = (await como(inst, HELENA)('/api/inicio')).corpo;
    expect(helena.paraAprovar.map((r: { id: string; aprovacao: { ida: string; mudou: boolean } }) => `${r.id}:${r.aprovacao.ida}${r.aprovacao.mudou ? ':mudou' : ''}`).sort()).toEqual(['demo-cafe-com-prosa:primeira', 'demo-casa-do-lago:volta', 'demo-cozinha-aberta:volta:mudou']);
    const marina = (await como(inst, MARINA)('/api/inicio')).corpo.roteiros;
    expect(marina.escrevendo.map((r: { id: string }) => r.id)).toContain('demo-flor-de-sal');
    const corrigir = marina.voltou.find((r: { estado: string }) => r.estado === 'corrigir');
    expect(corrigir).toMatchObject({ escrito: 'demo-plantao-24', reprovacao: { quem: { email: HELENA } }, comentario: { quem: { email: HELENA } } });
    const estados = new Set<string>();
    for (const email of PESSOAS_DA_DEMO.filter((p: { papel: string }) => p.papel === 'redator').map((p: { email: string }) => p.email)) {
      const r = (await como(inst, email)('/api/inicio')).corpo.roteiros;
      for (const x of [...r.escrevendo, ...r.voltou, ...r.ciclo]) estados.add(x.estado);
    }
    for (const e of ['escrevendo', 'aprovacao', 'corrigir', 'produzindo', 'entregue']) expect([...estados], e).toContain(e);
    // o que já foi ao ar: a data da claquete é de antes de hoje, e a Produção está entregue
    const vento = inst.db().prepare("SELECT etapa, claquete FROM producoes WHERE claquete LIKE 'VENTO NORTE%' AND roteiro_id IS NOT NULL").get();
    expect(vento.etapa).toBe('entregue');
  });

  it('as Produções em todas as etapas, sem card, com o roteiro ligado; e o pedido avulso', async () => {
    const r = (await como(inst, ADMIN_DA_DEMO)('/api/producoes')).corpo;
    expect(r.porEtapa.entrada).toBeGreaterThanOrEqual(2);
    expect(r.porEtapa.produzindo).toBeGreaterThanOrEqual(2);
    expect(r.porEtapa.entregue).toBeGreaterThanOrEqual(2);
    expect(r.comRoteiro).toBe(r.total - 1);
    const blocos = (await como(inst, TEO)('/api/producoes/por-praca')).corpo.blocos as { praca: string; colunas: Record<string, { claquete: string; designers: string[] }[]> }[];
    const naColuna = (c: string) => blocos.flatMap((b) => b.colunas[c]);
    expect(naColuna('entrada').length).toBeGreaterThanOrEqual(3);
    expect(naColuna('produzindo').find((c) => /ARENA TOTAL/.test(c.claquete))?.designers).toEqual(['Téo Arantes', 'Davi Rocha']);
    // mais de uma praça tem trabalho
    expect(blocos.filter((b) => Object.values(b.colunas).some((c) => c.length)).length).toBeGreaterThanOrEqual(3);
  });

  it('a linha do tempo é rica e anda no tempo: dias diferentes, na ordem, nada no futuro', async () => {
    const arena = inst.db().prepare("SELECT id FROM producoes WHERE claquete LIKE 'ARENA TOTAL%'").get().id;
    const aberta = (await como(inst, TEO)(`/api/producoes/aberta?producao=${arena}`)).corpo;
    const tipos = aberta.eventos.map((e: { tipo: string; campo?: string }) => `${e.tipo}${e.campo ? `:${e.campo}` : ''}`);
    for (const t of ['criada', 'aprovacao:aprovou', 'campo:prazo', 'campo:prioridade', 'etapa', 'designer-entrou', 'arte-marcada']) expect(tipos, t).toContain(t);
    expect(aberta.eventos.length).toBeGreaterThanOrEqual(9);
    const todos = inst.db().prepare('SELECT quando FROM eventos ORDER BY rowid').all().map((l: { quando: string }) => l.quando);
    expect(new Set(todos.map((em: string) => em.slice(0, 10))).size).toBeGreaterThanOrEqual(5);
    expect(todos.every((em: string) => Date.parse(em) <= Date.now() + 1000)).toBe(true);
    // a conversa do card e os comentários do roteiro também
    expect(inst.db().prepare('SELECT COUNT(*) AS n FROM conversa_do_card').get().n).toBeGreaterThanOrEqual(5);
    expect(inst.db().prepare('SELECT COUNT(*) AS n FROM comentarios').get().n).toBeGreaterThanOrEqual(2);
  });

  it('a Fila tem um roteiro de fora, com atração, data, redator, editor e artes, e há uma campanha com Produções (#583)', async () => {
    const fila = (await como(inst, TEO)('/api/roteiros')).corpo as { id: string; escritoDe?: string; nArtes: number; meta: { programa: string; dataExibicao: string; redator: string; editor: string } }[];
    const deFora = fila.filter((r) => !r.escritoDe);
    expect(deFora.length).toBeGreaterThanOrEqual(1);
    for (const r of deFora) {
      expect(r.meta.programa, r.id).toBeTruthy();
      expect(r.meta.dataExibicao, r.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.meta.redator, r.id).toBeTruthy();
      // o editor vem escrito: a Fila não mostra "editor: ???"
      expect(r.meta.editor, r.id).toBeTruthy();
      expect(r.nArtes, r.id).toBeGreaterThan(0);
    }
    const { campanhas } = (await como(inst, NARA)('/api/campanhas')).corpo as { campanhas: { nome: string; producoes: number }[] };
    expect(campanhas.length).toBeGreaterThanOrEqual(1);
    expect(campanhas[0].producoes).toBeGreaterThanOrEqual(2);
  });

  it('um roteiro pede revisão, com a pendência que a revisão recalcula do próprio texto (o tour da revisão no celular)', async () => {
    const teo = como(inst, TEO);
    const fila = (await teo('/api/roteiros')).corpo as Parameters<typeof pedeRevisao>[0][];
    const pedem = fila.filter(pedeRevisao);
    expect(pedem.map((r) => r.id)).toEqual(['demo-de-fora-primeira-pagina']);
    const roteiro = (await teo('/api/roteiros/demo-de-fora-primeira-pagina')).corpo as Roteiro;
    expect(roteiro.meta.revisar).toEqual(pendencias(exportar(roteiro)));
  });

  it('a Pauta: dias publicados (com hoje), o rascunho de amanhã e o "para escalar"', async () => {
    const paula = como(inst, PAULA);
    const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    expect((await paula(`/api/montar-pauta?dia=${dia(0)}`)).corpo.estado).toBe('publicado');
    expect((await paula(`/api/montar-pauta?dia=${dia(-2)}`)).corpo.estado).toBe('publicado');
    expect((await paula(`/api/montar-pauta?dia=${dia(1)}`)).corpo.estado).toBe('rascunho');
    const hoje = (await paula(`/api/pauta/dia?dia=${dia(0)}`)).corpo;
    expect(hoje.editores.sort()).toEqual(['Elis Fontes', 'Rui Bastos']);
    // as claquetes do dia casam com as Produções
    expect(hoje.linhas.filter((l: { tipo: string; producoes?: unknown[] }) => l.tipo === 'claquete' && l.producoes?.length).length).toBeGreaterThanOrEqual(2);
    const escalar = (await paula('/api/pauta/para-escalar')).corpo.claquetes.map((c: { claquete: string }) => c.claquete);
    expect(escalar.length).toBeGreaterThanOrEqual(3);
    expect(escalar.some((c: string) => /SESSAO PIPOCA/.test(c))).toBe(true);
  });

  it('escalar hoje, publicar e ver: o Hoje do editor recebe a chamada e o roteiro do redator diz quem edita (#589)', async () => {
    const paula = como(inst, PAULA);
    const rui = como(inst, 'rui.bastos@exemplo.com');
    const caio = como(inst, 'caio.tavares@exemplo.com');
    const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    // o hoje do editor segue o dia da pauta, que vira às 6h: ao meio-dia, ele é o do calendário
    vi.useFakeTimers({ toFake: ['Date'] });
    onTestFinished(() => void vi.useRealTimers());
    vi.setSystemTime(new Date(`${hoje}T12:00:00-03:00`));
    // a data da claquete anda com o dia da semeadura
    const claquete = ((await paula('/api/pauta/para-escalar')).corpo.claquetes as { claquete: string }[]).map((c) => c.claquete).find((c) => c.startsWith('PRIMEIRA PAGINA'))!;
    const naPautaDoRui = async () => ((await rui('/api/inicio')).corpo.pauta.hoje as { card: { claquete: string } }[]).map((i) => i.card.claquete);
    const doCaio = async () => ((await caio('/api/meus-roteiros?area=redator')).corpo.roteiros as { meta: { claquete: string; editor: string }; editoresNaPauta?: string[] }[]).find((r) => r.meta.claquete === claquete);
    expect((await doCaio())?.editoresNaPauta).toBeUndefined();
    const escalou = await paula('/api/pauta/escalar', 'POST', { claquete, dia: hoje, editor: 'Rui Bastos' });
    expect(escalou.status).toBe(200);
    // no rascunho: o Rui ainda não vê
    expect(await naPautaDoRui()).not.toContain(claquete);
    const publicou = await paula(`/api/montar-pauta/publicar?dia=${hoje}`, 'POST');
    expect(publicou.status).toBe(200);
    // a conta do publicar tem a chamada do rascunho: nunca "0 demandas"
    expect(publicou.corpo.posicoes.flatMap((p: { demandas: { texto: string }[] }) => p.demandas.map((d) => d.texto))).toContain(claquete);
    expect(await naPautaDoRui()).toContain(claquete);
    // o editor escalado aparece no roteiro do redator, sem o editor gravado no roteiro
    expect(await doCaio()).toMatchObject({ meta: { editor: '' }, editoresNaPauta: ['Rui Bastos'] });
  });

  it('nenhum dado real: nada de "Globo", só e-mails de exemplo, nenhum id do Trello nem do Teable', () => {
    const db = inst.db();
    const tabelas = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((t: { name: string }) => t.name);
    let texto = '';
    for (const t of tabelas) for (const l of db.prepare(`SELECT * FROM "${t}"`).all()) texto += `${Object.values(l).filter((v) => typeof v === 'string').join('\n')}\n`;
    expect(texto.length).toBeGreaterThan(10_000);
    expect(texto).not.toMatch(/globo/i);
    expect(texto).not.toMatch(/trello\.com|teable\.io|n8n\./i);
    const emails = [...new Set(texto.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? [])];
    expect(emails.filter((e) => !e.endsWith('@exemplo.com'))).toEqual([]);
    expect(db.prepare('SELECT COUNT(*) AS n FROM producoes WHERE card_id IS NOT NULL').get().n).toBe(0);
    expect(saidas).toBe(0);
  });
});

describe('recomeçar a demonstração (#428)', () => {
  let pasta: string;
  let inst: Instancia;
  let servidor: Server;
  let base: string;
  beforeAll(async () => {
    pasta = mkdtempSync(join(tmpdir(), 'promeiro-demo-'));
    inst = await criarInstanciaDaDemo({ pasta, env: ENV, abrirBanco, criarApp, log: () => {} });
    servidor = createServer(inst.pedido);
    servidor.on('upgrade', inst.upgrade);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  }, 60_000);
  afterAll(async () => {
    await new Promise<void>((ok) => servidor.close(() => ok()));
    await inst.fechar();
    rmSync(pasta, { recursive: true, force: true });
  });
  const retrato = () => {
    const db = inst.db();
    return {
      roteiros: db.prepare('SELECT id FROM roteiros WHERE id LIKE ? ORDER BY id').all('demo-%').map((l: { id: string }) => l.id),
      total: db.prepare('SELECT COUNT(*) AS n FROM roteiros').get().n,
      producoes: db.prepare('SELECT claquete, etapa FROM producoes ORDER BY claquete').all(),
      atracoes: db.prepare("SELECT COUNT(*) AS n FROM cadastro_registros").get().n,
      aprovacoes: db.prepare('SELECT COUNT(*) AS n FROM aprovacoes_do_roteiro').get().n,
      dias: db.prepare('SELECT COUNT(*) AS n FROM escala_publicacoes').get().n,
    };
  };

  it('o banco é um arquivo à parte, o da demonstração', () => {
    expect(existsSync(join(pasta, 'demonstracao.db'))).toBe(true);
    expect(existsSync(join(pasta, 'roteirista.db'))).toBe(false);
  });

  it('depois de mexer, o recomeçar do administrador volta aos dados de partida, e a sessão dele continua', async () => {
    const partida = retrato();
    // entra pela porta da frente: a senha e a pessoa
    const entrou = await fetch(`${base}/api/demo/entrar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ senha: SENHA, pessoa: ADMIN_DA_DEMO }) });
    const cookie = entrou.headers.get('set-cookie')!.split(';')[0];
    const admin = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'content-type': 'application/json', cookie, ...init.headers } });
    // mexe: um roteiro novo, uma aprovação (mais uma Produção) e uma atração a mais
    expect((await admin('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: 'feito-na-demo', titulo: 'Feito na apresentação' }) })).status).toBe(201);
    expect((await como(inst, HELENA)('/api/roteiros-escritos/demo-cafe-com-prosa/aprovacao', 'POST', { acao: 'aprovar' })).status).toBe(200);
    expect((await admin('/api/cadastros/atracoes', { method: 'POST', body: JSON.stringify({ nome: 'Atração da Plateia', keys: ['PLATEIA'], outra: true }) })).status).toBe(200);
    const mexido = retrato();
    expect(mexido.total).toBeGreaterThan(partida.total);
    expect(mexido.producoes.length).toBe(partida.producoes.length + 1);

    const r = await admin('/api/demo/recomecar', { method: 'POST' });
    expect(r.status).toBe(202);
    await new Promise((ok) => setTimeout(ok, 30));
    // enquanto recomeça, quem pede espera um instante (503), sem erro de servidor
    const durante = await admin('/api/eu');
    if (durante.status !== 200) expect(await durante.json()).toMatchObject({ recomecando: true });
    await inst.pronta();
    expect(retrato()).toEqual(partida);
    expect(inst.db().prepare("SELECT COUNT(*) AS n FROM roteiros WHERE id = 'feito-na-demo'").get().n).toBe(0);
    // a sessão de quem pediu continua valendo
    expect(await (await admin('/api/eu')).json()).toMatchObject({ email: ADMIN_DA_DEMO });
  }, 60_000);

  it('quem está dentro em outra janela lê o aviso antes de a tela mudar, e quem volta depois sabe pela rodada (#586)', async () => {
    const entrar = async (pessoa: string) => {
      const r = await fetch(`${base}/api/demo/entrar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ senha: SENHA, pessoa }) });
      return r.headers.get('set-cookie')!.split(';')[0];
    };
    const marina = await entrar(MARINA);
    const bento = await entrar(ADMIN_DA_DEMO);
    const rodadaDe = async (cookie: string) => (await (await fetch(`${base}/api/eu`, { headers: { cookie } })).json()).demo.rodada as string;
    const antes = await rodadaDe(marina);
    expect(antes).toMatch(/^[\w-]{8,}$/);
    /** Abre a escuta (a em silêncio, como a das telas) e guarda tudo o que chega. */
    const escutar = async (cookie: string) => {
      const chegou: any[] = [];
      const ws = new WebSocket(`${base.replace('http', 'ws')}/api/eventos?so=comentarios`, { headers: { cookie, origin: base } });
      ws.on('message', (m) => chegou.push(JSON.parse(String(m))));
      await new Promise((ok, falha) => (ws.on('open', ok), ws.on('error', falha)));
      return { ws, chegou };
    };
    const daMarina = await escutar(marina);
    // quem conecta recebe a rodada da demonstração: a página compara com a que leu no /api/eu
    await expect.poll(() => daMarina.chegou.find((e) => e.tipo === 'demo-rodada')?.rodada).toBe(antes);
    expect((await fetch(`${base}/api/demo/recomecar`, { method: 'POST', headers: { cookie: bento } })).status).toBe(202);
    // o aviso chega antes de a conexão cair
    await expect.poll(() => daMarina.chegou.find((e) => e.tipo === 'demo-recomecou')).toMatchObject({ por: 'Bento Aguiar' });
    await new Promise((ok) => (daMarina.ws.readyState === WebSocket.CLOSED ? ok(null) : daMarina.ws.on('close', ok)));
    await inst.pronta();
    const depois = await rodadaDe(marina);
    expect(depois).not.toBe(antes);
    // quem reconecta (o celular que dormiu e perdeu o aviso) recebe a rodada nova
    const deNovo = await escutar(marina);
    await expect.poll(() => deNovo.chegou.find((e) => e.tipo === 'demo-rodada')?.rodada).toBe(depois);
    deNovo.ws.close();
  }, 60_000);

  it('com um roteiro aberto em outra janela, a sala fecha antes do banco, e o servidor segue de pé', async () => {
    const caiu: Error[] = [];
    const ouvir = (e: Error) => void caiu.push(e);
    process.on('uncaughtException', ouvir);
    onTestFinished(() => void process.off('uncaughtException', ouvir));
    const cookie = `promeiro_sessao=${inst.sessoes.abrir(HELENA, MARCA_DA_DEMO)}`;
    const folha = new WebSocket(`${base.replace('http', 'ws')}/api/colab/demo-casa-do-lago`, { headers: { cookie, origin: base } });
    await new Promise((ok, falha) => (folha.on('message', ok), folha.on('error', falha)));
    await inst.recomecar();
    await new Promise((ok) => setTimeout(ok, 100));
    expect(caiu).toEqual([]);
    expect((await fetch(`${base}/api/eu`, { headers: { cookie } })).status).toBe(200);
  }, 60_000);

  it('reiniciar não recomeça: o banco que já existe segue de onde parou', async () => {
    expect((await como(inst, MARINA)('/api/roteiros-escritos', 'POST', { id: 'fica-depois-de-reiniciar', titulo: 'Fica' })).status).toBe(201);
    await new Promise<void>((ok) => servidor.close(() => ok()));
    await inst.fechar();
    inst = await criarInstanciaDaDemo({ pasta, env: ENV, abrirBanco, criarApp, log: () => {} });
    servidor = createServer(inst.pedido);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    expect(inst.db().prepare("SELECT COUNT(*) AS n FROM roteiros WHERE id = 'fica-depois-de-reiniciar'").get().n).toBe(1);
  }, 60_000);
});
