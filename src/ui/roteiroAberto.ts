import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ySyncPluginKey } from 'y-prosemirror';
import { armazenamento } from '../dados/armazenamento';
import { abrirSala } from '../dados/colaboracao';
import type { RoteiroNascendo } from '../dados/nascimentos';
import { abrirRoteiro, marcaDeSalvo, type OpcoesDoRoteiroAberto } from '../dados/roteiroAberto';
import type { Pessoa, Roteiro } from '../modelo/tipos';
import { useAoMudar } from './aoVivo';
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
  /** o Novo roteiro que o servidor ainda está criando: a folha abre com a sala dele, e a gravação daqui espera ele nascer */
  nascendo?: RoteiroNascendo | null;
  /** a folha fica editável ao liberar (padrão: `escreve`) */
  editavel?: boolean;
  /** ao liberar uma folha editável, o cursor vai para o fim do texto */
  focarAoLiberar?: boolean;
  /** o roteiro como a tela o grava (`montar` do núcleo) */
  montar: NonNullable<OpcoesDoRoteiroAberto['montar']>;
  /** a gravação falhou */
  aoFalhar: (e: Error) => void;
  /** o texto daqui não é mais o do roteiro (uma versão nova, ou foi apagado): lê de novo */
  aoTrocar: () => void;
  /** o editor: as extensões e os eventos da tela */
  editor: Omit<OpcoesDoEditor, 'inicial' | 'sala' | 'pessoa'>;
}

const semOuvir = () => () => {};
/** O servidor já criou o roteiro (sem `nascendo`, já existia). */
export const useNasceu = (nascendo: RoteiroNascendo | null) => useSyncExternalStore(nascendo?.ouvir ?? semOuvir, () => !nascendo || nascendo.ler() === 'nasceu');
/** Por que o servidor recusou criar o roteiro; vazio sem recusa. */
export const useRecusa = (nascendo: RoteiroNascendo | null) => useSyncExternalStore(nascendo?.ouvir ?? semOuvir, () => nascendo?.recusa() ?? '');

export function useRoteiroAberto({ inicial, pessoa, comSala, nascendo = null, salaGrava, escreve, editavel = escreve, focarAoLiberar, espera, montar, aoFalhar, aoTrocar, editor: opcoesDoEditor }: Opcoes) {
  const [sala] = useState(() => nascendo?.sala ?? (comSala ? abrirSala(inicial.id, inicial.troca, inicial.atualizadoEm) : null));
  const montarRef = useRef(montar);
  montarRef.current = montar;
  const aoFalharRef = useRef(aoFalhar);
  aoFalharRef.current = aoFalhar;
  const aoTrocarRef = useRef(aoTrocar);
  aoTrocarRef.current = aoTrocar;
  const [nucleo] = useState(() =>
    abrirRoteiro({ inicial, sala, salaGrava, gravacao: armazenamento, escreve, espera, montar: (b, m) => montarRef.current(b, m), aoFalhar: (e) => aoFalharRef.current(e), aoTrocar: () => aoTrocarRef.current() }),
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
    if (!editor) return;
    nucleo.ligarTexto({
      ler: () => editor.getJSON() as Roteiro['doc'],
      trocar: (doc) => void editor.commands.setContent(doc, true),
      esperando: () => !!sala?.segurada(),
      soltar: () => sala?.entregar(),
    });
  }, [nucleo, editor, sala]);

  const { sincronizado, liberado, presentes, gravacao } = useSalaAoVivo(sala, editor, { inicial, pessoa, escreve, editavel, focarAoLiberar, aoMudarMeta: nucleo.receberMeta });
  const nasceu = useNasceu(nascendo);
  useEffect(() => {
    if (liberado && nasceu) nucleo.liberar();
  }, [nucleo, liberado, nasceu]);

  useEffect(() => {
    if (!sala) return;
    const aoEncerrar = () => {
      editor?.setEditable(false, false);
      nucleo.largar();
    };
    sala.provedor.on('closed', aoEncerrar);
    return () => sala.provedor.off('closed', aoEncerrar);
  }, [nucleo, sala, editor]);
  // sem a sala, quem só lê sabe pelo aviso ao vivo
  useAoMudar(inicial.semSala ? { roteiros: inicial.id } : null, () => aoTrocarRef.current());

  // ao sair (fechar a aba, voltar à lista) com algo por gravar, grava de uma vez
  useEffect(() => {
    const sair = () => nucleo.sair();
    window.addEventListener('pagehide', sair);
    return () => {
      window.removeEventListener('pagehide', sair);
      sair();
    };
  }, [nucleo]);

  // a sala é quem grava, e falta conexão com algo por gravar (#650): fechar pergunta. O roteiro que está nascendo tem a
  // pergunta dele (`nascimentos.ts`)
  const faltaGravar = !!salaGrava && gravacao === 'sem-conexao';
  useEffect(() => {
    if (!faltaGravar) return;
    const perguntar = (e: BeforeUnloadEvent) => {
      if (!sala?.nascimento) e.preventDefault();
    };
    window.addEventListener('beforeunload', perguntar);
    return () => window.removeEventListener('beforeunload', perguntar);
  }, [faltaGravar, sala]);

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
