/* O Novo roteiro que nasce por trás da folha (`dados/roteiroNascendo.ts`): a folha já tem a sala, e o servidor cria o
   roteiro com o mesmo id quantas vezes precisar pedir. A sala e o servidor aqui são de mentira; o Y.Doc é de verdade. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

import { comecarRoteiroNascendo, haRoteiroPorNascer, roteiroNascendo } from '../src/dados/roteiroNascendo';

const criado = (id: string, titulo: string) => ({ id, meta: { titulo }, atualizadoEm: '2027-01-02T10:00:00.000Z' });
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
    s.criar.mockRejectedValueOnce(new Error('Sem conexão.')).mockRejectedValueOnce(recusa());
    const n = comecar();
    await passar();
    expect(n.ler()).toBe('sem-conexao');
    n.sala.meta.set('titulo', 'FLOR DE SAL 8/1');
    await passar(5000);
    expect(n.ler()).toBe('recusado');
    await passar(10_000);
    expect(n.ler()).toBe('nasceu');
    expect(aoFalhar).toHaveBeenCalledOnce();
    expect(new Set(s.criar.mock.calls.map((c) => c[0])).size).toBe(1);
    expect(s.criar.mock.calls.map((c) => c[1])).toEqual(['FLOR DE SAL 7/1', 'FLOR DE SAL 8/1', 'FLOR DE SAL 8/1']);
  });

  it('quem pede de novo não espera, e dois pedidos nunca vão juntos', async () => {
    s.criar.mockRejectedValueOnce(recusa()).mockRejectedValueOnce(recusa());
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
});
