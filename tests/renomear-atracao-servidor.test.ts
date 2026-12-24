// @vitest-environment node
import { createServer, type Server } from 'node:http';
import * as cod from 'lib0/encoding';
import * as dec from 'lib0/decoding';
import WebSocket from 'ws';
import * as sinc from 'y-protocols/sync';
import * as Y from 'yjs';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarRegrasDaAtracao } from '../servidor/regras-da-atracao.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProducoes } from '../servidor/producoes.mjs';

/* Renomear a atração na ficha (Configuração › Atrações) muda o nome nos cards: a escolhida no card, a do roteiro, a dos
   entregues e arquivados, e o que mais acha a atração pelo nome. Juntar atrações passa pelo mesmo caminho. Nomes,
   e-mails e claquetes inventados. */

const CHEFE = 'chefe@exemplo.com';
const EM = '2026-11-20T12:00:00.000Z';

let fechar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await fechar?.();
  fechar = null;
});

const ydocCom = (programa: string) => {
  const d = new Y.Doc();
  d.getMap('meta').set('programa', programa);
  return Y.encodeStateAsUpdate(d);
};

async function subir() {
  const db = abrirBanco(':memory:');
  const app = criarApp({ db, env: { CADASTRO_ADMINS: CHEFE }, agendar: () => ({ unref() {} }) });
  await app.tabelasProntas;
  await app.pessoasProntas;
  const servidor: Server = createServer(app);
  servidor.on('upgrade', app.upgrade);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  fechar = async () => {
    await new Promise<void>((ok) => servidor.close(() => ok()));
    await app.fechar();
  };
  const chamar = async (caminho: string, corpo?: unknown, method = corpo === undefined ? 'GET' : 'POST') => {
    const r = await fetch(base + caminho, { method, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }) });
    return { status: r.status, corpo: await r.json() };
  };
  const cadastrar = async (nome: string, keys: string[]) => {
    const r = await chamar('/api/cadastros/atracoes', { nome, keys, categoria: 'SHOWS', outra: true });
    expect(r.status, JSON.stringify(r.corpo)).toBe(200);
    return r.corpo.id as string;
  };
  const renomear = (id: string, nome: string) => chamar(`/api/cadastros/atracoes/${id}`, { nome }, 'PATCH');
  const roteiro = (id: string, programa: string) => db.prepare('INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, ydoc, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(id, CHEFE, 'Chefe', JSON.stringify({ claquete: `${programa} 28/11`, programa }), '{}', ydocCom(programa), EM, EM);
  const card = (id: string, { claquete = 'SEM CHAVE 28/11', atracao = null as string | null, etapa = 'entrada', roteiro_id = null as string | null, filme_titulo = null as string | null, arquivada = 0 } = {}) =>
    db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, designers, artes, artes_marcadas, atracao, roteiro_id, filme_titulo, arquivada, entrada_em, criada_em, atualizada_em) VALUES (?, ?, 'SP', ?, '[]', '[]', '[]', ?, ?, ?, ?, ?, ?, ?)").run(id, claquete, etapa, atracao, roteiro_id, filme_titulo, arquivada, EM, EM, EM);
  const escolhida = (id: string) => db.prepare('SELECT atracao FROM producoes WHERE id = ?').get(id).atracao;
  const programa = (id: string) => {
    const l = db.prepare('SELECT meta, ydoc FROM roteiros WHERE id = ?').get(id);
    const d = new Y.Doc();
    Y.applyUpdate(d, l.ydoc);
    return [JSON.parse(l.meta).programa, d.getMap('meta').get('programa')];
  };
  const eventos = (id: string) => db.prepare("SELECT antes, depois, quem_id FROM eventos WHERE producao_id = ? AND campo = 'atracao' ORDER BY rowid").all(id).map((e: object) => ({ ...e }));
  /** Entra na sala do roteiro (o protocolo do y-websocket) e devolve o documento compartilhado. */
  const entrarNaSala = async (id: string) => {
    const doc = new Y.Doc();
    const ws = new WebSocket(`${base.replace('http', 'ws')}/api/colab/${id}`, { headers: { 'cf-access-authenticated-user-email': CHEFE } });
    ws.binaryType = 'arraybuffer';
    ws.on('message', (dados: ArrayBuffer) => {
      const d = dec.createDecoder(new Uint8Array(dados));
      if (dec.readVarUint(d) !== 0) return;
      const e = cod.createEncoder();
      cod.writeVarUint(e, 0);
      sinc.readSyncMessage(d, e, doc, ws);
      if (cod.length(e) > 1) ws.send(cod.toUint8Array(e));
    });
    await new Promise<void>((ok) => ws.on('open', () => ok()));
    const e = cod.createEncoder();
    cod.writeVarUint(e, 0);
    sinc.writeSyncStep1(e, doc);
    ws.send(cod.toUint8Array(e));
    return { doc, sair: () => ws.close() };
  };
  return { db, entrarNaSala, chamar, cadastrar, renomear, roteiro, card, escolhida, programa, eventos, regras: criarRegrasDaAtracao(db) };
}

