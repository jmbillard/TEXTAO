import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dadoAdiantado, largarOsAdiantados } from '../src/dados/adiantado';
import { CABECALHO_DO_VER_COMO } from '../src/modelo/verComo';

const parou: string[] = [];
const adiantar = (caminho: string, texto: Promise<string | null>, { cabecalhos = {}, em = Date.now() }: { cabecalhos?: Record<string, string>; em?: number } = {}) => {
  window.__adiantado = { ...window.__adiantado, [caminho]: { texto, parar: () => parou.push(caminho), cabecalhos: JSON.stringify(cabecalhos), em } };
};
afterEach(() => {
  delete window.__adiantado;
  parou.length = 0;
  localStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a leitura adiantada no index.html', () => {
  it('vale uma vez só', async () => {
    adiantar('/api/cores', Promise.resolve('[1]'));
    expect(await dadoAdiantado('/api/cores', {})).toEqual([1]);
    expect(await dadoAdiantado('/api/cores', {})).toBeUndefined();
  });

  it('recusada, caída, pela metade ou velha: larga e pede de novo', async () => {
    adiantar('/recusada', Promise.resolve(null));
    adiantar('/caida', Promise.reject(new Error('sem rede')));
    adiantar('/metade', Promise.resolve('{"a":[1,'));
    adiantar('/velha', Promise.resolve('1'), { em: Date.now() - 60_000 });
    for (const c of ['/recusada', '/caida', '/metade', '/velha']) expect(await dadoAdiantado(c, {})).toBeUndefined();
    expect(parou).toEqual(['/recusada', '/caida', '/metade', '/velha']);
  });

  it.each([1000, 4000, 6000])('a resposta que leva %i ms é esperada, sem abortar', async (ms) => {
    vi.useFakeTimers();
    adiantar('/api/inicio', new Promise((ok) => setTimeout(() => ok('1'), ms)));
    const lido = dadoAdiantado('/api/inicio', {});
    await vi.advanceTimersByTimeAsync(ms);
    expect(await lido).toBe(1);
    expect(parou).toEqual([]);
  });

  it('com outro papel ou outro perfil, não serve', async () => {
    adiantar('/a', Promise.resolve('1'), { cabecalhos: { [CABECALHO_DO_VER_COMO]: 'editor' } });
    adiantar('/b', Promise.resolve('1'));
    adiantar('/c', Promise.resolve('1'), { cabecalhos: { 'x-perfil-email': 'ana' } });
    expect(await dadoAdiantado('/a', {})).toBeUndefined();
    expect(await dadoAdiantado('/b', { [CABECALHO_DO_VER_COMO]: 'editor' })).toBeUndefined();
    expect(await dadoAdiantado('/c', { 'x-perfil-email': 'beto' })).toBeUndefined();
  });

  it('sem o /api/eu adiantado, ou largadas, nada mais serve', async () => {
    adiantar('/api/eu', Promise.resolve(null));
    adiantar('/api/inicio', Promise.resolve('1'));
    expect(await dadoAdiantado('/api/eu', {})).toBeUndefined();
    expect(await dadoAdiantado('/api/inicio', {})).toBeUndefined();
    adiantar('/api/inicio', Promise.resolve('1'));
    largarOsAdiantados();
    expect(await dadoAdiantado('/api/inicio', {})).toBeUndefined();
    expect(parou).toEqual(['/api/eu', '/api/inicio', '/api/inicio']);
  });
});

