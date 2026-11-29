/* A folha do roteiro no editor (#257): a folha única (uma folha só, comprida, na vertical) ou dividida em páginas A4. A
   divisão é só de ver: o documento é um só, e a quebra entre as páginas é um respiro posto antes do bloco que não cabe
   na página (a medida das alturas dos blocos, feita fora da digitação). Imprimir e exportar o PDF não mudam. A escolha
   fica por pessoa (a preferência `roteiro.folha`). Regra pura, sem rede; só sintaxe que o Node apaga (o servidor
   confere a preferência com ela). */

export type FolhaDoRoteiro = 'unica' | 'a4';
export const FOLHAS_DO_ROTEIRO: readonly FolhaDoRoteiro[] = ['unica', 'a4'];
/** Sem escolha: a folha única. */
export const FOLHA_DE_FABRICA: FolhaDoRoteiro = 'unica';
/** A chave das preferências da pessoa com a folha do editor. */
export const CHAVE_DA_FOLHA = 'roteiro.folha';

/** A recusa do valor da preferência: '' quando vale. */
export const recusaDaFolha = (valor: unknown): string => ((FOLHAS_DO_ROTEIRO as readonly unknown[]).includes(valor) ? '' : 'Folha do roteiro inválida: mande unica ou a4.');
/** A folha que a pessoa escolheu; a que não vale conta como nenhuma. */
export const folhaDe = (preferencias: Record<string, unknown> | undefined): FolhaDoRoteiro => {
  const v = preferencias?.[CHAVE_DA_FOLHA];
  return recusaDaFolha(v) ? FOLHA_DE_FABRICA : (v as FolhaDoRoteiro);
};

/** A proporção do A4 (a altura sobre a largura) e a margem de cima e de baixo (2,5 cm de 21 cm de largura). */
export const PROPORCAO_DO_A4 = 297 / 210;
export const MARGEM_DO_A4 = 25 / 210;

/** As medidas das páginas, em px, pela largura da folha na tela. */
export interface MedidasDasPaginas {
  /** a altura da página */
  altura: number;
  /** a margem de cima e a de baixo */
  margem: number;
  /** o respiro entre uma página e a outra */
  respiro: number;
}

export const medidasDoA4 = (largura: number, respiro = 28): MedidasDasPaginas => ({ altura: Math.round(largura * PROPORCAO_DO_A4), margem: Math.round(largura * MARGEM_DO_A4), respiro });

/** Uma quebra: antes do bloco `antes` (o índice dele), um vão da `altura` que leva o bloco ao alto da página seguinte. */
export interface QuebraDeFolha {
  antes: number;
  altura: number;
}

/**
 * Onde as páginas quebram: os blocos do texto (a altura de cada um, em ordem, sem os vãos), a partir de `inicio` (o alto
 * do texto na primeira página, que já tem o cabeçalho da folha em cima). O bloco que passa do fim da área da página vai
 * para a seguinte (o vão cobre o resto da página, a margem de baixo, o respiro e a margem de cima); o bloco maior que a
 * página fica onde está e passa (não há como partir um parágrafo). Devolve as quebras e o fim do texto (para contar as
 * páginas com o que vem depois dele).
 */
export function quebrasDasFolhas(alturas: readonly number[], inicio: number, m: MedidasDasPaginas): { quebras: QuebraDeFolha[]; fim: number } {
  const passo = m.altura + m.respiro;
  const quebras: QuebraDeFolha[] = [];
  let y = inicio;
  let pagina = Math.max(0, Math.floor(inicio / passo));
  const fimDaArea = (k: number) => k * passo + m.altura - m.margem;
  const comecoDaArea = (k: number) => k * passo + m.margem;
  const quebrar = (i: number, novo: number) => {
    if (novo > y + 0.5) quebras.push({ antes: i, altura: Math.round(novo - y) });
    y = Math.max(y, novo);
  };
  alturas.forEach((h, i) => {
    if (y >= fimDaArea(pagina) - 0.5) {
      // o bloco começaria na margem de baixo ou no respiro (o de cima acabou rente ao fim, ou passou, grande demais):
      // vai para o alto da página em que ele cai
      while (y >= fimDaArea(pagina) - 0.5) pagina++;
      quebrar(i, comecoDaArea(pagina));
    } else if (y + h > fimDaArea(pagina) + 0.5 && !(y <= comecoDaArea(pagina) + 0.5 || (pagina === 0 && y <= inicio + 0.5))) {
      pagina++;
      quebrar(i, comecoDaArea(pagina));
    }
    y += h;
  });
  return { quebras, fim: y };
}

/** Quantas páginas cobrem a folha até `fim` (o fim de tudo o que está nela, o pé da folha que pode entrar na margem de
    baixo), pelo menos uma: nunca uma página em branco no fim. */
export const paginasAte = (fim: number, m: MedidasDasPaginas): number => Math.max(1, Math.ceil(fim / (m.altura + m.respiro)));
