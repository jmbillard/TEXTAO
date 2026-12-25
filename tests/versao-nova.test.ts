import { afterEach, expect, it, vi } from 'vitest';
import { adiantarAVersaoNova, fraseDoQueNaoChegou } from '../src/dados/versaoNova';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  document.head.innerHTML = '';
});

it('na volta do servidor, só os arquivos do início que mudaram vão para o cache', async () => {
  vi.stubEnv('DEV', false);
  document.head.innerHTML = '<script type="module" src="/assets/index-velho.js"></script><link rel="modulepreload" href="/assets/react-igual.js">';
  vi.stubGlobal('fetch', async () => new Response('<head><script type="module" src="/assets/index-novo.js"></script><link rel="modulepreload" href="/assets/react-igual.js"><link rel="stylesheet" href="/assets/estilos-novo.css"></head>'));
  await adiantarAVersaoNova();
  const adiantados = () => [...document.querySelectorAll('link[rel="prefetch"]')].map((l) => l.getAttribute('href'));
  expect(adiantados()).toEqual(['/assets/index-novo.js', '/assets/estilos-novo.css']);
  await adiantarAVersaoNova();
  expect(adiantados()).toHaveLength(2);
});

it('com a economia de dados ligada, não baixa nada', async () => {
  vi.stubEnv('DEV', false);
  vi.stubGlobal('navigator', { connection: { saveData: true } });
  const pedir = vi.fn();
  vi.stubGlobal('fetch', pedir);
  await adiantarAVersaoNova();
  expect(pedir).not.toHaveBeenCalled();
});

it('no Safari, a versão nova já adiantada para o cache não esconde que a versão trocou', async () => {
  vi.stubEnv('DEV', false);
  document.head.innerHTML = '<script type="module" src="/assets/index-velho.js"></script>';
  vi.stubGlobal('fetch', async () => new Response('<head><script type="module" src="/assets/index-novo.js"></script></head>'));
  await adiantarAVersaoNova();
  expect(document.querySelectorAll('link[rel="prefetch"]')).toHaveLength(1);
  expect(await fraseDoQueNaoChegou(new TypeError('Importing a module script failed.'))).toBe('O PROMeiro foi atualizado. Recarregue a página e tente de novo.');
});
