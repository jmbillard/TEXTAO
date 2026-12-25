import { afterEach, beforeEach, expect, it, vi } from 'vitest';

/* A mudança entre a leitura da abertura (que sai com o HTML) e a escuta: a versão que a escuta manda ao abrir, outra que
   a da entrada, faz a tela reler. Só na primeira escuta da entrada: ela reabre a cada troca de tela, que já lê tudo. */

class Escuta {
  static OPEN = 1;
  static CONNECTING = 0;
  static aberta: Escuta;
  readyState = 1;
  onopen?: () => void;
  onclose?: () => void;
  onmessage?: (m: { data: string }) => void;
  constructor() {
    Escuta.aberta = this;
  }
  send() {}
  close() {}
  manda = (versao: number) => this.onmessage?.({ data: JSON.stringify({ tipo: 'versao', versao }) });
}
const EU = { email: 'ana@exemplo.com', nome: 'Ana', papel: { id: 'designer', nome: 'Designer' }, permissoes: ['ver'], versao: 7 };
const pedidos: string[] = [];

beforeEach(() => {
  vi.resetModules();
  pedidos.length = 0;
  vi.stubGlobal('WebSocket', Escuta);
  vi.stubGlobal('fetch', async (c: string) => {
    pedidos.push(c);
    return c === '/' ? new Response('<head></head>') : Response.json(c === '/api/eu' ? EU : []);
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  delete window.__adiantado;
});

async function entrar() {
  const { conectar } = await import('../src/dados/armazenamento');
  const { ouvirFila } = await import('../src/dados/eventos');
  await conectar(null);
  const abrir = () => {
    const avisos: string[] = [];
    const { parar } = ouvirFila((e) => avisos.push(e.tipo), { so: 'comentarios' });
    Escuta.aberta.onopen?.();
    return { avisos, parar };
  };
  return { conectar, abrir };
}

it('outra versão na primeira escuta relê uma vez e larga o que ainda ia adiantado', async () => {
  const { abrir } = await entrar();
  const parar = vi.fn();
  window.__adiantado = { '/api/inicio': { texto: Promise.resolve('1'), parar, cabecalhos: '{}', em: Date.now() } };
  const { avisos } = abrir();
  Escuta.aberta.manda(8);
  Escuta.aberta.manda(9);
  expect(avisos).toEqual(['reconectou']);
  expect(parar).toHaveBeenCalledOnce();
  expect(window.__adiantado).toBeUndefined();
});

it.each([7, 8])('a escuta que reabre na troca de tela não relê, com a primeira na versão %i', async (primeira) => {
  const { abrir } = await entrar();
  const antes = abrir();
  Escuta.aberta.manda(primeira);
  antes.parar();
  for (const versao of [8, 9]) {
    const { avisos, parar } = abrir();
    Escuta.aberta.manda(versao);
    expect(avisos).toEqual([]);
    parar();
  }
});

it('a escuta fechada antes de a versão chegar não conta: a seguinte confere', async () => {
  const { abrir } = await entrar();
  abrir().parar();
  const { avisos } = abrir();
  Escuta.aberta.manda(8);
  expect(avisos).toEqual(['reconectou']);
});

it('quem entra de novo confere de novo', async () => {
  const { conectar, abrir } = await entrar();
  abrir().parar();
  Escuta.aberta.manda(7);
  await conectar(null);
  const { avisos } = abrir();
  Escuta.aberta.manda(8);
  expect(avisos).toEqual(['reconectou']);
});

it('a conexão que caiu relê ao voltar, uma vez, e adianta a versão nova', async () => {
  vi.stubEnv('DEV', false);
  const { abrir } = await entrar();
  const { avisos } = abrir();
  Escuta.aberta.manda(7);
  expect(pedidos).not.toContain('/');
  vi.useFakeTimers();
  for (let vez = 1; vez <= 2; vez++) {
    Escuta.aberta.onclose?.();
    vi.advanceTimersByTime(1000);
    Escuta.aberta.onopen?.();
    Escuta.aberta.manda(7 + vez);
    expect(avisos).toHaveLength(vez);
    expect(avisos.every((a) => a === 'reconectou')).toBe(true);
    expect(pedidos.filter((c) => c === '/')).toHaveLength(vez);
  }
});
