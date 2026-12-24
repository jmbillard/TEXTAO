import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dadoAdiantado, largarOsAdiantados } from '../src/dados/adiantado';
import { CABECALHO_DO_VER_COMO } from '../src/modelo/verComo';

const parou: string[] = [];
const adiantar = (caminho: string, texto: Promise<string | null>, { cabecalhos = {}, em = Date.now() }: { cabecalhos?: Record<string, string>; em?: number } = {}) => {
  window.__adiantado = { ...window.__adiantado, [caminho]: { texto, parar: () => parou.push(caminho), cabecalhos: JSON.stringify(cabecalhos), em } };
};
afterEach(() => {
  delete window.__adiantado;
  parou.length = 0;
  vi.useRealTimers();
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

  it('a que nunca responde não segura a tela: 3 s e pede de novo', async () => {
    vi.useFakeTimers();
    adiantar('/api/inicio', new Promise(() => {}));
    const lido = dadoAdiantado('/api/inicio', {});
    await vi.advanceTimersByTimeAsync(3000);
    expect(await lido).toBeUndefined();
    expect(parou).toEqual(['/api/inicio']);
  });

  it('com outro papel ou outro perfil, não serve', async () => {
    adiantar('/a', Promise.resolve('1'), { cabecalhos: { [CABECALHO_DO_VER_COMO]: 'editor' } });
    adiantar('/b', Promise.resolve('1'));
    adiantar('/c', Promise.resolve('1'), { cabecalhos: { 'x-perfil-email': 'ana' } });
    expect(await dadoAdiantado('/a', {})).toBeUndefined();
    expect(await dadoAdiantado('/b', { [CABECALHO_DO_VER_COMO]: 'editor' })).toBeUndefined();
    expect(await dadoAdiantado('/c', { 'x-perfil-email': 'beto' })).toBeUndefined();
  });

  it('sem o /api/eu adiantado, ou depois de uma gravação, nada mais serve', async () => {
    adiantar('/api/eu', Promise.resolve(null));
    adiantar('/api/inicio', Promise.resolve('1'));
    expect(await dadoAdiantado('/api/eu', {})).toBeUndefined();
    expect(await dadoAdiantado('/api/inicio', {})).toBeUndefined();
    adiantar('/api/inicio', Promise.resolve('1'));
    largarOsAdiantados();
    expect(await dadoAdiantado('/api/inicio', {})).toBeUndefined();
    expect(parou).toEqual(['/api/eu', '/api/inicio', '/api/inicio']);
  });

  it('o index.html usa as mesmas chaves e o mesmo cabeçalho do código', () => {
    const html = readFileSync('index.html', 'utf8');
    const chave = (arquivo: string, nome: string) => new RegExp(`const ${nome} = '([^']+)'`).exec(readFileSync(arquivo, 'utf8'))![1];
    expect(html).toContain(`'${chave('src/dados/identidade.ts', 'CHAVE')}'`);
    expect(html).toContain(`'${chave('src/dados/armazenamento.ts', 'CHAVE_DO_VER_COMO')}'`);
    expect(html).toContain(`'${CABECALHO_DO_VER_COMO}'`);
  });
});
