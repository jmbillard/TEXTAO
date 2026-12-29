/* O Novo roteiro que nasce por trás da folha (`dados/roteiroNascendo.ts`): a folha já tem a sala, e o servidor cria o
   roteiro com o mesmo id quantas vezes precisar pedir. A sala e o servidor aqui são de mentira; o Y.Doc é de verdade. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fromBase64 } from 'lib0/buffer';
import * as Y from 'yjs';

const s = vi.hoisted(() => ({ salas: [] as { gravar: () => void; provedor: { connect: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn>; params: Record<string, string> } }[], criar: vi.fn(), descartar: vi.fn(async () => {}) }));
vi.mock('../src/dados/colaboracao', () => ({
  abrirSala: () => {
    const doc = new Y.Doc();
    const ouvintes = new Set<() => void>();
    let pendente = true;
    const provedor = { params: {}, connect: vi.fn(), destroy: vi.fn(), on: vi.fn() };
    s.salas.push({ gravar: () => ((pendente = false), ouvintes.forEach((f) => f())), provedor });
    return { doc, provedor, meta: doc.getMap('meta'), pendente: () => pendente, aoGravar: (f: () => void) => (ouvintes.add(f), () => ouvintes.delete(f)) };
  },
}));
vi.mock('../src/dados/armazenamento', () => ({ comecarPelaClaquete: s.criar, descartarRoteiro: s.descartar }));

import { haRoteiroPorNascer, roteiroNascendo } from '../src/dados/nascimentos';
import { comecarRoteiroNascendo } from '../src/dados/roteiroNascendo';
import { atualizarTextoDaEtapa, textosDaEtapa, type TextoDaEtapa } from '../src/dados/textoDaEtapa';

const criado = (id: string, titulo: string) => ({ id, meta: { titulo }, atualizadoEm: '2027-01-02T10:00:00.000Z' });
const semRede = () => new Error('Sem conexão.');
const recusa = () => Object.assign(new Error('Sem permissão.'), { status: 403 });
const aoNascer = vi.fn();
const aoFalhar = vi.fn();
const comecar = () => roteiroNascendo(comecarRoteiroNascendo({ titulo: 'FLOR DE SAL 7/1', redator: 'Ana Prado', deFora: { praca: 'RJ' } }, { aoNascer, aoFalhar }))!;
const passar = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  s.salas.length = 0;
  s.criar.mockImplementation(async (id: string, titulo: string) => criado(id, titulo));
});
afterEach(async () => {
  // o que ficou por nascer nasce e grava: o registro é da página e passaria de um teste para o outro
  s.criar.mockImplementation(async (id: string, titulo: string) => criado(id, titulo));
  await passar(60_000);
  s.salas.forEach((x) => x.gravar());
  expect(haRoteiroPorNascer()).toBe(false);
  vi.useRealTimers();
});

describe('o Novo roteiro que nasce por trás da folha', () => {
  it('a folha já tem o roteiro e o trecho em branco; a sala só conecta depois que o servidor o criou', async () => {
    const n = comecar();
    expect(n.roteiro().meta).toMatchObject({ titulo: 'FLOR DE SAL 7/1', redator: 'Ana Prado', praca: 'RJ' });
    expect(n.sala.doc.getXmlFragment('doc').length).toBe(1);
    expect(n.ler()).toBe('criando');
    expect(s.salas[0].provedor.connect).not.toHaveBeenCalled();
    await passar();
    expect(n.ler()).toBe('nasceu');
    expect(aoNascer).toHaveBeenCalledOnce();
    expect(s.salas[0].provedor.connect).toHaveBeenCalledOnce();
    expect(s.salas[0].provedor.params.lido).toBe('2027-01-02T10:00:00.000Z');
  });

  it('na falha avisa uma vez e pede de novo com o mesmo id, com a claquete de agora', async () => {
    s.criar.mockRejectedValueOnce(semRede()).mockRejectedValueOnce(Object.assign(new Error('Caiu.'), { status: 502 }));
    const n = comecar();
    await passar();
    expect(n.ler()).toBe('sem-conexao');
    n.sala.meta.set('titulo', 'FLOR DE SAL 8/1');
    await passar(5000);
    expect(n.ler()).toBe('sem-conexao');
    await passar(10_000);
    expect(n.ler()).toBe('nasceu');
    expect(aoFalhar).toHaveBeenCalledOnce();
    expect(new Set(s.criar.mock.calls.map((c) => c[0])).size).toBe(1);
    expect(s.criar.mock.calls.map((c) => c[1])).toEqual(['FLOR DE SAL 7/1', 'FLOR DE SAL 8/1', 'FLOR DE SAL 8/1']);
  });

  it('na recusa para, com o motivo à vista, até a pessoa tentar de novo', async () => {
    s.criar.mockRejectedValueOnce(recusa());
    const n = comecar();
    await passar();
    expect([n.ler(), n.recusa()]).toEqual(['recusado', 'Sem permissão.']);
    expect(aoFalhar).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('online'));
    await passar(120_000);
    expect(s.criar).toHaveBeenCalledOnce();
    n.tentarJa();
    expect(n.recusa()).toBe('');
    await passar();
    expect(n.ler()).toBe('nasceu');
  });

  it('o pedido leva a sala e quem começou; o texto escrito antes da folha já vai nela, com o cursor no lugar', async () => {
    const id = comecarRoteiroNascendo({ titulo: 'FLOR DE SAL 7/1', redator: 'Ana Prado', deFora: {}, comeco: { texto: 'HOJE\n\nà noite', cursor: 8 } }, { pessoa: { nome: 'Ana Prado', email: 'ana.prado@exemplo.com' }, aoNascer, aoFalhar });
    const { de, sala } = s.criar.mock.calls[0][3] as { de: string; sala: string };
    expect(de).toBe('ana.prado@exemplo.com');
    const doc = new Y.Doc();
    Y.applyUpdate(doc, fromBase64(sala));
    expect(doc.getXmlFragment('doc').toArray().map((t) => t.toString().replace(/<[^>]*>/g, ''))).toEqual(['HOJE', '', 'à noite']);
    // HOJE ocupa de 1 a 5, o trecho em branco é o 7, e o "à noite" começa no 9: o cursor vem depois do "à "
    expect(roteiroNascendo(id)!.cursor).toBe(11);
    await passar();
  });

  it('fechar a página pergunta até a sala gravar, e não só até o roteiro nascer', async () => {
    const fechar = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    expect(fechar()).toBe(false);
    comecar();
    await passar();
    expect(fechar()).toBe(true);
    s.salas[0].gravar();
    expect(fechar()).toBe(false);
  });

  it.each([[408, 'sem-conexao'], [429, 'sem-conexao'], [502, 'sem-conexao'], [403, 'recusado'], [413, 'recusado']])('o %i do servidor deixa o roteiro em %s', async (status, estado) => {
    s.criar.mockRejectedValueOnce(Object.assign(new Error('Não deu.'), { status }));
    const n = comecar();
    await passar();
    expect(n.ler()).toBe(estado);
    await passar(10_000);
    expect(s.criar).toHaveBeenCalledTimes(estado === 'recusado' ? 1 : 2);
    n.tentarJa();
  });

  it('a sala grande demais para o pedido vai como começou, e o texto chega pela conexão', async () => {
    s.criar.mockRejectedValueOnce(semRede()).mockRejectedValueOnce(semRede());
    const n = comecar();
    const folha = n.sala.doc.getXmlFragment('doc');
    const escrever = (letras: number) => (folha.get(0) as Y.XmlElement).insert(0, [new Y.XmlText('a'.repeat(letras))]);
    const noPedido = (i: number) => {
      const doc = new Y.Doc();
      Y.applyUpdate(doc, fromBase64((s.criar.mock.calls[i][3] as { sala: string }).sala));
      return doc.getXmlFragment('doc').toString().replace(/<[^>]*>/g, '').length;
    };
    await passar();
    escrever(400_000);
    await passar(5000);
    expect(noPedido(1)).toBe(400_000);
    escrever(200_000);
    await passar(10_000);
    expect(noPedido(2)).toBe(0);
  });

  describe('o texto do campo da etapa, guardado no navegador', () => {
    const ANA = { nome: 'Ana Prado', email: 'ana.prado@exemplo.com' };
    const seguir = (texto: string, antes: TextoDaEtapa | null = null) =>
      roteiroNascendo(comecarRoteiroNascendo({ titulo: 'FLOR DE SAL 7/1', redator: 'Ana Prado', deFora: {}, comeco: { texto, cursor: 0, guardado: atualizarTextoDaEtapa(ANA.email, antes, texto, 'FLOR DE SAL 7/1') } }, { pessoa: ANA, aoNascer, aoFalhar }))!;
    const folhaDe = (doc: Y.Doc) => doc.getXmlFragment('doc').toArray().map((t) => t.toString().replace(/<[^>]*>/g, ''));

    it('fica até a sala gravar, e não só até o roteiro nascer', async () => {
      const n = seguir('HOJE');
      expect(textosDaEtapa(ANA.email)).toMatchObject([{ id: n.roteiro().id, texto: 'HOJE', sala: expect.any(String) }]);
      await passar();
      expect(n.ler()).toBe('nasceu');
      expect(textosDaEtapa(ANA.email)).toHaveLength(1);
      s.salas[0].gravar();
      expect(textosDaEtapa(ANA.email)).toEqual([]);
    });

    it('quem recarregou e segue de novo usa o mesmo id, e o que o servidor já tem não se repete', async () => {
      const antes = seguir('HOJE\nTEM');
      const noServidor = new Y.Doc();
      Y.applyUpdate(noServidor, Y.encodeStateAsUpdate(antes.sala.doc));
      const [guardado] = textosDaEtapa(ANA.email);
      const igual = seguir('HOJE\nTEM', guardado);
      expect(igual.roteiro().id).toBe(antes.roteiro().id);
      Y.applyUpdate(noServidor, Y.encodeStateAsUpdate(igual.sala.doc));
      expect(folhaDe(noServidor)).toEqual(['HOJE', 'TEM']);
      // mudou o texto no campo antes de seguir: vale o de agora
      const mudado = seguir('AMANHÃ', textosDaEtapa(ANA.email)[0]);
      Y.applyUpdate(noServidor, Y.encodeStateAsUpdate(mudado.sala.doc));
      expect(folhaDe(noServidor)).toEqual(['AMANHÃ']);
      await passar();
    });
  });

  it('quem pede de novo não espera, e dois pedidos nunca vão juntos', async () => {
    s.criar.mockRejectedValueOnce(semRede()).mockRejectedValueOnce(semRede());
    const n = comecar();
    n.tentarJa();
    expect(s.criar).toHaveBeenCalledOnce();
    await passar();
    n.tentarJa();
    n.tentarJa();
    await passar();
    expect(s.criar).toHaveBeenCalledTimes(2);
    expect(aoFalhar).toHaveBeenCalledTimes(2);
  });

  it('fica guardado até a primeira gravação da sala; a tela que saiu só a fecha depois', async () => {
    const n = comecar();
    const fechar = vi.fn();
    n.aoEntregar(fechar);
    await passar();
    expect(fechar).not.toHaveBeenCalled();
    expect(roteiroNascendo(n.roteiro().id)).toBe(n);
    s.salas[0].gravar();
    expect(fechar).toHaveBeenCalledOnce();
    expect(roteiroNascendo(n.roteiro().id)).toBeNull();
    expect(n.sala.nascimento).toBeUndefined();
  });

  it('quem desiste em branco não deixa roteiro: o pedido para, e o que já estava a caminho é descartado', async () => {
    s.criar.mockRejectedValueOnce(recusa());
    const parado = comecar();
    await passar();
    parado.desistir();
    await passar(60_000);
    expect(s.criar).toHaveBeenCalledOnce();
    const aCaminho = comecar();
    aCaminho.desistir();
    await passar();
    expect(s.descartar).toHaveBeenCalledWith(aCaminho.roteiro().id, { emBranco: true });
    expect(s.salas[1].provedor.connect).not.toHaveBeenCalled();
  });

  it('com a resposta perdida, quem desiste em branco apaga o que o servidor pode ter criado, até ele responder', async () => {
    s.criar.mockRejectedValueOnce(semRede());
    s.descartar.mockRejectedValueOnce(semRede());
    const n = comecar();
    await passar();
    n.desistir();
    await passar(4000);
    expect(s.descartar).toHaveBeenCalledOnce();
    await passar(60_000);
    expect(s.descartar).toHaveBeenCalledTimes(2);
    expect(s.criar).toHaveBeenCalledOnce();
  });
});
