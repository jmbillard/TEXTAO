/* Peça nova: o botão de expandir no canto de cima, à direita, da folha (o pedido de 19/12). O modo Folha (a folha
   focada, com a cara do .docx) saiu do seletor do layout e virou este botão: na escrita, o expandir; no modo Folha, o
   recolher, no mesmo lugar. Ele faz o mesmo que o atalho Ctrl+Shift+L; a Dock continua à vista no modo Folha, com o
   Texto · Colunas (o seletor do "Sair da Folha" do app sai). */
import { useEffect, useState } from 'react';
import { Icone } from '../../../src/ui/icones';
import { pecaNova } from '../base/pecaNova';
import { atalho } from '../../../src/ui/util';
import './dockDoEditor.css';

function Expandir({ artigo }: { artigo: HTMLElement }) {
  const [naFolha, setNaFolha] = useState(() => artigo.classList.contains('modo-folha'));
  useEffect(() => {
    const ler = () => setNaFolha(artigo.classList.contains('modo-folha'));
    const o = new MutationObserver(ler);
    o.observe(artigo, { attributes: true, attributeFilter: ['class'] });
    ler();
    return () => o.disconnect();
  }, [artigo]);
  const trocar = () => {
    if (naFolha) document.querySelector<HTMLButtonElement>('.sair-da-folha .botao.primario')?.click();
    else document.querySelector<HTMLButtonElement>('.escrita-ver-seletor [data-ver="folha"]')?.click();
  };
  // o nome fica, e o estado vai no aria-pressed (a análise de UI, 19/12)
  return (
    <button type="button" className="botao-icone pr-expandir" aria-label={naFolha ? 'Sair do modo Folha' : 'Ver só a folha (modo Folha)'} title={`${naFolha ? 'Sair do modo Folha' : 'Modo Folha: só a folha, focada'} (${atalho('Mod-Shift-l')})`} aria-pressed={naFolha} onClick={trocar}>
      <Icone nome={naFolha ? 'recolher' : 'expandir'} tam={17} traco={2} />
    </button>
  );
}

export const ExpandirAFolha = pecaNova('ExpandirAFolha', Expandir, { como: 'span' });
