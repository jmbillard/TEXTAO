import type { Node as PMNode } from '@tiptap/pm/model';
import { textoDoNoDoTrecho } from '../modelo/trecho';

/* O texto de um parágrafo do editor, nas duas leituras (#619: antes, uma cópia em cada lugar):
   - `textoNoEditor`: a quebra de linha e a imagem valem um caractere cada ("\n"), e as posições batem com as do editor
     (as marcas, os TCs, os blocos de decupagem);
   - `textoDoParagrafo`: como o modelo lê o trecho (o `textoDoTrecho`): a quebra vira "\n" e a imagem não conta (a lista
     dos Arquivos, o tirar e o editar uma citação). */

export const textoNoEditor = (no: PMNode) => no.textBetween(0, no.content.size, '\n', '\n');

/** O que um nó de dentro do parágrafo vale no `textoDoParagrafo`. */
export const textoDoNoNoParagrafo = (filho: PMNode) => textoDoNoDoTrecho(filho.type.name, filho.text);

export function textoDoParagrafo(no: PMNode) {
  let t = '';
  no.forEach((filho) => {
    t += textoDoNoNoParagrafo(filho);
  });
  return t;
}
