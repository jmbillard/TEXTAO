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
  /** a observação para a Arte, a do balão (P36 do teste de uso, 20/12/2026: aparecia só nele) */
  obs: string;
  /** as imagens coladas no trecho de arte, a referência dela (P37) */
  referencias: string[];
}

/** As artes do texto (numeradas, sem repetir) com a primeira marca de cada uma: onde ela está e o tipo da arte. */
export function artesNaLista(no: NoPM, json: NoJSON): ArteNaLista[] {
  const primeiraMarca = new Map<string, MarcaNoDoc>();
  for (const m of listarMarcas(no, 'arte')) {
    const k = chaveDeArte(m.texto);
    if (!primeiraMarca.has(k)) primeiraMarca.set(k, m);
  }
  return artesDoTexto(json).map((a) => {
    const marca = primeiraMarca.get(chaveDeArte(a.texto)) ?? null;
    let onde = '';
    const referencias: string[] = [];
    if (marca) {
      const $m = no.resolve(marca.from);
      const tipo = $m.parent.type.name === 'paragraph' ? tipoDoNo($m.parent).tipo : 'texto';
      onde = tipo === 'arte' ? 'trecho de arte' : tipo === 'texto' ? 'marcada no texto' : `marcada na ${SOBRE_O_TIPO[tipo].nome.toLowerCase()}`;
      // P37 (teste de uso, 20/12/2026): a imagem colada no trecho de arte é a referência daquela arte
      if (tipo === 'arte')
        $m.parent.descendants((n) => {
          if (n.type.name === 'imagem' && n.attrs.src) referencias.push(String(n.attrs.src));
        });
    }
    return { ...a, marca, onde, subtipo: normalizarSubtipo(marca?.attrs.subtipo), obs: String(marca?.attrs.obs ?? '').trim(), referencias };
  });
}

