/* Reabrir um .json exportado (`reabrirDoJson`): volta com o mesmo id, e o que o servidor recusa não se perde. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { armazenamento, reabrirDoJson } from '../src/dados/armazenamento';
import { metaVazia, type Roteiro } from '../src/modelo/tipos';

const roteiro = (id: string) => ({ id, meta: metaVazia(), doc: { type: 'doc', content: [] }, revisao: 1, criadoEm: '', atualizadoEm: '' }) as Roteiro;
/** O servidor que recusa o id do arquivo com `status`; devolve os ids gravados. */
function recusando(status: number | null) {
  const gravados: string[] = [];
  vi.spyOn(armazenamento, 'salvar').mockImplementation(async ({ id }) => {
    if (id === 'do-arquivo' && status) throw Object.assign(new Error('recusado'), { status });
    gravados.push(id);
  });
  return gravados;
}
const reabrir = () => reabrirDoJson(roteiro('do-arquivo'), () => roteiro('outro-id'));

afterEach(() => vi.restoreAllMocks());

describe('reabrir um .json', () => {
  it('volta com o mesmo id', async () => {
    const gravados = recusando(null);
    expect(await reabrir()).toEqual({ id: 'do-arquivo', noHistorico: false });
    expect(gravados).toEqual(['do-arquivo']);
  });

  it.each([403, 404, 410])('o id é de outra pessoa ou foi apagado (%i): entra como um roteiro novo', async (status) => {
    const gravados = recusando(status);
    expect(await reabrir()).toEqual({ id: 'outro-id', noHistorico: false });
    expect(gravados).toEqual(['outro-id']);
  });

  it('o roteiro vivo tem uma versão nova (409): abre ele, com o texto do arquivo no histórico', async () => {
    const gravados = recusando(409);
    expect(await reabrir()).toEqual({ id: 'do-arquivo', noHistorico: true });
    expect(gravados).toEqual([]);
  });

  it('a falha de verdade chega a quem abriu', async () => {
    recusando(500);
    await expect(reabrir()).rejects.toThrow('recusado');
  });
});
