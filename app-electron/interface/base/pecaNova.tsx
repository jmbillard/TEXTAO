/* No app, a peça que veio do protótipo do editor (prototipos/dock-do-editor) entra sem a marca de "peça nova": o mesmo
   invólucro (a classe e o data-peca-nova, de que o CSS da Dock depende), sem o contorno tracejado e sem o selo. Quando
   cada peça for para src/ui, este invólucro sai. */
import type { ComponentType, JSX } from 'react';
import './pecaNova.css';

export function pecaNova<P extends object>(nome: string, Peca: ComponentType<P>, { como: Como = 'div' }: { como?: 'div' | 'span' | 'li' } = {}) {
  function Peca2(props: P): JSX.Element {
    return (
      <Como className="pr-peca-nova" data-peca-nova={nome}>
        <Peca {...props} />
      </Como>
    );
  }
  Peca2.displayName = nome;
  return Peca2;
}
