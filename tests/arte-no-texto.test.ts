// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { reescreverArtes } from '../src/modelo/arteNoTexto';
// @ts-expect-error módulo JS sem tipos
import { reescreverArtesNaSala } from '../servidor/arte-na-sala.mjs';
// @ts-expect-error módulo JS sem tipos
import { docDaSala } from '../servidor/doc-da-sala.mjs';

/* A mudança de arte vinda do Trello ou do card reescreve a marca no texto do roteiro (#340): o trecho sublinhado da arte
   ganha o nome novo, com a mesma marca (o id, o tipo), no JSON do roteiro (a sala fechada) e na sala ao vivo (o
   documento do y-prosemirror), sem mexer no resto do texto. */

type No = { type: string; text?: string; content?: No[]; marks?: { type: string; attrs?: Record<string, unknown> }[] };
const arte = (id: string, subtipo = '') => ({ type: 'arte', attrs: { id, subtipo, sugerido: false } });
const P = (...partes: (string | [string, string] | No)[]): No => ({
  type: 'paragraph',
  content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : Array.isArray(x) ? { type: 'text', text: x[0], marks: [arte(x[1])] } : x)),
});

describe('reescreverArtes (o JSON do roteiro)', () => {
  it('troca o texto da arte pelo nome novo, com a mesma marca, e deixa o resto', () => {
    const doc = { type: 'doc', content: [P('LOC: HOJE TEM ', ['AO VIVO HOJE XYZ', 'a1'], ' E MAIS'), P(['PAREDAO', 'a2'])] };
    const r = reescreverArtes(doc, [{ antes: 'AO VIVO HOJE XYZ', depois: 'AO VIVO HOJE XYZ (TV)' }]);
    expect(r.reescritas).toEqual([{ antes: 'AO VIVO HOJE XYZ', depois: 'AO VIVO HOJE XYZ (TV)' }]);
    expect(r.doc.content[0]).toEqual(P('LOC: HOJE TEM ', ['AO VIVO HOJE XYZ (TV)', 'a1'], ' E MAIS'));
    expect(r.doc.content[1]).toEqual(P(['PAREDAO', 'a2']));
    // o original não muda
    expect(doc.content[0]).toEqual(P('LOC: HOJE TEM ', ['AO VIVO HOJE XYZ', 'a1'], ' E MAIS'));
  });

  it('acha a arte sem caixa, acento e pontuação, em todas as vezes que ela aparece (também nas colunas), com o espaço da ponta', () => {
    const linha: No = { type: 'linha', content: [{ type: 'celula', content: [P(['Ao vivo! ', 'a3'])] }, { type: 'celula', content: [P('texto')] }] };
    const doc = { type: 'doc', content: [P(['AO VIVO', 'a1']), linha] };
    const r = reescreverArtes(doc, [{ antes: 'AO VIVO', depois: 'AGORA AO VIVO' }]);
    expect(r.doc.content[0]).toEqual(P(['AGORA AO VIVO', 'a1']));
    expect(r.doc.content[1].content![0].content![0]).toEqual(P(['AGORA AO VIVO ', 'a3']));
  });

  it('a arte partida em vários pedaços (outra marca no meio) vira um pedaço só, com as marcas do primeiro', () => {
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'AO VIVO ', marks: [arte('a1')] }, { type: 'text', text: 'HOJE', marks: [arte('a1'), { type: 'etiqueta', attrs: { id: 'e1', tipo: 'gc' } }] }] }] };
    const r = reescreverArtes(doc, [{ antes: 'AO VIVO HOJE', depois: 'AO VIVO AGORA' }]);
    expect(r.doc.content[0]).toEqual({ type: 'paragraph', content: [{ type: 'text', text: 'AO VIVO AGORA', marks: [arte('a1')] }] });
  });

  it('a arte de vários tipos ("X (GC)" no card): o tipo do fim não entra no texto', () => {
    const doc = { type: 'doc', content: [P({ type: 'text', text: 'PAREDAO', marks: [arte('a1', 'gc,lettering')] })] };
    const r = reescreverArtes(doc, [{ antes: 'PAREDAO (GC)', depois: 'PAREDAO HOJE (GC)' }]);
    expect(r.doc.content[0].content![0].text).toBe('PAREDAO HOJE');
    expect(r.reescritas).toEqual([{ antes: 'PAREDAO (GC)', depois: 'PAREDAO HOJE (GC)' }]);
  });

  it('o que não está no texto não muda nada', () => {
    const doc = { type: 'doc', content: [P('AO VIVO HOJE'), P(['PAREDAO', 'a2'])] };
    const r = reescreverArtes(doc, [{ antes: 'AO VIVO HOJE', depois: 'OUTRA' }]);
    expect(r.reescritas).toEqual([]);
    expect(r.doc).toEqual(doc);
  });
});

