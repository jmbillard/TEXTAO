/* O texto da etapa da claquete guardado no navegador (`dados/textoDaEtapa.ts`) e o Enter que levou a pessoa ao texto
   (`ui/enterSegurado.ts`). A outra aba é outra cópia do módulo. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { atualizarTextoDaEtapa, guardarTextoDaEtapa, pegarTextoDaEtapa, porRetomar, recomecarTexto, soltarTexto, textosDaEtapa, tirarTextoDaEtapa } from '../src/dados/textoDaEtapa';
import { largarOEnterSegurado } from '../src/ui/enterSegurado';

const ANA = 'ana.prado@exemplo.com';
const LIA = 'lia.moraes@exemplo.com';
const fechar = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
beforeEach(() => {
  localStorage.clear();
});
afterEach(() => vi.restoreAllMocks());

describe('o texto da etapa guardado no navegador', () => {
  it('é de cada pessoa, segue no mesmo id enquanto ela escreve e sai com o campo em branco', () => {
    const um = atualizarTextoDaEtapa(ANA, null, 'HO', 'FLOR DE SAL 7/1')!;
    const dois = atualizarTextoDaEtapa(ANA, um, 'HOJE', 'FLOR DE SAL 7/1')!;
    expect(dois.id).toBe(um.id);
    expect(textosDaEtapa(ANA)).toMatchObject([{ id: um.id, linha: 'FLOR DE SAL 7/1', texto: 'HOJE' }]);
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
    expect(textosDaEtapa(ANA)).toMatchObject([t]);
    expect(fechar()).toBe(true);
    tirarTextoDaEtapa(ANA, t.id);
    expect(fechar()).toBe(false);
  });

  it('com a sala, o campo em branco não o tira: o que se mudou espera a pessoa seguir', () => {
    const t = { ...atualizarTextoDaEtapa(ANA, null, 'HOJE', '')!, sala: 'AAA=' };
    guardarTextoDaEtapa(ANA, t);
    expect(atualizarTextoDaEtapa(ANA, t, 'HOJE', '')!.falta).toBeUndefined();
    expect(atualizarTextoDaEtapa(ANA, t, '', '')).toMatchObject({ id: t.id, texto: '', falta: 'seguir' });
    // o roteiro foi apagado: em branco não sobra nada; com texto, volta com outro id e sem a sala
    expect(recomecarTexto(ANA, textosDaEtapa(ANA)[0])).toBeNull();
    expect(textosDaEtapa(ANA)).toEqual([]);
    expect(recomecarTexto(ANA, t)).toEqual({ id: expect.not.stringMatching(t.id), linha: '', texto: 'HOJE' });
  });

  it.each(['não é json', 'null', '5', '{"a":1}', '[null]', '[{"id":1}]', '[{"id":"a","linha":"","texto":"T"}]', '[{"id":"abcdef","texto":"T"}]', '[{"id":"abcdef","linha":"","texto":"T","sala":5}]'])('o lixo guardado (%s) não vira texto', async (lixo) => {
    localStorage.setItem(`promeiro.etapa.textos.${ANA}`, lixo);
    expect(textosDaEtapa(ANA)).toEqual([]);
    expect(await pegarTextoDaEtapa(ANA, {})).toBeNull();
  });

  it('do lixo, o texto que vale fica', () => {
    localStorage.setItem(`promeiro.etapa.textos.${ANA}`, '[null,{"id":"abcdef","linha":"X","texto":"T"}]');
    expect(textosDaEtapa(ANA)).toEqual([{ id: 'abcdef', linha: 'X', texto: 'T' }]);
  });
});

/** As travas do navegador, que as abas dividem. */
function travas() {
  const presas = new Set<string>();
  return {
    request: async (nome: string, _o: unknown, f: (l: unknown) => unknown) => {
      if (presas.has(nome)) return f(null);
      presas.add(nome);
      try {
        return await f({});
      } finally {
        presas.delete(nome);
      }
    },
    query: async () => ({ held: [...presas].map((name) => ({ name })) }),
  };
}
describe.each(['com a trava do navegador', 'sem ela'])('duas abas, %s', (como) => {
  let outraAba: typeof import('../src/dados/textoDaEtapa');
  beforeEach(async () => {
    vi.stubGlobal('navigator', { locks: como === 'sem ela' ? undefined : travas() });
    vi.resetModules();
    outraAba = await import('../src/dados/textoDaEtapa');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('o texto é da aba que o escreve desde a primeira letra, até ela o soltar', async () => {
    const t = atualizarTextoDaEtapa(ANA, null, 'H', '')!;
    expect(await outraAba.pegarTextoDaEtapa(ANA, {})).toBeNull();
    // a outra escreve o dela e limpa: o daqui fica
    const dela = outraAba.atualizarTextoDaEtapa(ANA, null, 'OUTRO', '')!;
    expect(dela.id).not.toBe(t.id);
    outraAba.atualizarTextoDaEtapa(ANA, dela, '', '');
    expect(textosDaEtapa(ANA)).toMatchObject([{ id: t.id, texto: 'H' }]);
    soltarTexto(t.id);
    await vi.waitFor(async () => expect(await outraAba.pegarTextoDaEtapa(ANA, {})).toMatchObject({ id: t.id }));
    expect(await pegarTextoDaEtapa(ANA, {})).toBeNull();
    outraAba.soltarTexto(t.id);
  });

  it('o que ficou no meio só se retoma se nenhuma aba está com ele', async () => {
    const t = atualizarTextoDaEtapa(ANA, null, 'HOJE', '')!;
    expect(await porRetomar(ANA, t.id)).toBe(false);
    guardarTextoDaEtapa(ANA, { ...t, sala: 'AAA=' });
    expect(await outraAba.porRetomar(ANA, t.id)).toBe(false);
    soltarTexto(t.id);
    await vi.waitFor(async () => expect(await outraAba.porRetomar(ANA, t.id)).toBe(true));
    expect(await outraAba.porRetomar(LIA, t.id)).toBe(false);
  });

  it('quem pede outro roteiro não recebe o que ficou no meio; o que se veio buscar vem antes', async () => {
    const meio = { ...atualizarTextoDaEtapa(ANA, null, 'NO MEIO', '')!, sala: 'AAA=' };
    guardarTextoDaEtapa(ANA, meio);
    const solto = atualizarTextoDaEtapa(ANA, null, 'SOLTO', '')!;
    soltarTexto(meio.id);
    soltarTexto(solto.id);
    await new Promise((ok) => setTimeout(ok));
    expect(await pegarTextoDaEtapa(ANA, { outro: true })).toMatchObject({ id: solto.id });
    expect(await pegarTextoDaEtapa(ANA, { outro: true })).toBeNull();
    soltarTexto(solto.id);
    expect(await pegarTextoDaEtapa(ANA, { de: meio.id })).toMatchObject({ id: meio.id });
    soltarTexto(meio.id);
  });
});

it('sem a trava, a aba que travou larga o texto quando o prazo acaba', async () => {
  vi.stubGlobal('navigator', {});
  localStorage.setItem(`promeiro.etapa.textos.${ANA}`, JSON.stringify([{ id: 'abcdef', linha: '', texto: 'T', dono: { pagina: 'outra', ate: Date.now() + 60_000 } }]));
  expect(await pegarTextoDaEtapa(ANA, {})).toBeNull();
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000);
  expect(await pegarTextoDaEtapa(ANA, {})).toMatchObject({ id: 'abcdef' });
  soltarTexto('abcdef');
  vi.unstubAllGlobals();
});

describe('o Enter que levou a pessoa ao texto', () => {
  let hora = 0;
  const tecla = (tipo: 'keydown' | 'keyup', key: string, repeat = false) => {
    const e = new KeyboardEvent(tipo, { key, repeat, cancelable: true });
    Object.defineProperty(e, 'timeStamp', { value: hora });
    window.dispatchEvent(e);
    return !e.defaultPrevented;
  };
  beforeEach(() => void vi.spyOn(performance, 'now').mockImplementation(() => hora));
  afterEach(() => tecla('keydown', 'a'));

  it('segurado ou em toque duplo, não passa; o seguinte passa', () => {
    largarOEnterSegurado();
    hora += 800;
    expect(tecla('keydown', 'Enter', true)).toBe(false);
    tecla('keyup', 'Enter');
    expect(tecla('keydown', 'Enter')).toBe(true);
    largarOEnterSegurado();
    tecla('keyup', 'Enter');
    hora += 450;
    expect(tecla('keydown', 'Enter')).toBe(false);
    expect(tecla('keydown', 'Enter')).toBe(true);
  });

  it('sem o soltar da tecla, o Enter novo passa depois do tempo do toque duplo', () => {
    largarOEnterSegurado();
    hora += 800;
    expect(tecla('keydown', 'Enter')).toBe(true);
  });
});
