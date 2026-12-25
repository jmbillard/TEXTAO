/* O Trello de mentira dos testes (o vitest e os e2e): os cards com os checklists e os itens, o arquivado, a lista, os
   membros, os comentários e os anexos, lidos e mudados de verdade, no formato da API do Trello. O que não existe responde
   404, como o Trello. Tudo fictício.

   - `cards`: { [id]: { nome?, prazo?, lista?, checklists?: [{ id?, nome?, itens: [{ nome, feito? }] }], membros?, anexos?: [{ id, url }] } }
   - `estado.recusar(pedido)`: a recusa de um pedido (true: 400; um número: esse status);
   - `estado.perder(pedido)`: o Trello faz e a resposta se perde (504);
   - `estado.atraso`: os milissegundos de cada resposta (a corrida de dois pedidos ao mesmo tempo);
   - `pedidos`: o que chegou ({ metodo, caminho, consulta }, sem a chave e o token).
   Os ajudantes (`itensDe`, `checklistsDe`) leem o estado como a asserção quer. */

/** @param cards os cards do começo */
export function trelloFalso(cards = {}, { quadro = 'quadroFalso' } = {}) {
  let n = 0;
  /** a posição do último item: o que entra no fim ganha a seguinte */
  let fim = 0;
  const novoId = (tipo) => `${tipo}${++n}`;
  const estado = {
    recusar: null,
    perder: null,
    atraso: 0,
    /** id do card → { lista, arquivado, membros: [], anexos: [] } */
    cards: new Map(),
    /** os checklists: [{ id, card, nome }] */
    checklists: [],
    /** os itens: [{ id, lista (o checklist), card, name, state }] */
    itens: [],
    comentarios: [],
  };
  for (const [id, c] of Object.entries(cards)) {
    estado.cards.set(id, { nome: c.nome ?? '', prazo: c.prazo ?? null, lista: c.lista ?? null, arquivado: false, membros: [...(c.membros ?? [])], anexos: [...(c.anexos ?? [])] });
    for (const l of c.checklists ?? []) {
      const lista = l.id ?? novoId('lista');
      estado.checklists.push({ id: lista, card: id, nome: l.nome ?? 'ARTES PRODUZIDAS' });
      for (const i of l.itens) estado.itens.push({ id: novoId('item'), lista, card: id, name: i.nome, state: i.feito ? 'complete' : 'incomplete', pos: ++fim });
    }
  }
  const pedidos = [];
  const nao = () => new Response('not found', { status: 404 });
  const naOrdem = (itens) => [...itens].sort((a, b) => a.pos - b.pos);
  const checklistsDoCard = (card) =>
    estado.checklists.filter((l) => l.card === card).map((l) => ({ id: l.id, name: l.nome, idCard: card, checkItems: naOrdem(estado.itens.filter((i) => i.lista === l.id)).map((i) => ({ id: i.id, name: i.name, state: i.state, idChecklist: l.id, pos: i.pos })) }));

  async function buscar(endereco, init = {}) {
    if (estado.atraso) await new Promise((ok) => setTimeout(ok, estado.atraso));
    const url = new URL(endereco);
    const consulta = Object.fromEntries([...url.searchParams].filter(([k]) => k !== 'key' && k !== 'token'));
    const metodo = init.method ?? 'GET';
    const caminho = url.pathname.replace(/^\/1/, '');
    const p = { metodo, caminho, consulta };
    pedidos.push(p);
    const recusa = estado.recusar?.(p);
    if (recusa) return new Response('recusado de mentira', { status: typeof recusa === 'number' ? recusa : 400 });
    const feito = await responder(metodo, caminho, consulta);
    // a resposta que se perde: o Trello fez, e quem pediu não sabe
    return estado.perder?.(p) ? new Response('tempo esgotado de mentira', { status: 504 }) : feito;
  }
  function responder(metodo, caminho, consulta) {
    let m;
    if ((m = /^\/cards\/([^/]+)\/checklists$/.exec(caminho)) && metodo === 'GET') return estado.cards.has(m[1]) ? Response.json(checklistsDoCard(m[1])) : nao();
    if ((m = /^\/cards\/([^/]+)$/.exec(caminho))) {
      const c = estado.cards.get(m[1]);
      if (!c) return nao();
      if (metodo === 'PUT') {
        if (consulta.closed) c.arquivado = consulta.closed === 'true';
        if (consulta.idList) c.lista = consulta.idList;
        if (consulta.name) c.nome = consulta.name;
        if (consulta.due) c.prazo = consulta.due === 'null' ? null : consulta.due;
      }
      return Response.json({ id: m[1], closed: c.arquivado, idBoard: quadro, idList: c.lista, idMembers: c.membros, checklists: checklistsDoCard(m[1]), attachments: c.anexos });
    }
    if ((m = /^\/cards\/([^/]+)\/actions\/comments$/.exec(caminho)) && metodo === 'POST') {
      if (!estado.cards.has(m[1])) return nao();
      const c = { id: novoId('acao'), card: m[1], texto: consulta.text };
      estado.comentarios.push(c);
      return Response.json({ id: c.id });
    }
    if ((m = /^\/cards\/([^/]+)\/actions$/.exec(caminho)) && metodo === 'GET') return Response.json(estado.comentarios.filter((c) => c.card === m[1]).map((c) => ({ id: c.id, data: { text: c.texto } })));
    if ((m = /^\/actions\/([^/]+)$/.exec(caminho)) && metodo === 'DELETE') {
      if (!estado.comentarios.some((c) => c.id === m[1])) return nao();
      estado.comentarios = estado.comentarios.filter((c) => c.id !== m[1]);
      return Response.json({});
    }
    if ((m = /^\/cards\/([^/]+)\/idMembers(?:\/([^/]+))?$/.exec(caminho))) {
      const c = estado.cards.get(m[1]);
      if (!c) return nao();
      if (metodo === 'POST') {
        if (c.membros.includes(consulta.value)) return new Response('member is already on the card', { status: 400 });
        c.membros.push(consulta.value);
      }
      if (metodo === 'DELETE') {
        if (!c.membros.includes(m[2])) return new Response('member is not on the card', { status: 400 });
        c.membros = c.membros.filter((x) => x !== m[2]);
      }
      return Response.json(c.membros);
    }
    if (caminho === '/checklists' && metodo === 'POST') {
      if (!estado.cards.has(consulta.idCard)) return nao();
      const l = { id: novoId('lista'), card: consulta.idCard, nome: consulta.name ?? 'Checklist' };
      estado.checklists.push(l);
      return Response.json({ id: l.id, name: l.nome });
    }
    if ((m = /^\/checklists\/([^/]+)$/.exec(caminho)) && metodo === 'DELETE') {
      if (!estado.checklists.some((l) => l.id === m[1])) return nao();
      estado.checklists = estado.checklists.filter((l) => l.id !== m[1]);
      estado.itens = estado.itens.filter((i) => i.lista !== m[1]);
      return Response.json({});
    }
    if ((m = /^\/checklists\/([^/]+)\/checkItems$/.exec(caminho)) && metodo === 'POST') {
      const l = estado.checklists.find((x) => x.id === m[1]);
      if (!l) return nao();
      const item = { id: novoId('item'), lista: l.id, card: l.card, name: consulta.name, state: consulta.checked === 'true' ? 'complete' : 'incomplete', pos: ++fim };
      estado.itens.push(item);
      return Response.json({ id: item.id, name: item.name, state: item.state });
    }
    if ((m = /^\/checklists\/([^/]+)\/checkItems\/([^/]+)$/.exec(caminho)) && metodo === 'DELETE') {
      if (!estado.itens.some((i) => i.id === m[2] && i.lista === m[1])) return nao();
      estado.itens = estado.itens.filter((i) => i.id !== m[2]);
      return Response.json({});
    }
    if ((m = /^\/cards\/([^/]+)\/checkItem\/([^/]+)$/.exec(caminho)) && metodo === 'PUT') {
      const i = estado.itens.find((x) => x.id === m[2] && x.card === m[1]);
      if (!i) return nao();
      if (consulta.state) i.state = consulta.state;
      if (consulta.name) i.name = consulta.name;
      if (consulta.pos) i.pos = Number(consulta.pos);
      return Response.json({ id: i.id, name: i.name, state: i.state });
    }
    if (metodo === 'GET' && /^\/boards\/[^/]+$/.test(caminho)) return Response.json({ id: quadro, name: 'Quadro fictício' });
    if (metodo === 'GET') return Response.json([]);
    return Response.json({});
  }

  /** Os itens do card, "NOME:complete" ou "NOME:incomplete", na ordem do checklist. */
  const itensDe = (card) => naOrdem(estado.itens.filter((i) => i.card === card)).map((i) => `${i.name}:${i.state}`);
  /** Quantos checklists o card tem. */
  const checklistsDe = (card) => estado.checklists.filter((l) => l.card === card).length;
  /** O card como está: { nome, prazo, lista, arquivado, membros }. */
  const cardDe = (card) => estado.cards.get(card);
  return { buscar, estado, pedidos, itensDe, checklistsDe, cardDe };
}
