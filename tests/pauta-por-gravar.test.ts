import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PosicaoDaEscala } from '../src/modelo/escala';

/* O dia do Montar que não gravou, depois de a pessoa sair da tela: fica guardado, tenta de novo e volta ao reabrir. */

const gravar = vi.fn();
const lerDia = vi.fn();
vi.mock('../src/dados/armazenamento', () => ({ gravarRascunhoDoDia: (...a: unknown[]) => gravar(...a), lerRascunhoDoDia: (...a: unknown[]) => lerDia(...a) }));

const DIA = '2026-12-20';
const OUTRO = '2026-12-21';
const posicoes = (editor: string): PosicaoDaEscala[] => [{ id: 'p1', turno: 'manha', editor, ilha: '', horario: '7h às 15h', demandas: [], avisos: [] }];
const doDia = (dia: string, editor = 'Rosa Lemos') => ({ dia, posicoes: posicoes(editor), recado: 'recado', base: { posicoes: posicoes(''), recado: '' } });
const guardados = new Map<string, string>();

/** A página aberta de novo, com o que o navegador guardou. */
async function abrir(email = 'rosa.lemos@exemplo.com') {
  vi.resetModules();
  const m = await import('../src/dados/pautaPorGravar');
  await m.retomarOsDias(email);
  return m;
}

beforeEach(() => {
  gravar.mockReset();
  lerDia.mockReset().mockImplementation(async (dia: string) => ({ dia, posicoes: posicoes(''), recado: '', ilhas: [] }));
  guardados.clear();
  // as chaves do que se guardou são as do próprio objeto, como no navegador
  const armazem = Object.create({
    getItem: (k: string) => guardados.get(k) ?? null,
    setItem: (k: string, v: string) => (guardados.set(k, v), (armazem[k] = v)),
    removeItem: (k: string) => (guardados.delete(k), delete armazem[k]),
  }) as Record<string, unknown>;
  vi.stubGlobal('localStorage', armazem);
});

describe('a pauta por gravar', () => {
  it('guarda o dia, avisa, e grava com a base de quando ele foi lido', async () => {
    const m = await abrir();
    m.guardarODia(doDia(DIA), true);
    expect(m.diasQueNaoGravaram().map((r) => r.dia)).toEqual([DIA]);
    gravar.mockResolvedValue({});
    await m.tentarGravarOsDias();
    expect(gravar).toHaveBeenCalledWith(DIA, posicoes('Rosa Lemos'), 'recado', { posicoes: posicoes(''), recado: '' });
    expect(m.diasQueNaoGravaram()).toEqual([]);
    expect(guardados.size).toBe(0);
  });

  it('continua guardado enquanto o servidor não grava, sem parar no primeiro dia', async () => {
    const m = await abrir();
    m.guardarODia(doDia(DIA), true);
    m.guardarODia(doDia(OUTRO), true);
    gravar.mockImplementation((dia: string) => (dia === DIA ? Promise.reject(new Error('fora do ar')) : Promise.resolve({})));
    await m.tentarGravarOsDias();
    expect(m.diasQueNaoGravaram().map((r) => r.dia)).toEqual([DIA]);
  });

  it('recarregar ou fechar a página não perde: tenta gravar ao voltar e só avisa se falhar', async () => {
    (await abrir()).guardarODia(doDia(DIA), true);
    gravar.mockRejectedValueOnce(new Error('fora do ar'));
    const m = await abrir();
    expect(m.diasQueNaoGravaram().map((r) => r.dia)).toEqual([DIA]);
    gravar.mockResolvedValue({});
    await abrir();
    expect(gravar).toHaveBeenCalledTimes(2);
    expect(guardados.size).toBe(0);
  });

  it('no computador dividido, cada pessoa só recebe o dela', async () => {
    (await abrir()).guardarODia(doDia(DIA), true);
    const m = await abrir('tati.melo@exemplo.com');
    expect(gravar).not.toHaveBeenCalled();
    expect(await m.usarODia(DIA)).toBeNull();
    expect(guardados.size).toBe(1);
  });

  it('a cópia velha não passa por cima do que outra pessoa gravou depois no mesmo campo', async () => {
    const m = await abrir();
    m.guardarODia(doDia(DIA), true);
    lerDia.mockResolvedValue({ dia: DIA, posicoes: posicoes('Tati Melo'), recado: '', ilhas: [] });
    gravar.mockResolvedValue({});
    await m.tentarGravarOsDias();
    expect(gravar).toHaveBeenCalledWith(DIA, posicoes('Tati Melo'), 'recado', { posicoes: posicoes('Tati Melo'), recado: '' });
  });

  it('o que já chegou ao servidor não grava de novo', async () => {
    const m = await abrir();
    m.guardarODia(doDia(DIA), true);
    lerDia.mockResolvedValue({ dia: DIA, posicoes: posicoes('Rosa Lemos'), recado: 'recado', ilhas: [] });
    await m.tentarGravarOsDias();
    expect(gravar).not.toHaveBeenCalled();
    expect(guardados.size).toBe(0);
  });

  it('o dia aberto no Montar é da tela: espera a tentativa a caminho, volta com o que falta e não grava por fora', async () => {
    const m = await abrir();
    m.guardarODia(doDia(DIA), true);
    let cair: (e: Error) => void = () => undefined;
    gravar.mockReturnValueOnce(new Promise((_, nao) => (cair = nao)));
    const tentativa = m.tentarGravarOsDias();
    await vi.waitFor(() => expect(gravar).toHaveBeenCalledTimes(1));
    const abrindo = m.usarODia(DIA);
    cair(new Error('fora do ar'));
    expect((await abrindo)?.posicoes).toEqual(posicoes('Rosa Lemos'));
    await tentativa;
    await m.tentarGravarOsDias();
    expect(gravar).toHaveBeenCalledTimes(1);
    expect(m.diasQueNaoGravaram()).toEqual([]);
    m.largarODia();
    expect(m.diasQueNaoGravaram().map((r) => r.dia)).toEqual([DIA]);
  });

  it('a mudança guardada durante a tentativa não se perde quando a de antes grava', async () => {
    const m = await abrir();
    m.guardarODia(doDia(DIA), true);
    gravar.mockImplementationOnce(async () => m.guardarODia(doDia(DIA, 'Tati Melo'), true));
    await m.tentarGravarOsDias();
    expect(m.diasQueNaoGravaram()[0].posicoes).toEqual(posicoes('Tati Melo'));
  });
});
