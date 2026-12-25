/* A tela sob demanda que não chegou: a página só recarrega quando o servidor diz que o arquivo sumiu (a versão trocou).
   O fio inteiro, com a rede caindo e o site compilado, fica no e2e:sem-rede. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fraseDoQueNaoChegou, recarregarSeSumiu } from '../src/dados/versaoNova';

const NAO_CHEGOU = new TypeError('Failed to fetch dynamically imported module: http://exemplo.com/assets/Tela-velha.js');
const recarregar = vi.fn();
const servidor = (responde: (url: string) => Response) => vi.stubGlobal('fetch', vi.fn(async (url: string) => responde(url)));
/** 'recarregou' (a tela fica na espera) ou o erro, que segue para a proteção da tela. */
const pedir = (erro: unknown) => {
  const antes = recarregar.mock.calls.length;
  return Promise.race([recarregarSeSumiu(erro).catch((e) => e), vi.waitFor(() => expect(recarregar.mock.calls.length).toBeGreaterThan(antes)).then(() => 'recarregou', () => new Promise(() => {}))]);
};

beforeEach(() => {
  recarregar.mockClear();
  sessionStorage.clear();
  vi.stubGlobal('location', { reload: recarregar });
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.head.innerHTML = '';
});

it('o arquivo sumiu do servidor: recarrega, uma vez só', async () => {
  servidor(() => new Response(null, { status: 404 }));
  expect(await pedir(NAO_CHEGOU)).toBe('recarregou');
  expect(await pedir(NAO_CHEGOU)).toBe(NAO_CHEGOU);
  expect(recarregar).toHaveBeenCalledTimes(1);
});

it('o servidor que responde a página de início no lugar do arquivo também diz que ele sumiu', async () => {
  servidor(() => new Response('<html></html>', { headers: { 'content-type': 'text/html' } }));
  expect(await pedir(NAO_CHEGOU)).toBe('recarregou');
});

it('sem rede, com o servidor fora ou com o arquivo no lugar, não recarrega', async () => {
  servidor(() => {
    throw new TypeError('Failed to fetch');
  });
  expect(await pedir(NAO_CHEGOU)).toBe(NAO_CHEGOU);
  servidor(() => new Response('<h1>502</h1>', { status: 502, headers: { 'content-type': 'text/html' } }));
  expect(await pedir(NAO_CHEGOU)).toBe(NAO_CHEGOU);
  servidor(() => new Response('export {}', { headers: { 'content-type': 'text/javascript' } }));
  expect(await pedir(NAO_CHEGOU)).toBe(NAO_CHEGOU);
  expect(recarregar).not.toHaveBeenCalled();
});

it('no Safari, que não diz o arquivo, vale a página do servidor já ser outra', async () => {
  const semArquivo = new TypeError('Importing a module script failed.');
  document.head.innerHTML = '<link rel="modulepreload" href="/assets/index-1.js">';
  servidor(() => new Response('<link rel="modulepreload" href="/assets/index-1.js">'));
  expect(await pedir(semArquivo)).toBe(semArquivo);
  servidor(() => new Response('<link rel="modulepreload" href="/assets/index-2.js">'));
  expect(await pedir(semArquivo)).toBe('recarregou');
});

const ATUALIZADO = 'O PROMeiro foi atualizado. Recarregue a página e tente de novo.';
const SEM_CONEXAO = 'Sem conexão. Tente de novo quando a internet voltar.';

it('o exportar e o importar que não chegaram dizem o que fazer, em português e sem recarregar', async () => {
  servidor(() => new Response(null, { status: 404 }));
  expect(await fraseDoQueNaoChegou(NAO_CHEGOU)).toBe(ATUALIZADO);
  servidor(() => {
    throw new TypeError('Failed to fetch');
  });
  for (const doNavegador of [
    'Failed to fetch dynamically imported module: http://exemplo.com/assets/a.js',
    'error loading dynamically imported module: http://exemplo.com/assets/a.js',
    'Importing a module script failed.',
    'Unable to preload CSS for /assets/a.css',
    'Não consegui iniciar a leitura de imagem (OCR): Failed to fetch dynamically imported module: http://exemplo.com/assets/a.js',
    'Failed to fetch',
    'NetworkError when attempting to fetch resource.',
    'Load failed',
  ])
    expect(await fraseDoQueNaoChegou(new TypeError(doNavegador)), doNavegador).toBe(SEM_CONEXAO);
  expect(recarregar).not.toHaveBeenCalled();
});

it('o erro do próprio arquivo fica com a frase dele', async () => {
  const pedido = vi.fn();
  vi.stubGlobal('fetch', pedido);
  expect(await fraseDoQueNaoChegou(new Error('Não achei texto para começar o roteiro.'))).toBeNull();
  expect(pedido).not.toHaveBeenCalled();
});

it('com a internet boa e o servidor fora, diz que o PROMeiro não respondeu', async () => {
  for (const status of [502, 503, 504])
    for (const erro of [NAO_CHEGOU, new TypeError('Importing a module script failed.')]) {
      servidor(() => new Response('<h1>fora</h1>', { status, headers: { 'content-type': 'text/html' } }));
      expect(await fraseDoQueNaoChegou(erro)).toBe('O PROMeiro não respondeu. Tente de novo daqui a pouco.');
    }
});
