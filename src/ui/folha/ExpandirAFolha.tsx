/* O botão de expandir no canto de cima, à direita, da folha (o pedido de 19/12). O modo Folha (a folha focada, com a cara
   do .docx) saiu do seletor do layout e virou este botão: na escrita, o expandir; no modo Folha, o recolher, no mesmo
   lugar. Ele faz o mesmo que o atalho Ctrl+Shift+L; a Dock continua à vista no modo Folha, com o Texto · Colunas. */
import { useEffect } from 'react';
import { Icone } from '../icones';
import { pecaNova } from './pecaNova';
import { atalho } from '../util';
import { useFolha } from './folhaAberta';
import { algoAbertoPorCima } from './porCima';
import './dockDoEditor.css';

function Expandir() {
  const { naFolha, alternarFolha, busca, pinando, selecaoAVista } = useFolha();
  // P25 (teste de uso, 19/12/2026): o Esc sai do modo Folha, quando ele não tem outra coisa para fechar antes (um menu,
  // um balão, a busca, a barra da seleção, o pino) e o foco não está num campo
  const temAlgoAntes = busca.aberta || pinando;
  useEffect(() => {
    if (!naFolha) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.ctrlKey || e.metaKey || e.altKey) return;
      const foco = document.activeElement;
      if (foco instanceof HTMLInputElement || foco instanceof HTMLTextAreaElement || foco instanceof HTMLSelectElement) return;
      if (temAlgoAntes || selecaoAVista.current || algoAbertoPorCima()) return;
      alternarFolha();
    };
    // na captura, antes de quem fecha as coisas no mesmo Esc: o que estava aberto conta como aberto
    document.addEventListener('keydown', tecla, true);
    return () => document.removeEventListener('keydown', tecla, true);
  }, [naFolha, alternarFolha, temAlgoAntes, selecaoAVista]);
  // o nome fica, e o estado vai no aria-pressed (a análise de UI, 19/12)
  return (
    <button type="button" className="botao-icone pr-expandir" aria-label={naFolha ? 'Sair do modo Folha' : 'Ver só a folha (modo Folha)'} title={`${naFolha ? 'Sair do modo Folha' : 'Modo Folha: só a folha, focada'} (${atalho('Mod-Shift-l')})`} aria-pressed={naFolha} onClick={alternarFolha}>
      <Icone nome={naFolha ? 'recolher' : 'expandir'} tam={17} traco={2} />
    </button>
  );
}

export const ExpandirAFolha = pecaNova('ExpandirAFolha', Expandir, { como: 'span' });
