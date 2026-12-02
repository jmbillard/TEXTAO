// @vitest-environment node
/* A escala da arte no servidor (#224): o padrão de cada designer e as exceções por data, no SQLite do PROMeiro (e por
   isso no backup). Todos leem; só quem tem a permissão "escala da arte" (o Produtor do design e o administrador) muda,
   e o servidor confere. As pessoas da arte são as do Designer e as de quem herda dele. Nada vai ao Teable nem ao
   Trello. E-mails inventados. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';

const ENV = { TEABLE_URL: 'http://teable:3000', TEABLE_TOKEN: 'um-token-so', CADASTRO_ADMINS: 'chefe@empresa.com' };
const CHEFE = 'chefe@empresa.com';
const PRI = 'pri.produtora@empresa.com';
const ANA = 'ana.lima@empresa.com';
const RUI = 'rui.editor@empresa.com';

describe('a escala da arte no servidor (#224)', () => {
  let servidor: Server;
  let base = '';
  const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
    fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const chefe = como(CHEFE);
  const pri = como(PRI);
  const ana = como(ANA);
  const rui = como(RUI);
  const papel = (email: string, p: string) => chefe('/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'papel', email, papel: p }) });
  const ler = async (quem = ana, semana = '2026-11-30') => (await quem(`/api/escala-da-arte?semana=${semana}`)).json();
  const padrao = (quem: ReturnType<typeof como>, corpo: object) => quem('/api/escala-da-arte/padrao', { method: 'PUT', body: JSON.stringify(corpo) });
  const marcar = (quem: ReturnType<typeof como>, corpo: object) => quem('/api/escala-da-arte/excecoes', { method: 'POST', body: JSON.stringify(corpo) });

  beforeAll(async () => {
    const buscar = async () => ({ ok: true, status: 200, json: async () => ({ records: [] }), text: async () => '' });
    const app = criarApp({ db: abrirBanco(':memory:'), env: {}, cadastros: criarCadastros(ENV, { buscar }) });
    servidor = createServer(app);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    for (const quem of [pri, ana, rui]) await quem('/api/eu');
    expect((await papel(PRI, 'produtor')).status).toBe(200);
    expect((await papel(ANA, 'designer')).status).toBe(200);
    expect((await papel(RUI, 'editor')).status).toBe(200);
  });
  afterAll(() => servidor.close());

  it('todos leem: as pessoas da arte (o Designer e o Produtor do design), os turnos da arte e quem pode mudar', async () => {
    const r = await rui('/api/escala-da-arte?semana=2026-12-02');
    expect(r.status).toBe(200);
    const corpo = await r.json();
    expect(corpo.semana).toBe('2026-11-30');
    expect(corpo.pessoas.map((p: { email: string }) => p.email).sort()).toEqual([ANA, PRI]);
    expect(corpo.turnos.map((t: { id: string }) => t.id)).toEqual(['manha', 'noite']);
    expect(corpo).toMatchObject({ padroes: [], excecoes: [], podeMudar: false });
    expect((await ler(pri)).podeMudar).toBe(true);
    expect((await ler(chefe)).podeMudar).toBe(true);
  });

  it('só quem tem a escala da arte muda o padrão, e só de quem é da arte', async () => {
    const recusa = await padrao(ana, { email: ANA, turno: 'noite', dias: [1, 2, 3, 4, 5] });
    expect(recusa.status).toBe(403);
    expect((await recusa.json()).erro).toBe('Quem não tem a permissão da escala da arte não muda a escala.');
    expect((await padrao(pri, { email: RUI, turno: 'noite', dias: [1] })).status).toBe(404);
    expect((await padrao(pri, { email: ANA, turno: 'tarde', dias: [1] })).status).toBe(400);
    const r = await padrao(pri, { email: ANA, turno: 'noite', dias: [5, 1, 2, 3, 4] });
    expect(r.status).toBe(200);
    expect((await r.json()).padrao).toEqual({ email: ANA, turno: 'noite', dias: [1, 2, 3, 4, 5] });
    expect((await ler()).padroes).toEqual([{ email: ANA, turno: 'noite', dias: [1, 2, 3, 4, 5] }]);
    // mudar de novo troca o que estava
    await padrao(chefe, { email: ANA, turno: 'noite', dias: [1, 2, 3, 4] });
    expect((await ler()).padroes[0].dias).toEqual([1, 2, 3, 4]);
    await padrao(chefe, { email: ANA, turno: 'noite', dias: [1, 2, 3, 4, 5] });
  });

  it('as exceções: só quem tem a escala da arte marca; a folga do mesmo dia troca a anterior; apagar e voltar', async () => {
    const recusa = await marcar(rui, { email: ANA, tipo: 'folga', de: '2026-12-01' });
    expect(recusa.status).toBe(403);
    expect((await marcar(pri, { email: ANA, tipo: 'dm', de: '2026-12-01' })).status).toBe(400);
    expect((await marcar(pri, { email: RUI, tipo: 'folga', de: '2026-12-01' })).status).toBe(404);
    const troca = await marcar(pri, { email: ANA, tipo: 'troca', de: '2026-12-01', turno: 'manha' });
    expect(troca.status).toBe(201);
    const folga = await marcar(pri, { email: ANA, tipo: 'folga', de: '2026-12-01' });
    expect(folga.status).toBe(201);
    const { excecao, substituidas } = await folga.json();
    expect(excecao).toMatchObject({ email: ANA, tipo: 'folga', de: '2026-12-01', ate: '2026-12-01' });
    expect(substituidas).toHaveLength(1);
    // as férias são um período, que toca a semana
    expect((await marcar(pri, { email: ANA, tipo: 'ferias', de: '2026-12-04', ate: '2026-12-18' })).status).toBe(201);
    const semana = await ler();
    expect(semana.excecoes.map((x: { tipo: string }) => x.tipo)).toEqual(['folga', 'ferias']);
    // a semana seguinte vê as férias; a de antes, nada
    expect((await ler(ana, '2026-12-07')).excecoes.map((x: { tipo: string }) => x.tipo)).toEqual(['ferias']);
    expect((await ler(ana, '2026-11-23')).excecoes).toEqual([]);
    // apagar: só quem pode; e o desfazer devolve
    expect((await ana(`/api/escala-da-arte/excecoes/${excecao.id}`, { method: 'DELETE' })).status).toBe(403);
    expect((await pri(`/api/escala-da-arte/excecoes/${excecao.id}`, { method: 'DELETE' })).status).toBe(200);
    expect((await ler()).excecoes.map((x: { tipo: string }) => x.tipo)).toEqual(['ferias']);
    expect((await pri(`/api/escala-da-arte/excecoes/${excecao.id}/voltar`, { method: 'POST' })).status).toBe(200);
    expect((await ler()).excecoes.map((x: { tipo: string }) => x.tipo)).toEqual(['folga', 'ferias']);
    expect((await pri('/api/escala-da-arte/excecoes/nao-existe', { method: 'DELETE' })).status).toBe(404);
  });

  it('o dia de cada um, pela mesma função das diárias: a Noite vira o dia', async () => {
    const r = await rui(`/api/escala-da-arte/dia?email=${ANA}&dia=2026-11-30`);
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ trabalhou: true, motivo: 'padrao', turno: { id: 'noite' }, inicio: '2026-11-30T16:00', fim: '2026-12-01T00:30' });
    expect(await (await rui(`/api/escala-da-arte/dia?email=${ANA}&dia=2026-12-01`)).json()).toMatchObject({ trabalhou: false, motivo: 'folga' });
    expect(await (await rui(`/api/escala-da-arte/dia?email=${ANA}&dia=2026-12-10`)).json()).toMatchObject({ trabalhou: false, motivo: 'ferias' });
    expect((await rui(`/api/escala-da-arte/dia?email=${ANA}&dia=ontem`)).status).toBe(400);
  });

  it('#383: o papel sem ponto (a marca nos Papéis) tem só os dias; o plantão vai sem turno, a troca não existe', async () => {
    const LIA = 'lia.estagio@empresa.com';
    const lia = como(LIA);
    await lia('/api/eu');
    const papeis = (corpo: object) => chefe('/api/configuracao/papeis', { method: 'POST', body: JSON.stringify(corpo) });
    const criado = await papeis({ acao: 'criar', nome: 'Estagiário', permissoes: ['ver'] });
    expect((await criado.json()).papel).toMatchObject({ id: 'estagiario', batePonto: true });
    expect((await papeis({ acao: 'base', papel: 'estagiario', base: 'designer' })).status).toBe(200);
    const desligou = await papeis({ acao: 'ponto', papel: 'estagiario', liga: false });
    expect(desligou.status).toBe(200);
    expect((await desligou.json()).papel).toMatchObject({ id: 'estagiario', batePonto: false });
    // o Designer, a base, segue batendo
    expect((await (await chefe('/api/configuracao/papeis')).json()).papeis.find((p: { id: string }) => p.id === 'designer').batePonto).toBe(true);
    expect((await papel(LIA, 'estagiario')).status).toBe(200);
    // o padrão: o turno que vier não fica
    const r = await padrao(pri, { email: LIA, turno: 'manha', dias: [1, 2, 3] });
    expect((await r.json()).padrao).toEqual({ email: LIA, turno: null, dias: [1, 2, 3] });
    // #394: o Produtor do design também não bate ponto (a migração única)
    expect((await ler()).semPonto.sort()).toEqual([LIA, PRI].sort());
    expect(await (await rui(`/api/escala-da-arte/dia?email=${LIA}&dia=2026-11-30`)).json()).toEqual({ trabalhou: true, motivo: 'padrao', turno: null, inicio: null, fim: null, minutos: 0, excecao: null });
    // o plantão sem turno; a troca recusada; a folga continua
    expect((await marcar(pri, { email: LIA, tipo: 'plantao', de: '2026-12-05' })).status).toBe(201);
    expect(await (await rui(`/api/escala-da-arte/dia?email=${LIA}&dia=2026-12-05`)).json()).toMatchObject({ trabalhou: true, motivo: 'plantao', turno: null });
    const troca = await marcar(pri, { email: LIA, tipo: 'troca', de: '2026-12-01', turno: 'noite' });
    expect(troca.status).toBe(400);
    expect((await troca.json()).erro).toMatch(/não bate ponto/);
    expect((await marcar(pri, { email: LIA, tipo: 'folga', de: '2026-12-01' })).status).toBe(201);
    expect(await (await rui(`/api/escala-da-arte/dia?email=${LIA}&dia=2026-12-01`)).json()).toMatchObject({ trabalhou: false, motivo: 'folga' });
    // ligou de novo: volta ao turno (que é preciso escolher)
    await papeis({ acao: 'ponto', papel: 'estagiario', liga: true });
    expect((await ler()).semPonto).toEqual([PRI]);
    expect(await (await rui(`/api/escala-da-arte/dia?email=${LIA}&dia=2026-11-30`)).json()).toMatchObject({ trabalhou: false, motivo: 'sem-padrao' });
  });

  it('#384: o horário de cada pessoa no plantão: um dos turnos de plantão ou à mão', async () => {
    // os de fábrica, enquanto nada foi salvo na Configuração › Arte
    expect((await ler()).turnosDePlantao.map((t: { id: string }) => t.id)).toEqual(['plantao-8h', 'plantao-10h', 'plantao-12h']);
    const daLista = await marcar(pri, { email: ANA, tipo: 'plantao', de: '2026-12-05', turno: 'plantao-12h' });
    expect(daLista.status).toBe(201);
    expect((await daLista.json()).excecao).toMatchObject({ tipo: 'plantao', turno: 'plantao-12h', horario: '12h às 21h' });
    expect(await (await rui(`/api/escala-da-arte/dia?email=${ANA}&dia=2026-12-05`)).json()).toMatchObject({ trabalhou: true, motivo: 'plantao', turno: { id: 'plantao-12h', nome: 'Plantão 12h' }, inicio: '2026-12-05T12:00', fim: '2026-12-05T21:00' });
    const aMao = await marcar(pri, { email: ANA, tipo: 'plantao', de: '2026-12-06', horario: '9 as 18' });
    expect(aMao.status).toBe(201);
    expect(await (await rui(`/api/escala-da-arte/dia?email=${ANA}&dia=2026-12-06`)).json()).toMatchObject({ turno: { id: '', nome: 'Plantão' }, inicio: '2026-12-06T09:00', fim: '2026-12-06T18:00' });
    expect((await marcar(pri, { email: ANA, tipo: 'plantao', de: '2026-12-06', horario: 'cedo' })).status).toBe(400);
    expect((await marcar(ana, { email: ANA, tipo: 'plantao', de: '2026-12-06', horario: '9h às 18h' })).status).toBe(403);
    // a lista é da Configuração › Arte: quem tem a escala da arte muda; quem não tem, não
    const lista = [{ id: 'plantao-12h', nome: 'Plantão 12h', horario: '13h às 22h' }, { nome: 'Plantão 7h', horario: '7 as 16' }];
    expect((await ana('/api/configuracao/salvar', { method: 'POST', body: JSON.stringify({ turnosDePlantao: lista }) })).status).toBe(403);
    const salvou = await pri('/api/configuracao/salvar', { method: 'POST', body: JSON.stringify({ turnosDePlantao: lista }) });
    expect(salvou.status).toBe(200);
    expect((await salvou.json()).turnosDePlantao).toEqual({ salvo: [{ id: 'plantao-12h', nome: 'Plantão 12h', horario: '13h às 22h' }, { id: 'plantao-7h', nome: 'Plantão 7h', horario: '7h às 16h' }], deFabrica: false });
    // o plantão da lista segue o horário novo; o que saiu dela fica com o de quando foi marcado
    expect(await (await rui(`/api/escala-da-arte/dia?email=${ANA}&dia=2026-12-05`)).json()).toMatchObject({ inicio: '2026-12-05T13:00', fim: '2026-12-05T22:00' });
  });

  it('#384: a supervisão do plantão: o rodízio, a troca à mão com o desfazer, e o 403 sem a escala da arte', async () => {
    const sup = (quem: ReturnType<typeof como>, corpo: object) => quem('/api/escala-da-arte/supervisao', { method: 'PUT', body: JSON.stringify(corpo) });
    const trocar = (quem: ReturnType<typeof como>, corpo: object) => quem('/api/escala-da-arte/supervisao/trocas', { method: 'POST', body: JSON.stringify(corpo) });
    // ninguém marcado ainda
    expect((await ler(rui, '2026-12-07')).supervisao).toEqual({ rodizio: { ordem: [], inicio: null }, trocas: [], confirmacoes: [] });
    // sem a permissão: 403, em tudo
    expect((await sup(ana, { ordem: [ANA, PRI], inicio: '2026-12-05' })).status).toBe(403);
    expect((await trocar(rui, { dia: '2026-12-12', email: PRI })).status).toBe(403);
    expect((await ana('/api/escala-da-arte/supervisao/trocas/qualquer', { method: 'DELETE' })).status).toBe(403);
    // só quem é da arte
    expect((await sup(pri, { ordem: [RUI], inicio: '2026-12-05' })).status).toBe(400);
    const r = await sup(pri, { ordem: [PRI, ANA], inicio: '2026-12-05' });
    expect(r.status).toBe(200);
    expect((await r.json()).rodizio).toEqual({ ordem: [PRI, ANA], inicio: '2026-12-05' });
    // a troca: só quem está marcado; o domingo vira o sábado do fim de semana
    expect((await trocar(pri, { dia: '2026-12-13', email: RUI })).status).toBe(400);
    const t = await trocar(pri, { dia: '2026-12-13', email: PRI });
    expect(t.status).toBe(201);
    const { troca } = await t.json();
    expect(troca).toMatchObject({ dia: '2026-12-12', email: PRI });
    // o feriado
    expect((await trocar(chefe, { dia: '2026-12-08', email: ANA })).status).toBe(201);
    expect((await ler(rui, '2026-12-07')).supervisao.trocas.map((x: { dia: string; email: string }) => [x.dia, x.email])).toEqual([
      ['2026-12-12', PRI],
      ['2026-12-08', ANA],
    ]);
    // o desfazer: tira e devolve
    expect((await pri(`/api/escala-da-arte/supervisao/trocas/${troca.id}`, { method: 'DELETE' })).status).toBe(200);
    expect((await ler(rui, '2026-12-07')).supervisao.trocas).toHaveLength(1);
    expect((await pri(`/api/escala-da-arte/supervisao/trocas/${troca.id}/voltar`, { method: 'POST' })).status).toBe(200);
    expect((await ler(rui, '2026-12-07')).supervisao.trocas).toHaveLength(2);
    expect((await pri('/api/escala-da-arte/supervisao/trocas/nao-existe', { method: 'DELETE' })).status).toBe(404);
  });

  it('#394: o papel sem "Faz plantão": a escala não lhe oferece o plantão e o servidor recusa; a folga continua', async () => {
    const EVA = 'eva.estagio@empresa.com';
    const eva = como(EVA);
    await eva('/api/eu');
    const papeis = (corpo: object) => chefe('/api/configuracao/papeis', { method: 'POST', body: JSON.stringify(corpo) });
    const criado = await papeis({ acao: 'criar', nome: 'Estagiário de plantão', permissoes: ['ver'], base: 'designer' });
    const id = (await criado.json()).papel.id;
    expect((await papel(EVA, id)).status).toBe(200);
    expect((await (await chefe('/api/configuracao/papeis')).json()).papeis.find((p: { id: string }) => p.id === id).fazPlantao).toBe(true);
    const desligou = await papeis({ acao: 'plantao', papel: id, liga: false });
    expect(desligou.status).toBe(200);
    expect((await desligou.json()).papel).toMatchObject({ id, fazPlantao: false });
    expect((await ler()).semPlantao).toEqual([EVA]);
    const recusa = await marcar(pri, { email: EVA, tipo: 'plantao', de: '2026-12-12', turno: 'plantao-12h' });
    expect(recusa.status).toBe(400);
    expect((await recusa.json()).erro).toMatch(/não faz plantão/);
    expect((await marcar(pri, { email: EVA, tipo: 'folga', de: '2026-12-14' })).status).toBe(201);
    await papeis({ acao: 'plantao', papel: id, liga: true });
    expect((await ler()).semPlantao).toEqual([]);
    expect((await marcar(pri, { email: EVA, tipo: 'plantao', de: '2026-12-12', turno: 'plantao-12h' })).status).toBe(201);
  });

  it('#394: supervisionar o plantão num dia de folga conta como dia trabalhado (a resposta do dia)', async () => {
    expect((await pri('/api/escala-da-arte/supervisao', { method: 'PUT', body: JSON.stringify({ ordem: [PRI], inicio: '2026-12-19' }) })).status).toBe(200);
    expect(await (await rui(`/api/escala-da-arte/dia?email=${PRI}&dia=2026-12-20`)).json()).toMatchObject({ trabalhou: true, motivo: 'supervisao', turno: null });
    expect(await (await rui(`/api/escala-da-arte/dia?email=${ANA}&dia=2026-12-20`)).json()).toMatchObject({ trabalhou: false });
    expect((await pri('/api/escala-da-arte/supervisao', { method: 'PUT', body: JSON.stringify({ ordem: [], inicio: null }) })).status).toBe(200);
  });
});
