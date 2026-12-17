/**
 * Onde mora o redator na revisão: o campo da escolha (a bolinha tracejada e o "escolher", ou o "Trocar o redator") fica
 * no último campo da claquete (`RedatorDaRevisao`, #343). O "Escolher" do "Sem redator" (Para revisar) e o tour da revisão
 * acham o campo e a lista de nomes por estes seletores, que seguem a peça (#411).
 */
import { semMovimento } from './util';

/** O botão do campo do redator (abre a lista de nomes). */
export const CAMPO_DO_REDATOR = '.ir-redator .escolha-nome-valor[aria-label^="Redator"]';
/** A lista de nomes do redator, aberta. */
export const LISTA_DE_REDATORES = '.ir-redator .escolha-nome-menu[aria-label="Escolher redator"]';
/** O redator escolhido: a bolinha da pessoa no lugar do campo. */
export const REDATOR_ESCOLHIDO = '.ir-redator .cu-pessoa';

/** O "Escolher" do "Sem redator": abre a lista de nomes (no celular, rola até o campo antes). */
export function abrirEscolhaDoRedator(celular: boolean) {
  const campo = document.querySelector<HTMLButtonElement>(CAMPO_DO_REDATOR);
  if (celular) campo?.scrollIntoView({ block: 'center', behavior: semMovimento() ? 'auto' : 'smooth' });
  campo?.click();
}
