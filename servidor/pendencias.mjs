/*
 * As Pendências no servidor (#593, #594, #596), só do Administrador agindo como ele mesmo (no "ver como", o papel visto
 * não as vê). GET /api/pendencias devolve a entrada do modelo puro (src/modelo/pendencias.ts), que a tela filtra pela
 * praça e pela busca: as Duplicadas (os casos pendentes do período, sem os ignorados na tela antiga, cada card com o que
 * a comparação mostra, lido das Produções do PROMeiro; desligadas sem a produção da arte; o modo só olhar) e os
 * Resolvidos (os passos que a pessoa deu hoje, servidor/passos-das-pendencias.mjs). Não lê o Trello.
 *
 * O apagar da lixeira das Duplicadas vira um passo (`anotarOApagar`, na rota dele). POST /api/pendencias/desfazer
 * { passo, item? } desfaz pelos Resolvidos: antes do Trello, a Produção volta (o desfazer do apagar); depois que o card
 * saiu do Trello, pelo recriar do servidor (#68). O Desfazer da caixinha também tira o passo da aba (`devolveu`).
 */
import { codigoDoCard } from '../src/modelo/duplicadas.ts';
import { criarPassosDasPendencias } from './passos-das-pendencias.mjs';
import { artesDoChecklist } from './producoes.mjs';

const APAGAR_DA_DUPLICADA = 'apagar-da-duplicada';

/** O apagar da lixeira das Duplicadas como passo: a Produção apagada é o registro; a marca, quando foi apagada. */
function tipoDoApagar({ producoes, apagarDoCard, duplicadas }) {
  return {
    conferir(alvo, marca) {
      const apagada = producoes.uma(alvo)?.apagada;
      if (!apagada) return 'A Produção já voltou.';
      if (apagada.em !== marca) return 'A Produção foi apagada de novo depois deste passo.';
      return null;
    },
    async desfazer(alvo, por) {
      const apagada = producoes.uma(alvo).apagada;
      if (apagada.trello === 'feito') {
        const r = await duplicadas().recriar(apagada.registro, { por });
        return r.ok ? {} : { erro: r.erro };
      }
      const r = apagarDoCard.desfazer(alvo, { por });
      if (r.status === 200) return { producao: alvo };
      return { erro: apagada.trello === 'pendente' ? 'O card está saindo do Trello agora. Tente de novo daqui a pouco.' : r.corpo.erro };
    },
  };
}

/**
 * @param deps.db o SQLite do PROMeiro (os passos dos Resolvidos)
 * @param deps.duplicadas () => o módulo das Duplicadas de agora (`ligado`, `soOlhar`, `casosPendentes`, `recriar`)
 * @param deps.producoes o módulo das Produções (`dasVarias`, `uma`)
 * @param deps.apagarDoCard o apagar da Produção (servidor/apagar-do-card.mjs: `desfazer`)
 * @param deps.envioDoCard (card) => { em } do roteiro guardado que foi para o card, ou null
 * @param deps.administraDeVerdade (eu) => o Administrador agindo como ele mesmo
 * @param deps.json (res, status, corpo) => a resposta
 * @param deps.lerCorpo (req) => o corpo JSON do pedido
 * @param deps.relogio () => o instante de agora
 * @returns { ler, rota, anotarOApagar, devolveu }: `ler(eu)` monta a entrada ({ itens, desligadas, soOlhar }); `rota`
 *   responde ao GET e ao desfazer
 */
export function criarPendencias({ db, duplicadas, producoes, apagarDoCard, envioDoCard = () => null, administraDeVerdade, json, lerCorpo, relogio }) {
  const passos = criarPassosDasPendencias({ db, relogio, tipos: { [APAGAR_DA_DUPLICADA]: tipoDoApagar({ producoes, apagarDoCard, duplicadas }) } });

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

  async function ler(eu) {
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
        // sem quem lê (a contagem de fora da tela), sem os passos de alguém
        resolvidos: eu ? passos.doDia(eu.email) : [],
      },
      desligadas: d.ligado ? [] : ['duplicadas'],
      soOlhar: !!d.soOlhar,
    };
  }

  async function rota(req, res, eu, caminho = '/api/pendencias') {
    const desfazer = caminho === '/api/pendencias/desfazer';
    if (req.method !== (desfazer ? 'POST' : 'GET')) return json(res, 405, { erro: 'Método não permitido.' });
    if (!administraDeVerdade(eu)) return json(res, 403, { erro: 'As Pendências são só do Administrador.' });
    try {
      if (!desfazer) return json(res, 200, await ler(eu));
      const corpo = (await lerCorpo(req).catch(() => null)) ?? {};
      const item = Number.isInteger(corpo.item) && corpo.item >= 0 ? corpo.item : null;
      const r = await passos.desfazer(String(corpo.passo ?? ''), { item, quem: eu.email, por: { email: eu.email, nome: eu.nome || eu.email } });
      return json(res, r.status, r.corpo);
    } catch (e) {
      console.warn(`[pendencias] ${e instanceof Error ? e.message : e}`);
      return json(res, 502, { erro: `${desfazer ? 'Não consegui desfazer' : 'Não consegui ler as Pendências'}: ${e instanceof Error ? e.message : e}` });
    }
  }

  /** O apagar da lixeira das Duplicadas, já feito, vira um passo de quem apagou. */
  function anotarOApagar(id, { fica, quem }) {
    const p = producoes.uma(id);
    if (!p?.apagada) return;
    const doCard = (x) => (x?.cardId ? codigoDoCard(x.cardId) : '');
    const daFica = fica ? doCard(producoes.uma(fica)) : '';
    const apagado = `${p.claquete}: apagado o card ${doCard(p)}`;
    passos.registrar({ quem, lista: 'duplicadas', texto: daFica ? `${apagado}. Fica o card ${daFica}` : apagado, verbo: 'Recriar a Produção', itens: [{ tipo: APAGAR_DA_DUPLICADA, alvo: id, marca: p.apagada.em, rotulo: apagado }] });
  }

  /** O Desfazer da caixinha devolveu a Produção: o passo dela sai dos Resolvidos. */
  const devolveu = (id) => passos.desfeito(APAGAR_DA_DUPLICADA, id);

  return { ler, rota, anotarOApagar, devolveu };
}
