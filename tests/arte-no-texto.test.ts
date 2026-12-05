// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { irmaosRenomeados } from '../src/modelo/arteNoTexto';
// @ts-expect-error módulo JS sem tipos
import { marcarOsTrechosNaSala } from '../servidor/arte-na-sala.mjs';
// @ts-expect-error módulo JS sem tipos
import { docDaSala } from '../servidor/doc-da-sala.mjs';

/* A arte no texto do roteiro. #487 (ADR 0014): a mudança de arte vinda do Trello ou do card não reescreve mais a marca no
   texto (nem no JSON, nem na sala ao vivo) e não sugere ao escrito; ficam os irmãos da arte de vários tipos, o rótulo das
   sugestões já guardadas e o id real da marca no escrito (#377, #387). */

describe('os irmãos da arte única (#364)', () => {
  it('os itens irmãos acompanham o nome novo, cada um com o tipo dele; só o tipo mudando, não', () => {
    expect(irmaosRenomeados(['HOJE (RDP)', 'HOJE (CRT)', 'PAREDAO'], [{ antes: 'HOJE (RDP)', depois: 'AGORA (RDP)' }])).toEqual([{ antes: 'HOJE (CRT)', depois: 'AGORA (CRT)' }]);
    expect(irmaosRenomeados(['HOJE (RDP)', 'HOJE (CRT)'], [{ antes: 'HOJE (RDP)', depois: 'HOJE (VNH)' }])).toEqual([]);
    expect(irmaosRenomeados(['HOJE (RDP)', 'HOJE (CRT)'], [{ antes: 'HOJE (RDP)', depois: 'AGORA (RDP)' }, { antes: 'HOJE (CRT)', depois: 'JA (CRT)' }])).toEqual([]);
    expect(irmaosRenomeados(['AO VIVO', 'PAREDAO'], [{ antes: 'AO VIVO', depois: 'AO VIVO HOJE' }])).toEqual([]);
  });

});

/* #371: a sugestão ao escrito dizia de onde veio o renomeio; #487: o rótulo fica para as sugestões já guardadas. */
describe('rotuloDaSugestaoDaArte', () => {
  it('a origem pelo papel da sugestão; a sugestão de uma pessoa não é da mudança de arte', async () => {
    const { rotuloDaSugestaoDaArte } = await import('../src/modelo/arteNoTexto');
    expect(rotuloDaSugestaoDaArte('Trello')).toBe('Mudou a arte no Trello:');
    expect(rotuloDaSugestaoDaArte('Card')).toBe('Mudou a arte na lista do card:');
    expect(rotuloDaSugestaoDaArte('Revisão')).toBe('Mudou a arte na lista da revisão:');
    expect(rotuloDaSugestaoDaArte('redação')).toBeNull();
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
