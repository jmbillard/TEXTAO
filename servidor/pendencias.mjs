/*
 * A leitura das Pendências (#593, #594): GET /api/pendencias, só do Administrador agindo como ele mesmo (no "ver como",
 * o papel visto não as vê). Devolve a entrada do modelo puro (src/modelo/pendencias.ts), que a tela filtra pela praça e
 * pela busca. Por enquanto, só as Duplicadas: os casos pendentes do período (os ignorados na tela antiga continuam
 * fora), cada card com o que a comparação mostra (a entrada, a etapa, os designers, o roteiro, as artes), lido das
 * Produções do PROMeiro; e o estado da aba (desligada sem a produção da arte; o modo só olhar). Não lê o Trello.
 */
import { codigoDoCard } from '../src/modelo/duplicadas.ts';
import { artesDoChecklist } from './producoes.mjs';

/**
 * @param deps.duplicadas () => o módulo das Duplicadas de agora (`ligado`, `soOlhar`, `casosPendentes`)
 * @param deps.producoes o módulo das Produções (`dasVarias`)
 * @param deps.envioDoCard (card) => { em } do roteiro guardado que foi para o card, ou null
 * @param deps.administraDeVerdade (eu) => o Administrador agindo como ele mesmo
 * @param deps.json (res, status, corpo) => a resposta
 * @returns { ler, rota }: `ler` monta a entrada ({ itens, desligadas, soOlhar }); `rota` responde ao GET
 */
export function criarPendencias({ duplicadas, producoes, envioDoCard = () => null, administraDeVerdade, json }) {
  function cardDoCaso(l, p) {
    return {
      card: l.card,
      producao: p?.id ?? null,
      codigo: codigoDoCard(l.card),
      claquete: l.claquete,
      entrada: l.entrada ?? null,
      etapa: p?.etapa ?? (l.arquivado ? 'arquivada' : l.entregue ? 'entregue' : 'entrada'),
      designers: l.designers ?? [],
      roteiro: envioDoCard(l.card)?.em ?? null,
      artes: p ? artesDoChecklist({ artes: p.artes, artesMarcadas: p.artesMarcadas, etapa: p.etapa }).map((a) => ({ nome: a.nome, entregue: a.marcada })) : [],
      url: `https://trello.com/c/${encodeURIComponent(l.card)}`,
    };
  }

  async function ler() {
    const d = duplicadas();
    const casos = await d.casosPendentes();
    const daProducao = producoes.dasVarias(casos.flatMap((k) => k.linhas.map((l) => l.producao).filter(Boolean)));
    return {
      itens: {
        duplicadas: casos.map((k) => ({
          id: k.id,
          titulo: k.linhas[0].claquete,
          praca: k.praca,
          cards: k.linhas.map((l) => cardDoCaso(l, l.producao ? daProducao.get(l.producao) : null)),
        })),
      },
      desligadas: d.ligado ? [] : ['duplicadas'],
      soOlhar: !!d.soOlhar,
    };
  }

  async function rota(req, res, eu) {
    if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
    if (!administraDeVerdade(eu)) return json(res, 403, { erro: 'As Pendências são só do Administrador.' });
    try {
      return json(res, 200, await ler());
    } catch (e) {
      console.warn(`[pendencias] ${e instanceof Error ? e.message : e}`);
      return json(res, 502, { erro: `Não consegui ler as Pendências: ${e instanceof Error ? e.message : e}` });
    }
  }

  return { ler, rota };
}
