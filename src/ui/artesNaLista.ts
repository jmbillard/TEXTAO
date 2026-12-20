/* As artes do texto como a lista da lateral as mostra (numeradas, sem repetir, com a primeira marca de cada uma, onde ela
   está e o tipo). Também o resumo do Mandar lê daqui as artes sem tipo (P2 do teste de uso, 19/12/2026). */
import type { Node as NoPM } from '@tiptap/pm/model';
import { tipoDoNo } from '../editor/escrita';
import { listarMarcas, type MarcaNoDoc } from '../editor/extensoes';
import { chaveDeArte } from '../modelo/diferencas';
import { artesDoTexto, SOBRE_O_TIPO } from '../modelo/trecho';
import { normalizarSubtipo, type NoJSON } from '../modelo/tipos';

export interface ArteNaLista {
  ordem: number;
  texto: string;
  vezes: number;
  marca: MarcaNoDoc | null;
  onde: string;
  subtipo: string;
}

/** As artes do texto (numeradas, sem repetir) com a primeira marca de cada uma: onde ela está e o tipo da arte. */
export function artesNaLista(no: NoPM, json: NoJSON): ArteNaLista[] {
  const marcas = listarMarcas(no, 'arte');
  return artesDoTexto(json).map((a) => {
    const k = chaveDeArte(a.texto);
    const marca = marcas.find((m) => chaveDeArte(m.texto) === k) ?? null;
    let onde = '';
    if (marca) {
      const $m = no.resolve(marca.from);
      const tipo = $m.parent.type.name === 'paragraph' ? tipoDoNo($m.parent).tipo : 'texto';
      onde = tipo === 'arte' ? 'trecho de arte' : tipo === 'texto' ? 'marcada no texto' : `marcada na ${SOBRE_O_TIPO[tipo].nome.toLowerCase()}`;
    }
    return { ...a, marca, onde, subtipo: normalizarSubtipo(marca?.attrs.subtipo) };
  });
}

