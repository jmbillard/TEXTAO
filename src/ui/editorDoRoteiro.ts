import { useEffect, useRef } from 'react';
import { useEditor, type EditorOptions } from '@tiptap/react';
import type { AnyExtension } from '@tiptap/core';
import History from '@tiptap/extension-history';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCursor from '@tiptap/extension-collaboration-cursor';
import type { Sala } from '../dados/colaboracao';
import { corDe } from '../dados/cores';
import { extensoesDoRoteiro } from '../editor/extensoes';
import { SelecaoNaSala } from '../editor/selecaoEmDia';
import { DicasNoCard, redecorarDicasNoCard } from '../editor/dicaNoCard';
import { useDicasNoCard } from './useDicasNoCard';
import { EtiquetasQueCabem } from './etiquetasQueCabem';
import type { Pessoa, Roteiro } from '../modelo/tipos';

/* A peça única que monta o editor do Roteiro aberto (#482, spec #478): a escrita e a revisão (#483) montam o editor
   por aqui, e o que é igual nas duas telas fica num lugar só:

   - o schema do Roteiro (`extensoesDoRoteiro`) e, depois das extensões da tela, a dica de leitura "no card: X" (#487,
     ADR 0014), lida do servidor e redecorada quando muda (o texto não muda);
   - na sala ao vivo, o texto é o do documento compartilhado (com o desfazer de cada um), os cursores dos colegas com o
     nome e a etiqueta que cabe na folha; sem a sala, o texto do roteiro e o desfazer do editor;
   - na sala, o texto chega dela: a folha abre travada e sem o cursor, e quem a libera é a sala ao vivo
     (`useSalaAoVivo`), depois do texto chegar.

   O que é de cada tela vai pelas opções, nunca por uma cópia da peça: as extensões (a trava `SoMarcas` e o
   reconhecimento da revisão, o teclado da escrita), o `editorProps` (o clique na marca, na revisão) e os eventos (o
   `onUpdate` que conta a versão do texto, o `onSelectionUpdate` da barra flutuante). */

export interface OpcoesDoEditor extends Pick<Partial<EditorOptions>, 'editorProps' | 'onCreate' | 'onTransaction' | 'onUpdate' | 'onSelectionUpdate'> {
  inicial: Roteiro;
  sala: Sala | null;
  pessoa?: Pessoa;
  /** as extensões da tela, entre o schema do Roteiro e a dica "no card" */
  extensoes: AnyExtension[];
  /** a folha abre editável (sem a sala; na sala, quem libera é ela) */
  editavel: boolean;
  /** onde o cursor fica ao abrir (sem a sala) */
  autofocus?: EditorOptions['autofocus'];
  /** lê as dicas "no card: X" do servidor */
  dicasNoCard: boolean;
  /** a imagem do roteiro se seleciona e se arrasta (a folha de escrita, #460) */
  moverImagens?: boolean;
  /** a tela que lê o editor redesenha inteira a cada transação (padrão do tiptap). A folha de escrita desliga: cada
      peça dela escuta o editor por conta própria */
  redesenharACadaTransacao?: boolean;
}

export function useEditorDoRoteiro({ inicial, sala, pessoa, extensoes, editavel, autofocus = false, dicasNoCard: comDicas, moverImagens, redesenharACadaTransacao = true, ...eventos }: OpcoesDoEditor) {
  const dicasNoCard = useDicasNoCard(inicial.id, comDicas);
  const dicasNoCardRef = useRef(dicasNoCard);
  dicasNoCardRef.current = dicasNoCard;

  const editor = useEditor({
    extensions: [
      ...extensoesDoRoteiro({ moverImagens }),
      ...extensoes,
      DicasNoCard.configure({ dicas: () => dicasNoCardRef.current }),
      ...(sala
        ? [
            SelecaoNaSala.configure({ sala }),
            Collaboration.configure({ document: sala.doc, field: 'doc' }),
            CollaborationCursor.configure({ provider: sala.provedor, user: { name: pessoa?.nome ?? 'Alguém', email: pessoa?.email ?? '', color: corDe(pessoa?.email ?? '') } }),
            EtiquetasQueCabem,
          ]
        : [History.configure({ depth: 500 })]),
    ],
    // na sala, o texto chega dela, e a folha só libera a digitação depois disso (useSalaAoVivo)
    content: sala ? undefined : inicial.doc,
    editable: editavel && !sala,
    autofocus: sala ? false : autofocus,
    shouldRerenderOnTransaction: redesenharACadaTransacao,
    ...eventos,
  });
  useEffect(() => {
    if (editor && !editor.isDestroyed) redecorarDicasNoCard(editor.view);
  }, [editor, dicasNoCard]);
  return editor;
}
