import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { extensoesDoRoteiro } from '../src/editor/extensoes';
import { ArtesMudadas, redecorarArtesMudadas, type ArteMudadaNoTexto } from '../src/editor/artesMudadas';
import { antesNoTexto } from '../src/modelo/arteNoTexto';
import { juntarMudada } from '../src/ui/useArtesMudadas';

/* #371: a arte renomeada, no texto da revisão: o nome de antes riscado e o novo ao lado, igual para qualquer origem (a
   lista do card, a lista da revisão e o Trello). O riscado é a mesma peça do controle de alterações das sugestões
   (`troca-riscada`); a marca "mudou" fica para o que veio de fora (o card e o Trello). */

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});

const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: É O ' }, { type: 'text', text: 'PAREDAO AO VIVO', marks: [{ type: 'arte', attrs: { id: 'a1' } }] }, { type: 'text', text: ' HOJE.' }] }] };
const montar = (mudadas: ArteMudadaNoTexto[]) => {
  let agora = mudadas;
  editor = new Editor({ extensions: [...extensoesDoRoteiro(), ArtesMudadas.configure({ mudadas: () => agora })], content: doc });
  return (novas: ArteMudadaNoTexto[]) => {
    agora = novas;
    redecorarArtesMudadas(editor!.view);
  };
};
const mudada = (deOnde: string, antes = 'PAREDAO'): ArteMudadaNoTexto => ({ arte: 'PAREDAO AO VIVO', antes, deOnde, quem: 'Dora Lima', quando: new Date(2026, 11, 1, 14, 2).toISOString() });

describe('o riscado da arte renomeada no texto da revisão (#371)', () => {
  it.each(['lista', 'trello', 'revisao'])('vindo de "%s": o nome de antes riscado antes do novo, fora do texto', (deOnde) => {
    montar([mudada(deOnde)]);
    const dom = editor!.view.dom;
    const riscado = dom.querySelector('del.troca-riscada');
    expect(riscado?.textContent).toBe('PAREDAO');
    // logo antes do trecho da arte, que segue com o nome novo
    expect(riscado?.nextElementSibling?.textContent).toBe('PAREDAO AO VIVO');
    expect(riscado?.getAttribute('contenteditable')).toBe('false');
    expect(editor!.state.doc.textContent).toBe('LOC: É O PAREDAO AO VIVO HOJE.');
  });

  it('a marca "mudou" só no que veio de fora (o card e o Trello); a lista da própria revisão, só o riscado', () => {
    const mudar = montar([mudada('trello')]);
    expect(editor!.view.dom.querySelectorAll('.arte-mudou-no-texto')).toHaveLength(1);
    mudar([mudada('revisao')]);
    expect(editor!.view.dom.querySelectorAll('.arte-mudou-no-texto')).toHaveLength(0);
    expect(editor!.view.dom.querySelectorAll('del.troca-riscada')).toHaveLength(1);
    mudar([]);
    expect(editor!.view.dom.querySelectorAll('del.troca-riscada')).toHaveLength(0);
  });
});

describe('antesNoTexto', () => {
  it('o nome de antes como o texto o diz: sem o tipo do fim quando o novo tem o mesmo tipo', () => {
    expect(antesNoTexto({ arte: 'AGORA (RDP)', antes: 'HOJE (RDP)' })).toBe('HOJE');
    expect(antesNoTexto({ arte: 'AO VIVO HOJE', antes: 'AO VIVO HOJE XYZ (BBB)' })).toBe('AO VIVO HOJE XYZ (BBB)');
  });
});

describe('juntarMudada (a lista da própria revisão)', () => {
  const m = (arte: string, antes: string) => ({ arte, antes, deOnde: 'revisao' as const, quem: 'Eu', quando: '2026-12-01T12:00:00.000Z' });
  it('renomear de novo guarda o nome de antes do primeiro; o desfazer (de volta ao de antes) tira o riscado', () => {
    const um = juntarMudada([], m('B', 'A'));
    expect(um.map((x) => [x.arte, x.antes])).toEqual([['B', 'A']]);
    const dois = juntarMudada(um, m('C', 'B'));
    expect(dois.map((x) => [x.arte, x.antes])).toEqual([['C', 'A']]);
    expect(juntarMudada(dois, m('A', 'C'))).toEqual([]);
  });
});
