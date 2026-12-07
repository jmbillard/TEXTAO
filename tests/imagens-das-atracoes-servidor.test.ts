// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarImagensDasAtracoes } from '../servidor/imagens-das-atracoes.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';

/* A imagem própria da atração (#514) acompanha o cadastro (#516): a atração removida leva a imagem e as mudanças
   guardadas dela; juntar atrações (#117) passa a imagem da que sai para a que fica, e se as duas têm, fica a da que
   fica. As imagens são geradas aqui (a assinatura do PNG e bytes quaisquer); atrações fictícias. */

const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
const NOMES = { atracoes: 'atracoes_pg', KEY_atracoes: 'keys_pg', ARTES_acervo: 'acervo_pg', ARTE_producao: 'producao_pg', exibicoes: 'exibicoes_pg' };
const reg = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const png = (marca: number) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, marca)]);

describe('as imagens guardadas (o módulo)', () => {
  const novo = () => criarImagensDasAtracoes(abrirBanco(':memory:'));
  const poe = (m: ReturnType<typeof novo>, id: string, marca: number) => m.trocar(id, { mime: 'image/png', dados: png(marca) }, 'ana@empresa.com');

  it('apagar leva a imagem e as mudanças guardadas, sem mexer nas de outra atração', () => {
    const m = novo();
    poe(m, 'recA', 1);
    const trocada = poe(m, 'recA', 2);
    poe(m, 'recB', 3);
    expect(m.apagar('recA')).toBe(true);
    expect(m.imagem('recA')).toBeNull();
    // a mudança guardada também foi: o desfazer não acha mais nada
    expect(m.desfazer('recA', (trocada.corpo as { mudanca: string }).mudanca, 'ana@empresa.com').status).toBe(404);
    expect(m.imagem('recB')?.dados).toEqual(png(3));
    expect(m.apagar('recA')).toBe(false);
  });

  it('passar: a imagem da que sai vai para a que fica sem imagem; se as duas têm, fica a da que fica', () => {
    const m = novo();
    poe(m, 'recSai', 1);
    expect(m.passar('recSai', 'recFica')).toBe(true);
    expect(m.imagem('recFica')?.dados).toEqual(png(1));
    expect(m.imagem('recSai')).toBeNull();
    poe(m, 'recSai2', 9);
    expect(m.passar('recSai2', 'recFica')).toBe(false);
    expect(m.imagem('recFica')?.dados).toEqual(png(1));
    expect(m.imagem('recSai2')).toBeNull();
    expect(m.passar('recNada', 'recFica')).toBe(false);
  });
});

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function comServidor() {
  const dados = {
    atracoes: [reg('recAtr1', { atracao: 'A Clínica', categoria: 'Novelas' }), reg('recAtr2', { atracao: 'Clinica', categoria: 'Novelas' }), reg('recAtr3', { atracao: 'Antártida', categoria: 'Filmes' })],
    KEY_atracoes: [] as ReturnType<typeof reg>[],
    ARTES_acervo: [] as ReturnType<typeof reg>[],
    ARTE_producao: [] as ReturnType<typeof reg>[],
    exibicoes: [] as ReturnType<typeof reg>[],
  };
  const teable = teableFalso(NOMES, { registros: dados });
  const app = criarApp({ db: abrirBanco(':memory:'), env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (e: Record<string, string>) => criarCadastros(e, { buscar: teable }) });
  await app.tabelasProntas;
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const chamar = (caminho: string, metodo = 'GET', corpo?: unknown) =>
    fetch(base + caminho, { method: metodo, headers: { 'cf-access-authenticated-user-email': 'chefe@empresa.com', 'content-type': 'application/json' }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  const poe = async (id: string, marca: number) => {
    const r = await chamar(`/api/cadastros/atracoes/${id}/imagem`, 'PUT', { mime: 'image/png', dados: png(marca).toString('base64') });
    expect(r.status, await r.clone().text()).toBe(200);
  };
  const imagem = async (id: string) => {
    const r = await chamar(`/api/cadastros/atracoes/${id}/imagem`);
    return r.status === 200 ? Buffer.from(await r.arrayBuffer()) : r.status;
  };
  return { chamar, poe, imagem };
}

describe('pela API, com o Teable de mentira', () => {
  it('remover a atração apaga a imagem dela e deixa a das outras', async () => {
    const { chamar, poe, imagem } = await comServidor();
    await poe('recAtr3', 1);
    await poe('recAtr1', 2);
    expect((await chamar('/api/cadastros/atracoes/recAtr3', 'DELETE')).status).toBe(200);
    expect(await imagem('recAtr3')).toBe(404);
    expect(await imagem('recAtr1')).toEqual(png(2));
  });

  it('juntar passa a imagem da que sai para a que fica sem imagem', async () => {
    const { chamar, poe, imagem } = await comServidor();
    await poe('recAtr2', 5);
    const r = await chamar('/api/correcoes/atracoes/juntar', 'POST', { ids: ['recAtr1', 'recAtr2'], fica: 'recAtr1', nome: 'A Clínica' });
    expect(r.status, await r.clone().text()).toBe(200);
    expect(await imagem('recAtr1')).toEqual(png(5));
    expect(await imagem('recAtr2')).toBe(404);
  });

  it('juntar com imagem nas duas: fica a da que fica, e a da que sai é apagada', async () => {
    const { chamar, poe, imagem } = await comServidor();
    await poe('recAtr1', 1);
    await poe('recAtr2', 2);
    const r = await chamar('/api/correcoes/atracoes/juntar', 'POST', { ids: ['recAtr1', 'recAtr2'], fica: 'recAtr1', nome: 'A Clínica' });
    expect(r.status, await r.clone().text()).toBe(200);
    expect(await imagem('recAtr1')).toEqual(png(1));
    expect(await imagem('recAtr2')).toBe(404);
  });
});
