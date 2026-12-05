import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { extensoesDoRoteiro } from '../src/editor/extensoes';
import { DicasNoCard, redecorarDicasNoCard } from '../src/editor/dicaNoCard';
import type { DicaNoCard } from '../src/modelo/copiaDasArtes';

/* #487 (ADR 0014, regra 2): a dica de leitura "no card: X" depois da arte cujo nome no card é outro, na revisão e na
   escrita. Só decoração: o texto do roteiro não muda (nada volta ao roteiro), e a dica some quando os nomes voltam a
   ser iguais. Ela substitui o riscado do nome de antes (#371). */

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});

const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: É O ' }, { type: 'text', text: 'PAREDAO', marks: [{ type: 'arte', attrs: { id: 'a1' } }] }, { type: 'text', text: ' HOJE.' }] }] };
const montar = (dicas: DicaNoCard[]) => {
  let agora = dicas;
  editor = new Editor({ extensions: [...extensoesDoRoteiro(), DicasNoCard.configure({ dicas: () => agora })], content: doc });
  return (novas: DicaNoCard[]) => {
    agora = novas;
    redecorarDicasNoCard(editor!.view);
  };
};

describe('a dica "no card: X" no texto (#487)', () => {
  it('logo depois do trecho da arte, fora do texto, com o nome do card; o texto do roteiro fica como está', () => {
    montar([{ roteiro: 'PAREDAO', card: 'PAREDAO AO VIVO' }]);
    const dica = editor!.view.dom.querySelector('.dica-no-card');
    expect(dica?.textContent).toBe('no card: PAREDAO AO VIVO');
    expect(dica?.querySelector('b')?.textContent).toBe('PAREDAO AO VIVO');
    expect(dica?.getAttribute('contenteditable')).toBe('false');
    expect(dica?.previousElementSibling?.textContent).toBe('PAREDAO');
    expect(editor!.state.doc.textContent).toBe('LOC: É O PAREDAO HOJE.');
    // nada do riscado nem da marca "mudou" de antes
    expect(editor!.view.dom.querySelectorAll('del, .troca-riscada, .prod-mudou')).toHaveLength(0);
  });

  it('aparece e some com as dicas: a de outra arte não entra', () => {
    const mudar = montar([]);
    const dicas = () => editor!.view.dom.querySelectorAll('.dica-no-card');
    expect(dicas()).toHaveLength(0);
    mudar([{ roteiro: 'VINHETA', card: 'VINHETA 2' }]);
    expect(dicas()).toHaveLength(0);
    mudar([{ roteiro: 'paredão', card: 'PAREDAO JÁ' }]);
    expect(dicas()).toHaveLength(1);
    mudar([]);
    expect(dicas()).toHaveLength(0);
  });
});
