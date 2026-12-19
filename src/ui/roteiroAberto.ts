import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ySyncPluginKey } from 'y-prosemirror';
import { armazenamento } from '../dados/armazenamento';
import { abrirSala, type Sala } from '../dados/colaboracao';
import { abrirRoteiro, marcaDeSalvo, type OpcoesDoRoteiroAberto } from '../dados/roteiroAberto';
import type { Pessoa, Roteiro } from '../modelo/tipos';
import { useEditorDoRoteiro, type OpcoesDoEditor } from './editorDoRoteiro';
import { useSalaAoVivo } from './salaAoVivo';

/* O hook fino do Roteiro aberto (#482): abre a sala (quando há), o núcleo da gravação (`dados/roteiroAberto.ts`) e o
   editor pela peça única (`useEditorDoRoteiro`), e liga os três: o texto que alguém digita aqui conta como mexer (o
   que chega dos colegas, não), a meta que chega da sala entra no núcleo, a folha liberada pela sala libera a gravação,
   e o `pagehide` e a tela que sai gravam o que falta. A tela só abre e pede. */

interface Opcoes extends Pick<OpcoesDoRoteiroAberto, 'escreve' | 'espera' | 'salaGrava'> {
  inicial: Roteiro;
  pessoa?: Pessoa;
  /** abre a sala ao vivo (só com o servidor) */
  comSala: boolean;
  /** a folha fica editável ao liberar (padrão: `escreve`) */
  editavel?: boolean;
  /** ao liberar uma folha editável, o cursor vai para o fim do texto */
  focarAoLiberar?: boolean;
  /** o roteiro como a tela o grava (`montar` do núcleo) */
  montar: NonNullable<OpcoesDoRoteiroAberto['montar']>;
  /** a gravação falhou */
  aoFalhar: (e: Error) => void;
  /** o editor: as extensões e os eventos da tela */
  editor: Omit<OpcoesDoEditor, 'inicial' | 'sala' | 'pessoa'>;
}

/** As salas dos roteiros abertos nesta página, por id: o que mora fora da tela (as peças do app de mesa) grava na
    mesma sala, sem abrir outra conexão. O evento `promeiro:sala` avisa quando uma abre ou fecha. */
const salasAbertas = new Map<string, Sala>();
export const salaAberta = (id: string): Sala | null => salasAbertas.get(id) ?? null;

export function useRoteiroAberto({ inicial, pessoa, comSala, salaGrava, escreve, editavel = escreve, focarAoLiberar, espera, montar, aoFalhar, editor: opcoesDoEditor }: Opcoes) {
  const [sala] = useState(() => (comSala ? abrirSala(inicial.id) : null));
  useEffect(() => {
    if (!sala) return;
    salasAbertas.set(inicial.id, sala);
    dispatchEvent(new Event('promeiro:sala'));
    return () => {
      if (salasAbertas.get(inicial.id) === sala) salasAbertas.delete(inicial.id);
      dispatchEvent(new Event('promeiro:sala'));
    };
  }, [sala, inicial.id]);
  const montarRef = useRef(montar);
  montarRef.current = montar;
  const aoFalharRef = useRef(aoFalhar);
  aoFalharRef.current = aoFalhar;
  const [nucleo] = useState(() =>
    abrirRoteiro({ inicial, sala, salaGrava, gravacao: armazenamento, escreve, espera, montar: (b, m) => montarRef.current(b, m), aoFalhar: (e) => aoFalharRef.current(e) }),
  );
  const estado = useSyncExternalStore(nucleo.ouvir, nucleo.ler);

  const { onUpdate } = opcoesDoEditor;
  const editor = useEditorDoRoteiro({
    ...opcoesDoEditor,
    inicial,
    sala,
    pessoa,
    onUpdate: (props) => {
      // o que chega dos colegas atualiza a tela, mas quem grava é quem digitou; o desfazer e o refazer desta pessoa (que a
      // sala aplica como se viesse de fora) também gravam
      const daSala = props.transaction.getMeta(ySyncPluginKey) as { isChangeOrigin?: boolean; isUndoRedoOperation?: boolean } | undefined;
      if (!daSala?.isChangeOrigin || daSala.isUndoRedoOperation) nucleo.textoMudou();
      onUpdate?.(props);
    },
  });
  // o texto do núcleo é o do editor (o que se grava, e o que restaurar troca)
  useEffect(() => {
    if (editor) nucleo.ligarTexto({ ler: () => editor.getJSON() as Roteiro['doc'], trocar: (doc) => void editor.commands.setContent(doc, true) });
  }, [nucleo, editor]);

  const { sincronizado, liberado, presentes, gravacao } = useSalaAoVivo(sala, editor, { inicial, pessoa, escreve, editavel, focarAoLiberar, aoMudarMeta: nucleo.receberMeta });
  useEffect(() => {
    if (liberado) nucleo.liberar();
  }, [nucleo, liberado]);

  // ao sair (fechar a aba, voltar à lista) com algo por gravar, grava de uma vez
  useEffect(() => {
    const sair = () => nucleo.sair();
    window.addEventListener('pagehide', sair);
    return () => {
      window.removeEventListener('pagehide', sair);
      sair();
    };
  }, [nucleo]);

  return {
    nucleo,
    sala,
    editor,
    meta: estado.meta,
    salvamento: estado.salvamento,
    volta: estado.volta,
    /** a marca de salvo: a gravação daqui junto com a da sala */
    marca: marcaDeSalvo(estado.salvamento, gravacao),
    gravacao,
    sincronizado,
    liberado,
    presentes,
  };
}
