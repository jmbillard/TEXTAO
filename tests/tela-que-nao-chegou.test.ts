/* A tela sob demanda que não chegou: a página só recarrega quando o servidor diz que o arquivo sumiu (a versão trocou).
   O fio inteiro, com a rede caindo e o site compilado, fica no e2e:sem-rede. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { recarregarSeSumiu } from '../src/dados/versaoNova';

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
