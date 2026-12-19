import type { Editor } from '@tiptap/react';
import { useMemo } from 'react';
import { camposDaClaquete, type IdDoCampoDaClaquete } from '../modelo/progressoDaClaquete';
import type { Meta } from '../modelo/tipos';
import { useDocDoEditor } from './docDoEditor';

/* A barra fina no alto da folha de escrita (19/12/2026): o preenchimento da claquete, da esquerda para a direita, na
   cor de destaque; cheia, a claquete está completa. O que falta vai no title e no leitor de tela. Na Folha (o modo
   focado, com a cara do .docx), não aparece. */
export function ProgressoDaClaquete({ meta, editor, ir }: { meta: Meta; editor: Editor; /** 19/12/2026: o clique leva ao primeiro campo que falta */ ir?: (campo: IdDoCampoDaClaquete) => void }) {
  const doc = useDocDoEditor(editor).json;
  const campos = useMemo(() => camposDaClaquete(meta, doc), [meta, doc]);
  const feitos = campos.filter((c) => c.feito).length;
  const falta = campos.filter((c) => !c.feito);
  const faltam = falta.map((c) => c.nome);
  const texto = faltam.length ? `A claquete: ${feitos} de ${campos.length}. Falta ${faltam.join(', ')}.` : 'A claquete está completa.';
  const barra = (
    <span className="progresso-da-claquete-trilho" role="progressbar" aria-label="O preenchimento da claquete" aria-valuemin={0} aria-valuemax={campos.length} aria-valuenow={feitos} aria-valuetext={texto}>
      <i style={{ transform: `scaleX(${feitos / campos.length})` }} />
    </span>
  );
  // com o que falta e quem leve até lá, a barra é um alvo: o clique (e o toque) abre o primeiro campo que falta
  if (ir && faltam.length)
    return (
      <button type="button" className="progresso-da-claquete" title={`${texto} Clique para preencher.`} aria-label={`${texto} Preencher ${faltam[0]}`} onClick={() => ir(falta[0].id)}>
        {barra}
      </button>
    );
  return (
    <div className="progresso-da-claquete" title={texto} data-completa={!faltam.length || undefined}>
      {barra}
    </div>
  );
}
