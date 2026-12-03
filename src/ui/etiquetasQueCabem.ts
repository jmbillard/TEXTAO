import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';

/**
 * A etiqueta do cursor do colega (o nome, no `CollaborationCursor`) que cabe na folha (#435), a mesma regra na escrita
 * e na revisão: ela abre para a direita da barra do cursor; onde passaria da borda direita do texto (ou da tela), vira
 * para a esquerda da barra (`para-a-esquerda`, o desenho está em `estilos.css`), para não vazar. Confere a cada mudança
 * do editor (o cursor do colega que anda é uma), no quadro seguinte, com as medidas já na tela.
 */
export const EtiquetasQueCabem = Extension.create({
  name: 'etiquetasQueCabem',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        view: () => {
          let pedido = 0;
          return {
            update: (view) => {
              cancelAnimationFrame(pedido);
              pedido = requestAnimationFrame(() => caberNoTexto(view.dom));
            },
            destroy: () => cancelAnimationFrame(pedido),
          };
        },
      }),
    ];
  },
});

function caberNoTexto(texto: HTMLElement) {
  const etiquetas = texto.querySelectorAll<HTMLElement>('.collaboration-cursor__label');
  if (!etiquetas.length) return;
  const limite = Math.min(texto.getBoundingClientRect().right, document.documentElement.clientWidth);
  // mede todas antes de mudar alguma (uma leitura só do layout)
  const viradas = [...etiquetas].map((etiqueta) => {
    const naBarra = etiqueta.parentElement?.getBoundingClientRect().left ?? 0;
    return naBarra + etiqueta.offsetWidth > limite && naBarra - etiqueta.offsetWidth >= 0;
  });
  etiquetas.forEach((etiqueta, i) => etiqueta.classList.toggle('para-a-esquerda', viradas[i]));
}
