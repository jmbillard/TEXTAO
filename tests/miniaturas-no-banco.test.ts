import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { subirMiniatura } from '../src/dados/armazenamento';
import { ESPERA_DA_MIGRACAO, useMiniaturasNoBanco } from '../src/ui/useMiniaturasNoBanco';
import type { DadosDoArquivo, Meta } from '../src/modelo/tipos';

/* A migração das miniaturas antigas (21/12/2026): quem escreve abre a folha e, sem pressa, cada miniatura em data URL
   da meta sobe ao banco do PROMeiro e vira a referência; quem só lê não migra. */

vi.mock('../src/dados/armazenamento', async (original) => ({ ...(await original<object>()), subirMiniatura: vi.fn() }));
const subir = vi.mocked(subirMiniatura);
const ref = (n: number) => `/api/anexos/0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4${n}/miniatura.jpg`;
const ANTIGA_1 = 'data:image/jpeg;base64,AAAA';
const ANTIGA_2 = 'data:image/jpeg;base64,BBBB';

let raiz: Root;
let caixa: HTMLDivElement;
function Sonda({ arquivos, mudarMeta }: { arquivos?: Record<string, DadosDoArquivo>; mudarMeta?: (parte: Partial<Meta>) => void }) {
  useMiniaturasNoBanco(arquivos, mudarMeta);
  return null;
}
const montar = (arquivos: Record<string, DadosDoArquivo> | undefined, mudarMeta?: (parte: Partial<Meta>) => void) => act(() => raiz.render(createElement(Sonda, { arquivos, mudarMeta })));
const passar = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(() => {
  vi.useFakeTimers();
  subir.mockReset();
  subir.mockImplementation(async (m) => (m === ANTIGA_1 ? ref(1) : ref(2)));
  caixa = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.useRealTimers();
});

describe('a migração das miniaturas antigas', () => {
  it('quem escreve: depois da espera, as antigas sobem e a meta fica com as referências, o resto igual', async () => {
    const mudarMeta = vi.fn();
    const arquivos = {
      a: { nome: 'A.mov', tamanho: 1, miniatura: ANTIGA_1 },
      b: { nome: 'B.mov', tamanho: 2, miniatura: ANTIGA_2 },
      c: { nome: 'C.mov', tamanho: 3, miniatura: ref(3) },
      d: { nome: 'D.mxf', tamanho: 4 },
    };
    montar(arquivos, mudarMeta);
    expect(subir).not.toHaveBeenCalled();
    await passar(ESPERA_DA_MIGRACAO);
    expect(subir.mock.calls.map(([m]) => m)).toEqual([ANTIGA_1, ANTIGA_2]);
    expect(mudarMeta).toHaveBeenCalledTimes(1);
    expect(mudarMeta).toHaveBeenCalledWith({ arquivos: { ...arquivos, a: { ...arquivos.a, miniatura: ref(1) }, b: { ...arquivos.b, miniatura: ref(2) } } });
  });

  it('quem só lê não migra', async () => {
    montar({ a: { nome: 'A.mov', tamanho: 1, miniatura: ANTIGA_1 } });
    await passar(ESPERA_DA_MIGRACAO * 3);
    expect(subir).not.toHaveBeenCalled();
  });

  it('sem antigas, nada sobe', async () => {
    const mudarMeta = vi.fn();
    montar({ c: { nome: 'C.mov', tamanho: 3, miniatura: ref(3) } }, mudarMeta);
    await passar(ESPERA_DA_MIGRACAO * 3);
    expect(subir).not.toHaveBeenCalled();
    expect(mudarMeta).not.toHaveBeenCalled();
  });

  it('a que falha fica como está, sem tentar de novo a cada mudança; as outras migram', async () => {
    subir.mockImplementation(async (m) => {
      if (m === ANTIGA_1) throw new Error('O servidor não respondeu (502).');
      return ref(2);
    });
    const mudarMeta = vi.fn();
    const arquivos = { a: { nome: 'A.mov', tamanho: 1, miniatura: ANTIGA_1 }, b: { nome: 'B.mov', tamanho: 2, miniatura: ANTIGA_2 } };
    montar(arquivos, mudarMeta);
    await passar(ESPERA_DA_MIGRACAO);
    expect(mudarMeta).toHaveBeenCalledWith({ arquivos: { a: arquivos.a, b: { ...arquivos.b, miniatura: ref(2) } } });
    montar({ a: arquivos.a, b: { ...arquivos.b, miniatura: ref(2) } }, mudarMeta);
    await passar(ESPERA_DA_MIGRACAO * 3);
    expect(subir).toHaveBeenCalledTimes(2);
  });

  it('o que mudou enquanto subia vale: a meta de agora, com a referência só onde a antiga continua', async () => {
    let soltar: (r: string) => void = () => {};
    subir.mockImplementation(() => new Promise<string>((ok) => (soltar = ok)));
    const mudarMeta = vi.fn();
    const a = { nome: 'A.mov', tamanho: 1, miniatura: ANTIGA_1 };
    montar({ a }, mudarMeta);
    await passar(ESPERA_DA_MIGRACAO);
    // enquanto sobe, a pessoa registra outro arquivo
    const e = { nome: 'E.mov', tamanho: 5 };
    montar({ a, e }, mudarMeta);
    await act(async () => soltar(ref(1)));
    expect(mudarMeta).toHaveBeenLastCalledWith({ arquivos: { a: { ...a, miniatura: ref(1) }, e } });
  });
});
