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
// @ts-expect-error módulo JS sem tipos
import { criarAtracaoDaProducao } from '../servidor/atracao-da-producao.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';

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

type Teable = ((...a: unknown[]) => Promise<unknown>) & { abrirPg: unknown };
async function subir({ env = {} as Record<string, unknown>, teable = null as Teable | null, db = abrirBanco(':memory:') } = {}) {
  const app = criarApp({ db, env: { CADASTRO_ADMINS: CHEFE, ...env }, ...(teable ? { buscarNoTeable: teable, abrirPg: teable.abrirPg } : {}), agendar: () => ({ unref() {} }) });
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
  const cadastrar = async (nome: string, keys: string[], categoria = 'SHOWS') => {
    const r = await chamar('/api/cadastros/atracoes', { nome, keys, categoria, outra: true });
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
    /** Muda a meta na folha, como a tela faz. */
    const escrever = (campo: string, valor: string) => {
      doc.getMap('meta').set(campo, valor);
      const m = cod.createEncoder();
      cod.writeVarUint(m, 0);
      sinc.writeUpdate(m, Y.encodeStateAsUpdate(doc));
      ws.send(cod.toUint8Array(m));
    };
    return { doc, escrever, sair: () => ws.close() };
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
    s.card('do-filme', { filme_titulo: 'Marina', claquete: 'PREVIA 28/11' });
    s.card('dupla', { atracao: 'Marina e Otávio' });
    s.card('desligado', { atracao: '', claquete: 'MARINA 29/11 SP' });

    expect((await s.renomear(id, 'Marina Vales')).status).toBe(200);

    for (const c of ['aberto', 'sem-caixa', 'entregue', 'arquivado']) expect(s.escolhida(c), c).toBe('Marina Vales');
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
    for (const c of ['aberto', 'arquivado', 'do-roteiro', 'da-claquete']) expect(s.eventos(c), c).toEqual([{ antes: 'Marina', depois: 'Marina Vales', quem_id: CHEFE }]);
    // o título do filme igual ao nome de um show é coincidência
    expect(s.escolhida('do-filme')).toBeNull();
    for (const c of ['dupla', 'desligado', 'do-filme']) expect(s.eventos(c), c).toEqual([]);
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

  it('a categoria de filmes: o card que mostra a atração pelo título do filme acompanha a ficha', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA CINEMA'], 'FILMES');
    s.card('pelo-titulo', { filme_titulo: 'Marina', claquete: 'PREVIA 28/11' });
    s.card('de-outro-filme', { filme_titulo: 'Marina e Otávio', claquete: 'PREVIA 29/11' });
    expect((await s.renomear(id, 'Marina ao Vivo')).status).toBe(200);
    expect(s.escolhida('pelo-titulo')).toBe('Marina ao Vivo');
    expect(s.eventos('pelo-titulo')).toHaveLength(1);
    expect(s.escolhida('de-outro-filme')).toBeNull();
  });

  it('fora da categoria de filmes, só muda o card de filme em que alguém escolheu a atração', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA SHOW']);
    s.card('pelo-titulo', { filme_titulo: 'Marina', claquete: 'PREVIA 28/11' });
    s.card('escolhido', { filme_titulo: 'Marina', claquete: 'PREVIA 28/11', atracao: 'Marina' });
    expect((await s.renomear(id, 'Marina ao Vivo')).status).toBe(200);
    expect(s.escolhida('pelo-titulo')).toBeNull();
    expect(s.eventos('pelo-titulo')).toEqual([]);
    expect(s.escolhida('escolhido')).toBe('Marina ao Vivo');
  });

  it('com duas fichas iguais na comparação, só muda o nome escrito igual', async () => {
    const s = await subir();
    const id = await s.cadastrar('Sol', ['SOL']);
    await s.cadastrar('Sol!', ['SOL EXCLAMA']);
    s.card('dela', { atracao: 'SOL' });
    s.card('da-outra', { atracao: 'Sol!' });
    s.card('com-acento', { atracao: 'Sól' });
    expect((await s.renomear(id, 'Lua')).status).toBe(200);
    expect(['dela', 'da-outra', 'com-acento'].map(s.escolhida)).toEqual(['Lua', 'Sol!', 'Sól']);
  });

  it('a atração ligada pelas Pendências, nos Resolvidos, acompanha o nome (o desfazer confere por ela)', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA']);
    s.db.exec("INSERT INTO pendencias_passos (id, quem, lista, em) VALUES (1, 'x', 'l', '2026')");
    for (const [n, tipo] of ['ligar-a-atracao', 'outro-tipo'].entries()) s.db.prepare("INSERT INTO pendencias_passos_itens (passo_id, posicao, tipo, alvo, marca) VALUES (1, ?, ?, 'um', 'Marina')").run(n, tipo);
    expect((await s.renomear(id, 'Marina Vales')).status).toBe(200);
    expect(s.db.prepare('SELECT marca FROM pendencias_passos_itens ORDER BY posicao').all().map((l: { marca: string }) => l.marca)).toEqual(['Marina Vales', 'Marina']);
  });

  it('renomear a recém-cadastrada não perde o desfazer do cadastro: o roteiro que a ganhou volta ao de antes', async () => {
    const s = await subir();
    s.roteiro('roteiro-novo', 'Sem Cadastro');
    const id = await s.cadastrar('Marina', ['MARINA']);
    const salvar = { roteiro: { meta: { claquete: 'X 28/11', programa: 'Marina' }, doc: { type: 'doc', content: [] }, publico: true }, nArtes: 0 };
    expect((await s.chamar('/api/roteiros/roteiro-novo', salvar, 'PUT')).status).toBe(200);
    expect((await s.renomear(id, 'Marina Vales')).status).toBe(200);
    expect(s.programa('roteiro-novo')).toEqual(['Marina Vales', 'Marina Vales']);
    expect((await s.chamar(`/api/cadastros/atracoes/${id}`, undefined, 'DELETE')).status).toBe(200);
    expect(s.programa('roteiro-novo')[0]).toBe('Sem Cadastro');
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
    const id = await s.cadastrar('Marina', ['MARINA'], 'FILMES');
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

  /** O salvamento do roteiro de fora, com a meta inteira como a tela a tinha. */
  const salvamento = (programa: string) => ({ roteiro: { id: 'roteiro-aberto', meta: { claquete: 'Marina 28/11', programa }, doc: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'texto novo' }] }] }, publico: true }, nArtes: 0 });
  const salvo = (s: Awaited<ReturnType<typeof subir>>) => JSON.parse(s.db.prepare("SELECT doc FROM roteiros WHERE id = 'roteiro-aberto'").get().doc).content[0]?.content[0].text;

  it('o salvamento que já estava a caminho guarda o texto e não traz o nome antigo, com a sala aberta', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA']);
    s.roteiro('roteiro-aberto', 'Marina');
    const sala = await s.entrarNaSala('roteiro-aberto');
    const naFolha = () => sala.doc.getMap('meta').get('programa');
    await expect.poll(naFolha).toBe('Marina');
    expect((await s.renomear(id, 'Marina Vales')).status).toBe(200);
    expect((await s.chamar('/api/roteiros/roteiro-aberto', salvamento('Marina'), 'PUT')).status).toBe(200);
    expect(s.programa('roteiro-aberto')[0]).toBe('Marina Vales');
    expect(salvo(s)).toBe('texto novo');
    await expect.poll(naFolha).toBe('Marina Vales');
    sala.sair();
  });

  it('a aba sem a sala, com o nome antigo, também não o traz de volta; escolher outra atração vale', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA']);
    await s.cadastrar('Otávio', ['OTAVIO']);
    s.roteiro('roteiro-aberto', 'Marina');
    expect((await s.renomear(id, 'Marina Vales')).status).toBe(200);
    for (let i = 0; i < 2; i++) expect((await s.chamar('/api/roteiros/roteiro-aberto', salvamento('Marina'), 'PUT')).status).toBe(200);
    expect(s.programa('roteiro-aberto')).toEqual(['Marina Vales', 'Marina Vales']);
    expect(salvo(s)).toBe('texto novo');
    await s.chamar('/api/roteiros/roteiro-aberto', salvamento('Otávio'), 'PUT');
    expect(s.programa('roteiro-aberto')).toEqual(['Otávio', 'Otávio']);
    // o nome antigo voltou a ser de uma ficha: escolhê-lo é de propósito
    await s.chamar('/api/roteiros/roteiro-aberto', salvamento('Marina Vales'), 'PUT');
    await s.cadastrar('Marina', ['MARINA NOVA']);
    await s.chamar('/api/roteiros/roteiro-aberto', salvamento('Marina'), 'PUT');
    expect(s.programa('roteiro-aberto')).toEqual(['Marina', 'Marina']);
  });

  it('na troca só de caixa, o salvamento atrasado também não traz a escrita antiga', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA']);
    s.roteiro('roteiro-aberto', 'Marina');
    expect((await s.renomear(id, 'MARINA')).status).toBe(200);
    await s.chamar('/api/roteiros/roteiro-aberto', salvamento('Marina'), 'PUT');
    expect(s.programa('roteiro-aberto')).toEqual(['MARINA', 'MARINA']);
  });

  it('quem troca a atração na sala para o nome antigo, de outra ficha, é atendido', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA']);
    s.roteiro('roteiro-aberto', 'Marina');
    expect((await s.renomear(id, 'Marina Vales')).status).toBe(200);
    await s.cadastrar('Marina', ['MARINA NOVA']);
    const sala = await s.entrarNaSala('roteiro-aberto');
    const naFolha = () => sala.doc.getMap('meta').get('programa');
    await expect.poll(naFolha).toBe('Marina Vales');
    // o atrasado: a folha ainda diz o nome novo
    await s.chamar('/api/roteiros/roteiro-aberto', salvamento('Marina'), 'PUT');
    expect(s.programa('roteiro-aberto')[0]).toBe('Marina Vales');
    sala.escrever('programa', 'Marina');
    await new Promise((ok) => setTimeout(ok, 100));
    await s.chamar('/api/roteiros/roteiro-aberto', salvamento('Marina'), 'PUT');
    expect(s.programa('roteiro-aberto')[0]).toBe('Marina');
    sala.sair();
  });

  it('depois de duas trocas seguidas, o salvamento com qualquer nome de antes fica com o de agora', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA']);
    s.roteiro('roteiro-aberto', 'Marina');
    s.card('dele', { roteiro_id: 'roteiro-aberto' });
    await s.renomear(id, 'Marina Vale');
    await s.renomear(id, 'Marina Vales');
    for (const antigo of ['Marina', 'Marina Vale']) {
      await s.chamar('/api/roteiros/roteiro-aberto', salvamento(antigo), 'PUT');
      expect(s.programa('roteiro-aberto'), antigo).toEqual(['Marina Vales', 'Marina Vales']);
    }
    expect(criarProducoes(s.db, { atracao: criarAtracaoDaProducao({ programas: () => [], pracas: () => [] }) }).umaNaTela('dele')?.atracao).toBe('Marina Vales');
  });

  it('o roteiro que passou para outra atração não ganha o nome novo da que mudou', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA']);
    await s.cadastrar('Otávio', ['OTAVIO']);
    s.roteiro('roteiro-aberto', 'Marina');
    await s.renomear(id, 'Marina Vales');
    await s.chamar('/api/roteiros/roteiro-aberto', salvamento('Otávio'), 'PUT');
    await s.chamar('/api/roteiros/roteiro-aberto', salvamento('Marina'), 'PUT');
    expect(s.programa('roteiro-aberto')).toEqual(['Marina', 'Marina']);
  });

  it('a categoria mudada no mesmo salvamento do nome já vale para os cards de filme', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA'], 'SHOWS');
    s.card('do-filme', { filme_titulo: 'Marina', claquete: 'PREVIA 28/11' });
    expect((await s.chamar(`/api/cadastros/atracoes/${id}`, { nome: 'Marina Vales', categoria: 'FILMES' }, 'PATCH')).status).toBe(200);
    expect(s.escolhida('do-filme')).toBe('Marina Vales');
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

describe('restaurar uma versão de antes da troca do nome', () => {
  const ANTES = '2020-01-01T00:00:00.000Z';
  const versao = (s: Awaited<ReturnType<typeof subir>>, id: string, n: number, programa: string, em = ANTES) =>
    s.db.prepare("INSERT INTO versoes (roteiro_id, n, criado_em, por_email, por_nome, motivo, meta, doc) VALUES (?, ?, ?, ?, 'Chefe', 'edição', ?, ?)").run(id, n, em, CHEFE, JSON.stringify({ claquete: 'X 28/11', programa }), '{"type":"doc","content":[]}');
  const daVersao = async (s: Awaited<ReturnType<typeof subir>>, id: string, n: number) => (await s.chamar(`/api/roteiros/${id}/versoes/${n}`)).corpo.meta.programa;

  it('a versão vem com o nome de agora da mesma ficha, também depois de duas trocas e da volta', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA']);
    s.roteiro('roteiro-x', 'Marina');
    versao(s, 'roteiro-x', 1, 'Marina');
    await s.renomear(id, 'Marina Vale');
    await s.renomear(id, 'Marina Vales');
    expect(await daVersao(s, 'roteiro-x', 1)).toBe('Marina Vales');
    versao(s, 'roteiro-x', 2, 'Marina Vales', new Date().toISOString());
    await s.renomear(id, 'Marina Vale');
    expect(await daVersao(s, 'roteiro-x', 2)).toBe('Marina Vale');
    // a versão guardada não muda: ela é o histórico
    expect(JSON.parse(s.db.prepare("SELECT meta FROM versoes WHERE roteiro_id = 'roteiro-x' AND n = 1").get().meta).programa).toBe('Marina');
  });

  it('a versão que era de outra atração volta com ela, pelo nome que ela tem agora', async () => {
    const s = await subir();
    const marina = await s.cadastrar('Marina', ['MARINA']);
    const otavio = await s.cadastrar('Otávio', ['OTAVIO']);
    await s.cadastrar('Sol', ['SOL']);
    s.roteiro('roteiro-x', 'Marina');
    versao(s, 'roteiro-x', 1, 'Otávio');
    versao(s, 'roteiro-x', 2, 'Sol');
    await s.renomear(marina, 'Marina Vales');
    expect(await daVersao(s, 'roteiro-x', 1)).toBe('Otávio');
    await s.renomear(otavio, 'Otávio e Banda');
    expect(await daVersao(s, 'roteiro-x', 1)).toBe('Otávio e Banda');
    expect(await daVersao(s, 'roteiro-x', 2)).toBe('Sol');
  });

  it('com o nome antigo já em outra ficha, vale de quem era o nome quando a versão foi guardada', async () => {
    const s = await subir();
    const id = await s.cadastrar('Marina', ['MARINA']);
    s.roteiro('roteiro-x', 'Marina');
    versao(s, 'roteiro-x', 1, 'Marina');
    await s.renomear(id, 'Marina Vales');
    await s.cadastrar('Marina', ['MARINA NOVA']);
    await new Promise((ok) => setTimeout(ok, 5));
    versao(s, 'roteiro-x', 2, 'Marina', new Date().toISOString());
    expect(await daVersao(s, 'roteiro-x', 1)).toBe('Marina Vales');
    expect(await daVersao(s, 'roteiro-x', 2)).toBe('Marina');
  });

  it('a junção de atrações conta como troca, e o desfazer dela também', async () => {
    const s = await subir();
    const fica = await s.cadastrar('Marina', ['MARINA']);
    const sai = await s.cadastrar('Marinna', ['MARINNA']);
    s.roteiro('roteiro-x', 'Marinna');
    versao(s, 'roteiro-x', 1, 'Marinna');
    versao(s, 'roteiro-x', 2, 'Marina');
    const r = await s.chamar('/api/correcoes/atracoes/juntar', { ids: [fica, sai], fica, nome: 'Marina' });
    expect(await daVersao(s, 'roteiro-x', 1)).toBe('Marina');
    await s.chamar('/api/correcoes/desfazer', { ids: [r.corpo.registro] });
    expect(await daVersao(s, 'roteiro-x', 1)).toBe('Marinna');
    expect(await daVersao(s, 'roteiro-x', 2)).toBe('Marina');
  });

  // desfazer a volta devolve a meta que a tela guardou, que pode ser de antes da troca
  for (const [qual, escrito] of [['da fila', null], ['escrito no PROMeiro', 'sendo-escrito']] as const)
    it(`o nome antigo que chega pela folha do roteiro ${qual} é corrigido na folha e no banco, e reabrir mostra o de agora`, async () => {
      const s = await subir();
      const id = await s.cadastrar('Marina', ['MARINA']);
      s.roteiro('roteiro-x', 'Marina');
      s.db.prepare("UPDATE roteiros SET escrito = ? WHERE id = 'roteiro-x'").run(escrito);
      await s.renomear(id, 'Marina Vales');
      const sala = await s.entrarNaSala('roteiro-x');
      const naFolha = () => sala.doc.getMap('meta').get('programa');
      await expect.poll(naFolha).toBe('Marina Vales');
      sala.escrever('programa', 'Marina');
      await new Promise((ok) => setTimeout(ok, 100));
      await s.chamar('/api/roteiros/roteiro-x', { roteiro: { id: 'roteiro-x', meta: { claquete: 'X 28/11', programa: 'Marina' }, doc: { type: 'doc', content: [] }, publico: true }, nArtes: 0 }, 'PUT');
      await expect.poll(naFolha, { timeout: 8000 }).toBe('Marina Vales');
      await expect.poll(() => s.programa('roteiro-x'), { timeout: 8000 }).toEqual(['Marina Vales', 'Marina Vales']);
      sala.sair();
      const outra = await s.entrarNaSala('roteiro-x');
      await expect.poll(() => outra.doc.getMap('meta').get('programa')).toBe('Marina Vales');
      outra.sair();
    }, 30_000);

  it('o banco de antes desta tabela aproveita as trocas já guardadas', async () => {
    const db = abrirBanco(':memory:');
    db.exec("CREATE TABLE atracoes_renomeadas (id INTEGER PRIMARY KEY AUTOINCREMENT, ficha TEXT NOT NULL, de TEXT NOT NULL, para TEXT NOT NULL, volta TEXT NOT NULL, por TEXT NOT NULL, em TEXT NOT NULL)");
    db.prepare("INSERT INTO atracoes_renomeadas (ficha, de, para, volta, por, em) VALUES ('f', 'Marina', 'Marina Vales', '{}', 'x', ?)").run(EM);
    const s = await subir({ db });
    s.roteiro('roteiro-x', 'Marina Vales');
    versao(s, 'roteiro-x', 1, 'Marina');
    expect(await daVersao(s, 'roteiro-x', 1)).toBe('Marina Vales');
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

  it('o desfazer devolve o card que mostrava a atração pelo título do filme, e não conta troca no card que mudou depois', async () => {
    const s = await subir();
    const fica = await s.cadastrar('Marina', ['MARINA CINEMA'], 'FILMES');
    const sai = await s.cadastrar('Marinna', ['MARINNA CINEMA'], 'FILMES');
    s.card('filme', { filme_titulo: 'Marinna', claquete: 'PREVIA 28/11' });
    s.card('da-claquete', { claquete: 'MARINNA CINEMA 28/11 SP' });
    s.card('trocado', { atracao: 'Marinna' });
    const r = await s.chamar('/api/correcoes/atracoes/juntar', { ids: [fica, sai], fica, nome: 'Marina' });
    expect(r.status, JSON.stringify(r.corpo)).toBe(200);
    expect(s.escolhida('filme')).toBe('Marina');
    s.db.exec("UPDATE producoes SET atracao = 'Outra' WHERE id = 'trocado'");
    const d = await s.chamar('/api/correcoes/desfazer', { ids: [r.corpo.registro] });
    expect(d.corpo.certas, JSON.stringify(d.corpo)).toHaveLength(1);
    expect(s.escolhida('filme')).toBeNull();
    expect(s.escolhida('trocado')).toBe('Outra');
    const idaEVolta = [['Marinna', 'Marina'], ['Marina', 'Marinna']];
    const trocas = (c: string) => s.eventos(c).map((e: { antes?: string; depois?: string }) => [e.antes, e.depois]);
    expect(trocas('filme')).toEqual(idaEVolta);
    expect(trocas('da-claquete')).toEqual(idaEVolta);
    expect(trocas('trocado')).toEqual([['Marinna', 'Marina']]);
  });

  it('o roteiro aberto durante a junção e o desfazer recebe o nome na hora', async () => {
    const s = await subir();
    const fica = await s.cadastrar('Marina', ['MARINA']);
    const sai = await s.cadastrar('Marinna', ['MARINNA']);
    s.roteiro('roteiro-aberto', 'Marinna');
    const sala = await s.entrarNaSala('roteiro-aberto');
    const naFolha = () => sala.doc.getMap('meta').get('programa');
    await expect.poll(naFolha).toBe('Marinna');
    const r = await s.chamar('/api/correcoes/atracoes/juntar', { ids: [fica, sai], fica, nome: 'Marina' });
    await expect.poll(naFolha).toBe('Marina');
    await s.chamar('/api/correcoes/desfazer', { ids: [r.corpo.registro] });
    await expect.poll(naFolha).toBe('Marinna');
    // o salvamento que saiu antes do desfazer ainda diz o nome da junção
    await s.chamar('/api/roteiros/roteiro-aberto', { roteiro: { id: 'roteiro-aberto', meta: { claquete: 'X 28/11', programa: 'Marina' }, doc: { type: 'doc', content: [] }, publico: true }, nArtes: 0 }, 'PUT');
    expect(s.programa('roteiro-aberto')[0]).toBe('Marinna');
    sala.sair();
  });

  it('a falha ao devolver os cards deixa a junção como estava', async () => {
    const s = await subir();
    const fica = await s.cadastrar('Marina', ['MARINA']);
    const sai = await s.cadastrar('Marinna', ['MARINNA']);
    s.card('um', { atracao: 'Marinna' });
    const r = await s.chamar('/api/correcoes/atracoes/juntar', { ids: [fica, sai], fica, nome: 'Marina Vales' });
    s.db.exec("CREATE TRIGGER quebra BEFORE UPDATE OF atracao ON producoes BEGIN SELECT RAISE(ABORT, 'quebrou'); END");
    const d = await s.chamar('/api/correcoes/desfazer', { ids: [r.corpo.registro] });
    expect(d.corpo.certas).toEqual([]);
    expect((await s.chamar('/api/cadastros')).corpo.atracoes.map((a: { nome: string }) => a.nome)).toEqual(['Marina Vales']);
    expect(s.escolhida('um')).toBe('Marina Vales');
  });
});

describe('o acervo depois de renomear', () => {
  const NOMES = { atracoes: 'cad_a', KEY_atracoes: 'key_a', ARTES_acervo: 'acervo_a' };
  const arte = (id: string, texto: string, ficha: string, title: string) => ({ id, fields: { arte: texto, atracao: [{ id: ficha, title }] } });
  const comAcervo = async (opcoes: Record<string, unknown> = {}) => {
    const linhas = {
      atracoes: [{ id: 'recAtrA', fields: { atracao: 'Marina' } }],
      KEY_atracoes: [],
      ARTES_acervo: [arte('recArte1', 'DA MARINA', 'recAtrA', 'Marina'), arte('recArte2', 'DA OUTRA', 'recAtrB', 'Marina Vales')],
    };
    const s = await subir({ teable: teableFalso(NOMES, { registros: linhas, ...opcoes }), env: { ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' } });
    await s.chamar('/api/cadastros');
    // a outra ficha existe só no Teable, com o nome que a daqui vai ganhar
    (linhas.atracoes as { id: string; fields: object }[]).push({ id: 'recAtrB', fields: { atracao: 'Marina Vales' } });
    const artes = async (nome: string) => ((await s.chamar(`/api/acervo?atracao=${encodeURIComponent(nome)}`)).corpo.artes ?? []).map((a: { arte: string }) => a.arte);
    return { s, artes };
  };

  it('acha as artes pelo nome novo na hora, e não as da ficha que já tem esse nome no Teable, que recusou a troca', async () => {
    const { s, artes } = await comAcervo({ unicos: { atracoes: ['atracao'] } });
    expect(await artes('Marina')).toEqual(['DA MARINA']);
    expect((await s.renomear('recAtrA', 'Marina Vales')).status).toBe(200);
    expect(s.db.prepare('SELECT recusado FROM cadastro_fila').all()).toHaveLength(1);
    expect(await artes('Marina Vales')).toEqual(['DA MARINA']);
  });

  it('sem recusa, a troca aparece na hora, sem esperar o minuto da leitura guardada', async () => {
    const { s, artes } = await comAcervo();
    expect(await artes('Marina')).toEqual(['DA MARINA']);
    expect((await s.renomear('recAtrA', 'Marina Nova')).status).toBe(200);
    expect(await artes('Marina Nova')).toEqual(['DA MARINA']);
  });

  it('a atração reconhecida pela claquete no Teable vem com o nome do cadastro, com a troca recusada lá', async () => {
    const { s } = await comAcervo({ unicos: { atracoes: ['atracao'] } });
    expect((await s.renomear('recAtrA', 'Marina Vales')).status).toBe(200);
    expect((await s.chamar('/api/atracao?claquete=MARINA%2028/11')).corpo.atracao).toBe('Marina Vales');
  });

  it('a atração sem acervo continua sem acervo com o nome novo, mesmo com o Teable recusando a troca', async () => {
    const { s, artes } = await comAcervo({ unicos: { atracoes: ['atracao'] }, campos: { atracoes: [{ name: 'acervo', type: 'singleSelect', options: { choices: [{ name: 'sem acervo' }] } }] } });
    expect((await s.chamar('/api/cadastros/atracoes/recAtrA', { acervo: 'sem' }, 'PATCH')).status).toBe(200);
    expect(await artes('Marina')).toEqual([]);
    expect((await s.renomear('recAtrA', 'Marina Vales')).status).toBe(200);
    expect(await artes('Marina Vales')).toEqual([]);
  });
});
