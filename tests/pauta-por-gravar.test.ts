import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PosicaoDaEscala } from '../src/modelo/escala';

/* O dia do Montar que não gravou, depois de a pessoa sair da tela: fica guardado, tenta de novo e volta ao reabrir. */

const gravar = vi.fn();
vi.mock('../src/dados/armazenamento', () => ({ gravarRascunhoDoDia: (...a: unknown[]) => gravar(...a) }));

const DIA = '2026-12-20';
const OUTRO = '2026-12-21';
const posicoes = (editor: string): PosicaoDaEscala[] => [{ id: 'p1', turno: 'manha', editor, ilha: '', horario: '7h às 15h', demandas: [], avisos: [] }];
const doDia = (dia: string, editor = 'Rosa Lemos') => ({ dia, posicoes: posicoes(editor), recado: 'recado', base: { posicoes: posicoes(''), recado: '', versao: 3 } });
const guardados = new Map<string, string>();

async function abrir() {
  vi.resetModules();
  return import('../src/dados/pautaPorGravar');
}

beforeEach(() => {
  gravar.mockReset();
  guardados.clear();
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => guardados.get(k) ?? null, setItem: (k: string, v: string) => void guardados.set(k, v), removeItem: (k: string) => void guardados.delete(k) });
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

  it('recarregar a página não perde: o dia guardado grava ao retomar, e só avisa se falhar', async () => {
    (await abrir()).guardarODia(doDia(DIA), true);
    const m = await abrir();
    expect(m.diasQueNaoGravaram()).toEqual([]);
    gravar.mockRejectedValueOnce(new Error('fora do ar'));
    await m.tentarGravarOsDias();
    expect(m.diasQueNaoGravaram().map((r) => r.dia)).toEqual([DIA]);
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
