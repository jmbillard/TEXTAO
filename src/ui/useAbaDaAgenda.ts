import { useState } from 'react';
import { CRITERIOS } from './fila';
import type { AbaDaAgenda } from './topoDaAgenda';

const CHAVE_DA_ABA = 'promeiro:criterio';
const COM_O_BANCO: readonly AbaDaAgenda[] = [...CRITERIOS, 'banco'];

/** A aba, se ela está entre as que a pessoa vê; senão, a exibição. */
const entre = (aba: string | null, opcoes: readonly AbaDaAgenda[]): AbaDaAgenda => opcoes.find((o) => o === aba) ?? 'exibicao';

/** A aba da Agenda que a pessoa escolheu por último, guardada no navegador, entre as que ela vê: o "banco" guardado
    por quem não vê o banco de atrações (#510) é a exibição, como sem escolha. */
export function abaLembrada(opcoes: readonly AbaDaAgenda[]): AbaDaAgenda {
  try {
    return entre(localStorage.getItem(CHAVE_DA_ABA), opcoes);
  } catch {
    return 'exibicao';
  }
}

/** Guarda a aba escolhida no navegador e a devolve. */
function lembrar(aba: AbaDaAgenda): AbaDaAgenda {
  try {
    localStorage.setItem(CHAVE_DA_ABA, aba);
  } catch {
    /* sem armazenamento: vale só nesta sessão */
  }
  return aba;
}

/**
 * A aba da Agenda da Fila: o critério (exibição, entrada ou entrega) ou, para quem vê a Configuração › Atrações (as
 * mesmas permissões da ficha), o banco de atrações (#510), como o banco na agenda de filmes. A escolha fica no
 * navegador. Entre o banco e a agenda, a lupa troca de lugar: trocar limpa a busca. Sem a permissão, o banco escolhido
 * vale como a exibição, sem limpar nada. `pedida`: a aba que quem chega pede (o "Abrir o banco" da Configuração).
 */
export function useAbaDaAgenda(verBanco: boolean, limparABusca: () => void, pedida?: AbaDaAgenda) {
  const opcoes = verBanco ? COM_O_BANCO : CRITERIOS;
  const [escolhida, setEscolhida] = useState(() => (pedida && opcoes.includes(pedida) ? lembrar(pedida) : abaLembrada(opcoes)));
  const atual = entre(escolhida, opcoes);
  const mudar = (a: AbaDaAgenda) => {
    if (a === atual) return;
    setEscolhida(lembrar(a));
    if (a === 'banco' || atual === 'banco') limparABusca();
  };
  return { atual, opcoes, mudar };
}
