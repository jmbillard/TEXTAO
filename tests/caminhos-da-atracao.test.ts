/* Os Caminhos da ficha da atração: um campo por caminho (as Bases, o Output e o Projeto, na ordem e com os nomes
   do card), com o caminho inteiro à vista, o lápis e o copiar; as subpastas dentro do output, pelo "+" ao lado do rótulo.
   Tudo no sistema de quem vê, no texto, no copiar e no editar, até o caminho gravado sem servidor (`\Volumes\COFRE\…`).
   Nomes, servidores e caminhos inventados. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SubpastaDaSaida } from '../src/modelo/caminhosDoCard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
let copiado: string;
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  copiado = '';
  vi.stubGlobal('isSecureContext', true);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => void (copiado = t) } });
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

const SEM_SERVIDOR = '\\Volumes\\COFRE\\imagem\\ACERVO\\INSTITUCIONAL\\FIM DE ANO\\2026\\NOITE DE GALA\\01PROJETOS';
const NO_MAC = '/Volumes/COFRE/imagem/ACERVO/INSTITUCIONAL/FIM DE ANO/2026/NOITE DE GALA/01PROJETOS';
const NO_WINDOWS = '\\\\srv-ficticio\\COFRE\\imagem\\ACERVO\\INSTITUCIONAL\\FIM DE ANO\\2026\\NOITE DE GALA\\01PROJETOS';
const DAS_OUTRAS = ['\\\\srv-ficticio\\COFRE\\imagem\\ACERVO\\SHOWS\\BAILE', '\\\\srv-ficticio\\ENTREGA\\SAIDA\\BAILE'];
const contexto = { atracao: 'Noite de Gala', tipo: 'Variedades', claquete: 'NOITE GALA 24/12', praca: 'RJ' };

/** A peça como o sistema de quem vê a carrega (`?sistema=`, lido uma vez). */
async function montar(sistema: 'win' | 'mac', props: Record<string, unknown> = {}) {
  history.replaceState(null, '', `/?sistema=${sistema}`);
  vi.resetModules();
  const { CaminhosDaAtracao } = await import('../src/ui/CaminhosDaArte');
  const desenhar = (mais: Record<string, unknown> = {}) =>
    act(async () => raiz.render(createElement(CaminhosDaAtracao, { pastas: { projeto: SEM_SERVIDOR, saida: '/Volumes/ENTREGA/SAIDA/GALA' }, conhecidos: DAS_OUTRAS, caminhosDeRede: DAS_OUTRAS, contexto, ...props, ...mais })));
  await desenhar();
  return desenhar;
}
const campo = (qual: string) => caixa.querySelector<HTMLElement>(`[data-caminho="${qual}"]`)!;
const texto = (qual: string) => campo(qual).querySelector('.cdc-linha')?.textContent;
const lapis = (qual: string) => campo(qual).querySelector<HTMLButtonElement>('.cdc-cabeca .cdc-editar');
const entrada = (qual: string) => campo(qual).querySelector<HTMLTextAreaElement>('textarea')!;
const clicar = (b: Element | null | undefined) => act(async () => (b as HTMLElement).click());
const digitar = (e: HTMLTextAreaElement, t: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(e, t);
    e.dispatchEvent(new Event('input', { bubbles: true }));
  });
const tecla = (e: Element, key: string) => act(async () => void e.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));

