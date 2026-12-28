import { readFileSync } from 'node:fs';
import { exportar } from '../src/modelo/exportar';
import { join } from 'node:path';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { metaVazia, type Meta, type Roteiro } from '../src/modelo/tipos';
import { botoesDaDecisao, Comparar } from '../src/ui/Comparar';

/* O Comparar: cada botão da decisão já executa, uma vez só, e substituir a anterior pergunta antes pela liberação (#166).
   Na versão nova da fila, nenhum botão é o principal (B-S2, a auditoria de 22/12/2026); o véu por cima da fila é o fundo
   do tema, opaco e sem desfoque (B-S3). Nomes inventados. */

const servidor = vi.hoisted(() => ({ ler: vi.fn(), salvar: vi.fn(), consultar: vi.fn(), ligar: vi.fn(), substituir: vi.fn(), manter: vi.fn() }));
vi.mock('../src/dados/armazenamento', async (original) => ({
  ...(await original<object>()),
  armazenamento: { tipo: 'servidor', ler: servidor.ler, salvar: servidor.salvar },
  consultarProducao: servidor.consultar,
  ligarAoCardExistente: servidor.ligar,
  pdfDaProducao: () => Promise.resolve(null),
  pdfDoRoteiro: () => Promise.resolve(null),
  versaoNova: { substituir: servidor.substituir, manter: servidor.manter },
}));
vi.mock('../src/ui/VisorPdf', () => ({ VisorPdf: () => null }));
vi.mock('../src/ui/VisorOriginal', () => ({ VisorOriginal: () => null, ehDocx: () => false }));
vi.mock('../src/ui/Atalhos', () => ({ Atalhos: () => null, useAbrirOsAtalhos: () => undefined }));

const roteiro = (id: string, meta: Partial<Meta> = {}): Roteiro => ({
  id, meta: { ...metaVazia(), claquete: 'FESTA 6/12', ...meta }, doc: { type: 'doc', content: [] }, revisao: 1, criadoEm: '2026-12-01T12:00:00Z', atualizadoEm: '2026-12-01T12:00:00Z',
});
const NO_TRELLO = { claquete: 'FESTA 6/12', card: 'cardficticio', url: 'https://trello.invalid/c/x', registro: 'r', status: [], entrada: null, artes: 0 };

let raiz: Root;
let caixa: HTMLElement;
const voltar = vi.fn();
const revisar = vi.fn();
const avisar = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  servidor.salvar.mockResolvedValue(undefined);
  servidor.ligar.mockResolvedValue(undefined);
  servidor.substituir.mockResolvedValue({ herdadas: 0, cardHerdado: false });
  servidor.manter.mockResolvedValue({});
  caixa = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.unstubAllGlobals();
});

async function abrir({ daFila, texto = 'outro texto', anterior, producao }: { daFila: boolean; texto?: string; anterior?: object; producao?: Promise<unknown> }) {
  // o card que o roteiro aponta (guardado na chegada), para os botões sem a leitura
  const meta: Partial<Meta> = daFila ? { substitui: 'antigo' } : producao ? { naProducao: NO_TRELLO } : {};
  servidor.ler.mockImplementation((id: string) => Promise.resolve(id === 'novo' ? { estado: 'ok', roteiro: roteiro('novo', meta) } : (anterior ?? { estado: 'ok', roteiro: roteiro('antigo') })));
  servidor.consultar.mockReturnValue(producao ?? Promise.resolve({ ...NO_TRELLO, texto, listaDeArtes: [], redator: '' }));
  await act(async () => raiz.render(createElement(Comparar, { id: 'novo', voltar, revisar, avisar })));
}
const botoes = () => [...caixa.querySelectorAll<HTMLButtonElement>('.comparar-decisao button')];
const botao = (nome: string) => botoes().find((b) => b.textContent === nome)!;
/** Um botão da tela toda (o "Tentar de novo" fica fora da decisão). */
const botao2 = (nome: string) => [...caixa.querySelectorAll('button')].find((b) => b.textContent === nome)!;
/** Dois cliques, um depois do outro: o segundo encontra o botão apagado. */
const clicarDuasVezes = async (nome: string) => {
  const b = botao2(nome);
  await act(async () => {
    b.click();
  });
  await act(async () => {
    b.click();
  });
};

