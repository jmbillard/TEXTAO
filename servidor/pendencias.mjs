/*
 * A leitura das Pendências (#593, #594): o que a tela das Pendências mostra, montado para o modelo puro
 * (src/modelo/pendencias.ts). Por enquanto, só as Duplicadas: os casos pendentes do período (os ignorados na tela antiga
 * continuam fora), cada card com o que a tabela compara (a entrada, a etapa, os designers, o roteiro, as artes), lido
 * das Produções do PROMeiro. Não lê o Trello.
 */
import { codigoDoCard } from '../src/modelo/duplicadas.ts';
import { artesDoChecklist } from './producoes.mjs';

/** O que a pessoa pode resolver: por enquanto, as Pendências são só do Administrador. */
export const pessoaDasPendencias = (administrador) => ({ administrador: !!administrador });

/**
 * @param deps.duplicadas () => o módulo das Duplicadas de agora (`casosPendentes`)
 * @param deps.producoes o módulo das Produções (`dasVarias`)
 * @param deps.envioDoCard (card) => { em } do roteiro guardado que foi para o card, ou null
 * @returns { ler }: a entrada do modelo das Pendências ({ duplicadas })
 */
export function criarPendencias({ duplicadas, producoes, envioDoCard = () => null }) {
  function cardDoCaso(l, p) {
    const etapa = p?.etapa ?? (l.arquivado ? 'arquivada' : l.entregue ? 'entregue' : 'entrada');
    return {
      card: l.card,
      producao: p?.id ?? null,
      codigo: codigoDoCard(l.card),
      claquete: l.claquete,
      entrada: l.entrada ?? null,
      etapa,
      designers: l.designers ?? [],
      roteiro: envioDoCard(l.card)?.em ?? null,
      artes: p ? artesDoChecklist({ artes: p.artes, artesMarcadas: p.artesMarcadas, etapa: p.etapa }).map((a) => ({ nome: a.nome, entregue: a.marcada })) : [],
      url: `https://trello.com/c/${encodeURIComponent(l.card)}`,
    };
  }

  async function ler() {
    const casos = await duplicadas().casosPendentes();
    const daProducao = producoes.dasVarias(casos.flatMap((k) => k.linhas.map((l) => l.producao).filter(Boolean)));
    return {
      duplicadas: casos.map((k) => ({
        id: k.id,
        titulo: k.linhas[0]?.claquete ?? '',
        praca: k.praca,
        cards: k.linhas.map((l) => cardDoCaso(l, l.producao ? daProducao.get(l.producao) : null)),
      })),
    };
  }

  return { ler };
}
