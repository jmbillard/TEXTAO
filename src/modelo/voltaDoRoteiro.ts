/* O voltar do roteiro aberto (#228): o mesmo mecanismo para toda tela que abre o roteiro para ler (a Pauta, as
   Produções, o card aberto, a lista de Roteiros). Ao abrir, guarda-se de onde a pessoa veio (o endereço, que já diz o
   dia e a visão, a rolagem e a ficha aberta); o voltar leva para lá, com o rótulo do destino. Sem origem conhecida (o
   link aberto direto), quem usa cai em Roteiros. Uma regra pura, pelo endereço. */
import type { IdDoCaminho } from './hoje.ts';

/** De onde a pessoa abriu o roteiro: o endereço da tela, a rolagem e a ficha aberta nela (o id da linha), se havia. */
export interface OrigemDaLeitura {
  hash: string;
  rolagem: number;
  ficha?: string;
}

/** As telas que leem o roteiro: o roteiro aberto do Redator e do Editor (#104), o último envio do escrito (#197) e a
    revisão, o editor da fila (#240). */
export const ehLeituraDoRoteiro = (hash: string) => /^#\/(redator|editor)\/r\/.+$/.test(hash) || /^#\/roteiros\/[^/]+\/envio\/?$/.test(hash) || /^#\/r\/.+$/.test(hash);

/** O rótulo do voltar: o nome da tela de destino. */
export function rotuloDaVolta(hash: string): string {
  if (/^#\/pauta\/montar(\/|$)/.test(hash)) return 'Montar a pauta';
  if (/^#\/pauta(\/|$)/.test(hash)) return 'Pauta';
  if (/^#\/(designer|editor)\/producoes\/?$/.test(hash)) return 'Produções';
  if (/^#\/campanhas\/?$/.test(hash)) return 'Campanhas';
  if (/^#\/campanhas\//.test(hash)) return 'Campanha';
  if (/^#\/(redator|editor|roteiros)(\/|$)/.test(hash)) return 'Roteiros';
  if (/^#\/filmes(\/|$)/.test(hash)) return 'Filmes';
  if (/^#?\/?$/.test(hash)) return 'Hoje';
  if (/^#\/designer\/?$/.test(hash)) return 'Fila';
  return 'Voltar';
}

/** O caminho do topo da tela de origem (#345): o roteiro aberto acende no topo a tela de onde a pessoa veio, a mesma do
    voltar (o Montar mora na Pauta, a campanha nas Campanhas); a tela fora dos caminhos, nenhum. */
export function caminhoDaVolta(hash: string): IdDoCaminho | null {
  if (/^#\/pauta(\/|$)/.test(hash)) return 'pauta';
  if (/^#\/(designer|editor)\/producoes\/?$/.test(hash)) return 'producoes';
  if (/^#\/campanhas(\/|$)/.test(hash)) return 'campanhas';
  if (/^#\/designer\/?$/.test(hash)) return 'agenda';
  if (/^#\/(redator|editor|roteiros)(\/|$)/.test(hash)) return 'roteiros';
  if (/^#\/filmes(\/|$)/.test(hash)) return 'filmes';
  if (/^#?\/?$/.test(hash)) return 'hoje';
  return null;
}

/** Para onde a pessoa vai depois do Enviar da revisão. */
export type DepoisDoEnvio = 'proximo' | 'voltar' | 'ficar';

/** #645: quem chegou pela Fila segue para o próximo dela; quem veio de outra tela volta para lá; quem abriu o link direto
    não tem para onde voltar, e fica no roteiro. */
export const depoisDoEnvio = (origem: OrigemDaLeitura | null): DepoisDoEnvio => (!origem ? 'ficar' : /^#\/designer\/?$/.test(origem.hash) ? 'proximo' : 'voltar');

/**
 * A origem depois de uma troca de tela: abrir o roteiro de outra tela guarda essa tela; andar de um roteiro para outro
 * (o anterior, o próximo, o envio) mantém a de antes, e sair para outra tela também (até abrir um roteiro de novo).
 * A comparação abre por cima da Fila: quem abre o roteiro nela veio da Fila.
 * @param antes a tela de onde a pessoa sai, com a rolagem e a ficha dela
 * @param nova o endereço para onde vai
 */
export function origemDaLeitura<T extends OrigemDaLeitura>(atual: T | null, antes: OrigemDaLeitura, nova: string): T | OrigemDaLeitura | null {
  if (!ehLeituraDoRoteiro(nova) || ehLeituraDoRoteiro(antes.hash)) return atual;
  return /^#\/comparar\//.test(antes.hash) ? { hash: '#/designer', rolagem: antes.rolagem } : antes;
}
