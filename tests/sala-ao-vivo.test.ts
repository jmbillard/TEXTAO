/* A sala ao vivo (`useSalaAoVivo`): a mesma regra de preencher e liberar no editor de revisão e na folha de escrita.
   A sala vazia (sem texto e sem metadados) é preenchida só pela aba da vez (`semear`); as outras esperam o texto chegar
   e perguntam de novo ao servidor. Preencher e liberar não são edições (o `onUpdate` não é avisado). A sala aqui é um
   Y.Doc de verdade com um provedor de mentira; o editor é de mentira (só o que o hook chama). */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import type { Editor } from '@tiptap/react';
import { EditorState } from '@tiptap/pm/state';
import { Schema } from '@tiptap/pm/model';
import type { Nascimento, Sala } from '../src/dados/colaboracao';
import { metaVazia, type Meta, type Roteiro } from '../src/modelo/tipos';

const servidor = vi.hoisted(() => ({ roteiro: undefined as unknown, ler: 0 }));
vi.mock('../src/dados/armazenamento', () => ({
  armazenamento: {
    ler: async () => {
      servidor.ler++;
      return servidor.roteiro ? { estado: 'ok', roteiro: servidor.roteiro } : { estado: 'erro' };
    },
  },
  roteiroDa: (l: { estado: string; roteiro?: unknown }) => (l.estado === 'ok' ? l.roteiro : undefined),
}));

import { fecharSala, useSalaAoVivo } from '../src/ui/salaAoVivo';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Uma sala com o Y.Doc de verdade e um provedor que só guarda os ouvintes (o teste dispara o "sync"). */
function salaDeMentira() {
  const doc = new Y.Doc();
  const ouvintes = new Map<string, Set<(...a: unknown[]) => void>>();
  const provedor = {
    on: (ev: string, f: (...a: unknown[]) => void) => void (ouvintes.get(ev) ?? ouvintes.set(ev, new Set()).get(ev)!).add(f),
    off: (ev: string, f: (...a: unknown[]) => void) => void ouvintes.get(ev)?.delete(f),
    connect: vi.fn(),
    destroy: vi.fn(),
    awareness: { on: () => {}, off: () => {}, setLocalStateField: () => {}, getStates: () => new Map() },
  };
  const sala = { doc, provedor, meta: doc.getMap('meta'), comentarios: doc.getMap('comentarios'), aoGravar: () => () => {}, pendente: () => false } as unknown as Sala;
  const avisar = (ev: string, ...a: unknown[]) => ouvintes.get(ev)?.forEach((f) => f(...a));
  const sincronizar = () => avisar('sync', true);
  return { sala, sincronizar, avisar };
}
/** Põe um parágrafo no texto da sala, como se outra aba já o tivesse preenchido. */
const comTexto = (sala: Sala) => sala.doc.getXmlFragment('doc').insert(0, [new Y.XmlElement('paragraph')]);

const conexao = () => new EventTarget() as unknown as WebSocket;
const fechou = (c: WebSocket, wasClean: boolean) => c.dispatchEvent(Object.assign(new Event('close'), { wasClean }));

function editorDeMentira() {
  return { commands: { setContent: vi.fn(), focus: vi.fn() }, setEditable: vi.fn(), state: {} };
}

const roteiro = (extra: Partial<Roteiro> = {}): Roteiro => ({
  id: 'r1',
  meta: { ...metaVazia(), titulo: 'O título' },
  doc: { type: 'doc', content: [{ type: 'paragraph' }] },
  revisao: 1,
  criadoEm: '',
  atualizadoEm: '',
  ...extra,
});

type Props = Parameters<typeof useSalaAoVivo>[2] & { sala: Sala | null; editor: ReturnType<typeof editorDeMentira> | null };
let visto: ReturnType<typeof useSalaAoVivo>;
function Sonda({ sala, editor, ...opcoes }: Props) {
  visto = useSalaAoVivo(sala, editor as unknown as Editor | null, opcoes);
  return null;
}

