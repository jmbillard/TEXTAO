import { afterEach, expect, it, vi } from 'vitest';
import { adiantarAVersaoNova } from '../src/dados/versaoNova';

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
