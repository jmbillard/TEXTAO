import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { Editor } from '@tiptap/react';
import { blocosDoTexto, CHAVE_DAS_FOLHAS, faixasDaGrade, pluginDasFolhas, porAsQuebras, quebrasAgora, type QuebraNoDoc } from '../editor/folhasA4';
import { medidasDoA4, paginasAte, quebrasDasFolhas, type FolhaDoRoteiro, type MedidasDasPaginas } from '../modelo/folhaDoRoteiro';
import { SeletorComIcones } from './IconeDoSeletor';
import { Icone } from './icones';
import { trocandoAFolha } from './trocaDaFolha';
import './folhasA4.css';

/* As páginas A4 no editor do roteiro (#257): com `ligado`, mede a altura dos blocos do texto e põe os vãos das quebras
   (decorações, só de ver) e desenha as folhas atrás do texto, com o respiro e a sombra de cada uma. A medida espera a
   digitação parar (nunca a cada tecla): no meio dela, os vãos andam com o texto. Desligado, tira os vãos. */

/** O tempo sem mudança no texto antes de medir de novo. */
const PAUSA_MS = 280;

export interface PaginasNaTela extends MedidasDasPaginas {
  n: number;
}

export function useFolhasA4({ editor, folha, ligado, versao, grade = false }: { editor: Editor | null; folha: RefObject<HTMLElement | null>; ligado: boolean; versao: number; /** as Colunas: a quebra desce a faixa da grade inteira (19/12/2026) */ grade?: boolean }): PaginasNaTela | null {
  const gradeAgora = useRef(grade);
  gradeAgora.current = grade;
  const [paginas, setPaginas] = useState<PaginasNaTela | null>(null);
  const ligadoAgora = useRef(ligado);
  ligadoAgora.current = ligado;
  // a altura que mudou pelos vãos que a própria medida pôs não pede outra medida
  const proprio = useRef(false);

  // o plugin das quebras entra no editor uma vez (e sai com ele)
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.registerPlugin(pluginDasFolhas());
    return () => {
      if (!editor.isDestroyed) editor.unregisterPlugin(CHAVE_DAS_FOLHAS);
    };
  }, [editor]);

  /** `agora`: as páginas valem já (a troca Coluna ⇄ Página, #393, mede o lugar final de tudo logo depois dela). */
  const medir = useCallback((agora = false) => {
    const a = folha.current;
    if (!editor || editor.isDestroyed || !a || !CHAVE_DAS_FOLHAS.getState(editor.view.state)) return;
    const view = editor.view;
    // #393: no meio da troca Coluna ⇄ Página o texto está deslocado: mede de novo quando ela acabar
    if (!agora && trocandoAFolha()) {
      window.setTimeout(() => medir(), PAUSA_MS);
      return;
    }
    const antes = quebrasAgora(view);
    // a margem posta nas células vazias das Colunas sai quando as páginas ou as Colunas saem
    if (!ligadoAgora.current || !gradeAgora.current)
      for (const el of (view.dom as HTMLElement).querySelectorAll<HTMLElement>(':scope > .celula-vazia[data-quebra-de-folha]')) {
        el.style.marginTop = '';
        el.removeAttribute('data-quebra-de-folha');
      }
    if (!ligadoAgora.current) {
      if (antes.length) {
        proprio.current = true;
        porAsQuebras(view, []);
      }
      setPaginas(null);
      return;
    }
    const m = medidasDoA4(a.offsetWidth);
    const blocos = blocosDoTexto(view);
    if (!blocos.length) return;
    const caixa = a.getBoundingClientRect();
    let novas: QuebraNoDoc[];
    if (gradeAgora.current) {
      // as Colunas (19/12/2026): a altura de cada faixa da grade, do alto dela (sem a margem da quebra que ela já tem)
      // ao alto da seguinte; a última, até o pé do bloco mais baixo
      // as células vazias da grade (widgets das Colunas) entram nas faixas e descem com elas, pela margem posta aqui
      const celulas = [...(view.dom as HTMLElement).querySelectorAll<HTMLElement>(':scope > .celula-vazia')].map((el) => ({ pos: -1, el }));
      const faixas = faixasDaGrade([...blocos, ...celulas]);
      const margem = (el: HTMLElement) => (el.hasAttribute('data-quebra-de-folha') ? parseFloat(el.style.marginTop) || 0 : 0);
      // o alto de cada faixa na tela (já com a margem da quebra dela) e essa margem: a altura de uma faixa vai do alto dela
      // ao alto que a seguinte teria sem a própria margem
      const reais = faixas.map((f) => Math.min(...f.map(({ el }) => el.getBoundingClientRect().top)));
      const margens = faixas.map((f) => Math.max(0, ...f.map(({ el }) => margem(el))));
      const pe = Math.max(...[...blocos, ...celulas].map(({ el }) => el.getBoundingClientRect().bottom));
      const alturas = faixas.map((_, i) => (i + 1 < faixas.length ? reais[i + 1] - margens[i + 1] : pe) - reais[i]);
      const { quebras } = quebrasDasFolhas(alturas, reais[0] - margens[0] - caixa.top, m);
      const doDoc = (f: { pos: number }[]) => f.filter((b) => b.pos >= 0).map((b) => b.pos);
      novas = quebras.filter((q) => doDoc(faixas[q.antes]).length).map((q) => ({ pos: doDoc(faixas[q.antes])[0], altura: q.altura, blocos: doDoc(faixas[q.antes]) }));
      const naCelula = new Map<HTMLElement, number>();
      for (const q of quebras) for (const { el, pos } of faixas[q.antes]) if (pos < 0) naCelula.set(el, q.altura);
      for (const { el } of celulas) {
        const h = naCelula.get(el);
        if (h) {
          el.style.marginTop = `${h}px`;
          el.setAttribute('data-quebra-de-folha', '');
        } else if (el.hasAttribute('data-quebra-de-folha')) {
          el.style.marginTop = '';
          el.removeAttribute('data-quebra-de-folha');
        }
      }
    } else {
      // a altura de cada bloco, com as margens dele (sem os vãos, que são elementos à parte)
      const alturas = blocos.map(({ el }) => {
        const cs = getComputedStyle(el);
        return el.offsetHeight + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0);
      });
      const primeiro = blocos[0].el;
      const inicio = primeiro.getBoundingClientRect().top - caixa.top - (parseFloat(getComputedStyle(primeiro).marginTop) || 0);
      const { quebras } = quebrasDasFolhas(alturas, inicio, m);
      novas = quebras.map((q) => ({ pos: blocos[q.antes].pos, altura: q.altura }));
    }
    const iguais = novas.length === antes.length && novas.every((q, i) => q.pos === antes[i].pos && Math.abs(q.altura - antes[i].altura) < 1 && String(q.blocos) === String(antes[i].blocos));
    if (!iguais) {
      proprio.current = true;
      porAsQuebras(view, novas);
    }
    // as páginas cobrem tudo o que está na folha (o cabeçalho, o texto com os vãos, o fim e a decupagem)
    const contar = () => {
      if (!ligadoAgora.current) return;
      // (só os elementos de HTML: a camada dos riscos é um <svg>, sem offsetTop)
      const fundo = [...a.children].filter((c): c is HTMLElement => c instanceof HTMLElement && !c.classList.contains('folhas-a4-fundo') && !c.classList.contains('minimapa-trilho'));
      const fim = Math.max(0, ...fundo.map((c) => c.offsetTop + c.offsetHeight));
      const n = paginasAte(fim, m);
      setPaginas((x) => (x && x.n === n && x.altura === m.altura && x.margem === m.margem ? x : { ...m, n }));
    };
    if (agora) contar();
    else requestAnimationFrame(contar);
  }, [editor, folha]);

  // ligar e desligar: na hora, com as páginas no mesmo quadro (a troca anima do lugar final, #393)
  useLayoutEffect(() => {
    medir(true);
  }, [ligado, medir]);
  // o texto mudou: depois da pausa
  useEffect(() => {
    if (!ligado) return;
    const t = setTimeout(() => medir(), PAUSA_MS);
    return () => clearTimeout(t);
  }, [versao, ligado, medir]);
  // a largura mudou, o texto de outra pessoa chegou (a altura), as fontes chegaram: depois da pausa
  useEffect(() => {
    const a = folha.current;
    const texto = editor && !editor.isDestroyed ? (editor.view.dom as HTMLElement) : null;
    if (!a || !ligado) return;
    let espera = 0;
    let largura = a.offsetWidth;
    let altura = texto?.offsetHeight ?? 0;
    const depois = () => {
      clearTimeout(espera);
      espera = window.setTimeout(() => medir(), PAUSA_MS);
    };
    const ro =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            // os vãos que a própria medida põe mudam a altura: só a mudança que não veio deles mede de novo
            const l = a.offsetWidth;
            const h = texto?.offsetHeight ?? 0;
            if (l !== largura) depois();
            else if (Math.abs(h - altura) > 2 && !proprio.current) depois();
            proprio.current = false;
            largura = l;
            altura = h;
          });
    ro?.observe(a);
    if (texto) ro?.observe(texto);
    let vivo = true;
    document.fonts?.ready.then(() => vivo && depois());
    return () => {
      vivo = false;
      clearTimeout(espera);
      ro?.disconnect();
    };
  }, [folha, editor, ligado, medir]);

  return ligado ? paginas : null;
}