let caixa: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  vi.useFakeTimers();
  servidor.roteiro = undefined;
  servidor.ler = 0;
  caixa = document.createElement('div');
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  vi.useRealTimers();
});
const montar = (p: Props) => act(() => raiz.render(createElement(Sonda, p)));
const esperar = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('a sala ao vivo', () => {
  it('sem sala, já está sincronizada e liberada, e não mexe no editor', () => {
    const editor = editorDeMentira();
    montar({ sala: null, editor, inicial: roteiro(), escreve: true, aoMudarMeta: () => {} });
    expect(visto).toMatchObject({ sincronizado: true, liberado: true });
    expect(editor.setEditable).not.toHaveBeenCalled();
  });

  it('com texto na sala, libera sem preencher, e mudar o modo não avisa o onUpdate', () => {
    const { sala, sincronizar } = salaDeMentira();
    comTexto(sala);
    const editor = editorDeMentira();
    montar({ sala, editor, inicial: roteiro({ semear: true }), escreve: true, aoMudarMeta: () => {} });
    expect(visto).toMatchObject({ sincronizado: false, liberado: false });
    act(sincronizar);
    expect(visto).toMatchObject({ sincronizado: true, liberado: true });
    expect(editor.commands.setContent).not.toHaveBeenCalled();
    expect(editor.setEditable).toHaveBeenCalledWith(true, false);
    expect(editor.commands.focus).not.toHaveBeenCalled();
  });

  it('só com os metadados a sala não está vazia: libera sem preencher de novo, e manda os metadados para a tela', () => {
    const { sala, sincronizar } = salaDeMentira();
    sala.meta.set('titulo', 'Já na sala');
    const editor = editorDeMentira();
    const aoMudarMeta = vi.fn();
    montar({ sala, editor, inicial: roteiro({ semear: true }), escreve: true, aoMudarMeta });
    act(sincronizar);
    expect(editor.commands.setContent).not.toHaveBeenCalled();
    expect(aoMudarMeta).toHaveBeenCalledWith({ titulo: 'Já na sala' });
    expect(visto.liberado).toBe(true);
  });

  it('vazia e com a vez desta aba: preenche o texto e os metadados (sem os indefinidos) e foca no fim, se pedido', () => {
    const { sala, sincronizar } = salaDeMentira();
    const editor = editorDeMentira();
    const inicial = roteiro({ semear: true, meta: { ...metaVazia(), titulo: 'O título', editor: undefined } as unknown as Meta });
    montar({ sala, editor, inicial, escreve: true, focarAoLiberar: true, aoMudarMeta: () => {} });
    act(sincronizar);
    expect(editor.commands.setContent).toHaveBeenCalledWith(inicial.doc, false);
    expect(sala.meta.get('titulo')).toBe('O título');
    expect(sala.meta.has('editor')).toBe(false);
    expect(editor.commands.focus).toHaveBeenCalledWith('end');
    expect(visto.liberado).toBe(true);
  });

  it('a do Novo roteiro abre liberada, com o cursor já no texto, sem conectar; a gravação conta como o servidor respondeu', () => {
    const { sala } = salaDeMentira();
    comTexto(sala);
    let criacao: ReturnType<Nascimento['ler']> = 'criando';
    let avisar = () => {};
    const aoEntregar = vi.fn();
    // na retomada, o texto é da página de antes: nada daqui está pendente, e o servidor ainda não o tem
    let gravou = false;
    Object.assign(sala, { pendente: () => false, nascimento: { ler: () => criacao, ouvir: (f: () => void) => ((avisar = f), () => {}), gravouTudo: () => gravou, cursor: 'end', aoEntregar } satisfies Nascimento });
    const focar = vi.fn();
    const estado = EditorState.create({ schema: new Schema({ nodes: { doc: { content: 'paragraph+' }, paragraph: { content: 'text*' }, text: {} } }) });
    const editor = { ...editorDeMentira(), state: estado, view: { dispatch: vi.fn(), focus: focar } };
    montar({ sala, editor, inicial: roteiro(), escreve: true, focarAoLiberar: true, aoMudarMeta: () => {} });
    expect(visto).toMatchObject({ sincronizado: true, liberado: true, gravacao: 'salvando' });
    expect(focar).toHaveBeenCalledOnce();
    expect(sala.provedor.connect).not.toHaveBeenCalled();
    for (const [estadoDaCriacao, gravacao] of [['sem-conexao', 'sem-conexao'], ['recusado', 'recusada']] as const) {
      criacao = estadoDaCriacao;
      act(() => avisar());
      expect(visto.gravacao).toBe(gravacao);
    }
    gravou = true;
    act(() => avisar());
    expect(visto.gravacao).toBe('salvo');
    // a tela sai antes da primeira gravação: quem fecha a sala é o nascimento
    act(() => raiz.render(null));
    act(() => void vi.advanceTimersByTime(0));
    expect(aoEntregar).toHaveBeenLastCalledWith(expect.any(Function));
    expect(sala.provedor.destroy).not.toHaveBeenCalled();
  });

  it('a do Novo roteiro que nasceu e não conecta deixa de dizer "salvando" na primeira falha, ou quando ela demora', () => {
    const nascida = () => {
      const { sala, avisar } = salaDeMentira();
      comTexto(sala);
      Object.assign(sala, { pendente: () => true, nascimento: { ler: () => 'nasceu', ouvir: () => () => {}, gravouTudo: () => false, cursor: 'end', aoEntregar: vi.fn() } satisfies Nascimento });
      montar({ sala, editor: null, inicial: roteiro(), escreve: true, aoMudarMeta: () => {} });
      return avisar;
    };
    const avisar = nascida();
    expect(visto.gravacao).toBe('salvando');
    act(() => avisar('connection-close', null));
    expect(visto.gravacao).toBe('sem-conexao');
    // a segunda tentativa já não é a criação
    act(() => avisar('status', { status: 'connecting' }));
    expect(visto.gravacao).toBe('sem-conexao');
    act(() => avisar('status', { status: 'connected' }));
    expect(visto.gravacao).toBe('salvando');

    nascida();
    expect(visto.gravacao).toBe('salvando');
    act(() => void vi.advanceTimersByTime(10_000));
    expect(visto.gravacao).toBe('sem-conexao');
  });

  it('o editável é o da tela na hora de liberar (o celular trava a revisão), e sem editável não foca', () => {
    const { sala, sincronizar } = salaDeMentira();
    comTexto(sala);
    const editor = editorDeMentira();
    const props = { sala, editor, inicial: roteiro(), escreve: true, focarAoLiberar: true, aoMudarMeta: () => {} };
    montar({ ...props, editavel: true });
    montar({ ...props, editavel: false });
    act(sincronizar);
    expect(editor.setEditable).toHaveBeenCalledWith(false, false);
    expect(editor.commands.focus).not.toHaveBeenCalled();
  });

  it('vazia e a vez é de outra aba: espera, pergunta ao servidor e tenta de novo; libera quando o texto chega', async () => {
    const { sala, sincronizar } = salaDeMentira();
    const editor = editorDeMentira();
    montar({ sala, editor, inicial: roteiro(), escreve: false, aoMudarMeta: () => {} });
    act(sincronizar);
    expect(visto.liberado).toBe(false);
    // quem só lê espera mais para perguntar
    await esperar(1900);
    expect(servidor.ler).toBe(0);
    await esperar(100);
    expect(servidor.ler).toBe(1);
    await esperar(2000);
    expect(servidor.ler).toBe(2);
    expect(visto.liberado).toBe(false);
    act(() => comTexto(sala));
    await esperar(2000);
    expect(visto.liberado).toBe(true);
    expect(editor.commands.setContent).not.toHaveBeenCalled();
    expect(editor.setEditable).toHaveBeenCalledWith(false, false);
  });

  it('se a aba da vez desistiu, o servidor passa a vez: quem escreve pergunta logo e preenche', async () => {
    const { sala, sincronizar } = salaDeMentira();
    const editor = editorDeMentira();
    servidor.roteiro = roteiro({ semear: true });
    montar({ sala, editor, inicial: roteiro(), escreve: true, aoMudarMeta: () => {} });
    act(sincronizar);
    await esperar(600);
    expect(servidor.ler).toBe(1);
    expect(editor.commands.setContent).toHaveBeenCalledTimes(1);
    expect(visto.liberado).toBe(true);
  });

  it('ao sair no meio da espera, para de perguntar (a nova tentativa não fica para trás)', async () => {
    const { sala, sincronizar } = salaDeMentira();
    const editor = editorDeMentira();
    montar({ sala, editor, inicial: roteiro(), escreve: true, aoMudarMeta: () => {} });
    act(sincronizar);
    await esperar(600);
    expect(servidor.ler).toBe(1);
    act(() => raiz.unmount());
    raiz = createRoot(caixa);
    await esperar(10000);
    expect(servidor.ler).toBe(1);
    expect(sala.provedor.destroy).toHaveBeenCalled();
    expect(sala.doc.isDestroyed).toBe(true);
  });

  it('com texto por entregar, só destrói depois que a conexão fecha limpa; a que cai conecta de novo e entrega', () => {
    const { sala, sincronizar } = salaDeMentira();
    const provedor = Object.assign(sala.provedor, { ws: conexao(), synced: true, disconnect: vi.fn() });
    const semPresenca = vi.fn();
    provedor.awareness.destroy = semPresenca;
    sala.pendente = () => true;

    fecharSala(sala, 'ana@empresa.com');
    expect(provedor.disconnect).toHaveBeenCalledTimes(1);
    expect(sala.doc.isDestroyed).toBe(false);
    // a rede estava fora: a conexão não fecha limpa
    fechou(provedor.ws!, false);
    expect(sala.doc.isDestroyed).toBe(false);
    expect(semPresenca).toHaveBeenCalledTimes(1);
    expect(provedor.connect).toHaveBeenCalledTimes(1);
    // reconectou numa rede muda: não espera o navegador desistir de fechar
    provedor.ws = conexao();
    sincronizar();
    vi.advanceTimersByTime(3000);
    expect(provedor.connect).toHaveBeenCalledTimes(2);
    expect(sala.doc.isDestroyed).toBe(false);
    // a rede voltou
    provedor.ws = conexao();
    sincronizar();
    expect(sala.doc.isDestroyed).toBe(false);
    fechou(provedor.ws, true);
    expect(provedor.destroy).toHaveBeenCalledTimes(1);
    expect(sala.doc.isDestroyed).toBe(true);
    // e não sobra relógio nenhum tentando de novo
    vi.advanceTimersByTime(2 * 60 * 60_000);
    expect(provedor.connect).toHaveBeenCalledTimes(2);
  });

  it('reconectada, mas ainda sem sincronizar: o que se escreveu sem rede não foi, e a sala não se dá por entregue', () => {
    const { sala, sincronizar } = salaDeMentira();
    const primeira = conexao();
    const provedor = Object.assign(sala.provedor, { ws: primeira, synced: false, disconnect: vi.fn() });
    provedor.awareness.destroy = vi.fn();
    sala.pendente = () => true;
    fecharSala(sala, 'ana@empresa.com');
    // a conexão que estava abrindo fecha limpa, mas o texto não foi por ela
    fechou(primeira, true);
    expect(sala.doc.isDestroyed).toBe(false);
    Object.assign(provedor, { synced: true, ws: conexao() });
    sincronizar();
    fechou(provedor.ws!, true);
    expect(sala.doc.isDestroyed).toBe(true);
  });
});
