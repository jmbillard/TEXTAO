import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import History from '@tiptap/extension-history';
import { dividirArte, extensoesDoRoteiro, listarMarcas, SoMarcas } from '../src/editor/extensoes';
import { Escrita } from '../src/editor/escrita';
import { artesDoTexto } from '../src/modelo/trecho';
import type { NoJSON } from '../src/modelo/tipos';

/* O "Dividir em N" da marca na folha de escrita (19/12/2026): o trecho de arte vira um trecho de arte por pedaço, para
   a lista de Artes contar cada um; na revisão (o cadeado do SoMarcas), só a marca se divide. Inventado. */

const marca = (id: string, obs = '') => ({ type: 'arte', attrs: { id, subtipo: 'letreiro', grupo: null, obs, sugerido: false } });
const DOC = {
  type: 'doc',
  content: [
    { type: 'paragraph', attrs: { tipo: 'locucao', confirmado: true }, content: [{ type: 'text', text: 'NESTE SÁBADO.' }] },
    { type: 'paragraph', attrs: { tipo: 'arte', confirmado: true }, content: [{ type: 'text', text: 'OITO CHURRASQUEIROS. UM SÓ TÍTULO.', marks: [marca('a1', 'fundo do galpão')] }] },
    { type: 'paragraph', attrs: { tipo: 'locucao', confirmado: true }, content: [{ type: 'text', text: 'SÁBADO, DEPOIS DO JORNAL.' }] },
  ],
};

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});
// a revisão é o editor do roteiro com o cadeado, sem a escrita
const montar = (revisao = false) => (editor = new Editor({ extensions: [...extensoesDoRoteiro(), History, ...(revisao ? [SoMarcas] : [Escrita])], content: DOC }));
const trechos = (e: Editor) => (e.getJSON().content ?? []).map((n) => [n.attrs?.tipo, (n.content ?? []).map((t) => t.text).join('')]);

describe('dividir a arte na folha de escrita', () => {
  it('o trecho de arte vira dois trechos de arte, com o tipo e a observação em cada um', () => {
    const e = montar();
    expect(artesDoTexto(e.getJSON() as NoJSON)).toHaveLength(1);
    expect(dividirArte(e, { id: 'a1' })).toBe(2);
    expect(trechos(e)).toEqual([
      ['locucao', 'NESTE SÁBADO.'],
      ['arte', 'OITO CHURRASQUEIROS.'],
      ['arte', 'UM SÓ TÍTULO.'],
      ['locucao', 'SÁBADO, DEPOIS DO JORNAL.'],
    ]);
    const marcas = listarMarcas(e.state.doc, 'arte');
    // cada marca cobre o trecho de arte dela inteiro, com o ponto
    expect(marcas.map((m) => m.texto)).toEqual(['OITO CHURRASQUEIROS.', 'UM SÓ TÍTULO.']);
    expect(new Set(marcas.map((m) => m.id)).size).toBe(2);
    expect(marcas.every((m) => m.attrs.subtipo === 'letreiro' && m.attrs.obs === 'fundo do galpão')).toBe(true);
    expect(artesDoTexto(e.getJSON() as NoJSON).map((a) => a.texto)).toEqual(['OITO CHURRASQUEIROS.', 'UM SÓ TÍTULO.']);
  });

  it('um passo só do desfazer volta à arte inteira', () => {
    const e = montar();
    dividirArte(e, { id: 'a1' });
    e.commands.undo();
    expect(trechos(e)[1]).toEqual(['arte', 'OITO CHURRASQUEIROS. UM SÓ TÍTULO.']);
    expect(listarMarcas(e.state.doc, 'arte').map((m) => m.id)).toEqual(['a1']);
  });

  it('na revisão o texto fica como chegou: só a marca se divide', () => {
    const e = montar(true);
    expect(dividirArte(e, { id: 'a1' })).toBe(2);
    expect(trechos(e)[1]).toEqual(['arte', 'OITO CHURRASQUEIROS. UM SÓ TÍTULO.']);
    expect(listarMarcas(e.state.doc, 'arte').map((m) => m.texto)).toEqual(['OITO CHURRASQUEIROS', 'UM SÓ TÍTULO.']);
  });
});
