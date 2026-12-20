/* Peça nova (só teclado, nada na tela): mover o trecho para cima ou para baixo, como no Word (19/12, "editor de verdade").
   Alt+Shift+↑ e Alt+Shift+↓ (Option+Shift no Mac) levam o trecho do cursor, ou os trechos que a seleção toca, para antes
   do trecho de cima ou depois do de baixo, com o cursor junto (`moverOTrecho`). P12 (teste de uso, 19/12/2026): nas
   Colunas, a linha inteira, com o vídeo e o áudio. Mexe no editor de verdade da folha. */
import { useEffect } from 'react';
import { moverOTrecho } from '../../editor/moverOTrecho';
import { useFolha } from './folhaAberta';
import { pecaNova } from './pecaNova';
import './dockDoEditor.css';

function Teclas() {
  const { editor } = useFolha();
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!e.altKey || !e.shiftKey || e.metaKey || e.ctrlKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      if (editor.isDestroyed || !editor.isEditable || !editor.view.dom.contains(document.activeElement)) return;
      e.preventDefault();
      e.stopPropagation();
      moverOTrecho(editor, e.key === 'ArrowUp' ? -1 : 1);
    };
    document.addEventListener('keydown', tecla, true);
    return () => document.removeEventListener('keydown', tecla, true);
  }, [editor]);
  return null;
}

export const TeclasDaFolha = pecaNova('TeclasDaFolha', Teclas, { como: 'span' });
