/* Peça nova: o botão de expandir no canto de cima, à direita, da folha (o pedido de 19/12). O modo Folha (a folha
   focada, com a cara do .docx) saiu do seletor do layout e virou este botão: na escrita, o expandir; no modo Folha, o
   recolher, no mesmo lugar. Ele faz o mesmo que o atalho Ctrl+Shift+L; a Dock continua à vista no modo Folha, com o
   Texto · Colunas (o seletor do "Sair da Folha" do app sai). */
import { useEffect, useRef, useState } from 'react';
import { Icone } from '../icones';
import { pecaNova } from './pecaNova';
import { atalho } from '../util';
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
  const trocarRef = useRef(trocar);
  trocarRef.current = trocar;
  // P25 (teste de uso, 19/12/2026): o Esc sai do modo Folha, quando ele não tem outra coisa para fechar antes (um menu,
  // um balão, a busca, a barra da seleção) e o foco não está num campo
  useEffect(() => {
    if (!naFolha) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.ctrlKey || e.metaKey || e.altKey) return;
      const foco = document.activeElement;
      if (foco instanceof HTMLInputElement || foco instanceof HTMLTextAreaElement || foco instanceof HTMLSelectElement) return;
      const aberto = [...document.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"], .balao-comentario.ativo, .pr-balao-na-folha, .pr-busca, .menu-do-tipo-solto, [data-peca-nova="BarraDaSelecao"][data-pr-visivel]')].some((el) => el.getClientRects().length > 0);
      if (aberto) return;
      trocarRef.current();
    };
    // na captura, antes de quem fecha as coisas no mesmo Esc: o que estava aberto conta como aberto
    document.addEventListener('keydown', tecla, true);
    return () => document.removeEventListener('keydown', tecla, true);
  }, [naFolha]);
  // o nome fica, e o estado vai no aria-pressed (a análise de UI, 19/12)
  return (
    <button type="button" className="botao-icone pr-expandir" aria-label={naFolha ? 'Sair do modo Folha' : 'Ver só a folha (modo Folha)'} title={`${naFolha ? 'Sair do modo Folha' : 'Modo Folha: só a folha, focada'} (${atalho('Mod-Shift-l')})`} aria-pressed={naFolha} onClick={trocar}>
      <Icone nome={naFolha ? 'recolher' : 'expandir'} tam={17} traco={2} />
    </button>
  );
}

export const ExpandirAFolha = pecaNova('ExpandirAFolha', Expandir, { como: 'span' });
