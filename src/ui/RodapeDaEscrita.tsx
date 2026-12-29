import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import type { Editor } from '@tiptap/core';
import { duracaoDaChamada, tempoDaChamada } from '../modelo/tempoDaChamada';
import { artesDoTexto } from '../modelo/trecho';
import { Atalhos } from './Atalhos';
import { useDocDoEditor } from './docDoEditor';
import { Icone } from './icones';
import { TempoEmNumero } from './ReguaDoTempo';
import { useFolhaAberta } from './folha/folhaAberta';
import { AtalhosDoRodape } from './folha/AtalhosDoRodape';

/* O rodapé da folha de escrita (saiu da `EscritaNaFolha`, #460): o relógio com o tempo num número só (D1a, o mesmo do
   cartão Tempo e da régua), as artes e, na ponta, os atalhos mais usados e a tecla do cartão com todos ("? atalhos"). */

/** A altura do rodapé da escrita agora (a `--altura-do-rodape`, que ele mesmo mede): quem fica acima dele (a Dock, a
    barra da seleção) mede por ela. Sem o rodapé, zero. */
export const alturaDoRodape = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--altura-do-rodape')) || 0;

export function RodapeDaEscrita({ editor, duracaoAlvoSeg, escreve = true, comenta = true, salvo }: { editor: Editor; duracaoAlvoSeg: number | null; escreve?: boolean; comenta?: boolean; /** a marca de salvo, ao lado do tempo (a do alto some com a folha rolada) */ salvo?: ReactNode }) {
  const doc = useDocDoEditor(editor).json;
  const { segundos, nArtes } = useMemo(() => ({ segundos: tempoDaChamada(doc).segundos, nArtes: artesDoTexto(doc).length }), [doc]);
  const duracao = useMemo(() => duracaoDaChamada(duracaoAlvoSeg, doc), [duracaoAlvoSeg, doc]);
  const rodape = useRef<HTMLElement>(null);
  const folha = useFolhaAberta();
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
        {/* P19 (teste de uso, 19/12/2026): o tempo do rodapé abre a lista Tempo (a Dock mostra, desdobra e rola até ela) */}
        <span className="tempo">
          <button type="button" className="rodape-tempo" title="O tempo estimado: a locução e as falas das sonoras, no ritmo médio de chamada. Clique para abrir o Tempo" onClick={() => folha?.listas.abrir('tempo')}>
            <Icone nome="relogio" tam={14} traco={2} /> <TempoEmNumero segundos={segundos} duracao={duracao} />
          </button>
        </span>
        <span>
          <b>{nArtes}</b> {nArtes === 1 ? 'arte' : 'artes'}
        </span>
        {salvo && <span aria-hidden="true">{salvo}</span>}
        <span className="dir atalhos-da-escrita">
          <span>
            <kbd>?</kbd> atalhos
          </span>
          {/* antes do "? atalhos" na tela (o CSS põe na frente) */}
          {folha && <AtalhosDoRodape />}
        </span>
      </footer>
      <Atalhos tela={escreve ? 'escrita' : 'leitura'} comenta={comenta} workspace={folha?.workspace} />
    </>
  );
}