describe('os botões da decisão', () => {
  it('na versão nova da fila, dois contornados e nenhum principal', () => {
    expect(botoesDaDecisao({ daFila: true, mesmo: false }).map((o) => [o.nome, !!o.principal])).toEqual([['Manter as duas e revisar', false], ['Substituir a anterior e revisar', false]]);
  });
  it('com o card que já existe, o principal vai por último: atualizar, ou ignorar quando são iguais', () => {
    const nomes = (mesmo: boolean) => botoesDaDecisao({ daFila: false, mesmo }).map((o) => `${o.nome}${o.principal ? ' *' : ''}`);
    expect(nomes(false)).toEqual(['Ignorar e voltar', 'Novo card e revisar', 'Atualizar o card e revisar *']);
    expect(nomes(true)).toEqual(['Novo card e revisar', 'Atualizar o card e revisar', 'Ignorar e voltar *']);
  });

  it('Manter as duas e revisar: guarda uma vez e segue para a revisão', async () => {
    await abrir({ daFila: true });
    await clicarDuasVezes('Manter as duas e revisar');
    expect(servidor.manter).toHaveBeenCalledTimes(1);
    expect(revisar).toHaveBeenCalledTimes(1);
    expect(servidor.substituir).not.toHaveBeenCalled();
  });
  it('Substituir a anterior e revisar: pergunta pela liberação antes, e o Cancelar não muda nada', async () => {
    await abrir({ daFila: true });
    await act(async () => botao('Substituir a anterior e revisar').click());
    expect(caixa.querySelector('.pergunta-liberacao')).toBeTruthy();
    expect(servidor.substituir).not.toHaveBeenCalled();
    await act(async () => botao2('Cancelar').click());
    expect(servidor.substituir).not.toHaveBeenCalled();
    await act(async () => botao('Substituir a anterior e revisar').click());
    await clicarDuasVezes('Sim');
    expect(servidor.substituir.mock.calls).toEqual([['novo', true]]);
    expect(revisar).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['Atualizar o card e revisar', { v2De: { card: 'cardficticio', url: NO_TRELLO.url, registro: 'r' } }],
    ['Novo card e revisar', { outroRoteiro: true }],
  ])('%s: salva uma vez e segue para a revisão', async (nome, meta) => {
    await abrir({ daFila: false });
    await clicarDuasVezes(nome);
    expect(servidor.salvar).toHaveBeenCalledTimes(1);
    expect(servidor.salvar.mock.calls[0][0].meta).toMatchObject(meta);
    expect(servidor.ligar).not.toHaveBeenCalled();
    expect(revisar).toHaveBeenCalledTimes(1);
  });
  it('Ignorar e voltar: liga ao card que já existe uma vez e volta para a fila', async () => {
    await abrir({ daFila: false });
    await clicarDuasVezes('Ignorar e voltar');
    expect(servidor.ligar.mock.calls).toEqual([['novo', 'cardficticio']]);
    expect(voltar).toHaveBeenCalledTimes(1);
    expect(revisar).not.toHaveBeenCalled();
  });
});

