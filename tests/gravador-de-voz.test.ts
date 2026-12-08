import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useGravadorDeVoz } from '../src/ui/MensagemDeVoz';

/* O gravador da mensagem de voz (#529), com um MediaRecorder e um microfone de mentira e o relógio falso: o toque grava,
   o outro para e entrega o arquivo com a duração; aos 5 minutos ele para sozinho, com o aviso; o microfone negado ou
   ausente dá o aviso e volta ao parado. */

class GravadorFalso {
  static isTypeSupported = (m: string) => m === 'audio/webm;codecs=opus';
  state: 'inactive' | 'recording' = 'inactive';
  mimeType: string;
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(_fluxo: unknown, o: { mimeType: string }) {
    this.mimeType = o.mimeType;
  }
  start() {
    this.state = 'recording';
  }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob(['voz de mentira'], { type: this.mimeType }) });
    this.onstop?.();
  }
}

let raiz: Root;
let g: ReturnType<typeof useGravadorDeVoz>;
const gravou = vi.fn();
const faixa = { stop: vi.fn() };
function Tela() {
  g = useGravadorDeVoz(gravou);
  return null;
}
const microfone = (resposta: () => Promise<unknown>) => Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: resposta } });

beforeEach(() => {
  vi.useFakeTimers();
  gravou.mockClear();
  faixa.stop.mockClear();
  vi.stubGlobal('MediaRecorder', GravadorFalso);
  microfone(async () => ({ getTracks: () => [faixa] }));
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
  act(() => raiz.render(createElement(Tela)));
});
afterEach(() => {
  act(() => raiz.unmount());
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const tocar = () => act(async () => g.alternar());

describe('o gravador da mensagem de voz (#529)', () => {
  it('um toque grava com o tempo correndo; outro para e entrega o arquivo com a duração; o microfone é solto', async () => {
    await tocar();
    expect(g.estado).toBe('gravando');
    await act(async () => vi.advanceTimersByTime(42_000));
    expect(g.tempo).toBeGreaterThanOrEqual(41_500);
    await tocar();
    expect(g.estado).toBe('parado');
    expect(gravou).toHaveBeenCalledTimes(1);
    const [arquivo, duracao] = gravou.mock.calls[0] as [File, number];
    expect(arquivo.name).toMatch(/^voz-\d\d-\d\d-\d\dh\d\d\.weba$/);
    expect(duracao).toBeGreaterThanOrEqual(41_500);
    expect(faixa.stop).toHaveBeenCalled();
    expect(g.aviso).toBe('');
  });

  it('aos 5 minutos, para sozinho com o aviso, e a duração não passa do limite', async () => {
    await tocar();
    await act(async () => vi.advanceTimersByTime(5 * 60_000 + 1_000));
    expect(g.estado).toBe('parado');
    expect(gravou).toHaveBeenCalledTimes(1);
    expect(gravou.mock.calls[0][1]).toBeLessThanOrEqual(5 * 60_000);
    expect(g.aviso).toBe('A gravação chegou a 5:00 e parou sozinha. Ouça antes de mandar.');
  });

  it('o microfone negado ou ausente dá o aviso claro e volta ao parado, sem gravar', async () => {
    microfone(() => Promise.reject(new DOMException('negado', 'NotAllowedError')));
    await tocar();
    expect(g.estado).toBe('parado');
    expect(g.aviso).toMatch(/^Sem acesso ao microfone/);
    microfone(() => Promise.reject(new DOMException('nada', 'NotFoundError')));
    await tocar();
    expect(g.aviso).toBe('Nenhum microfone encontrado neste aparelho.');
    act(() => g.fecharAviso());
    expect(g.aviso).toBe('');
    expect(gravou).not.toHaveBeenCalled();
  });

  it('a gravação curta demais não vai, com o aviso', async () => {
    await tocar();
    await act(async () => vi.advanceTimersByTime(200));
    await tocar();
    expect(gravou).not.toHaveBeenCalled();
    expect(g.aviso).toMatch(/curta demais/);
  });
});
