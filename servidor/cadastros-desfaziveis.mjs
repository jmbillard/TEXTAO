/*
 * O desfazer do cadastro de uma atração (#281), num lugar só. Quem cadastra uma atração pelo seletor (o card, o Pedido
 * avulso, o ligar da claquete na revisão e na fila) desfaz pela caixinha, sem a permissão de apagar, até o fim do prazo.
 * Enquanto o desfazer vale, o que ganha a atração por causa do cadastro fica anotado com o que tinha antes: o roteiro
 * (o reconhecido pela key na fila, o ligado à mão na revisão) e a Produção (o ligar do card). O desfazer devolve tudo:
 * cada um volta ao de antes (sem atração, ou a anterior), e o cadastro sai do Teable. Só na memória do servidor: o
 * prazo é curto (a caixinha, com folga para a rede).
 */

/** Quanto tempo o desfazer do cadastro vale depois de cadastrar. */
export const PRAZO_DO_DESFAZER_DO_CADASTRO = 60_000;

const chave = (nome) =>
  String(nome ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

/** @param agora o relógio (os testes passam o deles) */
export function criarCadastrosDesfaziveis({ prazo = PRAZO_DO_DESFAZER_DO_CADASTRO, agora = () => Date.now() } = {}) {
  /** id da atração → { nome, email, em, roteiros: Map(id → antes), producoes: Map(id → antes) } */
  const abertos = new Map();
  const vivo = (c) => !!c && agora() - c.em <= prazo;
  const peloNome = (nome) => {
    const k = chave(nome);
    if (!k) return null;
    for (const c of abertos.values()) if (vivo(c) && chave(c.nome) === k) return c;
    return null;
  };
  const anotar = (mapa, id, antes, depois) => {
    const c = peloNome(depois);
    if (!c || chave(antes) === chave(depois)) return;
    // o primeiro "antes" é o que vale (de lá para cá, só mudou por causa do cadastro); null: a Produção sem escolha
    if (!c[mapa].has(id)) c[mapa].set(id, antes ?? null);
  };
  return {
    /** A atração acabou de ser cadastrada por `email`. */
    cadastrou(id, nome, email) {
      for (const [k, c] of abertos) if (!vivo(c)) abertos.delete(k);
      abertos.set(id, { nome, email, em: agora(), roteiros: new Map(), producoes: new Map() });
    },
    /** O roteiro `id` mudou de atração (a gravação do roteiro): se ganhou uma recém-cadastrada, fica anotado. */
    roteiroMudou(id, antes, depois) {
      anotar('roteiros', id, antes, depois);
    },
    /** A Produção `id` mudou de atração (o ligar do card): se ganhou uma recém-cadastrada, fica anotada. */
    producaoMudou(id, antes, depois) {
      anotar('producoes', id, antes, depois);
    },
    /** A atração `id` mudou de nome: o desfazer procura pelo nome novo, e o "antes" que era ela também volta com ele. */
    renomeou(id, de, para) {
      const c = abertos.get(id);
      if (c) c.nome = para;
      for (const { roteiros, producoes } of abertos.values()) for (const m of [roteiros, producoes]) for (const [alvo, antes] of m) if (antes && chave(antes) === chave(de)) m.set(alvo, para);
    },
    /** `email` acabou de cadastrar a atração `nome` (o desfazer do cadastro ainda vale)? */
    cadastrouAgora(nome, email) {
      return peloNome(nome)?.email === email;
    },
    /** Quem cadastrou desfaz agora (dentro do prazo)? */
    podeDesfazer(id, email) {
      const c = abertos.get(id);
      return vivo(c) && c.email === email;
    },
    /** Tira o cadastro da memória e devolve o que voltar: { nome, roteiros: [{ id, antes }], producoes: [{ id, antes }] } */
    desfazer(id) {
      const c = abertos.get(id);
      abertos.delete(id);
      if (!c) return null;
      const lista = (m) => [...m].map(([alvo, antes]) => ({ id: alvo, antes }));
      return { nome: c.nome, roteiros: lista(c.roteiros), producoes: lista(c.producoes) };
    },
    /** A atração saiu por outro caminho (o apagar de quem pode): nada mais a desfazer. */
    esquecer(id) {
      abertos.delete(id);
    },
  };
}
