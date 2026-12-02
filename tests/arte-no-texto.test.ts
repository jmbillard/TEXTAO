// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { irmaosRenomeados, metaComONome, reescreverArtes, sugestoesDaArte } from '../src/modelo/arteNoTexto';
import { podeTirarAMarca } from '../src/modelo/papeis';
// @ts-expect-error módulo JS sem tipos
import { marcarOsTrechosNaSala, reescreverArtesNaSala } from '../servidor/arte-na-sala.mjs';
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
    // #371: a renomeada na lista da própria revisão (o riscado, só nesta página)
    expect(textoDaMarca({ deOnde: 'revisao', quem: null, quando, antes: 'X' }).rotulo).toBe('mudou na lista da revisão');
  });
});

/* #364: os irmãos da arte de vários tipos, a sugestão ao escrito e o fogo que acompanha o nome novo. */
describe('as flags da arte única (#364)', () => {
  it('os itens irmãos acompanham o nome novo, cada um com o tipo dele; só o tipo mudando, não', () => {
    expect(irmaosRenomeados(['HOJE (RDP)', 'HOJE (CRT)', 'PAREDAO'], [{ antes: 'HOJE (RDP)', depois: 'AGORA (RDP)' }])).toEqual([{ antes: 'HOJE (CRT)', depois: 'AGORA (CRT)' }]);
    expect(irmaosRenomeados(['HOJE (RDP)', 'HOJE (CRT)'], [{ antes: 'HOJE (RDP)', depois: 'HOJE (VNH)' }])).toEqual([]);
    expect(irmaosRenomeados(['HOJE (RDP)', 'HOJE (CRT)'], [{ antes: 'HOJE (RDP)', depois: 'AGORA (RDP)' }, { antes: 'HOJE (CRT)', depois: 'JA (CRT)' }])).toEqual([]);
    expect(irmaosRenomeados(['AO VIVO', 'PAREDAO'], [{ antes: 'AO VIVO', depois: 'AO VIVO HOJE' }])).toEqual([]);
  });

  it('a sugestão ao escrito: o trecho da arte com o nome de antes, no texto corrido do editor', () => {
    const doc = { type: 'doc', content: [P('LOC: HOJE TEM'), P(['AO VIVO HOJE XYZ', 'a1']), P('LOC: E O '), P(['PAREDAO', 'a2'])] };
    const [s, ...resto] = sugestoesDaArte(doc, [{ antes: 'AO VIVO HOJE XYZ', depois: 'AO VIVO HOJE' }]);
    expect(resto).toEqual([]);
    expect(s.texto).toBe('LOC: HOJE TEM\nAO VIVO HOJE XYZ\nLOC: E O \nPAREDAO');
    expect(s.texto.slice(s.de, s.ate)).toBe('AO VIVO HOJE XYZ');
    expect(s.sugerido).toBe('AO VIVO HOJE');
  });

  it('o fogo acompanha o nome novo na meta', () => {
    expect(metaComONome({ complexidade: { 'AO VIVO': 3 } }, 'AO VIVO', 'AO VIVO HOJE')).toEqual({ complexidade: { 'AO VIVO HOJE': 3 } });
    expect(metaComONome({ complexidade: { PAREDAO: 2 } }, 'AO VIVO', 'AGORA')).toEqual({ complexidade: { PAREDAO: 2 } });
  });

  it('quem tira a marca: quem é do card (designer, redator, editor, o autor do escrito) ou quem atribui arte', () => {
    const card = { designers: ['Dora Lima'], redator: 'Rita Redatora', editor: 'Carla Duarte' };
    expect(podeTirarAMarca({ podeAtribuir: true, voce: {}, card })).toBe(true);
    expect(podeTirarAMarca({ podeAtribuir: false, voce: { designer: 'dora lima' }, card })).toBe(true);
    expect(podeTirarAMarca({ podeAtribuir: false, voce: { redator: 'Rita Redatora' }, card })).toBe(true);
    expect(podeTirarAMarca({ podeAtribuir: false, voce: { editor: 'Carla Duarte' }, card })).toBe(true);
    expect(podeTirarAMarca({ podeAtribuir: false, voce: {}, card, autorDoEscrito: true })).toBe(true);
    expect(podeTirarAMarca({ podeAtribuir: false, voce: { editor: 'Edu Editor', designer: 'Outra' }, card })).toBe(false);
  });
});

/* #371: a sugestão ao escrito diz de onde veio o renomeio: a lista do card, a lista da revisão ou o Trello. */
describe('rotuloDaSugestaoDaArte', () => {
  it('a origem pelo papel da sugestão; a sugestão de uma pessoa não é da mudança de arte', async () => {
    const { rotuloDaSugestaoDaArte } = await import('../src/modelo/arteNoTexto');
    expect(rotuloDaSugestaoDaArte('Trello')).toBe('Mudou a arte no Trello:');
    expect(rotuloDaSugestaoDaArte('Card')).toBe('Mudou a arte na lista do card:');
    expect(rotuloDaSugestaoDaArte('Revisão')).toBe('Mudou a arte na lista da revisão:');
    expect(rotuloDaSugestaoDaArte('redação')).toBeNull();
  });
});

describe('nomeComAVersao (#369)', () => {
  it('o nome inteiro com a versão da marca no lugar; sem achar o endereço, null', async () => {
    const { nomeComAVersao } = await import('../src/modelo/arteNoTexto');
    expect(nomeComAVersao({ id: 'a2', texto: 'VEJA EM EXEMPLO.COM/BBB HOJE', noTexto: 'HOJE' }, 'HOJE 22H')).toBe('VEJA EM EXEMPLO.COM/BBB HOJE 22H');
    expect(nomeComAVersao({ id: 'a2', texto: 'HOJE VEJA EM EXEMPLO.COM/BBB', noTexto: 'HOJE' }, 'AGORA')).toBe('AGORA VEJA EM EXEMPLO.COM/BBB');
    expect(nomeComAVersao({ id: 'a2', texto: 'VEJA HOJE EM EXEMPLO.COM', noTexto: 'HOJE' }, 'AGORA')).toBeNull();
  });
});

describe('marcarOsTrechosNaSala (#377: o escrito guarda o id real da marca)', () => {
  it('o trecho do tipo arte sem a marca ganha uma com id novo, na sala; o que já tem a marca fica como está', () => {
    const doc = new Y.Doc();
    const frag = doc.getXmlFragment('doc');
    const paragrafo = (texto: string, tipo: string | null, marcas: Record<string, unknown> = {}) => {
      const p = new Y.XmlElement('paragraph');
      if (tipo) p.setAttribute('tipo', tipo);
      const t = new Y.XmlText();
      p.insert(0, [t]);
      frag.push([p]);
      t.insert(0, texto, marcas);
    };
    doc.transact(() => {
      paragrafo('LOC: HOJE TEM', null);
      paragrafo('AO VIVO HOJE XYZ', 'arte');
      paragrafo('PAREDAO', 'arte', { arte: { id: 'a2', subtipo: '', sugerido: false } });
    });
    let n = 0;
    expect(marcarOsTrechosNaSala(doc, () => `id-novo-${++n}`)).toBe(1);
    const lido = docDaSala(doc) as { content: { content?: { text: string; marks?: { type: string; attrs: { id: string } }[] }[] }[] };
    const ids = lido.content.map((p) => p.content?.[0].marks?.find((m) => m.type === 'arte')?.attrs.id ?? null);
    expect(ids).toEqual([null, 'id-novo-1', 'a2']);
    // de novo: nada muda (o id fica)
    expect(marcarOsTrechosNaSala(doc, () => 'outro')).toBe(0);
  });
});