describe('quem usa a leitura adiantada', () => {
  const EU = JSON.stringify({ email: 'ana@exemplo.com', nome: 'Ana', papel: { id: 'designer', nome: 'Designer' }, permissoes: ['ver'] });
  const pedidos: string[] = [];
  beforeEach(() => {
    vi.resetModules();
    pedidos.length = 0;
    vi.stubGlobal('fetch', async (c: string) => {
      pedidos.push(c);
      return Response.json(c === '/api/eu' ? JSON.parse(EU) : []);
    });
  });
  const entrada = () => {
    adiantar('/api/eu', Promise.resolve(EU));
    adiantar('/api/cores', Promise.resolve('[]'));
    adiantar('/api/vocabulario', Promise.resolve('{}'));
    adiantar('/api/inicio', Promise.resolve('{"de":"antes"}'));
  };

  it('a entrada e a primeira leitura da tela saem dela, sem pedido novo; a segunda leitura já é nova', async () => {
    entrada();
    const { conectar, pedir } = await import('../src/dados/armazenamento');
    expect((await conectar(null)).eu?.email).toBe('ana@exemplo.com');
    expect(await pedir('/api/inicio')).toEqual({ de: 'antes' });
    expect(pedidos).toEqual([]);
    await pedir('/api/inicio');
    expect(pedidos).toEqual(['/api/inicio']);
  });

  it('depois de uma gravação, a leitura é nova', async () => {
    entrada();
    const { conectar, pedir } = await import('../src/dados/armazenamento');
    await conectar(null);
    await pedir('/api/qualquer', { method: 'POST', body: '{}' });
    expect(await pedir('/api/inicio')).toEqual([]);
    expect(pedidos).toEqual(['/api/qualquer', '/api/inicio']);
    expect(parou).toEqual(['/api/inicio']);
  });

  it('o /api/eu que não responde: em 3 s a entrada segue sem servidor, como sempre, sem outro pedido', async () => {
    entrada();
    adiantar('/api/eu', new Promise(() => {}));
    const { conectar, armazenamento } = await import('../src/dados/armazenamento').then((m) => ({ conectar: m.conectar, armazenamento: () => m.armazenamento.tipo }));
    vi.useFakeTimers();
    const entrou = conectar(null);
    await vi.advanceTimersByTimeAsync(3000);
    await entrou;
    expect(armazenamento()).not.toBe('servidor');
    expect(pedidos).toEqual([]);
    expect(parou).toContain('/api/inicio');
  });
});

describe('o script do index.html', () => {
  const html = readFileSync('index.html', 'utf8');
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)![1];
  const rodar = () => {
    const pedidos: Record<string, unknown> = {};
    vi.stubGlobal('fetch', async (c: string, init: RequestInit) => ((pedidos[c] = init.headers), new Response('<p>', { headers: { 'content-type': 'text/html' } })));
    new Function(script)();
    return pedidos;
  };
  const chave = (arquivo: string, nome: string) => new RegExp(`const ${nome} = '([^']+)'`).exec(readFileSync(arquivo, 'utf8'))![1];
  const VISTO = chave('src/dados/armazenamento.ts', 'CHAVE_DO_VER_COMO');
  afterEach(() => (location.hash = ''));

  it('pede a entrada e o dado da tela do endereço', () => {
    location.hash = '#/';
    expect(Object.keys(rodar())).toEqual(['/api/eu', '/api/cores', '/api/vocabulario', '/api/inicio']);
    location.hash = '#/designer/producoes';
    expect(Object.keys(rodar())).toEqual(['/api/eu', '/api/cores', '/api/vocabulario', '/api/producoes/por-praca']);
    location.hash = '#/pauta';
    expect(Object.keys(rodar())).toEqual(['/api/eu', '/api/cores', '/api/vocabulario']);
  });

  it('leva o perfil local em tudo e o "ver como" em tudo menos no /api/eu, como o código pede', () => {
    localStorage.setItem(chave('src/dados/identidade.ts', 'CHAVE'), JSON.stringify({ nome: 'Zé', email: 'ze@exemplo.com' }));
    localStorage.setItem(VISTO, 'editor');
    const meus = { 'x-perfil-email': 'ze%40exemplo.com', 'x-perfil-nome': 'Z%C3%A9' };
    const comVista = { ...meus, [CABECALHO_DO_VER_COMO]: 'editor' };
    expect(rodar()).toEqual({ '/api/eu': meus, '/api/cores': comVista, '/api/vocabulario': comVista, '/api/inicio': comVista });
  });

  it('o que não veio em JSON não vale', async () => {
    rodar();
    expect(await window.__adiantado!['/api/eu'].texto).toBeNull();
  });
});
