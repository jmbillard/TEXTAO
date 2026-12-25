import type { GravarNaAtracao } from '../modelo/faltasDasAtracoes';
import type { CampoDaProducao, EntradaDasPendencias, IdDaListaAResolver } from '../modelo/pendencias';
import { mandarOJuntar, pedir, type PedidoDoJuntar, type RecriadoDaDuplicada } from './armazenamento';

/* As chamadas das Pendências (#594 a #602): a tela, a contagem da Configuração e as ações de cada aba. */

/** As Pendências (#594), só do Administrador: os casos de Duplicadas de todas as praças (a tela filtra pela praça e pela
    busca) e os Resolvidos de hoje de quem lê (#596). */
export const lerPendencias = () => pedir<EntradaDasPendencias>('/api/pendencias');
/** Quantos itens as Pendências têm (#595), contados no servidor como a tela conta: a bolinha da porta da Configuração. */
export const contarPendencias = () => pedir<{ total: number }>('/api/pendencias/contagem').then((r) => r.total);
/** O que falta nas Produções das Pendências (#597): preenche o `campo` das Produções com o `valor` (a atração, pela rota do
    card aberto) e vira um passo nos Resolvidos, um item por Produção. */
export const preencherNasPendencias = (producoes: string[], campo: CampoDaProducao, valor: string) => pedir<{ passo: string | null }>('/api/pendencias/ligar', { method: 'POST', body: JSON.stringify({ producoes, campo, valor }) });
/** A lixeira das Pendências (#596), pela lista do item: a das Duplicadas, ou o Apagar da Produção fora do Trello, só no
    PROMeiro (a Manutenção, #602). Vira um passo nos Resolvidos. */
export const apagarProducaoPelasPendencias = (producao: string, fica: string | null, lista: IdDaListaAResolver) =>
  pedir<{ feito: true; producao: string; trello: boolean; teable?: boolean; passo: string; aviso?: string }>('/api/pendencias/apagar', { method: 'POST', body: JSON.stringify({ producao, fica, lista }) });
/** O Juntar das Duplicadas (#495), com as escolhas da confirmação (#608): o card `sai` entra no `fica`, e o juntar vira um passo dos Resolvidos (o `passo`,
    para o Desfazer; null quando juntou e a resposta se perdeu). */
export const juntarPelasPendencias = ({ sai, ...pedido }: PedidoDoJuntar) =>
  mandarOJuntar({ sai, pedido: pedido.pedido }, () => pedir<{ feito: true; producao: string; passo: string }>('/api/pendencias/juntar', { method: 'POST', body: JSON.stringify({ producao: sai, ...pedido }) })).then((r) => r?.passo ?? null);
/** As ações da Manutenção que escrevem pela própria rota (o Apagar vai pelo `apagarProducaoPelasPendencias`). */
export type AcaoDaManutencao = 'manter-sem-card' | 'tentar-de-novo' | 'deixar-no-teable' | 'voltar-o-trello' | 'deixar-o-trello';
/** As saídas da Manutenção das Pendências (#602): cada uma vira um passo dos Resolvidos (o `passo`, para o Desfazer). */
export const agirNaManutencao = (acao: AcaoDaManutencao, producao: string) =>
  pedir<{ feito: true; producao: string; passo?: string }>(`/api/pendencias/${acao}`, { method: 'POST', body: JSON.stringify({ producao }) });
/** A aba Atrações das Pendências (#600): grava as keys ou a categoria pelo cadastro de atrações e guarda o passo. A key
    que já é de outra atração volta com `conferir`, sem gravar, até o `mesmoAssim`. */
export const gravarNaAtracaoPelasPendencias = (atracao: string, { campo, valor }: GravarNaAtracao, mesmoAssim = false) =>
  pedir<{ feito: true; passo: string; gravado?: string } | { conferir: string }>('/api/pendencias/atracao', { method: 'POST', body: JSON.stringify({ atracao, campo, valor, mesmoAssim }) });
/** O desfazer dos Resolvidos (#596): o passo inteiro ou um registro dele (`item`, o id); devolve as Produções que voltaram
    e os cards recriados. */
export const desfazerPassoDasPendencias = (passo: string, item?: string) => pedir<{ feito: true; producoes: string[]; recriados: RecriadoDaDuplicada[] }>('/api/pendencias/desfazer', { method: 'POST', body: JSON.stringify({ passo, item }) });
