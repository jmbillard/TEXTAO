/*
 * A aba Atrações das Pendências no servidor (#600): as atrações do cadastro com falta (sem key ou sem categoria), com os
 * palpites, montadas pela regra pura (src/modelo/faltasDasAtracoes.ts), e as gravações, que viram passos dos Resolvidos.
 *
 * Gravar usa o cadastro de atrações de sempre (servidor/cadastros.mjs, as mesmas funções e validações das rotas da
 * Configuração › Atrações): a key pelo `novaKey`, a categoria pelo `mudarAtracao`. A key gravada vale já para a leitura
 * da claquete: as Produções sem atração com aquela key acham a atração na leitura seguinte. A key que já é de outra
 * atração não grava sem o "Usar mesmo assim" (`mesmoAssim`): a resposta traz `conferir` com o aviso, sem gravar nada.
 *
 * O desfazer volta o valor de antes: tira as keys que o passo deu, ou devolve a categoria de antes. Não se desfaz o que
 * mudou depois (a categoria trocada por outro caminho); as keys tiradas por fora contam como desfeitas.
 */
import { atracoesComFalta, keyDeOutra, keysDoTexto } from '../src/modelo/faltasDasAtracoes.ts';

export const KEYS_DA_ATRACAO = 'keys-da-atracao';
export const CATEGORIA_DA_ATRACAO = 'categoria-da-atracao';

/**
 * @param deps.cadastros () => o cadastro de agora (servidor/cadastros.mjs: `ligado`, `ler`, `novaKey`, `mudarAtracao`, `remover`)
 * @param deps.semCadastro () => Promise<[{ key, claquetes, sugestao }]> as keys das claquetes que não acharam atração
 * @param deps.producoesSemAtracao () => Promise<[{ id, claquete, praca }]> as Produções sem atração
 * @param deps.pracas () => as praças de agora
 * @param deps.registrar o `registrar` dos passos das Pendências
 * @returns { ler, gravar, tipos, renovar }: `ler()` dá { itens, desligada, categorias }; `gravar(corpo, eu)` grava e guarda o passo;
 *   `tipos`, os tipos de passo; `renovar()` relê o cadastro (o desfazer confere o de agora)
 */
export function criarAtracoesDasPendencias({ cadastros, semCadastro, producoesSemAtracao, pracas, registrar }) {
  /** O cadastro da última leitura: os tipos de passo leem sem esperar (os Resolvidos se montam de uma vez). */
  let atual = [];
  const renovar = async () => {
    const c = cadastros();
    atual = c?.ligado ? ((await c.ler(true)).atracoes ?? []) : [];
    return atual;
  };
  const daAtracao = (id) => atual.find((a) => a.id === id) ?? null;

  async function ler() {
    const c = cadastros();
    if (!c?.ligado) return { itens: [], desligada: true, categorias: [] };
    const lido = await c.ler();
    atual = lido.atracoes ?? [];
    const [sem, producoes] = await Promise.all([semCadastro(), producoesSemAtracao()]);
    return { itens: atracoesComFalta({ atracoes: atual, semCadastro: sem, producoesSemAtracao: producoes, pracas: pracas() }), desligada: false, categorias: lido.categorias ?? [] };
  }

  const tipos = {
    [KEYS_DA_ATRACAO]: {
      rotulo: ({ contexto: c }) => `${c.nome}: keys ${c.keys.join(', ')}`,
      verbo: () => 'Tirar as keys',
      // a marca são os ids das keys que o passo deu: tiradas todas por fora, o passo conta como desfeito
      voltou: (alvo, marca) => !(daAtracao(alvo)?.keys ?? []).some((k) => marca.split(',').includes(k.id)),
      conferir: (alvo) => (daAtracao(alvo) ? null : 'A atração não está mais no cadastro.'),
      async desfazer(alvo, _por, { marca }) {
        const dadas = marca.split(',');
        for (const k of (daAtracao(alvo)?.keys ?? []).filter((x) => dadas.includes(x.id))) await cadastros().remover('keyAtracao', k.id);
        await renovar();
        return {};
      },
    },
    [CATEGORIA_DA_ATRACAO]: {
      rotulo: ({ contexto: c }) => `${c.nome}: categoria ${c.depois}`,
      verbo: (_alvo, { contexto: c }) => (c.antes ? `Voltar a ${c.antes}` : 'Voltar sem categoria'),
      voltou: () => false,
      // a marca é a categoria gravada: trocada depois, não se desfaz
      conferir(alvo, marca) {
        const a = daAtracao(alvo);
        if (!a) return 'A atração não está mais no cadastro.';
        return (a.categoria ?? '') === marca ? null : `A categoria mudou desde então: agora é ${a.categoria || 'nenhuma'}.`;
      },
      async desfazer(alvo, _por, { contexto: c }) {
        await cadastros().mudarAtracao(alvo, { categoria: c.antes });
        await renovar();
        return {};
      },
    },
  };

  /**
   * Grava a falta de uma atração. @param corpo { atracao, campo: 'keys' | 'categoria', valor, mesmoAssim? }
   * @returns { status, corpo }: 200 { feito, passo } | 200 { conferir } (a key de outra atração, sem gravar) | 4xx { erro }
   */
  async function gravar({ atracao, campo, valor, mesmoAssim = false }, eu) {
    const c = cadastros();
    if (!c?.ligado) return { status: 503, corpo: { erro: 'O cadastro das atrações não está ligado no servidor.' } };
    if (typeof atracao !== 'string' || !/^rec\w{1,40}$/.test(atracao)) return { status: 400, corpo: { erro: 'Falta a atração.' } };
    const a = (await renovar()).find((x) => x.id === atracao);
    if (!a) return { status: 404, corpo: { erro: 'Esta atração não está mais no cadastro.' } };
    if (campo === 'keys') {
      const keys = keysDoTexto(Array.isArray(valor) ? valor.join(',') : String(valor ?? '')).slice(0, 20);
      if (!keys.length) return { status: 400, corpo: { erro: 'Escreva a key.' } };
      const deOutra = mesmoAssim ? null : keyDeOutra(keys, atracao, atual);
      if (deOutra) return { status: 200, corpo: { conferir: deOutra.aviso } };
      const dadas = [];
      try {
        for (const k of keys) dadas.push((await c.novaKey('atracao', atracao, k, { conflito: mesmoAssim === true })).id);
      } catch (e) {
        // a falha no meio não deixa meio passo: as keys já dadas saem
        for (const id of dadas) await c.remover('keyAtracao', id).catch(() => {});
        throw e;
      }
      await renovar();
      const item = { tipo: KEYS_DA_ATRACAO, alvo: atracao, marca: dadas.join(','), contexto: { nome: a.nome, keys } };
      return { status: 200, corpo: { feito: true, passo: registrar({ quem: eu.email, lista: 'atracoes', itens: [item] }) } };
    }
    if (campo === 'categoria') {
      const categoria = String(valor ?? '').trim();
      if (!categoria) return { status: 400, corpo: { erro: 'Escolha a categoria.' } };
      const feito = await c.mudarAtracao(atracao, { categoria });
      await renovar();
      const item = { tipo: CATEGORIA_DA_ATRACAO, alvo: atracao, marca: feito.categoria, contexto: { nome: a.nome, antes: a.categoria ?? '', depois: feito.categoria } };
      return { status: 200, corpo: { feito: true, passo: registrar({ quem: eu.email, lista: 'atracoes', itens: [item] }) } };
    }
    return { status: 400, corpo: { erro: 'Diga o que gravar: as keys ou a categoria.' } };
  }

  return { ler, gravar, tipos, renovar };
}
