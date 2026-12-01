/* O .docx original como o Word mostra (tabelas, sublinhado, cores, imagens), só para ver, com as artes do roteiro
   pintadas por cima. Fica num módulo à parte: o docx-editor é grande e só carrega quando alguém abre o original. */
import { useCallback, useEffect, useRef } from 'react';
import { DocxEditor, useHighlights } from '@docx-editor.dev/react';
import '@docx-editor.dev/core/styles/editor.css';
import './VisorDocx.css';

type EditorComBusca = { findMatches(q: readonly string[], o?: { matchCase?: boolean; wholeWord?: boolean }): readonly (readonly unknown[])[] };

/** As artes marcadas no PROMeiro, achadas no texto do original e pintadas com a cor da arte. */
function Realces({ artes }: { artes: string[] }) {
  const chave = artes.join('\u0001');
  const achar = useCallback(
    (editor: unknown) => (artes.length ? ((editor as EditorComBusca).findMatches(artes, { matchCase: false }).flat() as never[]) : []),
    [chave], // eslint-disable-line react-hooks/exhaustive-deps
  );
  useHighlights('artes-promeiro', achar, { color: 'var(--realce-original)', className: 'realce-original' });
  return null;
}

/** As faixas das bordas das tabelas, com a espessura que o Word deu. */
const FAIXAS = '.docx-table-border-edge-stroke, .docx-table-border-double-stroke, .docx-table-border-triple-stroke';

/**
 * A espessura de cada faixa de borda (#307), na `--t` dela, para o CSS engrossar a faixa fina por igual em volta do
 * lugar dela (VisorDocx.css): a horizontal tem a espessura na altura, a vertical na largura. O docx-editor desenha as
 * tabelas depois e de novo a cada zoom: as faixas novas ganham a `--t` quando chegam.
 */
function useEspessuraDasFaixas() {
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const raiz = caixa.current;
    if (!raiz) return;
    const marcar = () => {
      for (const f of raiz.querySelectorAll<HTMLElement>(FAIXAS)) {
        const t = f.dataset.edge === 'top' || f.dataset.edge === 'bottom' ? f.style.height : f.style.width;
        if (t && f.style.getPropertyValue('--t') !== t) f.style.setProperty('--t', t);
      }
      raiz.toggleAttribute('data-faixas-medidas', true);
    };
    marcar();
    const mo = new MutationObserver(marcar);
    mo.observe(raiz, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
    return () => mo.disconnect();
  }, []);
  return caixa;
}

/** `inteira` (#306): as páginas na largura da coluna, sem a rolagem dentro do visor (quem rola é a tela), como as do
    PDF; sem ela, o visor da comparação, com a altura dele e a rolagem por dentro. */
export default function VisorDocx({ dados, artes, inteira = false }: { dados: Uint8Array; artes: string[]; inteira?: boolean }) {
  const caixa = useEspessuraDasFaixas();
  return (
    <div ref={caixa} className={`visor-docx${inteira ? ' inteira' : ''}`}>
      <DocxEditor.Root document={dados} mode="view" locale="pt-BR" zoomMode={{ type: 'fit', fit: 'pageWidth', maxZoom: inteira ? 2 : 1 }} popups={{}}>
        <Realces artes={artes} />
        <DocxEditor.Viewport>
          <DocxEditor.Content />
        </DocxEditor.Viewport>
      </DocxEditor.Root>
    </div>
  );
}
