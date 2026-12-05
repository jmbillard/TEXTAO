import { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import type { TextoDoCard } from '../dados/armazenamento';
import { extensoesDoRoteiro, Reconhecimento } from '../editor/extensoes';
import type { NoJSON } from '../modelo/tipos';

/* O texto de agora do roteiro no card aberto (#408), como a revisão mostra (o mesmo schema e as mesmas marcas), só para
   ler. Mora fora do `TextoDoCard.tsx` porque traz o editor (tiptap e ProseMirror): o card o carrega sob demanda (#477),
   e o pacote inicial das Produções e da Pauta não leva o editor. */

const docVazio: NoJSON = { type: 'doc', content: [{ type: 'paragraph' }] } as NoJSON;

export function TextoParaLer({ texto }: { texto: TextoDoCard }) {
  const editor = useEditor({
    extensions: [...extensoesDoRoteiro(), Reconhecimento],
    content: texto.doc ?? docVazio,
    editable: false,
    editorProps: { attributes: { class: 'texto', lang: 'pt-BR', 'aria-label': 'O texto do roteiro', 'aria-readonly': 'true' } },
  });
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.commands.setContent(texto.doc ?? docVazio, false);
  }, [editor, texto.doc]);
  return <EditorContent editor={editor} className="cu-texto-folha" />;
}
