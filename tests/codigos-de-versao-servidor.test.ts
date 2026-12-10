// @vitest-environment node
/* #442: o universo dos códigos de versão na Configuração. Sem nada salvo, os de fábrica; o admin cria, renomeia e
   tira, a conferência passa antes de salvar, a mudança entra no histórico e vale na hora (o /api/eu manda o universo ao
   navegador). Quem monta a pauta lê, mas não muda. E-mails e códigos inventados. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
import { CODIGOS_DE_FABRICA, codigosRegistrados, registrarCodigosDeVersao } from '../src/modelo/codigosDeVersao';
import { lerVersoesConhecidas } from '../src/modelo/pauta';

const ENV = { TEABLE_URL: 'http://teable:3000', TEABLE_TOKEN: 'um-token-so', CADASTRO_ADMINS: 'chefe@empresa.com' };
const vazio = async () => ({ ok: true, status: 200, json: async () => ({ records: [] }), text: async () => '' });

describe('os códigos de versão na Configuração (#442)', () => {
  let servidor: Server;
  let base = '';
  const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
    fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const chefe = como('chefe@empresa.com');
  const bia = como('bia.coord@empresa.com');
  const salvar = (quem: ReturnType<typeof como>, versoes: unknown) => quem('/api/configuracao/salvar', { method: 'POST', body: JSON.stringify({ versoes }) });

  beforeAll(async () => {
    const app = criarApp({ db: abrirBanco(':memory:'), env: {}, cadastros: criarCadastros(ENV, { buscar: vazio }) });
    servidor = createServer(app);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    expect((await chefe('/api/cadastros/coordenacao', { method: 'POST', body: JSON.stringify({ email: 'bia.coord@empresa.com' }) })).status).toBe(200);
  });
  afterAll(() => {
    servidor.close();
    registrarCodigosDeVersao(null);
  });

  it('sem nada salvo, a Configuração e o /api/eu trazem os de fábrica', async () => {
    const cfg = await (await chefe('/api/configuracao')).json();
    expect(cfg.versoes).toEqual({ salvo: CODIGOS_DE_FABRICA, deFabrica: true });
    expect((await (await chefe('/api/eu')).json()).codigosDeVersao).toEqual(CODIGOS_DE_FABRICA);
  });

  it('a conferência recusa a combinação de letras e o código sem significado; nada é salvo', async () => {
    const r = await chefe('/api/configuracao/conferir', { method: 'POST', body: JSON.stringify({ versoes: [...CODIGOS_DE_FABRICA, { codigo: 'AH', significado: 'amanhã e hoje' }] }) });
    expect((await r.json()).ok).toBe(false);
    expect((await salvar(chefe, [...CODIGOS_DE_FABRICA, { codigo: 'ESP', significado: '' }])).status).toBe(422);
  });

  it('quem monta a pauta lê os códigos, mas só o admin muda', async () => {
    const parcial = await (await bia('/api/configuracao')).json();
    expect(parcial.versoes.salvo).toEqual(CODIGOS_DE_FABRICA);
    expect((await salvar(bia, CODIGOS_DE_FABRICA)).status).toBe(403);
  });

  it('o admin cria, renomeia e tira: vale na hora, entra no histórico e vai ao navegador', async () => {
    const novos = [...CODIGOS_DE_FABRICA.filter((c) => c.codigo !== 'MNT'), { codigo: 'esp', significado: 'especial' }];
    const r = await salvar(chefe, novos);
    expect(r.status).toBe(200);
    expect((await r.json()).versoes.salvo.map((c: { codigo: string }) => c.codigo)).toEqual(['M', 'D', 'P', 'N', 'A', 'H', 'PRO', 'ESP']);
    // vale na hora, também na leitura da pauta do servidor
    expect(codigosRegistrados().map((c) => c.codigo)).toContain('ESP');
    expect(lerVersoesConhecidas('Show 4/12 (MNT)', '2026-12-03').versoes).toEqual([]);
    expect((await (await chefe('/api/eu')).json()).codigosDeVersao.map((c: { codigo: string }) => c.codigo)).toContain('ESP');
    const hist = await (await chefe('/api/configuracao/historico')).json();
    expect(hist.entradas[0].linhas).toEqual([
      { oque: 'Códigos de versão · ESP', antes: '—', depois: 'especial' },
      { oque: 'Códigos de versão · MNT', antes: 'manutenção da grade', depois: '—' },
    ]);
    // voltar à linha do histórico traz o MNT de volta, e o universo de antes vai ao navegador
    const volta = await (await chefe('/api/configuracao/voltar', { method: 'POST', body: JSON.stringify({ id: hist.entradas[0].id }) })).json();
    expect(volta.codigosDeVersao.map((c: { codigo: string }) => c.codigo)).toContain('MNT');
    expect(lerVersoesConhecidas('Show 4/12 (MNT)', '2026-12-03').versoes).toHaveLength(1);
  });
});
