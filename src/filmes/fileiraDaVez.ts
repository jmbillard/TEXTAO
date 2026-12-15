/* Uma fileira por vez (a prévia no computador e no tablet): cada página tem a fileira de cards de cima (identidade
   própria), acima da página, e a de baixo (a Sessão da Tarde), abaixo dela. A pessoa passa por todas as fileiras com
   card, uma por vez, de página em página. A fileira da página que não está na vez fica sob o véu: uma faixa de lado a lado, do
   cabeçalho das colunas à legenda, com o limite no vão entre as duas fileiras. */
import type { CaixaDaPagina, PaginaDaPrevia } from '../dados/armazenamento';
import { montarFileiras, type ItemDaFileira } from './fileiras';

export type Lado = 'cima' | 'baixo';
export interface FileiraDaPrevia {
  /** a página no PDF */
  numero: number;
  util: number;
  lado: Lado;
  /** a página que a leitura não conseguiu ler: sem fileira, mas a barra para nela, com o aviso e o "Ler de novo" */
  erro?: true;
}

/** O card que conta para a fileira: o filme, o pôster sem filme e a vaga do pôster ("???"); a sessão cancelada, não. */
const temCard = (itens: ItemDaFileira[]) => itens.some((it) => it.tipo !== 'vaga');

/** As fileiras com card de toda a prévia, na ordem: página por página, a de cima antes da de baixo. A página com erro de
    leitura entra como uma parada só (`erro`), para a Próxima e a Anterior pararem nela. */
export function fileirasDaPrevia(paginas: PaginaDaPrevia[]): FileiraDaPrevia[] {
  return paginas.flatMap((p): FileiraDaPrevia[] => {
    if (p.estado === 'erro') return [{ numero: p.numero, util: p.util, lado: 'cima', erro: true }];
    if (p.estado !== 'lida') return [];
    const f = montarFileiras(p);
    return (['cima', 'baixo'] as const).filter((lado) => temCard(f[lado])).map((lado) => ({ numero: p.numero, util: p.util, lado }));
  });
}

/** O lado com card da página, de preferência o pedido; sem card nenhum, o pedido. */
export function ladoDaPagina(fileiras: FileiraDaPrevia[], numero: number, quero: Lado): Lado {
  const lados = fileiras.filter((f) => f.numero === numero).map((f) => f.lado);
  return lados.includes(quero) || !lados.length ? quero : lados[0];
}

/**
 * Onde a pessoa está entre as fileiras: a posição da fileira da vez (k, -1 quando a página ou o lado não tem card), a
 * anterior e a próxima. A ordem das páginas é a da prévia.
 */
export function posicaoNasFileiras(fileiras: FileiraDaPrevia[], paginas: { numero: number }[], numero: number, lado: Lado) {
  const ordem = (f: { numero: number; lado: Lado }) => paginas.findIndex((p) => p.numero === f.numero) * 2 + (f.lado === 'baixo' ? 1 : 0);
  const agora = ordem({ numero, lado });
  const antes = fileiras.filter((f) => ordem(f) < agora);
  return {
    k: fileiras.findIndex((f) => f.numero === numero && f.lado === lado),
    total: fileiras.length,
    anterior: antes.at(-1) ?? null,
    proxima: fileiras.find((f) => ordem(f) > agora) ?? null,
  };
}

/** Um trecho da altura da página, em frações dela (0 no alto, 1 no pé). */
export interface Trecho {
  topo: number;
  pe: number;
}

/**
 * As faixas do véu de cada fileira de pôsteres, em frações da altura da página: a de cima do cabeçalho das colunas
 * dela até o limite; a de baixo do limite até a legenda mais baixa. O limite cai no vão entre as colunas das duas
 * fileiras (ou, se as colunas se encostam, no vão entre os pôsteres), então nenhum pôster é cortado. O que fica acima
 * dos cabeçalhos (o título da página) fica fora. Com uma fileira só, não há véu (null).
 */
export function faixasDoVeu(p: Pick<PaginaDaPrevia, 'posteres' | 'tamanho' | 'fileiraDeCima'>): { cima: Trecho; baixo: Trecho } | null {
  const cimaDaPagina = p.fileiraDeCima ?? [];
  const altura = p.tamanho?.height;
  if (!altura || !cimaDaPagina.length || cimaDaPagina.length >= p.posteres.length) return null;
  const grupo = (deCima: boolean) => p.posteres.filter((_, k) => cimaDaPagina.includes(k) === deCima);
  const [cima, baixo] = [grupo(true), grupo(false)];
  const coluna = (po: { caixa: CaixaDaPagina; coluna?: CaixaDaPagina }) => po.coluna ?? po.caixa;
  const topo = (cs: CaixaDaPagina[]) => Math.min(...cs.map((c) => c.y));
  const pe = (cs: CaixaDaPagina[]) => Math.max(...cs.map((c) => c.y + c.height));
  const [peDasColunas, topoDasColunas] = [pe(cima.map(coluna)), topo(baixo.map(coluna))];
  const [peDosPosteres, topoDosPosteres] = [pe(cima.map((po) => po.caixa)), topo(baixo.map((po) => po.caixa))];
  const limite =
    peDasColunas <= topoDasColunas || peDosPosteres >= topoDosPosteres ? (peDasColunas + topoDasColunas) / 2 : (peDosPosteres + topoDosPosteres) / 2;
  return {
    cima: { topo: topo(cima.map(coluna)) / altura, pe: limite / altura },
    baixo: { topo: limite / altura, pe: pe(baixo.map(coluna)) / altura },
  };
}

/** O trecho da página que vai junto com a fileira da vez: a faixa dela, ou, sem véu, as colunas da página inteiras. */
export function trechoDaFileira(p: Pick<PaginaDaPrevia, 'posteres' | 'tamanho' | 'fileiraDeCima'>, lado: Lado): Trecho | null {
  const faixas = faixasDoVeu(p);
  if (faixas) return faixas[lado];
  const altura = p.tamanho?.height;
  if (!altura || !p.posteres.length) return null;
  const colunas = p.posteres.map((po) => po.coluna ?? po.caixa);
  return { topo: Math.min(...colunas.map((c) => c.y)) / altura, pe: Math.max(...colunas.map((c) => c.y + c.height)) / altura };
}

/**
 * Quanto rolar (em px, para baixo positivo) para o trecho [topo, pe] da tela ficar inteiro entre `livreTopo` e
 * `livrePe`: o mínimo. Se não cabe, o topo fica à vista.
 */
export function rolagemMinima(trecho: Trecho, livreTopo: number, livrePe: number): number {
  if (trecho.topo < livreTopo) return trecho.topo - livreTopo;
  if (trecho.pe > livrePe) return Math.min(trecho.pe - livrePe, trecho.topo - livreTopo);
  return 0;
}
