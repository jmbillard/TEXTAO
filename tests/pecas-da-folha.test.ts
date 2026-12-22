import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { AtalhosDoRodape, atalhosDoRodape } from '../src/ui/folha/AtalhosDoRodape';
import { ExpandirAFolha } from '../src/ui/folha/ExpandirAFolha';
import { TeclasDaFolha } from '../src/ui/folha/TeclasDaFolha';
import { DockDoEditor } from '../src/ui/folha/DockDoEditor';
import { folhaParada } from '../src/ui/folha/folhaParada';
import type { FolhaAberta } from '../src/ui/folha/folhaAberta';
import { moverOTrecho } from '../src/editor/moverOTrecho';
import { editorDeMentira, naFolha } from './folhaDeTeste';

/* As peças pequenas da folha de escrita (#612): os atalhos do rodapé de cada workspace, o expandir do modo Folha (e o
   Esc que sai dele), as teclas que movem o trecho e a Dock do editor (o workspace e as listas, e a gaveta que fecha). */

vi.mock('../src/editor/moverOTrecho', () => ({ moverOTrecho: vi.fn() }));
globalThis.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof matchMedia;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;
afterEach(() => {
  act(() => raiz?.unmount());
  raiz = null;
  document.body.innerHTML = '';
  localStorage.clear();
  vi.clearAllMocks();
});

const texto = () => document.body.appendChild(Object.assign(document.createElement('div'), { tabIndex: 0 }));
const montar = (folha: Partial<FolhaAberta>, peca: Parameters<typeof createElement>[0]) => {
  const editor = folha.editor ?? editorDeMentira(texto());
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
  act(() => raiz!.render(naFolha({ ...folha, editor }, createElement(peca))));
  return editor;
};
const esc = (alvo: EventTarget = document.body) => act(() => void alvo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
const botao = (rotulo: string) => document.querySelector<HTMLButtonElement>(`button[aria-label="${rotulo}"]`);
const nomes = (...a: Parameters<typeof atalhosDoRodape>) => atalhosDoRodape(...a).map((l) => l[1]);

describe('os atalhos do rodapé', () => {
  it('cada workspace tem os seus; o dividir só nas Colunas', () => {
    expect(nomes('escrita', { colunas: false, soLe: false, enviar: null })).toEqual(['comandos', 'confirma o tipo', 'marcar arte', 'comentar']);
    expect(nomes('escrita', { colunas: true, soLe: false, enviar: null })).toContain('dividir colunas');
    expect(nomes('revisao', { colunas: false, soLe: false, enviar: null })).toEqual(['buscar', 'substituir', 'comentar', 'só a folha']);
  });
  it('o Ctrl+Enter diz o que faz agora, só na Escrita', () => {
    expect(nomes('escrita', { colunas: false, soLe: false, enviar: 'mandar' }).at(-1)).toBe('mandar');
    expect(nomes('escrita', { colunas: false, soLe: false, enviar: 'enviar' }).at(-1)).toBe('enviar');
    expect(nomes('revisao', { colunas: false, soLe: false, enviar: 'enviar' })).not.toContain('enviar');
  });
  it('quem só lê vê só o que não mexe no texto', () => {
    expect(nomes('escrita', { colunas: true, soLe: true, enviar: 'mandar' })).toEqual(['comentar']);
    expect(nomes('revisao', { colunas: false, soLe: true, enviar: null })).toEqual(['buscar', 'comentar', 'só a folha']);
  });
  it('a peça lê o workspace e a visão da folha', () => {
    montar({ workspace: 'decupagem', visao: 'colunas' }, AtalhosDoRodape);
    expect([...document.querySelectorAll('.atalho-do-rodape')].map((e) => e.textContent?.split(' ').slice(1).join(' '))).toEqual(['timecode e arquivo', 'dividir colunas', 'buscar']);
  });
});

describe('o expandir da folha', () => {
  it('o mesmo botão expande e recolhe, com o estado no aria-pressed', () => {
    const alternarFolha = vi.fn();
    montar({ alternarFolha }, ExpandirAFolha);
    expect(botao('Ver só a folha (modo Folha)')!.getAttribute('aria-pressed')).toBe('false');
    act(() => botao('Ver só a folha (modo Folha)')!.click());
    expect(alternarFolha).toHaveBeenCalledTimes(1);
    esc();
    expect(alternarFolha).toHaveBeenCalledTimes(1);
  });
  it('no modo Folha, o Esc sai dele', () => {
    const alternarFolha = vi.fn();
    montar({ naFolha: true, alternarFolha }, ExpandirAFolha);
    expect(botao('Sair do modo Folha')!.getAttribute('aria-pressed')).toBe('true');
    esc();
    expect(alternarFolha).toHaveBeenCalledTimes(1);
  });
  it('o Esc fecha antes a busca, a barra da seleção ou o pino, e não sai de um campo', () => {
    const alternarFolha = vi.fn();
    const parada = folhaParada(editorDeMentira(texto()));
    for (const antes of [{ busca: { ...parada.busca, aberta: true } }, { barra: { aVista: true, mostrou: () => {} } }, { pino: { ...parada.pino, ligado: true } }]) {
      montar({ naFolha: true, alternarFolha, ...antes }, ExpandirAFolha);
      esc();
      act(() => raiz?.unmount());
    }
    montar({ naFolha: true, alternarFolha }, ExpandirAFolha);
    const campo = document.body.appendChild(document.createElement('input'));
    campo.focus();
    esc(campo);
    expect(alternarFolha).not.toHaveBeenCalled();
  });
});

describe('as teclas da folha', () => {
  const alt = (key: string, extra: KeyboardEventInit = {}) => act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, altKey: true, shiftKey: true, bubbles: true, cancelable: true, ...extra })));
  it('Alt+Shift+↑ e ↓ movem o trecho do cursor, com o foco no texto', () => {
    const editor = montar({ editor: editorDeMentira(texto(), { isEditable: true }) }, TeclasDaFolha);
    editor.view.dom.focus();
    alt('ArrowUp');
    alt('ArrowDown');
    expect(vi.mocked(moverOTrecho).mock.calls.map((c) => c[1])).toEqual([-1, 1]);
  });
  it('fora do texto, no texto que só se lê ou com o Ctrl junto, nada', () => {
    const editor = montar({ editor: editorDeMentira(texto(), { isEditable: false }) }, TeclasDaFolha);
    editor.view.dom.focus();
    alt('ArrowUp');
    act(() => raiz?.unmount());
    montar({ editor: editorDeMentira(texto(), { isEditable: true }) }, TeclasDaFolha);
    texto().focus();
    alt('ArrowUp');
    expect(moverOTrecho).not.toHaveBeenCalled();
  });
});