describe('os Caminhos da ficha da atração', () => {
  it('um campo por caminho, na ordem e com os nomes do card, com o caminho inteiro e a última pasta em destaque', async () => {
    await montar('mac');
    expect([...caixa.querySelectorAll('.cda-caminho')].map((e) => [e.getAttribute('data-caminho'), e.querySelector('.cda-rotulo')!.textContent])).toEqual([['base', 'Bases · EDIT RJ'], ['saida', 'Output'], ['projeto', 'Projeto']]);
    expect(texto('projeto')).toBe(NO_MAC);
    expect(caixa.querySelector('.cdc-reticencias, .cdc-medida')).toBeNull();
    expect(campo('projeto').querySelector('.cdc-fim')!.textContent).toBe('01PROJETOS');
  });

  it('o caminho gravado sem servidor: no Mac, o volume; no Windows, o servidor das outras atrações; no texto, no copiar e no editar', async () => {
    for (const [sistema, certo, saida] of [['mac', NO_MAC, '/Volumes/ENTREGA/SAIDA/GALA'], ['win', NO_WINDOWS, '\\\\srv-ficticio\\ENTREGA\\SAIDA\\GALA']] as const) {
      await montar(sistema, { editar: { projeto: { valor: SEM_SERVIDOR, gravar: () => {}, referencias: [] } } });
      expect(texto('projeto')).toBe(certo);
      expect(texto('saida')).toBe(saida);
      await clicar(campo('projeto').querySelector('.copiar-caminho-icone'));
      expect(copiado).toBe(certo);
      await clicar(lapis('projeto'));
      expect(entrada('projeto').value).toBe(certo);
      act(() => raiz.unmount());
      raiz = createRoot(caixa);
    }
  });

  it('o servidor é o das redes que o card também usa, não o voto dos caminhos das sugestões', async () => {
    const dividido = ['\\\\outro-srv\\COFRE\\A', '\\\\outro-srv\\COFRE\\B', ...DAS_OUTRAS];
    await montar('win', { conhecidos: dividido, caminhosDeRede: ['\\\\srv-ficticio\\COFRE'] });
    expect(texto('projeto')).toBe(NO_WINDOWS);
  });

  it('o lápis: Enter grava, Esc desiste, e abrir e fechar sem mudar não grava', async () => {
    const gravar = vi.fn();
    await montar('mac', { editar: { projeto: { valor: SEM_SERVIDOR, gravar, referencias: [] } } });
    await clicar(lapis('projeto'));
    await act(async () => entrada('projeto').blur());
    expect(entrada('projeto')).toBeNull();
    await clicar(lapis('projeto'));
    await digitar(entrada('projeto'), '/Volumes/COFRE/OUTRA');
    await tecla(entrada('projeto'), 'Escape');
    expect(entrada('projeto')).toBeNull();
    expect(gravar).not.toHaveBeenCalled();
    await clicar(lapis('projeto'));
    await digitar(entrada('projeto'), '/Volumes/COFRE/OUTRA');
    await tecla(entrada('projeto'), 'Enter');
    expect(gravar.mock.calls).toEqual([['/Volumes/COFRE/OUTRA']]);
  });

  it('#335: a releitura com o campo aberto não apaga o que a pessoa escreve; sem nada mudado à mão, fechar não grava', async () => {
    const gravar = vi.fn();
    const editar = (valor: string) => ({ editar: { projeto: { valor, gravar, referencias: [] } } });
    const desenhar = await montar('mac', editar('/Volumes/COFRE/A'));
    await clicar(lapis('projeto'));
    await desenhar(editar('/Volumes/COFRE/B'));
    await act(async () => entrada('projeto').blur());
    expect(gravar).not.toHaveBeenCalled();
    await clicar(lapis('projeto'));
    await digitar(entrada('projeto'), '/Volumes/COFRE/C');
    await desenhar(editar('/Volumes/COFRE/D'));
    expect(entrada('projeto').value).toBe('/Volumes/COFRE/C');
    await act(async () => entrada('projeto').blur());
    expect(gravar.mock.calls).toEqual([['/Volumes/COFRE/C']]);
  });

  it('o "+" ao lado do output inclui a subpasta dentro do campo; as outras se gravam como estavam', async () => {
    const solta: SubpastaDaSaida = { rotulo: 'REDES', caminho: '\\Volumes\\ENTREGA\\REDES', solta: true };
    const mudarSubpastas = vi.fn();
    await montar('mac', { pastas: { projeto: '', saida: '/Volumes/ENTREGA/SAIDA/GALA', subpastas: [solta] }, mudarSubpastas });
    const saida = campo('saida');
    expect(saida.querySelector('[data-rotulo="REDES"] .cdc-subpasta-nome')!.getAttribute('title')).toBe('/Volumes/ENTREGA/REDES');
    expect(saida.textContent).not.toContain('Subpastas do output');
    await clicar(saida.querySelector('.cdc-cabeca .cdc-mais'));
    const nova = saida.querySelector<HTMLInputElement>('.cdc-subpasta-nova input')!;
    await act(async () => {
      nova.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(nova, '/SERVIÇO');
      nova.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await tecla(nova, 'Enter');
    expect(mudarSubpastas).toHaveBeenCalledWith([solta, { rotulo: 'SERVIÇO', caminho: 'SERVIÇO' }]);
  });

  it('as subpastas gravadas sem servidor: no Mac, o volume; no Windows, o servidor das outras atrações, à vista e no copiar', async () => {
    const subpastas: SubpastaDaSaida[] = [{ rotulo: 'SERVIÇO', caminho: 'SERVIÇO' }, { rotulo: 'REDES', caminho: '\\Volumes\\ENTREGA\\REDES', solta: true }];
    for (const [sistema, servico, redes] of [
      ['mac', '/Volumes/ENTREGA/SAIDA/GALA/SERVIÇO', '/Volumes/ENTREGA/REDES'],
      ['win', '\\\\srv-ficticio\\ENTREGA\\SAIDA\\GALA\\SERVIÇO', '\\\\srv-ficticio\\ENTREGA\\REDES'],
    ] as const) {
      await montar(sistema, { pastas: { projeto: '', saida: '\\Volumes\\ENTREGA\\SAIDA\\GALA', subpastas } });
      for (const [rotulo, certo] of [['SERVIÇO', servico], ['REDES', redes]]) {
        const linha = campo('saida').querySelector(`[data-rotulo="${rotulo}"]`)!;
        expect(linha.querySelector('.cdc-subpasta-nome')!.getAttribute('title')).toBe(certo);
        await clicar(linha.querySelector('.copiar-caminho-icone'));
        expect(copiado).toBe(certo);
      }
      act(() => raiz.unmount());
      raiz = createRoot(caixa);
    }
  });

  it('sem caminho: quem muda acha o campo vazio para preencher; quem não muda lê que não há', async () => {
    const gravar = vi.fn();
    await montar('mac', { pastas: { projeto: '', saida: '' }, editar: { projeto: { valor: '', gravar, referencias: [] } } });
    expect(entrada('projeto').placeholder).toBe('Digite ou cole o caminho da pasta');
    expect(campo('saida').querySelector('textarea')).toBeNull();
    expect(campo('saida').textContent).toContain('sem caminho');
    await digitar(entrada('projeto'), '/Volumes/COFRE/X');
    await tecla(entrada('projeto'), 'Escape');
    expect(entrada('projeto').value).toBe('');
    await digitar(entrada('projeto'), '/Volumes/COFRE/NOVA');
    await act(async () => { entrada('projeto').focus(); });
    await tecla(entrada('projeto'), 'Enter');
    expect(gravar.mock.calls).toEqual([['/Volumes/COFRE/NOVA']]);
  });

  it('quem não muda uma área não vê o lápis nem o "+" dela; as Bases saem da regra, na pasta da praça, só com o copiar', async () => {
    const desenhar = await montar('win', { editar: { projeto: { valor: SEM_SERVIDOR, gravar: () => {}, referencias: [] } } });
    expect(lapis('projeto')).not.toBeNull();
    expect(lapis('saida')).toBeNull();
    expect(lapis('base')).toBeNull();
    expect(caixa.querySelector('.cdc-mais')).toBeNull();
    expect(texto('base')).toBe('EDIT RJ\\VARIEDADES\\NOITE DE GALA\\NOITE GALA 24-12');
    expect(campo('base').querySelectorAll('button')).toHaveLength(1);
    await clicar(campo('base').querySelector('.copiar-caminho-icone'));
    expect(copiado).toBe('EDIT RJ\\VARIEDADES\\NOITE DE GALA\\NOITE GALA 24-12');
    await desenhar({ contexto: { ...contexto, praca: 'SP' } });
    expect(campo('base').querySelector('.cda-rotulo')!.textContent).toBe('Bases · EDIT SP');
    expect(texto('base')).toBe('EDIT SP\\VARIEDADES\\NOITE DE GALA\\NOITE GALA 24-12');
  });

  it('sair do campo por um clique noutra peça: o campo só fecha, e só grava, depois do clique', async () => {
    const gravar = vi.fn();
    await montar('mac', { editar: { projeto: { valor: SEM_SERVIDOR, gravar, referencias: [] }, saida: { valor: '/Volumes/ENTREGA/SAIDA/GALA', gravar, referencias: [] } } });
    const sairPeloClique = async (qual: string, alvo: HTMLElement) => {
      await act(async () => void alvo.dispatchEvent(new Event('pointerdown', { bubbles: true })));
      await act(async () => alvo.focus());
      expect(entrada(qual), 'aberto com o botão apertado').not.toBeNull();
      await act(async () => {
        alvo.dispatchEvent(new Event('pointerup', { bubbles: true }));
        alvo.click();
        await new Promise((r) => setTimeout(r, 10));
      });
    };
    await clicar(lapis('saida'));
    await sairPeloClique('saida', lapis('projeto')!);
    expect(entrada('saida')).toBeNull();
    expect(entrada('projeto'), 'o clique no lápis do Projeto vale').not.toBeNull();
    expect(gravar).not.toHaveBeenCalled();
    await digitar(entrada('projeto'), '/Volumes/COFRE/OUTRA');
    await sairPeloClique('projeto', lapis('saida')!);
    expect(gravar.mock.calls).toEqual([['/Volumes/COFRE/OUTRA']]);
    expect(entrada('saida')).not.toBeNull();
  });

  it('renomear uma subpasta e sair pelo "tirar" de outra: valem as duas mudanças', async () => {
    let subpastas: SubpastaDaSaida[] = [{ rotulo: 'REDES', caminho: 'REDES' }, { rotulo: 'TV', caminho: 'TV' }];
    const props = () => ({ pastas: { projeto: '', saida: '/Volumes/ENTREGA/SAIDA/GALA', subpastas }, mudarSubpastas });
    const mudarSubpastas = (l: SubpastaDaSaida[]) => {
      subpastas = l;
      void desenhar(props());
    };
    const desenhar = await montar('mac', props());
    await clicar(caixa.querySelector('[data-rotulo="REDES"] .cdc-editar'));
    const nome = caixa.querySelector<HTMLInputElement>('[data-rotulo="REDES"] input')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(nome, '/SOCIAL');
      nome.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const tirar = caixa.querySelector<HTMLElement>('[data-rotulo="TV"] .cdc-tirar')!;
    await act(async () => void tirar.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    await act(async () => tirar.focus());
    await act(async () => {
      tirar.dispatchEvent(new Event('pointerup', { bubbles: true }));
      tirar.click();
    });
    await act(async () => void (await new Promise((r) => setTimeout(r, 10))));
    expect(subpastas).toEqual([{ rotulo: 'SOCIAL', caminho: 'SOCIAL' }]);
  });
});
