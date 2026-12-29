import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { EtapaDaClaquete } from '../src/ui/EtapaDaClaquete';
import { exibicaoDoTitulo, claqueteDaMeta, guardarDaEtapa, metaDoRoteiroNovo, mudancasDaEtapa, tirarDaEtapa } from '../src/ui/claqueteDaEtapa';
import type { ClaqueteDaEtapa, VocabularioDaLinha } from '../src/modelo/linhaDaClaquete';

/* A etapa da claquete (Jean, 19/12/2026): a linha livre em cima da claquete preta. O Tab confirma a primeira opção do
   autocompletar; a etapa do roteiro que já existe volta com a linha escrita pela claquete dele; e a claquete que ela
   deixa para a folha leva só o que mudou. */

const V: VocabularioDaLinha = {
  atracoes: [
    { nome: 'Fantástico', chaves: ['fant'] },
    { nome: 'Avenida Brasil', chaves: ['avenida'] },
    { nome: 'Avenida Brasil 2', chaves: ['avenida2'] },
  ],
  redatores: ['Caio Teste'],
  pracas: [{ sigla: 'RJ', nomes: ['rj'] }],
};

let raiz: Root;
const seguir = vi.fn();
const montar = (props: Partial<Parameters<typeof EtapaDaClaquete>[0]> = {}) => act(() => raiz.render(createElement(EtapaDaClaquete, { vocabulario: V, seguir, rotuloDoSeguir: 'Seguir para a decupagem', ...props })));
const linha = () => document.querySelector<HTMLTextAreaElement>('.etapa-linha-campo')!;
const escrever = (texto: string) =>
  act(() => {
    const campo = linha();
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(campo, texto);
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  });
const tecla = (key: string, mais: KeyboardEventInit = {}) => act(() => void linha().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...mais })));

beforeEach(() => {
  seguir.mockClear();
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(() => act(() => raiz.unmount()));

describe('a etapa da claquete', () => {
  it('o Tab confirma a primeira opção da lista, mesmo com várias', () => {
    montar();
    escrever('avenida bra');
    expect([...document.querySelectorAll('.etapa-sugestao-valor')].map((e) => e.textContent)).toEqual(['Avenida Brasil', 'Avenida Brasil 2']);
    tecla('Tab');
    expect(linha().value).toBe('Avenida Brasil ');
  });

  it('a seta escolhe outra antes do Tab', () => {
    montar();
    escrever('avenida bra');
    tecla('ArrowDown');
    tecla('Tab');
    expect(linha().value).toBe('Avenida Brasil 2 ');
  });

  it('o Seguir leva a claquete que a linha montou, sem parêntese dobrado', () => {
    montar({ redator: 'Caio Teste' });
    escrever('45s avenida2 (prologo) RJ');
    tecla('Enter', { ctrlKey: true });
    expect(seguir).toHaveBeenCalledWith({ titulo: 'AVENIDA2(PROLOGO)', programa: 'Avenida Brasil 2', redator: 'Caio Teste', praca: 'RJ', selo: '', duracaoAlvoSeg: 45, dataExibicao: '' }, expect.any(Boolean));
  });

  it('o Enter que continua apertado do botão "Novo roteiro" não segue', () => {
    montar();
    escrever('45s');
    tecla('Enter', { repeat: true });
    expect(seguir).not.toHaveBeenCalled();
    tecla('Enter');
    expect(seguir).toHaveBeenCalledOnce();
  });

  it('do roteiro que já existe, a linha volta escrita e o Seguir devolve a mesma claquete', () => {
    const c: ClaqueteDaEtapa = { titulo: 'FANT(INTERPOL)', programa: 'Fantástico', redator: 'Caio Teste', praca: 'RJ', selo: 'A12', duracaoAlvoSeg: 45, dataExibicao: '' };
    montar({ inicial: c });
    expect(linha().value).toBe('45s FANT(INTERPOL) A12 RJ Caio Teste');
    tecla('Enter', { ctrlKey: true });
    expect(seguir).toHaveBeenCalledWith(c, expect.any(Boolean));
  });

  it('o redator fora do cadastro continua na claquete do roteiro que volta', () => {
    montar({ inicial: { titulo: 'FANT', programa: 'Fantástico', redator: 'Alguém de Fora', praca: '', selo: '', duracaoAlvoSeg: 30 } });
    tecla('Enter', { ctrlKey: true });
    expect(seguir).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'FANT', programa: 'Fantástico', redator: 'Alguém de Fora', duracaoAlvoSeg: 30 }), expect.any(Boolean));
  });
});

