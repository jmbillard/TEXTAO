import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { extensoesDoRoteiro } from '../src/editor/extensoes';
import { ArtesMudadas, redecorarArtesMudadas, type ArteMudadaNoTexto } from '../src/editor/artesMudadas';
import { antesNoTexto } from '../src/modelo/arteNoTexto';
import { juntarDoServidor, juntarMudada } from '../src/ui/useArtesMudadas';

/* #371: a arte renomeada, no texto da revisão: o nome de antes riscado e o novo ao lado, igual para qualquer origem (a
   lista do card, a lista da revisão e o Trello). O riscado é a mesma peça do controle de alterações das sugestões
   (`troca-riscada`). #391: a marca "mudou" no meio do texto virou só o title do riscado (a lista e o Hoje seguem com ela). */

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

  it('#391: nenhuma marca "mudou" no meio do texto; de onde, quem, quando e o nome de antes vão no title do riscado', () => {
    const mudar = montar([mudada('trello')]);
    const dom = () => editor!.view.dom;
    expect(dom().querySelectorAll('.arte-mudou-no-texto, .prod-mudou')).toHaveLength(0);
    expect(dom().textContent).not.toMatch(/mudou/);
    const riscado = dom().querySelector('del.troca-riscada.arte-antes-no-texto');
    expect(riscado?.getAttribute('title')).toBe('Dora Lima mudou no Trello em 1/12 14h02 · antes: PAREDAO');
    expect(riscado?.getAttribute('data-de-onde')).toBe('trello');
    mudar([mudada('lista')]);
    expect(dom().querySelector('del.troca-riscada')?.getAttribute('title')).toMatch(/^Dora Lima mudou no card em /);
    mudar([mudada('revisao')]);
    expect(dom().querySelectorAll('del.troca-riscada')).toHaveLength(1);
    expect(dom().querySelector('del.troca-riscada')?.getAttribute('data-de-onde')).toBe('revisao');
    mudar([]);
    expect(dom().querySelectorAll('del.troca-riscada')).toHaveLength(0);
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

describe('juntarDoServidor (#377: o riscado da lista da revisão para todos)', () => {
  const m = (arte: string, antes: string, deOnde: 'revisao' | 'lista' | 'trello') => ({ arte, antes, deOnde, quem: 'Eu', quando: '2026-12-01T12:00:00.000Z' });
  it('os riscados da lista da revisão são os que o servidor guarda: chegam para quem está na sala e saem com o desfazer de outra pessoa', () => {
    // a outra pessoa renomeou: o riscado chega
    expect(juntarDoServidor([], [m('B', 'A', 'revisao')]).map((x) => [x.arte, x.antes, x.deOnde])).toEqual([['B', 'A', 'revisao']]);
    // ela desfez: o servidor não tem mais o riscado, e a marca "mudou" que esta página já viu fica
    expect(juntarDoServidor([m('Y', 'X', 'lista'), m('B', 'A', 'revisao')], []).map((x) => [x.arte, x.antes])).toEqual([['Y', 'X']]);
    // o mesmo riscado de novo não duplica
    expect(juntarDoServidor([m('B', 'A', 'revisao')], [m('B', 'A', 'revisao')])).toHaveLength(1);
  });
  it('a marca "mudou" nova no lugar da que esta página já viu, como antes', () => {
    expect(juntarDoServidor([m('B', 'A', 'lista')], [m('C', 'B', 'trello')]).map((x) => [x.arte, x.antes])).toEqual([['C', 'B']]);
  });
});
