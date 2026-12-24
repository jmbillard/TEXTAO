import { afterEach, beforeEach, expect, it, vi } from 'vitest';

/* A mudança entre a leitura da abertura (que sai com o HTML) e a escuta: a versão que a escuta manda ao abrir, outra que
   a da entrada, faz a tela reler. */

class Escuta {
  static OPEN = 1;
  static aberta: Escuta;
  readyState = 1;
  onopen?: () => void;
  onmessage?: (m: { data: string }) => void;
  constructor() {
    Escuta.aberta = this;
  }
  send() {}
  close() {}
  manda = (e: object) => this.onmessage?.({ data: JSON.stringify(e) });
}
const EU = { email: 'ana@exemplo.com', nome: 'Ana', papel: { id: 'designer', nome: 'Designer' }, permissoes: ['ver'], versao: 7 };

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal('WebSocket', Escuta);
  vi.stubGlobal('fetch', async (c: string) => Response.json(c === '/api/eu' ? EU : []));
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete window.__adiantado;
});

it('a versão igual não relê; outra versão relê uma vez e larga o que ainda ia adiantado', async () => {
  const { conectar } = await import('../src/dados/armazenamento');
  const { ouvirFila } = await import('../src/dados/eventos');
  await conectar(null);
  const abrir = () => {
    const avisos: string[] = [];
    ouvirFila((e) => avisos.push(e.tipo), { so: 'comentarios' });
    Escuta.aberta.onopen?.();
    return avisos;
  };
  const igual = abrir();
  Escuta.aberta.manda({ tipo: 'versao', versao: 7 });
  expect(igual).toEqual([]);

  const parar = vi.fn();
  window.__adiantado = { '/api/inicio': { texto: Promise.resolve('1'), parar, cabecalhos: '{}', em: Date.now() } };
  const outra = abrir();
  Escuta.aberta.manda({ tipo: 'versao', versao: 8 });
  Escuta.aberta.manda({ tipo: 'versao', versao: 9 });
  expect(outra).toEqual(['reconectou']);
  expect(parar).toHaveBeenCalledOnce();
  expect(window.__adiantado).toBeUndefined();
});
