/* A peça nova (#446): o que o protótipo mostra e o app ainda não tem. Só mora em `prototipos/<nome>/novas/`, e todo
   export de lá passa por `pecaNova` (a checagem `scripts/checar-prototipo.mjs` confere). Na tela, a peça leva o
   contorno tracejado e o selo "peça nova · <nome>", sempre à vista: quem olha o protótipo sabe o que já existe e o que
   ainda vai ser feito. Sem unha: o contorno é inteiro, o selo fica no canto de cima. */
import type { ComponentType, JSX } from 'react';
import './pecaNova.css';

export function pecaNova<P extends object>(nome: string, Peca: ComponentType<P>, { como: Como = 'div' }: { como?: 'div' | 'span' | 'li' } = {}) {
  function Marcada(props: P): JSX.Element {
    return (
      <Como className="pr-peca-nova" data-peca-nova={nome}>
        <span className="pr-peca-nova-selo">peça nova · {nome}</span>
        <Peca {...props} />
      </Como>
    );
  }
  Marcada.displayName = `PecaNova(${nome})`;
  return Marcada;
}
