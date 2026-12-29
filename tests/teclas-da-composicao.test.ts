// @vitest-environment jsdom
/* O Esc, o Enter e as setas de um acento em composição não chegam a nenhuma escuta do app; as outras teclas, e as de fora da
   composição, chegam. */
import { beforeAll, expect, it, vi } from 'vitest';
import { guardarAsTeclasDaComposicao } from '../src/ui/teclasDaComposicao';

beforeAll(guardarAsTeclasDaComposicao);

const chega = (init: KeyboardEventInit) => {
  document.body.innerHTML = '<input>';
  const ouvir = vi.fn();
  const campo = document.querySelector('input')!;
  campo.addEventListener('keydown', ouvir);
  addEventListener('keydown', ouvir);
  campo.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
  removeEventListener('keydown', ouvir);
  return ouvir.mock.calls.length > 0;
};

it.each(['Escape', 'Enter', 'ArrowDown'])('o %s em composição fica no campo, e fora dela chega', (key) => {
  expect(chega({ key, isComposing: true })).toBe(false);
  expect(chega({ key, keyCode: 229 })).toBe(false);
  expect(chega({ key })).toBe(true);
});

it('o Enter do teclado do Android, com a palavra ainda em composição e o código 13, chega; o que confirma o acento, com o 229, não', () => {
  expect(chega({ key: 'Enter', keyCode: 13, isComposing: true })).toBe(true);
  expect(chega({ key: 'Enter', keyCode: 229, isComposing: true })).toBe(false);
});

it('as outras teclas em composição chegam', () => {
  expect(chega({ key: 'a', isComposing: true })).toBe(true);
});
