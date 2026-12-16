import { useLayoutEffect, useRef } from 'react';
import type { Editor } from '@tiptap/core';
import { duracaoDaChamada, tempoDaChamada } from '../modelo/tempoDaChamada';
import { artesDoTexto } from '../modelo/trecho';
import type { NoJSON } from '../modelo/tipos';
import { Atalhos } from './Atalhos';
import { useVersaoDoEditor } from './EscritaNaFolha';
import { Icone } from './icones';
import { TempoEmNumero } from './ReguaDoTempo';

/* O rodapé da folha de escrita (saiu da `EscritaNaFolha`, #460): o relógio com o tempo num número só (D1a, o mesmo do
   cartão Tempo e da régua), as artes e, na ponta, o "?" dos atalhos (os atalhos saíram do rodapé e moram no "?"). */

export function RodapeDaEscrita({ editor, duracaoAlvoSeg, escreve = true, comenta = true }: { editor: Editor; duracaoAlvoSeg: number | null; escreve?: boolean; comenta?: boolean }) {
  useVersaoDoEditor(editor);
  const doc = editor.getJSON() as NoJSON;
  const { segundos } = tempoDaChamada(doc);
  const nArtes = artesDoTexto(doc).length;
  const rodape = useRef<HTMLElement>(null);
  // a barra do polegar se apoia no rodapé, que muda de altura (quebra em duas linhas, a área segura)
  useLayoutEffect(() => {
    const r = rodape.current;
    if (!r || typeof ResizeObserver === 'undefined') return;
    const raiz = document.documentElement;
    const ro = new ResizeObserver(() => raiz.style.setProperty('--altura-do-rodape', `${Math.round(r.getBoundingClientRect().height)}px`));
    ro.observe(r);
    return () => {
      ro.disconnect();
      raiz.style.removeProperty('--altura-do-rodape');
    };
  }, []);
  return (
    <>
      <footer ref={rodape} className="estatisticas rodape-da-escrita" aria-label="Números do roteiro">
        <span className="tempo" title="O tempo: a locução e as falas das sonoras, no ritmo médio de chamada. É uma estimativa.">
          <Icone nome="relogio" tam={14} traco={2} /> <TempoEmNumero segundos={segundos} duracao={duracaoDaChamada(duracaoAlvoSeg, doc)} />
        </span>
        <span>
          <b>{nArtes}</b> {nArtes === 1 ? 'arte' : 'artes'}
        </span>
        <span className="dir atalhos-da-escrita">
          <span>
            <kbd>?</kbd> atalhos
          </span>
        </span>
      </footer>
      <Atalhos tela={escreve ? 'escrita' : 'leitura'} comenta={comenta} />
    </>
  );
}