/** A sala com o documento do roteiro, do jeito do y-prosemirror (o parágrafo, o texto com as marcas como atributos). */
function salaCom(paragrafos: [string, Record<string, unknown> | null][][]) {
  const doc = new Y.Doc();
  const frag = doc.getXmlFragment('doc');
  doc.transact(() => {
    for (const partes of paragrafos) {
      const p = new Y.XmlElement('paragraph');
      const t = new Y.XmlText();
      p.insert(0, [t]);
      frag.push([p]);
      let i = 0;
      for (const [texto, marcas] of partes) {
        t.insert(i, texto, marcas ?? {});
        i += texto.length;
      }
    }
  });
  return doc;
}

describe('reescreverArtesNaSala (a sala ao vivo)', () => {
  it('troca o texto da arte na sala, com a mesma marca, e quem está nela recebe a mudança', () => {
    const doc = salaCom([[['LOC: HOJE TEM ', null], ['AO VIVO HOJE XYZ', { arte: { id: 'a1', subtipo: '', sugerido: false } }], [' E MAIS', null]], [['PAREDAO', { arte: { id: 'a2', subtipo: '', sugerido: false } }]]]);
    // quem está na sala: uma cópia que recebe as atualizações
    const outro = new Y.Doc();
    Y.applyUpdate(outro, Y.encodeStateAsUpdate(doc));
    doc.on('update', (u: Uint8Array) => Y.applyUpdate(outro, u));
    const r = reescreverArtesNaSala(doc, [{ antes: 'AO VIVO HOJE XYZ', depois: 'AO VIVO HOJE XYZ (TV)' }]);
    expect(r).toEqual([{ antes: 'AO VIVO HOJE XYZ', depois: 'AO VIVO HOJE XYZ (TV)' }]);
    const esperado = { type: 'doc', content: [P('LOC: HOJE TEM ', ['AO VIVO HOJE XYZ (TV)', 'a1'], ' E MAIS'), P(['PAREDAO', 'a2'])] };
    expect(docDaSala(doc)).toEqual(esperado);
    expect(docDaSala(outro)).toEqual(esperado);
  });

  it('a mudança entra junto com a edição de quem está digitando (nada se perde)', () => {
    const doc = salaCom([[['LOC: ', null], ['AO VIVO', { arte: { id: 'a1' } }]]]);
    const editando = new Y.Doc();
    Y.applyUpdate(editando, Y.encodeStateAsUpdate(doc));
    // quem está na revisão digita no começo, ao mesmo tempo
    const t = (editando.getXmlFragment('doc').get(0) as Y.XmlElement).get(0) as Y.XmlText;
    t.insert(0, 'OFF ');
    reescreverArtesNaSala(doc, [{ antes: 'AO VIVO', depois: 'AGORA AO VIVO' }]);
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(editando));
    Y.applyUpdate(editando, Y.encodeStateAsUpdate(doc));
    const esperado = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'OFF LOC: ' }, { type: 'text', text: 'AGORA AO VIVO', marks: [{ type: 'arte', attrs: { id: 'a1' } }] }] }] };
    expect(docDaSala(doc)).toEqual(esperado);
    expect(docDaSala(editando)).toEqual(esperado);
  });

  it('o que não está no texto não mexe na sala', () => {
    const doc = salaCom([[['PAREDAO', { arte: { id: 'a2' } }]]]);
    let mudou = false;
    doc.on('update', () => (mudou = true));
    expect(reescreverArtesNaSala(doc, [{ antes: 'AO VIVO', depois: 'X' }])).toEqual([]);
    expect(mudou).toBe(false);
  });
});

describe('textoDaMarca', () => {
  it('o rótulo curto e a dica com quem, quando e o nome de antes', async () => {
    const { textoDaMarca } = await import('../src/modelo/arteNoTexto');
    const quando = new Date(2026, 11, 1, 14, 2).toISOString();
    expect(textoDaMarca({ deOnde: 'trello', quem: 'Juliana Ficticia', quando, antes: 'AO VIVO HOJE XYZ' })).toEqual({ rotulo: 'mudou no Trello', dica: 'Juliana Ficticia mudou no Trello em 1/12 14h02 · antes: AO VIVO HOJE XYZ' });
    expect(textoDaMarca({ deOnde: 'lista', quem: null, quando, antes: 'X' }).rotulo).toBe('mudou no card');
  });
});
