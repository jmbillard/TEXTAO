/* O foco depois que um item sai da lista (o das Pendências e o do card que muda de coluna nas Produções da edição): vai a
   um vizinho, e não ao corpo da página. */
import { focarPelaTela } from './util';
import { DURACAO_VAGA } from './vagas';

/** O foco espera a vaga que fecha e a que abre, com folga para a máquina ocupada. */
const ESPERA_DO_FOCO = 4 * DURACAO_VAGA;

/** O que recebe o foco: o próprio elemento ou o primeiro de dentro dele. */
const FOCAVEL = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]';

/** O foco vai ao primeiro vivo (fora de uma vaga que fecha e não desligado) entre os seletores, na ordem; vale o que o
    foco de fato alcançou. */
export function focarOPrimeiro(raiz: HTMLElement, seletores: string[]) {
  for (const s of seletores)
    for (const x of raiz.querySelectorAll<HTMLElement>(s)) {
      const el = x.matches(FOCAVEL) ? x : x.querySelector<HTMLElement>(FOCAVEL);
      if (!el || el.closest('.saindo')) continue;
      focarPelaTela(el);
      if (document.activeElement === el) return true;
    }
  return false;
}

/** O foco de ninguém: no corpo da página ou no item que sai (a vaga que fecha). */
export const focoSolto = () => !document.activeElement || document.activeElement === document.body || !!document.activeElement.closest('.saindo');

/** Como o `focarOPrimeiro`; sem nenhum na tela ainda (o fim da lista só entra quando a última vaga fecha), espera ele
    aparecer, enquanto ninguém pôs o foco em outro lugar. */
export function focarQuandoAparecer(raiz: HTMLElement, seletores: string[]) {
  if (focarOPrimeiro(raiz, seletores)) return;
  const mo = new MutationObserver(() => {
    if (!focoSolto() || focarOPrimeiro(raiz, seletores)) mo.disconnect();
  });
  // o controle desligado enquanto o passo vai religa sem mudar a árvore
  mo.observe(raiz, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
  setTimeout(() => mo.disconnect(), ESPERA_DO_FOCO);
}