describe('nada se substitui sem resposta', () => {
  const sim = () => botao2('Sim');
  const clique = (b: HTMLElement, detail: number) => act(async () => void b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail })));

  it('a pergunta abre embaixo dos botões, que ficam no lugar e apagados, com o foco fora das respostas', async () => {
    await abrir({ daFila: true });
    await act(async () => botao('Substituir a anterior e revisar').click());
    expect(botoes().slice(0, 2).map((b) => [b.textContent, b.disabled])).toEqual([['Manter as duas e revisar', true], ['Substituir a anterior e revisar', true]]);
    expect(document.activeElement?.getAttribute('role')).toBe('group');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Essa chamada já foi liberada para exibição?');
  });
  it('o segundo clique de um clique duplo não responde, nem o Enter repetido', async () => {
    await abrir({ daFila: true });
    await act(async () => botao('Substituir a anterior e revisar').click());
    await clique(sim(), 2);
    expect(servidor.substituir).not.toHaveBeenCalled();
    const repetido = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });
    act(() => void sim().dispatchEvent(repetido));
    expect(repetido.defaultPrevented).toBe(true);
    await clique(sim(), 1);
    expect(servidor.substituir.mock.calls).toEqual([['novo', true]]);
  });

  const semAnterior = async (leitura: object) => {
    await abrir({ daFila: true, anterior: leitura });
    return botao('Substituir a anterior e revisar');
  };
  it('a anterior que não existe mais: o botão fica apagado, com o motivo na dica', async () => {
    for (const estado of ['nao-existe', 'apagado']) {
      const b = await semAnterior({ estado });
      expect([b.disabled, b.title]).toEqual([true, 'A versão anterior já saiu da fila']);
      expect(caixa.textContent).not.toContain('Tentar de novo');
    }
  });
  it('a leitura que falhou: o botão fica apagado, e o Tentar de novo lê de novo', async () => {
    for (const leitura of [{ estado: 'erro', mensagem: 'x' }, { estado: 'sem-permissao' }]) {
      act(() => raiz.unmount());
      raiz = createRoot(caixa);
      const b = await semAnterior(leitura);
      expect(b.disabled).toBe(true);
      expect(caixa.textContent).toContain('Não consegui ler a versão anterior.');
      servidor.ler.mockImplementation((id: string) => Promise.resolve({ estado: 'ok', roteiro: id === 'novo' ? roteiro('novo', { substitui: 'antigo' }) : roteiro('antigo') }));
      await act(async () => botao2('Tentar de novo').click());
      expect(botao('Substituir a anterior e revisar').disabled).toBe(false);
    }
  });
});

describe('enquanto o card não chegou', () => {
  const COMUM = ['Ignorar e voltar', 'Novo card e revisar', 'Atualizar o card e revisar'];
  const nomes = () => botoes().map((b) => [b.textContent, b.disabled]);
  const leituraLenta = async () => {
    let chegou!: (p: unknown) => void;
    await abrir({ daFila: false, producao: new Promise((r) => (chegou = r)) });
    return chegou;
  };
  it('os botões mostram o nome, apagados, na ordem comum', async () => {
    const chegou = await leituraLenta();
    expect(nomes()).toEqual(COMUM.map((n) => [n, true]));
    await act(async () => chegou(null));
    expect(nomes()).toEqual(COMUM.map((n) => [n, false]));
  });
  it('passados 3 s, valem na ordem comum e não trocam de lugar quando o texto igual chega depois', async () => {
    vi.useFakeTimers();
    try {
      const chegou = await leituraLenta();
      await act(async () => void vi.advanceTimersByTime(2999));
      expect(botoes().every((b) => b.disabled)).toBe(true);
      await act(async () => void vi.advanceTimersByTime(1));
      expect(nomes()).toEqual(COMUM.map((n) => [n, false]));
      const texto = exportar(roteiro('novo')).texto.completo;
      await act(async () => chegou({ ...NO_TRELLO, texto, listaDeArtes: [], redator: '' }));
      expect(nomes()).toEqual(COMUM.map((n) => [n, false]));
      expect(botoes()[2].classList.contains('primario')).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('o véu do Comparar (B-S3)', () => {
  const css = readFileSync(join(__dirname, '..', 'src', 'estilos.css'), 'utf8');
  const regras = (seletor: string) => [...css.matchAll(new RegExp(`(?:^|\\n)\\s*${seletor.replace(/[.[\]]/g, '\\$&')}\\s*\\{([^}]*)\\}`, 'g'))].map((m) => m[1]).join(';');
  it('é o fundo do tema, sem transparência', () => {
    expect(regras('.comparar.lightbox')).toMatch(/background:\s*var\(--mesa-fundo, var\(--mesa\)\)/);
    expect(regras('.comparar.lightbox')).not.toMatch(/transparent/);
  });
  it('a fila de trás não leva desfoque', () => {
    expect(css).not.toMatch(/\.pagina\[inert\][^{]*\{[^}]*blur/);
  });
});
