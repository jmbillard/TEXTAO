import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal, flushSync } from 'react-dom';
import type { Editor } from '@tiptap/react';
import { assinarPreferencias, escolhaDaFolha, lembrarFolha } from '../dados/armazenamento';
import type { FolhaDoRoteiro } from '../modelo/folhaDoRoteiro';
import type { Visao } from '../editor/colunas';
import { FundoDasFolhas, SeletorDaFolha, useFolhasA4 } from './FolhasA4';
import { MinimapaDoRoteiro } from './MinimapaDoRoteiro';
import { useGradeDosPontos } from './gradeDosPontos';
import { Icone, type NomeIcone } from './icones';
import { trocarAFolha } from './trocaDaFolha';

/* O que fica fora do texto na folha de escrita (#460), com as peças da revisão: o minimapa (`MinimapaDoRoteiro`) na
   coluna à esquerda da folha, cobrindo a folha inteira, as páginas A4 (`useFolhasA4` e `FundoDasFolhas`: o corte, o
   respiro e a sombra) e a grade dos pontos. As páginas valem no texto corrido (no Texto e na Folha); nas colunas, a
   folha é sempre contínua. No celular e no toque, a folha é sempre contínua, e o minimapa não aparece. A escolha
   Páginas | Contínua é a mesma folha da revisão (`roteiro.folha`), lembrada por pessoa. */

/** Abaixo do computador (a A4 encolhida dava páginas de poucas linhas) e no toque: a folha é sempre contínua. */
const SEM_PAGINAS = '(max-width: 1279px), (pointer: coarse)';
const SEM_PENDENTES: ReadonlySet<string> = new Set();

function useMedia(consulta: string) {
  const [bate, setBate] = useState(() => typeof matchMedia === 'function' && matchMedia(consulta).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const m = matchMedia(consulta);
    const mudou = () => setBate(m.matches);
    m.addEventListener('change', mudou);
    return () => m.removeEventListener('change', mudou);
  }, [consulta]);
  return bate;
}

/** A folha que a pessoa escolheu (a única, que na escrita se chama Contínua, ou as páginas A4), ao vivo. */
const useFolhaEscolhida = (): FolhaDoRoteiro => useSyncExternalStore(assinarPreferencias, escolhaDaFolha, escolhaDaFolha);

/** Dá para escolher as páginas nesta tela (o computador, sem o toque)? */
export const usePaginasNaEscrita = () => !useMedia(SEM_PAGINAS);

/** A folha de escrita, achada pelo editor. */
const folhaDe = (editor: Editor) => (editor.view.dom as HTMLElement).closest<HTMLElement>('article.folha-escrita');

/** A linha "Folha" do "···" da escrita: Páginas | Contínua (o `SeletorDaFolha` na forma do menu). Nas colunas, a folha
    é sempre contínua, e a linha diz isso. A troca anima como na revisão: a folha se corta nas páginas, ou elas se juntam. */
export function FolhaNoMenu({ editor, visao }: { editor: Editor | null; visao: Visao }) {
  const folha = useFolhaEscolhida();
  const escolher = (f: FolhaDoRoteiro) => {
    if (f === folha) return;
    const el = editor && !editor.isDestroyed && visao === 'texto' ? folhaDe(editor) : null;
    trocarAFolha(el, f === 'a4' ? 'separar' : 'juntar', () => flushSync(() => void lembrarFolha(f)));
  };
  return (
    <>
      <div className="folha-no-menu">
        <span className="folha-no-menu-rotulo">Folha</span>
        <SeletorDaFolha folha={folha} mudar={escolher} noMenu />
      </div>
      {visao === 'colunas' && <p className="folha-no-menu-nota">Nas colunas, a folha é sempre contínua.</p>}
    </>
  );
}

/** O que o "···" exporta (#460): o .docx igual à Folha, o PDF pela impressão, a lista de artes na área de transferência e
    os dados do roteiro (.json, que fica no menu por decisão do usuário, 16/12/2026). */
export type SaidaDaFolha = 'docx' | 'pdf' | 'lista' | 'json';

