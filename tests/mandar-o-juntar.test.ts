import { afterEach, describe, expect, it, vi } from 'vitest';
import { mandarOJuntar, SemSaberSeJuntou } from '../src/dados/armazenamento';

/* #608: o juntar cuja resposta se perde. A tela pergunta ao servidor como ficou, em vez de dizer que não juntou. */
const PEDIDO = { sai: 'b', pedido: 'p1' };
const caiu = () => Promise.reject(new TypeError('Failed to fetch'));
/** O servidor responde um estado por pergunta; 'fora': a rede continua caída. */
function servidor(...estados: string[]) {
  const buscar = vi.fn(async () => {
    const estado = estados.shift();
    if (!estado || estado === 'fora') throw new TypeError('Failed to fetch');
    return Response.json({ estado });
  });
  vi.stubGlobal('fetch', buscar);
  return buscar;
}
afterEach(() => vi.unstubAllGlobals());

describe('o juntar sem resposta (#608)', () => {
  it('com a resposta ou a recusa do servidor, não pergunta nada', async () => {
    const buscar = servidor();
    expect(await mandarOJuntar(PEDIDO, async () => 'ok')).toBe('ok');
    const recusa = Object.assign(new Error('Um dos cards mudou'), { status: 409, corpo: { erro: 'Um dos cards mudou' } });
    await expect(mandarOJuntar(PEDIDO, () => Promise.reject(recusa))).rejects.toBe(recusa);
    expect(buscar).not.toHaveBeenCalled();
  });

  it('a rede que cai na volta: espera o servidor terminar, e juntou', async () => {
    const buscar = servidor('fora', 'nao', 'juntando', 'feita');
    expect(await mandarOJuntar(PEDIDO, caiu, [0, 0, 0, 0, 0])).toBeNull();
    expect(buscar.mock.calls[0]).toEqual([expect.stringContaining('producao=b&pedido=p1'), expect.anything()]);
  });

  it('o tempo esgotado no caminho (504, sem o motivo do servidor) também pergunta', async () => {
    servidor('feita');
    expect(await mandarOJuntar(PEDIDO, () => Promise.reject(Object.assign(new Error('504'), { status: 504, corpo: null })), [0])).toBeNull();
  });

  it('não juntou: diz que nada mudou; sem o servidor, diz que não sabe', async () => {
    servidor('nao', 'nao');
    await expect(mandarOJuntar(PEDIDO, caiu, [0, 0, 0])).rejects.toThrow(/nada mudou/);
    servidor();
    await expect(mandarOJuntar(PEDIDO, caiu, [0, 0])).rejects.toBeInstanceOf(SemSaberSeJuntou);
  });
});
