import { beforeEach, describe, expect, it, vi } from 'vitest';

/* #497: a leitura rápida da Produção começa no toque do card (o pointerdown) ou com o mouse parado sobre ele; quem abre
   o card pega a mesma promessa (sem ler duas vezes), e o card aberto de novo lê outra vez. Produções fictícias. */

const lerProducaoAberta = vi.fn((id: string, _o?: unknown) => Promise.resolve({ card: { id } }));
const lerArtesDaAberta = vi.fn((_id: string) => Promise.resolve({ artesDoCard: [{ nome: 'GC', itens: ['GC'], feita: false, fogo: 1 }] }));
const armazenamento = { tipo: 'servidor' as 'servidor' | 'navegador' };
vi.mock('../src/dados/armazenamento', () => ({ armazenamento, lerProducaoAberta: (id: string, o: unknown) => lerProducaoAberta(id, o as never), lerArtesDaAberta: (id: string) => lerArtesDaAberta(id) }));

const { adiantarAProducao, adiantarNoCard, artesLeves, esquecerAAdiantada, esquecerAsAdiantadas, jaLida, leituraRapida, PAUSA_DO_MOUSE_MS } = await import('../src/ui/adiantarProducao');

beforeEach(() => {
  esquecerAsAdiantadas();
  lerProducaoAberta.mockClear();
  lerArtesDaAberta.mockClear();
  vi.useRealTimers();
});

describe('a leitura adiantada da Produção', () => {
  it('o toque lê a rápida uma vez, e o card que abre pega a mesma promessa', async () => {
    const p = adiantarAProducao('prod-1');
    expect(lerProducaoAberta).toHaveBeenCalledWith('prod-1', { rapida: true });
    expect(adiantarAProducao('prod-1')).toBe(p);
    await p;
    expect(jaLida('prod-1')).toEqual({ card: { id: 'prod-1' } });
    expect(leituraRapida('prod-1')).toBe(p);
    expect(lerProducaoAberta).toHaveBeenCalledTimes(1);
  });

  it('tomada pelo card aberto (ou esquecida), a próxima abertura lê de novo', async () => {
    await leituraRapida('prod-2');
    expect(jaLida('prod-2')).toBeNull();
    await leituraRapida('prod-2');
    expect(lerProducaoAberta).toHaveBeenCalledTimes(2);
    await adiantarAProducao('prod-3');
    esquecerAAdiantada('prod-3');
    expect(jaLida('prod-3')).toBeNull();
  });

  it('a falha não fica guardada', async () => {
    lerProducaoAberta.mockImplementationOnce(() => Promise.reject(new Error('fora do ar')));
    await expect(adiantarAProducao('prod-4')).rejects.toThrow('fora do ar');
    await adiantarAProducao('prod-4');
    expect(lerProducaoAberta).toHaveBeenCalledTimes(2);
  });

  it('no card: o toque fora dos botões lê na hora; o mouse, só parado sobre ele', () => {
    vi.useFakeTimers();
    const card = adiantarNoCard('prod-5', (e) => !(e.target as { botao?: boolean }).botao);
    card.onPointerDown({ target: { botao: true } as unknown as EventTarget });
    expect(lerProducaoAberta).not.toHaveBeenCalled();
    card.onPointerEnter({ pointerType: 'mouse' });
    card.onPointerLeave();
    vi.advanceTimersByTime(PAUSA_DO_MOUSE_MS * 2);
    expect(lerProducaoAberta).not.toHaveBeenCalled();
    card.onPointerEnter({ pointerType: 'touch' });
    vi.advanceTimersByTime(PAUSA_DO_MOUSE_MS * 2);
    expect(lerProducaoAberta).not.toHaveBeenCalled();
    card.onPointerEnter({ pointerType: 'mouse' });
    vi.advanceTimersByTime(PAUSA_DO_MOUSE_MS);
    expect(lerProducaoAberta).toHaveBeenCalledTimes(1);
    card.onPointerDown({ target: {} as EventTarget });
    expect(lerProducaoAberta).toHaveBeenCalledTimes(1);
  });

  it('sem o servidor (os dados no navegador, o protótipo), o card não pede nada', () => {
    vi.useFakeTimers();
    armazenamento.tipo = 'navegador';
    try {
      const card = adiantarNoCard('prod-8');
      card.onPointerDown({ target: {} as EventTarget });
      card.onPointerEnter({ pointerType: 'mouse' });
      vi.advanceTimersByTime(PAUSA_DO_MOUSE_MS * 2);
      expect(lerProducaoAberta).not.toHaveBeenCalled();
      expect(lerArtesDaAberta).not.toHaveBeenCalled();
    } finally {
      armazenamento.tipo = 'servidor';
    }
  });

  it('#499: o toque também adianta a lista das artes leve; o card que abre pega a mesma, uma vez', async () => {
    const p = adiantarAProducao('prod-6');
    expect(lerArtesDaAberta).toHaveBeenCalledWith('prod-6');
    const leve = artesLeves('prod-6');
    expect(await leve).toEqual({ artesDoCard: [{ nome: 'GC', itens: ['GC'], feita: false, fogo: 1 }] });
    expect(lerArtesDaAberta).toHaveBeenCalledTimes(1);
    await p;
    // tomada: a próxima abertura lê de novo; sem o toque, o card aberto lê na hora
    await artesLeves('prod-6');
    expect(lerArtesDaAberta).toHaveBeenCalledTimes(2);
    // a falha da leve não atrapalha a rápida
    lerArtesDaAberta.mockImplementationOnce(() => Promise.reject(new Error('fora do ar')));
    await expect(adiantarAProducao('prod-7')).resolves.toEqual({ card: { id: 'prod-7' } });
  });
});
