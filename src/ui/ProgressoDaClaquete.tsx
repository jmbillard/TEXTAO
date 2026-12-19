import type { Editor } from '@tiptap/react';
import { useMemo } from 'react';
import { camposDaClaquete } from '../modelo/progressoDaClaquete';
import type { Meta } from '../modelo/tipos';
import { useDocDoEditor } from './docDoEditor';

/* A barra fina no alto da folha de escrita (19/12/2026): o preenchimento da claquete, da esquerda para a direita, na
   cor de destaque; cheia, a claquete está completa. O que falta vai no title e no leitor de tela. Na Folha (o modo
   focado, com a cara do .docx), não aparece. */
export function ProgressoDaClaquete({ meta, editor }: { meta: Meta; editor: Editor }) {
  const doc = useDocDoEditor(editor).json;
  const campos = useMemo(() => camposDaClaquete(meta, doc), [meta, doc]);
  const feitos = campos.filter((c) => c.feito).length;
  const faltam = campos.filter((c) => !c.feito).map((c) => c.nome);
  const texto = faltam.length ? `A claquete: ${feitos} de ${campos.length}. Falta ${faltam.join(', ')}.` : 'A claquete está completa.';
  return (
    <div className="progresso-da-claquete" role="progressbar" aria-label="O preenchimento da claquete" aria-valuemin={0} aria-valuemax={campos.length} aria-valuenow={feitos} aria-valuetext={texto} title={texto} data-completa={!faltam.length || undefined}>
      <i style={{ transform: `scaleX(${feitos / campos.length})` }} />
    </div>
  );
}
