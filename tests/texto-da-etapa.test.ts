/* O texto da etapa da claquete guardado no navegador (`dados/textoDaEtapa.ts`) e o Enter que levou a pessoa ao texto
   (`ui/enterSegurado.ts`). O servidor é de mentira. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const servidor = vi.hoisted(() => ({ ler: vi.fn() }));
vi.mock('../src/dados/armazenamento', () => ({ armazenamento: { ler: servidor.ler } }));

import { atualizarTextoDaEtapa, guardarTextoDaEtapa, textoSemRoteiro, textosDaEtapa, tirarTextoDaEtapa } from '../src/dados/textoDaEtapa';
import { largarOEnterSegurado } from '../src/ui/enterSegurado';

const ANA = 'ana.prado@exemplo.com';
const LIA = 'lia.moraes@exemplo.com';
const fechar = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
beforeEach(() => {
  localStorage.clear();
  servidor.ler.mockReset();
});
afterEach(() => vi.restoreAllMocks());

describe('o texto da etapa guardado no navegador', () => {
  it('é de cada pessoa, segue no mesmo id enquanto ela escreve e sai com o campo em branco', () => {
    const um = atualizarTextoDaEtapa(ANA, null, 'HO', 'FLOR DE SAL 7/1')!;
    const dois = atualizarTextoDaEtapa(ANA, um, 'HOJE', 'FLOR DE SAL 7/1')!;
    expect(dois.id).toBe(um.id);
    expect(textosDaEtapa(ANA)).toEqual([{ id: um.id, linha: 'FLOR DE SAL 7/1', texto: 'HOJE' }]);
    expect(textosDaEtapa(LIA)).toEqual([]);
    // guardado, não precisa perguntar ao fechar
    expect(fechar()).toBe(false);
    expect(atualizarTextoDaEtapa(ANA, dois, '  ', '')).toBeNull();
    expect(textosDaEtapa(ANA)).toEqual([]);
  });

  it('se outra aba seguiu com ele, ou o roteiro já nasceu, continua com outro id', () => {
    const aqui = atualizarTextoDaEtapa(ANA, null, 'HOJE', '')!;
    guardarTextoDaEtapa(ANA, { ...aqui, sala: 'AAA=' });
    const depois = atualizarTextoDaEtapa(ANA, aqui, 'HOJE TEM', '')!;
    expect(depois.id).not.toBe(aqui.id);
    tirarTextoDaEtapa(ANA, depois.id);
    expect(atualizarTextoDaEtapa(ANA, depois, 'HOJE TEM', '')!.id).not.toBe(depois.id);
    expect(textosDaEtapa(ANA)[0]).toMatchObject({ id: aqui.id, texto: 'HOJE' });
  });

  it('sem armazenamento no navegador, vale até a página fechar, e ela pergunta antes', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('cheio');
    });
    const t = atualizarTextoDaEtapa(ANA, null, 'HOJE', '')!;
    expect(textosDaEtapa(ANA)).toEqual([t]);
    expect(fechar()).toBe(true);
    tirarTextoDaEtapa(ANA, t.id);
    expect(fechar()).toBe(false);
  });

  const comTexto = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'HOJE' }] }] };
  it.each([
    ['nasceu com o texto', { estado: 'ok', roteiro: { doc: comTexto } }, false],
    ['nasceu e foi apagado', { estado: 'apagado' }, false],
    ['nasceu sem o texto', { estado: 'ok', roteiro: { doc: { type: 'doc', content: [{ type: 'paragraph' }] } } }, true],
    ['não nasceu', { estado: 'nao-existe' }, true],
    ['não se sabe, sem rede', { estado: 'erro', mensagem: 'Sem conexão.' }, true],
  ])('de quem seguiu e recarregou, o roteiro que %s', async (_nome, leitura, volta) => {
    const t = { ...atualizarTextoDaEtapa(ANA, null, 'HOJE', 'FLOR DE SAL 7/1')!, sala: 'AAA=' };
    guardarTextoDaEtapa(ANA, t);
    servidor.ler.mockResolvedValue(leitura);
    const aoNascer = vi.fn();
    expect(await textoSemRoteiro(ANA, aoNascer)).toEqual(volta ? t : null);
    expect(textosDaEtapa(ANA)).toEqual(volta ? [t] : []);
    expect(aoNascer).toHaveBeenCalledTimes(volta ? 0 : 1);
  });

  it('o que está nascendo em outra aba não volta ao campo', async () => {
    const t = { ...atualizarTextoDaEtapa(ANA, null, 'HOJE', '')!, sala: 'AAA=' };
    guardarTextoDaEtapa(ANA, t);
    vi.stubGlobal('navigator', { locks: { query: async () => ({ held: [{ name: `promeiro.nascendo.${t.id}` }] }) } });
    expect(await textoSemRoteiro(ANA, vi.fn())).toBeNull();
    expect(textosDaEtapa(ANA)).toEqual([t]);
    expect(servidor.ler).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe('o Enter que levou a pessoa ao texto', () => {
  const tecla = (tipo: 'keydown' | 'keyup', key: string, repeat = false) => {
    const e = new KeyboardEvent(tipo, { key, repeat, cancelable: true });
    window.dispatchEvent(e);
    return !e.defaultPrevented;
  };
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    tecla('keydown', 'a');
    vi.useRealTimers();
  });

  it('segurado ou em toque duplo, não passa; o seguinte passa', () => {
    largarOEnterSegurado();
    vi.advanceTimersByTime(800);
    expect(tecla('keydown', 'Enter', true)).toBe(false);
    tecla('keyup', 'Enter');
    expect(tecla('keydown', 'Enter')).toBe(true);
    largarOEnterSegurado();
    tecla('keyup', 'Enter');
    expect(tecla('keydown', 'Enter')).toBe(false);
    expect(tecla('keydown', 'Enter')).toBe(true);
  });

  it('sem o soltar da tecla, o Enter novo passa depois do tempo do toque duplo', () => {
    largarOEnterSegurado();
    vi.advanceTimersByTime(800);
    expect(tecla('keydown', 'Enter')).toBe(true);
  });
});