describe('#610: o que se escolhe à mão na claquete da etapa', () => {
  const claqueteNoCampo = () => document.querySelector<HTMLTextAreaElement>('.claquete-nome-livre')!;
  const mudarClaquete = (texto: string) =>
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(claqueteNoCampo(), texto);
      claqueteNoCampo().dispatchEvent(new Event('input', { bubbles: true }));
    });
  it('a claquete escrita à mão fica, até a linha mudar a atração', () => {
    montar();
    escrever('fant 45s');
    mudarClaquete('FANT(ESPECIAL)');
    expect(claqueteNoCampo().value).toBe('FANT(ESPECIAL)');
    escrever('fant 45s RJ');
    expect(claqueteNoCampo().value).toBe('FANT(ESPECIAL)');
    tecla('Enter');
    expect(seguir).toHaveBeenLastCalledWith(expect.objectContaining({ titulo: 'FANT(ESPECIAL)', programa: 'Fantástico', praca: 'RJ' }), expect.any(Boolean));
    escrever('avenida 45s RJ');
    expect(claqueteNoCampo().value).toBe('AVENIDA');
  });

  it('a data da claquete inteira aparece na Exibição, e mudar a exibição troca essa data', () => {
    montar();
    escrever('FANT(INTERPOL) 20/12');
    const exibicao = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Exibição"]')!;
    expect(exibicao.value).toBe('20/12');
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(exibicao, '21/12');
      exibicao.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => void exibicao.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })));
    expect(linha().value).toBe('FANT(INTERPOL) 21/12');
  });
});

describe('a claquete que a etapa deixa para a folha', () => {
  it('leva só o que mudou, e sai de lá ao ser lida', () => {
    const meta = { titulo: 'FANT(INTERPOL)', programa: 'Fantástico', redator: 'Caio Teste', praca: 'RJ', selo: 'A12', duracaoAlvoSeg: 45, dataExibicao: '' };
    guardarDaEtapa('r1', { ...claqueteDaMeta(meta), duracaoAlvoSeg: 30 });
    const daEtapa = tirarDaEtapa('r1')!;
    expect(mudancasDaEtapa(daEtapa, meta)).toEqual({ duracaoAlvoSeg: 30 });
    expect(tirarDaEtapa('r1')).toBeNull();
  });

  it('não desfaz a mudança que outra pessoa fez no meio-tempo: grava só o que a pessoa mexeu na etapa', () => {
    const daEtapaAoAbrir = { titulo: 'FANT(INTERPOL)', programa: 'Fantástico', redator: 'Caio Teste', praca: 'RJ', selo: 'A12', duracaoAlvoSeg: 45, dataExibicao: '2026-12-28' };
    // outra pessoa mudou a praça e a data enquanto a etapa estava aberta
    const metaDeAgora = { ...daEtapaAoAbrir, praca: 'SP', dataExibicao: '2026-12-30' };
    guardarDaEtapa('r2', { ...daEtapaAoAbrir, duracaoAlvoSeg: 30 }, daEtapaAoAbrir);
    expect(mudancasDaEtapa(tirarDaEtapa('r2')!, metaDeAgora)).toEqual({ duracaoAlvoSeg: 30 });
  });

  it('sem a claquete de partida (o Novo roteiro), leva a claquete inteira', () => {
    const meta = { titulo: 'FANT', programa: '', redator: '', praca: '', selo: '', duracaoAlvoSeg: null, dataExibicao: '' };
    guardarDaEtapa('r3', { ...claqueteDaMeta(meta), redator: 'Caio Teste', praca: 'RJ' });
    expect(mudancasDaEtapa(tirarDaEtapa('r3')!, meta)).toEqual({ redator: 'Caio Teste', praca: 'RJ' });
  });
});

describe('a claquete do roteiro que volta', () => {
  it('fica com a caixa como estava escrita', () => {
    const r = createRoot(document.body.appendChild(document.createElement('div')));
    const s = vi.fn();
    act(() => r.render(createElement(EtapaDaClaquete, { vocabulario: V, seguir: s, rotuloDoSeguir: 'Seguir', inicial: { titulo: 'Fant(Interpol)21/12', programa: 'Fantástico', redator: '', praca: '', selo: '', duracaoAlvoSeg: null } })));
    const campo = r && document.querySelectorAll<HTMLTextAreaElement>('.etapa-linha-campo');
    act(() => void campo[campo.length - 1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true })));
    expect(s).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'Fant(Interpol)21/12', programa: 'Fantástico' }), expect.any(Boolean));
    act(() => r.unmount());
  });
});