/** As folhas atrás do texto, uma por página, com o respiro entre elas. */
export function FundoDasFolhas({ paginas }: { paginas: PaginasNaTela }) {
  return (
    <div className="folhas-a4-fundo" aria-hidden="true">
      {Array.from({ length: paginas.n }, (_, k) => (
        <div key={k} className="folha-a4" style={{ top: k * (paginas.altura + paginas.respiro), height: paginas.altura }} />
      ))}
    </div>
  );
}

/**
 * O seletor da folha, no canto da folha (#257): Coluna | Página (#279: a folha única, uma coluna comprida, ou as páginas
 * A4). Os ids (`unica`, `a4`) são os da preferência gravada. `noMenu` (#460): a forma do "···" da escrita, Páginas |
 * Contínua, a mesma escolha com os nomes da escrita.
 */
export function SeletorDaFolha({ folha, mudar, noMenu = false }: { folha: FolhaDoRoteiro; mudar: (f: FolhaDoRoteiro) => void; noMenu?: boolean }) {
  return (
    <SeletorComIcones
      rotulo={noMenu ? 'A folha em páginas ou contínua' : 'A folha'}
      className={noMenu ? 'folha-do-texto no-menu' : 'folha-do-texto'}
      dado="folha"
      escolhida={folha}
      escolher={mudar}
      opcoes={
        noMenu
          ? [
              { id: 'a4', nome: 'Páginas', icone: <Icone nome="paginas" tam={14} traco={2} />, dica: 'Páginas A4, como sai na impressão' },
              { id: 'unica', nome: 'Contínua', icone: <Icone nome="continua" tam={14} traco={2} />, dica: 'Uma folha só, comprida' },
            ]
          : [
              { id: 'unica', nome: 'Coluna', icone: <Icone nome="continua" tam={14} traco={2} />, dica: 'Coluna: o texto numa folha só, comprida' },
              { id: 'a4', nome: 'Página', icone: <Icone nome="paginas" tam={14} traco={2} />, dica: 'Página: o texto dividido em páginas A4' },
            ]
      }
    />
  );
}
