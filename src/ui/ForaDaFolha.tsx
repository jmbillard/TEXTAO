import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from '@tiptap/react';
import { assinarPreferencias, escolhaDaFolha } from '../dados/armazenamento';
import { SEM_PAGINAS } from './folha/estadoDaFolha';
import type { FolhaDoRoteiro } from '../modelo/folhaDoRoteiro';
import type { Visao } from '../editor/colunas';
import { usePresenca } from './BuscaDasProducoes';
import { FundoDasFolhas, useFolhasA4 } from './FolhasA4';
import { MinimapaDoRoteiro } from './MinimapaDoRoteiro';
import { useGradeDosPontos } from './gradeDosPontos';
import { Icone, type NomeIcone } from './icones';
import { msDoToken } from './msDoToken';
import { useMedia } from './useMedia';

/* O que fica fora do texto na folha de escrita (#460), com as peças da revisão: o minimapa (`MinimapaDoRoteiro`) na
   coluna à esquerda da folha, cobrindo a folha inteira, as páginas A4 (`useFolhasA4` e `FundoDasFolhas`: o corte, o
   respiro e a sombra) e a grade dos pontos. As páginas valem no texto corrido (no Texto e na Folha); nas colunas, a
   folha também tem páginas (19/12/2026), com as duas colunas quebrando juntas. No celular e no toque, a folha é sempre contínua, e o minimapa não aparece. A escolha
   Páginas | Contínua é a mesma folha da revisão (`roteiro.folha`), lembrada por pessoa. */

const SEM_PENDENTES: ReadonlySet<string> = new Set();

/** A folha que a pessoa escolheu (a única, que na escrita se chama Contínua, ou as páginas A4), ao vivo. */
export const useFolhaEscolhida = (): FolhaDoRoteiro => useSyncExternalStore(assinarPreferencias, escolhaDaFolha, escolhaDaFolha);

/** Dá para escolher as páginas nesta tela (o computador, sem o toque)? */
export const usePaginasNaEscrita = () => !useMedia(SEM_PAGINAS);

/** O que o "···" exporta (#460): o .docx igual à Folha, o PDF pela impressão, a lista de artes na área de transferência e
    os dados do roteiro (.json, que fica no menu por decisão do usuário, 16/12/2026). */
export type SaidaDaFolha = 'docx' | 'pdf' | 'lista' | 'json';

/** A linha "Exportar" do "···" da escrita e da revisão: um título de grupo e as quatro saídas. Sem `visao` (a revisão),
    o .docx sai no padrão, com a lista de artes. */
export function ExportarNoMenu({ nome, visao, exportar }: { nome: string; visao?: Visao; exportar: (saida: SaidaDaFolha) => void }) {
  // 19/12/2026 ("muito texto nesse menu"): uma linha por item; o arquivo e o que ele leva ficam na dica
  const itens: { saida: SaidaDaFolha; icone: NomeIcone; titulo: string; dica?: string }[] = [
    { saida: 'docx', icone: 'arquivo', titulo: 'Roteiro em Word', dica: visao ? `${nome}.docx: igual à Folha, em ${visao === 'colunas' ? 'colunas' : 'texto'}` : `${nome}.docx: padronizado, com a lista de artes no fim` },
    { saida: 'pdf', icone: 'imprimir', titulo: 'Imprimir ou salvar em PDF' },
    { saida: 'lista', icone: 'copiar', titulo: 'Copiar lista de artes' },
    { saida: 'json', icone: 'arquivo', titulo: 'Dados do roteiro', dica: `${nome}.json: os trechos, os tipos e a claquete, para outro programa` },
  ];
  return (
    <div className="exportar-no-menu" role="group" aria-label="Exportar">
      <p className="folha-no-menu-rotulo exportar-no-menu-titulo">Exportar</p>
      {itens.map((i) => (
        <button key={i.saida} type="button" role="menuitem" className="menu-item" data-saida={i.saida} title={i.dica} onClick={() => exportar(i.saida)}>
          <span className="selo">
            <Icone nome={i.icone} tam={14} traco={2} />
          </span>
          <span className="menu-texto">{i.titulo}</span>
        </button>
      ))}
    </div>
  );
}

/** `artigo`: a folha; `mapa`: o minimapa à vista (a Dock liga e desliga). Fica dentro da grade da escrita (o `main`),
    antes da folha: o minimapa é um filho dela. */
export function ForaDaFolha({ editor, visao, naFolha, celular, artigo, mapa }: { editor: Editor; visao: Visao; naFolha: boolean; celular: boolean; artigo: HTMLElement | null; mapa: boolean }) {
  const folha = useRef<HTMLElement | null>(artigo);
  folha.current = artigo;
  const [versao, setVersao] = useState(0);
  useEffect(() => {
    const contar = ({ transaction }: { transaction: { docChanged: boolean } }) => transaction.docChanged && setVersao((v) => v + 1);
    editor.on('transaction', contar);
    return () => void editor.off('transaction', contar);
  }, [editor]);
  useEffect(() => setVersao((v) => v + 1), [visao, naFolha]);
  const paginasAqui = usePaginasNaEscrita();
  const escolhida = useFolhaEscolhida();
  // 19/12/2026 (Jean: "não faz sentido ter a opção de imprimir e não ver como fica na tela"): as páginas também nas
  // Colunas, com as duas colunas quebrando juntas
  const paginas = useFolhasA4({ editor, folha, ligado: !!artigo && paginasAqui && escolhida === 'a4', versao, grade: visao === 'colunas' });
  // a cada render: a classe da folha é da TelaDeEscrita, e a troca dela (o modo Folha, a chegada) tirava a das páginas
  useLayoutEffect(() => {
    const a = folha.current;
    if (!a) return;
    a.classList.toggle('em-a4', !!paginas);
    a.style.minHeight = paginas ? `${paginas.n * (paginas.altura + paginas.respiro) - paginas.respiro}px` : '';
  });
  useGradeDosPontos(folha, artigo);
  // escondido no menu da folha, o mapa sai com a animação dele enquanto a folha desliza para o lugar
  const noMapa = usePresenca(mapa, msDoToken('--minimapa'));
  if (!artigo) return null;
  // o minimapa é a primeira coluna da grade da escrita (`.escrita`), ao lado da folha: a faixa de cima, que começa nele,
  // fica alinhada com o conteúdo (o `e2e:folha-alinhada`)
  return (
    <>
      {paginas && createPortal(<FundoDasFolhas paginas={paginas} />, artigo)}
      {!celular && noMapa.montado && <MinimapaDoRoteiro corpo={folha} pendentes={SEM_PENDENTES} versao={versao} visivel={!naFolha && !noMapa.saindo} folhaInteira />}
    </>
  );
}