describe('renomear a atração na ficha', () => {
  it('muda o nome nos cards que a mostram, também os entregues e os arquivados, e só neles', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA']);
    await s.cadastrar('Marina e Otávio', ['MARINA E OTAVIO']);
    s.roteiro('rot-dela', 'Marina');
    s.roteiro('rot-dupla', 'Marina e Otávio');
    s.card('aberto', { atracao: 'Marina' });
    s.card('sem-caixa', { atracao: 'MARINA' });
    s.card('entregue', { atracao: 'Marina', etapa: 'entregue' });
    s.card('arquivado', { atracao: 'Marina', arquivada: 1 });
    s.card('do-roteiro', { roteiro_id: 'rot-dela', claquete: 'Marina 28/11' });
    s.card('da-claquete', { claquete: 'MARINA 28/11 SP' });
    s.card('do-filme', { filme_titulo: 'Marina' });
    s.card('dupla', { atracao: 'Marina e Otávio' });
    s.card('desligado', { atracao: '', claquete: 'MARINA 29/11 SP' });

    expect((await s.renomear(id, 'Marina Vales')).status).toBe(200);

    for (const c of ['aberto', 'sem-caixa', 'entregue', 'arquivado', 'do-filme']) expect(s.escolhida(c), c).toBe('Marina Vales');
    expect(s.programa('rot-dela')).toEqual(['Marina Vales', 'Marina Vales']);
    expect(s.programa('rot-dupla')).toEqual(['Marina e Otávio', 'Marina e Otávio']);
    expect(s.escolhida('do-roteiro')).toBeNull();
    expect(s.escolhida('da-claquete')).toBeNull();
    expect(s.escolhida('dupla')).toBe('Marina e Otávio');
    expect(s.escolhida('desligado')).toBe('');
    // o texto livre fica, e a ordem das listas também
    expect({ ...s.db.prepare("SELECT claquete, atualizada_em FROM producoes WHERE id = 'do-roteiro'").get() }).toEqual({ claquete: 'Marina 28/11', atualizada_em: EM });
    expect(s.db.prepare("SELECT atualizado_em FROM roteiros WHERE id = 'rot-dela'").get().atualizado_em).toBe(EM);
    // o histórico: uma linha em cada card que mostrava o nome, de quem renomeou
    for (const c of ['aberto', 'arquivado', 'do-roteiro', 'da-claquete', 'do-filme']) expect(s.eventos(c), c).toEqual([{ antes: 'Marina', depois: 'Marina Vales', quem_id: CHEFE }]);
    for (const c of ['dupla', 'desligado']) expect(s.eventos(c), c).toEqual([]);
  });

  it('as regras, as importações, o envio e o rascunho do pedido acham a atração pelo nome novo', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA']);
    s.roteiro('rot', 'Marina');
    s.db.prepare("INSERT INTO envios (roteiro_id, estado, em, atracao) VALUES ('rot', 'enviado', ?, 'Marina')").run(EM);
    s.db.prepare("INSERT INTO importacoes (id, atracao, por_email, por_nome, em, arquivo, registro) VALUES ('imp', 'Marina', ?, 'Chefe', ?, 'a.txt', '{}')").run(CHEFE, EM);
    s.db.prepare('INSERT INTO rascunhos_do_pedido (email, valor, em) VALUES (?, ?, ?)').run(CHEFE, JSON.stringify({ atracao: 'Marina', texto: 'Marina ao vivo' }), EM);
    s.regras.lembrar('Marina', [{ tipo: 'ignorar', re: '^LOGO$', motivo: 'exemplo' }], 'Ana');
    expect((await s.renomear(id, 'Marina Vales')).status).toBe(200);
    expect(s.db.prepare('SELECT atracao FROM envios').get().atracao).toBe('Marina Vales');
    expect(s.db.prepare('SELECT atracao FROM importacoes').get().atracao).toBe('Marina Vales');
    expect(JSON.parse(s.db.prepare('SELECT valor FROM rascunhos_do_pedido').get().valor)).toEqual({ atracao: 'Marina Vales', texto: 'Marina ao vivo' });
    expect(s.regras.lista('Marina')).toEqual([]);
    expect(s.regras.lista('Marina Vales')).toHaveLength(1);
  });

  it('a falha no meio não muda nada: nem a ficha, nem os cards', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA']);
    s.roteiro('rot', 'Marina');
    s.card('um', { atracao: 'Marina' });
    s.card('dois', { roteiro_id: 'rot' });
    s.db.exec("CREATE TRIGGER quebra BEFORE UPDATE OF meta ON roteiros BEGIN SELECT RAISE(ABORT, 'quebrou'); END");
    expect((await s.renomear(id, 'Marina Vales')).status).not.toBe(200);
    expect(s.escolhida('um')).toBe('Marina');
    expect(s.programa('rot')).toEqual(['Marina', 'Marina']);
    expect(s.eventos('um')).toEqual([]);
    expect((await s.chamar('/api/cadastros')).corpo.atracoes.map((a: { nome: string }) => a.nome)).toEqual(['Marina']);
  });

  it('renomear de volta traz tudo, sem levar o que já tinha o outro nome', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA']);
    s.card('dela', { atracao: 'Marina' });
    s.card('do-filme', { filme_titulo: 'Marina' });
    s.card('ja-tinha', { atracao: 'Marina Vales' });
    s.regras.lembrar('Marina', [{ tipo: 'ignorar', re: '^LOGO$', motivo: 'a da Marina' }], 'Ana');
    s.regras.lembrar('Marina Vales', [{ tipo: 'ignorar', re: '^LOGO$', motivo: 'a de antes' }], 'Ana');
    expect((await s.renomear(id, 'Marina Vales')).status).toBe(200);
    s.card('depois', { atracao: 'Marina Vales' });
    expect((await s.renomear(id, 'Marina')).status).toBe(200);
    expect(s.escolhida('dela')).toBe('Marina');
    expect(s.escolhida('do-filme')).toBeNull();
    expect(s.escolhida('depois')).toBe('Marina');
    expect(s.escolhida('ja-tinha')).toBe('Marina Vales');
    expect(s.eventos('ja-tinha')).toEqual([]);
    expect(s.regras.lista('Marina').map((r: { motivo: string }) => r.motivo)).toEqual(['a da Marina']);
    expect(s.regras.lista('Marina Vales').map((r: { motivo: string }) => r.motivo)).toEqual(['a de antes']);
  });

  it('o roteiro aberto agora recebe o nome novo, e a gravação da sala não traz o velho de volta', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA']);
    s.roteiro('roteiro-aberto', 'Marina');
    const sala = await s.entrarNaSala('roteiro-aberto');
    const naFolha = () => sala.doc.getMap('meta').get('programa');
    await expect.poll(naFolha).toBe('Marina');
    expect((await s.renomear(id, 'Marina Vales')).status).toBe(200);
    await expect.poll(naFolha).toBe('Marina Vales');
    await expect.poll(() => s.programa('roteiro-aberto'), { timeout: 4000 }).toEqual(['Marina Vales', 'Marina Vales']);
    sala.sair();
  });

  it('a linha do histórico não conta como mudança do card (a marca "mudou" do Hoje e o desfazer do juntar cards)', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA']);
    s.card('um', { atracao: 'Marina' });
    expect((await s.renomear(id, 'Marina Vales')).status).toBe(200);
    expect(s.eventos('um')).toHaveLength(1);
    const producoes = criarProducoes(s.db);
    expect(producoes.mudancasDepoisDe('um', EM)).toEqual([]);
    expect(producoes.mudouDepois('um', EM)).toBe(false);
  });

  it('a troca só de caixa ou acento também chega aos cards; mudar só a categoria não mexe neles', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA']);
    s.card('um', { atracao: 'Marina' });
    expect((await s.chamar(`/api/cadastros/atracoes/${id}`, { categoria: 'NOVELA' }, 'PATCH')).status).toBe(200);
    expect(s.eventos('um')).toEqual([]);
    expect((await s.renomear(id, 'MARÍNA')).status).toBe(200);
    expect(s.escolhida('um')).toBe('MARÍNA');
  });
});

