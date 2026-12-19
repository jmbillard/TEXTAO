import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { Node as PMNode } from '@tiptap/pm/model';
import { timecodesDoTrecho } from '../modelo/trecho';

/* O TC que perdeu o arquivo de origem (19/12/2026, Jean: "ao apagar um arquivo da lista o time code dele no texto
   precisa ser destacado"): a lista vem da meta do roteiro (os TCs e o nome do arquivo tirado) pela transação com a
   chave daqui; o TC sem origem escrita com um desses pontos ganha a marca e a Dica. O arquivo que volta ao texto tira
   a marca (quem manda a lista já filtra). */

export interface TcSemArquivo {
  tc: string;
  arquivo: string;
}

export const chaveDoTcSemArquivo = new PluginKey<{ lista: TcSemArquivo[]; marcas: DecorationSet }>('tcSemArquivo');

const textoDoNo = (p: PMNode) => p.textBetween(0, p.content.size, '\n', '\n');

function marcar(doc: PMNode, lista: readonly TcSemArquivo[]): DecorationSet {
  if (!lista.length) return DecorationSet.empty;
  const por = new Map(lista.map((x) => [x.tc, x.arquivo]));
  const marcas: Decoration[] = [];
  doc.descendants((no, pos) => {
    if (!no.isTextblock) return true;
    for (const t of timecodesDoTrecho(textoDoNo(no))) {
      const arquivo = por.get(t.tc);
      if (t.origem || !arquivo) continue;
      const dica = `Sem o arquivo de origem: ${arquivo} saiu da lista de Arquivos`;
      marcas.push(Decoration.inline(pos + 1 + t.ini, pos + 1 + t.fim, { class: 'tc-sem-arquivo', 'data-dica': dica, 'aria-description': dica }));
    }
    return false;
  });
  return DecorationSet.create(doc, marcas);
}

export const pluginDoTcSemArquivo = new Plugin<{ lista: TcSemArquivo[]; marcas: DecorationSet }>({
  key: chaveDoTcSemArquivo,
  state: {
    init: () => ({ lista: [], marcas: DecorationSet.empty }),
    apply: (tr, antigo) => {
      const nova = tr.getMeta(chaveDoTcSemArquivo) as TcSemArquivo[] | undefined;
      if (nova) return { lista: nova, marcas: marcar(tr.doc, nova) };
      if (tr.docChanged && antigo.lista.length) return { lista: antigo.lista, marcas: marcar(tr.doc, antigo.lista) };
      return antigo;
    },
  },
  props: { decorations: (state) => chaveDoTcSemArquivo.getState(state)?.marcas },
});