/** A linha "Exportar" do "···" da escrita: um título de grupo e as quatro saídas. */
export function ExportarNoMenu({ nome, visao, exportar }: { nome: string; visao: Visao; exportar: (saida: SaidaDaFolha) => void }) {
  const itens: { saida: SaidaDaFolha; icone: NomeIcone; titulo: string; arquivo?: string; dica?: string }[] = [
    { saida: 'docx', icone: 'arquivo', titulo: 'Roteiro em Word', arquivo: `${nome}.docx`, dica: `Igual à Folha, em ${visao === 'colunas' ? 'colunas' : 'texto'}` },
    { saida: 'pdf', icone: 'imprimir', titulo: 'Imprimir ou salvar em PDF' },
    { saida: 'lista', icone: 'copiar', titulo: 'Copiar lista de artes' },
    { saida: 'json', icone: 'arquivo', titulo: 'Dados do roteiro', arquivo: `${nome}.json`, dica: 'Os trechos, os tipos e a claquete, para outro programa' },
  ];
  return (
    <div className="exportar-no-menu" role="group" aria-label="Exportar">
      <p className="folha-no-menu-rotulo exportar-no-menu-titulo">Exportar</p>
      {itens.map((i) => (
        <button key={i.saida} type="button" role="menuitem" className={`menu-item${i.arquivo ? ' alto' : ''}`} data-saida={i.saida} onClick={() => exportar(i.saida)}>
          <span className="selo">
            <Icone nome={i.icone} tam={14} traco={2} />
          </span>
          <span className="menu-texto">
            {i.arquivo ? <strong>{i.titulo}</strong> : i.titulo}
            {i.arquivo && <small className="exportar-no-menu-arquivo">{i.arquivo}</small>}
            {i.dica && <small>{i.dica}</small>}
          </span>
        </button>
      ))}
    </div>
  );
}

export function ForaDaFolha({ editor, visao, naFolha, celular }: { editor: Editor; visao: Visao; naFolha: boolean; celular: boolean }) {
  const folha = useRef<HTMLElement | null>(null);
  const [artigo, setArtigo] = useState<HTMLElement | null>(null);
  const [versao, setVersao] = useState(0);
  useEffect(() => {
    folha.current = folhaDe(editor);
    setArtigo(folha.current);
    const contar = ({ transaction }: { transaction: { docChanged: boolean } }) => transaction.docChanged && setVersao((v) => v + 1);
    editor.on('transaction', contar);
    return () => void editor.off('transaction', contar);
  }, [editor]);
  useEffect(() => setVersao((v) => v + 1), [visao, naFolha]);
  const paginasAqui = usePaginasNaEscrita();
  const escolhida = useFolhaEscolhida();
  const paginas = useFolhasA4({ editor, folha, ligado: !!artigo && visao === 'texto' && paginasAqui && escolhida === 'a4', versao });
  // a cada render: a classe da folha é da TelaDeEscrita, e a troca dela (o modo Folha, a chegada) tirava a das páginas
  useLayoutEffect(() => {
    const a = folha.current;
    if (!a) return;
    a.classList.toggle('em-a4', !!paginas);
    a.style.minHeight = paginas ? `${paginas.n * (paginas.altura + paginas.respiro) - paginas.respiro}px` : '';
  });
  useGradeDosPontos(folha, artigo);
  if (!artigo) return null;
  // o minimapa é a primeira coluna da grade da escrita (`.escrita`), ao lado da folha: a faixa de cima, que começa nele,
  // fica alinhada com o conteúdo (o `e2e:folha-alinhada`)
  const colunaDaGrade = artigo.parentElement;
  return (
    <>
      {paginas && createPortal(<FundoDasFolhas paginas={paginas} />, artigo)}
      {!celular && colunaDaGrade && createPortal(<MinimapaDoRoteiro corpo={folha} pendentes={SEM_PENDENTES} versao={versao} visivel={!naFolha} folhaInteira />, colunaDaGrade)}
    </>
  );
}