describe('juntar atrações', () => {
  it('passa os cards das que saem para o nome final, e o desfazer devolve só o que passou', async () => {
    const s = await subir();
    const fica = await s.cadastrar('Marina', ['MARINA']);
    const sai = await s.cadastrar('Marinna', ['MARINNA']);
    s.roteiro('rot', 'Marinna');
    s.card('da-que-sai', { atracao: 'Marinna' });
    s.card('do-roteiro', { roteiro_id: 'rot' });
    s.card('da-que-fica', { atracao: 'Marina' });
    const r = await s.chamar('/api/correcoes/atracoes/juntar', { ids: [fica, sai], fica, nome: 'Marina' });
    expect(r.status, JSON.stringify(r.corpo)).toBe(200);
    expect(s.escolhida('da-que-sai')).toBe('Marina');
    expect(s.programa('rot')).toEqual(['Marina', 'Marina']);
    expect(s.eventos('da-que-fica')).toEqual([]);
    const d = await s.chamar('/api/correcoes/desfazer', { ids: [r.corpo.registro] });
    expect(d.corpo.certas, JSON.stringify(d.corpo)).toHaveLength(1);
    expect(s.escolhida('da-que-sai')).toBe('Marinna');
    expect(s.programa('rot')).toEqual(['Marinna', 'Marinna']);
    expect(s.escolhida('da-que-fica')).toBe('Marina');
  });
});