describe('#615: a exibição da linha chega à claquete que a etapa entrega', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-21T15:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('a data escrita à parte vira o dia da exibição', () => {
    montar();
    escrever('30s fant 30/12 RJ');
    tecla('Enter', { ctrlKey: true });
    expect(seguir).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'FANT 30/12', dataExibicao: '2026-12-30' }), expect.any(Boolean));
  });

  it('a data no fim da claquete inteira também', () => {
    montar();
    escrever('FANT(INTERPOL) 2/1');
    tecla('Enter', { ctrlKey: true });
    expect(seguir).toHaveBeenCalledWith(expect.objectContaining({ dataExibicao: '2027-01-02' }), expect.any(Boolean));
  });

  it('sem data na linha, vai vazia; no roteiro que volta, fica a que ele já tinha', () => {
    montar();
    escrever('30s fant RJ');
    tecla('Enter', { ctrlKey: true });
    expect(seguir).toHaveBeenLastCalledWith(expect.objectContaining({ dataExibicao: '' }), expect.any(Boolean));
    act(() => raiz.unmount());
    raiz = createRoot(document.body.appendChild(document.createElement('div')));
    montar({ inicial: { titulo: 'FANT', programa: 'Fantástico', redator: '', praca: '', selo: '', duracaoAlvoSeg: null, dataExibicao: '2026-12-28' } });
    tecla('Enter', { ctrlKey: true });
    expect(seguir).toHaveBeenLastCalledWith(expect.objectContaining({ dataExibicao: '2026-12-28' }), expect.any(Boolean));
  });

  it('a data apagada da linha do roteiro que volta fica apagada', () => {
    montar({ inicial: { titulo: 'FANT 30/12', programa: 'Fantástico', redator: '', praca: '', selo: '', duracaoAlvoSeg: null, dataExibicao: '2026-12-30' } });
    escrever('FANT');
    tecla('Enter', { ctrlKey: true });
    expect(seguir).toHaveBeenLastCalledWith(expect.objectContaining({ dataExibicao: '' }), expect.any(Boolean));
  });

  it('o dia que não existe no calendário não vai para a meta', () => {
    montar();
    escrever('30s fant 31/2 RJ');
    tecla('Enter', { ctrlKey: true });
    expect(seguir).toHaveBeenCalledWith(expect.objectContaining({ dataExibicao: '' }), expect.any(Boolean));
  });

  it('a meta do roteiro novo leva a data, e só ela quando existe', () => {
    const c: ClaqueteDaEtapa = { titulo: 'FANT 30/12', programa: 'Fantástico', redator: '', praca: 'RJ', selo: '', duracaoAlvoSeg: 30, dataExibicao: '2026-12-30' };
    expect(metaDoRoteiroNovo(c)).toEqual({ programa: 'Fantástico', praca: 'RJ', selo: '', duracaoAlvoSeg: 30, dataExibicao: '2026-12-30' });
    expect(metaDoRoteiroNovo({ ...c, dataExibicao: '' })).not.toHaveProperty('dataExibicao');
  });

  it('a claquete que a etapa deixa para a folha leva a data nova', () => {
    const meta = { titulo: 'FANT', programa: 'Fantástico', redator: '', praca: '', selo: '', duracaoAlvoSeg: null, dataExibicao: '' };
    expect(mudancasDaEtapa({ ...claqueteDaMeta(meta), dataExibicao: '2026-12-30' }, meta)).toEqual({ dataExibicao: '2026-12-30' });
  });
});

describe('a exibição que o título escreve (#620)', () => {
  const hoje = new Date('2026-12-21T12:00:00');
  it('o dia no fim do título vira a exibição', () => {
    expect(exibicaoDoTitulo('BRASA 30/12', hoje)).toEqual({ dataExibicao: '2026-12-30' });
    expect(exibicaoDoTitulo('BRASA 31/12', hoje)).toEqual({ dataExibicao: '2026-12-31' });
  });
  it('sem data, ou com dia que não existe, não escreve nada: não apaga a exibição que veio de outro lugar', () => {
    expect(exibicaoDoTitulo('BRASA', hoje)).toEqual({});
    expect(exibicaoDoTitulo('', hoje)).toEqual({});
    expect(exibicaoDoTitulo('BRASA 31/2', hoje)).toEqual({});
  });
});
