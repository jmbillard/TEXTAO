// @vitest-environment node
/* #643: a API não manda nome de variável do servidor a quem não administra: nem no "quem salvou" do Teams, nem no erro
   de um cadastro sem a tabela. O administrador lê. Dados e endereços inventados. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { semVariaveis } from '../servidor/http.mjs';

const CHEFE = 'chefe@empresa.com';
const DESIGNER = 'designer@empresa.com';
const ENV = {
  TEABLE_URL: 'http://teable.invalid',
  TEABLE_TOKEN: 'token-inventado',
  TEABLE_EDITORES: 'tblEdi',
  TEAMS_PAUTA_URL: 'https://teams.falso.exemplo/fluxo',
  CADASTRO_ADMINS: CHEFE,
};

describe('os nomes de variável nas respostas da API (#643)', () => {
  let servidor: Server;
  let app: { fechar: () => Promise<void>; tabelasProntas: Promise<void> };
  beforeAll(async () => {
    const vazio = async () => ({ ok: true, status: 200, json: async () => ({ records: [] }), text: async () => '' });
    app = criarApp({ db: abrirBanco(':memory:'), env: ENV, agendar: () => ({ unref() {} }), cadastros: criarCadastros(ENV, { buscar: vazio }) });
    await app.tabelasProntas;
    servidor = createServer(app as never);
    await new Promise<void>((ok) => servidor.listen(0, ok));
  });
  afterAll(async () => {
    await app.fechar();
    await new Promise((ok) => servidor.close(ok));
  });
  const pedir = async (email: string, caminho: string, corpo?: unknown) => {
    const r = await fetch(`http://localhost:${(servidor.address() as { port: number }).port}${caminho}`, {
      method: corpo ? 'POST' : 'GET',
      headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' },
      ...(corpo ? { body: JSON.stringify(corpo) } : {}),
    });
    return r.json();
  };

  it('quem salvou o cartão do Teams: "Portainer" para o designer, com a variável para o administrador', async () => {
    const daPauta = async (email: string) => (await pedir(email, '/api/configuracao/teams')).cartoes.find((c: { cartao: string }) => c.cartao === 'pauta');
    expect(await daPauta(DESIGNER)).toMatchObject({ por: 'Portainer', quem: 'Portainer' });
    expect(await daPauta(CHEFE)).toMatchObject({ por: 'Portainer (TEAMS_PAUTA_URL)', quem: 'Portainer (TEAMS_PAUTA_URL)' });
  });

  it('o erro do cadastro sem a tabela', async () => {
    const nova = { nome: 'Atração Inventada', keys: ['INVENTADA'] };
    expect((await pedir(DESIGNER, '/api/cadastros/atracoes', nova)).erro).toBe('Faltam as tabelas de atrações no servidor.');
    expect((await pedir(CHEFE, '/api/cadastros/atracoes', nova)).erro).toContain('TEABLE_CADASTRO');
  });

  it('só os parênteses com variável saem do texto', () => {
    expect(semVariaveis('O Trello não está configurado (TRELLO_KEY e TRELLO_TOKEN)')).toBe('O Trello não está configurado');
    expect(semVariaveis('sem lista de entrada (TRELLO_LISTA_SP): o card de SP foi para a lista padrão (TRELLO_LISTA)')).toBe('sem lista de entrada: o card de SP foi para a lista padrão');
    expect(semVariaveis('A claquete FESTA 5/12 (AH) já existe.')).toBe('A claquete FESTA 5/12 (AH) já existe.');
  });
});
