import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ResumoDoEnviar } from '../src/ui/ResumoDoMandar';
import { resumoDoEnviar } from '../src/modelo/resumoDoMandar';

/* B-S1 (a auditoria de 22/12/2026): o Enviar da revisão abre antes o resumo do que vai, a mesma casca do Mandar para
   aprovar. As artes e a complexidade ficam à vista, as pendências avisam sem barrar, e o Enter envia. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desmonta: (() => void) | null = null;
afterEach(() => {
  desmonta?.();
  desmonta = null;
  document.body.innerHTML = '';
});

function abrir(pendencias: { id: string; texto: string }[] = []) {
  const raiz = document.createElement('div');
  document.body.append(raiz);
  const enviar = vi.fn();
  const ir = vi.fn();
  const fechar = vi.fn();
  const r = createRoot(raiz);
  act(() => {
    r.render(createElement(ResumoDoEnviar, { ancora: new DOMRect(0, 0, 10, 10), vai: { claquete: 'CANTA_BRASIL_25/12', praca: 'RJ', artes: 5, complexidade: 'MÉDIA' }, pendencias, rotulo: 'Enviar', oQueFaz: 'Cria o card com as artes, os campos e o PDF e abre PROX', ir, enviar, fechar }));
  });
  desmonta = () => act(() => r.unmount());
  return { enviar, ir, fechar };
}
const esperar = () => act(() => new Promise<void>((ok) => setTimeout(ok, 400)));
const tecla = (key: string) => act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));

describe('o resumo do Enviar', () => {
  it('diz o que vai: a claquete, a praça, as artes, a complexidade e o que o envio faz', () => {
    abrir();
    const caixa = document.querySelector('.resumo-do-mandar-vai')!.textContent;
    expect(caixa).toContain('CANTA_BRASIL_25/12');
    expect(caixa).toMatch(/Artes\s*5/);
    expect(caixa).toMatch(/Complexidade\s*MÉDIA/);
    expect(document.querySelector('.resumo-do-mandar-nada')!.textContent).toBe('Cria o card com as artes, os campos e o PDF e abre PROX.');
    expect(document.querySelector('.resumo-do-mandar-mandar')!.textContent).toContain('Enviar');
  });

  it('abrir não envia; o Enter envia depois de o balão fechar', async () => {
    const { enviar, fechar } = abrir();
    await esperar();
    expect(enviar).not.toHaveBeenCalled();
    tecla('Enter');
    await esperar();
    expect(fechar).toHaveBeenCalled();
    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it('o Cancelar fecha sem enviar', async () => {
    const { enviar, fechar } = abrir();
    act(() => document.querySelector<HTMLButtonElement>('.resumo-do-mandar-pe .botao-texto')!.click());
    await esperar();
    expect(fechar).toHaveBeenCalled();
    expect(enviar).not.toHaveBeenCalled();
  });

  it('as pendências avisam sem barrar, e cada uma leva a elas', async () => {
    const { ir, enviar } = abrir([{ id: 'sem-data', texto: 'Sem data' }, { id: 'ocr', texto: 'Lido por OCR' }]);
    expect([...document.querySelectorAll('.resumo-do-mandar-linha')].map((l) => l.textContent)).toEqual(['Sem data', 'Lido por OCR']);
    expect(document.querySelector<HTMLButtonElement>('.resumo-do-mandar-mandar')!.disabled).toBe(false);
    act(() => document.querySelector<HTMLButtonElement>('.resumo-do-mandar-linha[data-linha="ocr"]')!.click());
    await esperar();
    expect(ir).toHaveBeenCalledWith('ocr');
    expect(enviar).not.toHaveBeenCalled();
  });
});

describe('o título do resumo do Enviar', () => {
  it('pronto, com os avisos contados', () => {
    expect(resumoDoEnviar(0, 'Enviar')).toEqual({ titulo: 'Pronto para enviar', subtitulo: 'nada falta' });
    expect(resumoDoEnviar(2, 'Atualizar')).toEqual({ titulo: 'Pronto para atualizar', subtitulo: '2 avisos' });
  });
});