describe('a Dock do editor', () => {
  const listas = (resto: Partial<FolhaAberta['listas']> = {}) => ({ ...folhaParada(editorDeMentira(texto())).listas, presentes: ['claquete', 'arquivos', 'artes'] as const, ...resto }) as FolhaAberta['listas'];
  it('o workspace escolhe pela folha; cada lista diz o que o clique faz', () => {
    const escolherWorkspace = vi.fn();
    const alternar = vi.fn();
    montar({ escolherWorkspace, listas: listas({ escondidas: new Set(['arquivos']), alternar }) }, DockDoEditor);
    act(() => botao('Revisão')!.click());
    expect(escolherWorkspace).toHaveBeenCalledWith('revisao');
    // #628: o nome é o da lista; o title diz o que o clique faz; aria-pressed é à vista e aria-expanded, aberta
    const lista = (nome: string) => [...document.querySelectorAll<HTMLButtonElement>('[aria-label="As listas ao lado da folha"] button')].find((b) => b.textContent === nome);
    const estado = (nome: string) => [lista(nome)!.title, lista(nome)!.getAttribute('aria-pressed'), lista(nome)!.getAttribute('aria-expanded')];
    expect(estado('Claquete')).toEqual(['Esconder a lista Claquete', 'true', 'true']);
    expect(estado('Arquivos')).toEqual(['Mostrar a lista Arquivos', 'false', 'false']);
    act(() => lista('Arquivos')!.click());
    expect(alternar).toHaveBeenCalledWith('arquivos');
    expect(lista('Tempo')).toBeUndefined();
  });
  it('a gaveta aberta fecha com o Esc e com o clique fora; fechada, não ouve', () => {
    const esconderTodas = vi.fn();
    montar({ listas: listas({ gaveta: true, esconderTodas }) }, DockDoEditor);
    esc();
    act(() => void document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    expect(esconderTodas).toHaveBeenCalledTimes(2);
    act(() => raiz?.unmount());
    montar({ listas: listas({ gaveta: true, escondidas: new Set(['claquete', 'arquivos', 'artes']), esconderTodas }) }, DockDoEditor);
    esc();
    expect(esconderTodas).toHaveBeenCalledTimes(2);
  });
  it('no modo Folha, com a Dock aberta, as listas e o Mostrar saem', () => {
    montar({ naFolha: true, listas: listas() }, DockDoEditor);
    expect(botao('Esconder a lista Claquete')).toBeNull();
    expect(botao('Esconder o minimapa')).toBeNull();
    expect(botao('Revisão')).not.toBeNull();
  });
});
