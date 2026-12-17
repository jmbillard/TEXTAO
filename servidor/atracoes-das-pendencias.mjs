/*
 * A aba Atrações das Pendências no servidor (#600, #601): as atrações do cadastro com falta (sem key, sem projeto, sem
 * output ou sem categoria), com os palpites, montadas pela regra pura (src/modelo/faltasDasAtracoes.ts), e as gravações, que a casca
 * (servidor/pendencias.mjs) guarda como passos dos Resolvidos.
 *
 * Gravar usa o cadastro de atrações de sempre (servidor/cadastros.mjs, as mesmas funções e validações das rotas da
 * Configuração › Atrações, e a mesma linha no log): as keys pelo `novasKeys`, a categoria pelo `mudarAtracao`, e o
 * projeto e o output (#601) também pelo `mudarAtracao`, no campo digitado da área (o mesmo da ficha da atração, de onde
 * o cadastro calcula as pastas no Windows e no Mac), com as pastas que a pessoa muda. O caminho sem servidor, volume ou
 * letra de disco é recusado. A key
 * gravada vale já para a leitura da claquete: as Produções sem atração com aquela key acham a atração na leitura
 * seguinte. As keys que já são de outra atração não gravam sem o "Usar mesmo assim" (`mesmoAssim`): a resposta traz
 * `conferir` com o aviso de todas elas, sem gravar nada.
 *
 * O desfazer volta o valor de antes: tira as keys que o passo deu, ou devolve a categoria ou o caminho de antes. Não se desfaz o que
 * mudou depois (a categoria trocada por outro caminho, a key em conflito que o "fica com" da Configuração resolveu); as
 * keys tiradas por fora contam como desfeitas. Os tipos leem o cadastro pelo `preparar`, só quando o passo tem item deles.
 */
import { temRaiz } from '../src/modelo/caminhoDasPendencias.ts';
import { atracoesComFalta, CAMPOS_DO_CAMINHO } from '../src/modelo/faltasDasAtracoes.ts';

export const KEYS_DA_ATRACAO = 'keys-da-atracao';
export const CATEGORIA_DA_ATRACAO = 'categoria-da-atracao';
export const PASTA_DA_ATRACAO = 'pasta-da-atracao';

/** O campo digitado de cada área das pastas (o que a ficha grava): só a área com um campo só. */
const camposDigitados = (cadastro) => Object.fromEntries(CAMPOS_DO_CAMINHO.flatMap((area) => (cadastro.camposDasPastas?.[area]?.length === 1 ? [[area, cadastro.camposDasPastas[area][0]]] : [])));

/** As atrações do cadastro como a regra lê: com o campo digitado de cada área das pastas. */
function atracoesDoCadastro(cadastro) {
  const campos = Object.entries(camposDigitados(cadastro));
  return (cadastro.atracoes ?? []).map((a) => ({ ...a, pastas: Object.fromEntries(campos.map(([area, campo]) => [area, a.campos?.[campo] ?? ''])) }));
}

/**
 * Os caminhos das pastas de todas as atrações: os digitados e os calculados de rede (o autocompletar e, pelos de rede, o
 * servidor de cada volume, para mostrar no sistema de quem vê).
 */
export function caminhosDasAtracoes(cadastro) {
  const digitados = Object.values(camposDigitados(cadastro));
  const caminhos = (cadastro.atracoes ?? []).flatMap((a) => [...digitados.map((c) => a.campos?.[c] ?? ''), ...Object.values(a.caminhos ?? {}).filter((c) => /^(\\\\|\/\/)/.test(c ?? ''))]);
  return [...new Set(caminhos.map((c) => String(c ?? '').trim()).filter(Boolean))];
}

/** O aviso do "Usar mesmo assim": todas as keys que já são de outra atração e o que acontece com as Produções delas. */
export function avisoDasKeysDeOutra(donas) {
  const [primeira, ...outras] = donas;
  const quais = [`${primeira.key} já é key de ${primeira.dona}`, ...outras.map((d) => `${d.key}, de ${d.dona}`)].join('; ');
  const dessas = donas.length > 1 ? 'dessas keys' : 'dessa key';
  return `${quais}. Com a key em duas atrações, as Produções ${dessas} ficam em dúvida até o "fica com" da Configuração.`;
}

/**
 * @param deps.cadastros () => o cadastro de agora (servidor/cadastros.mjs: `ligado`, `ler`, `novasKeys`, `mudarAtracao`, `remover`)
 * @param deps.pracas () => as praças de agora
 * @param deps.pastasDe (eu) => as pastas da atração que a pessoa muda (pastasQuePodeMudar)
 * @returns { ler, contar, gravar, tipos }: `ler({ cadastro, semCadastro, producoesSemAtracao })` dá os itens com os
 *   palpites; `contar(cadastro)`, só as faltas (a contagem); `gravar(corpo, eu)` grava e devolve os itens do passo;
 *   `tipos`, os tipos de passo
 */
export function criarAtracoesDasPendencias({ cadastros, pracas, pastasDe = () => [] }) {
  /** O cadastro de agora (o desfazer e o gravar conferem o de agora, não o de 60 s atrás). */
  const lerAgora = async () => {
    const c = cadastros();
    return c?.ligado ? atracoesDoCadastro(await c.ler(true)) : [];
  };
  const daAtracao = (atracoes, id) => atracoes.find((a) => a.id === id) ?? null;

  /** Os itens da aba, com os palpites e as Produções que a key liga. `cadastro` é o que a casca leu neste pedido. */
  const ler = ({ cadastro, semCadastro, producoesSemAtracao }) => atracoesComFalta({ atracoes: atracoesDoCadastro(cadastro), semCadastro, producoesSemAtracao, pracas: pracas() });
  /** Só as faltas, sem palpites nem Produções: a contagem das portas. */
  const contar = (cadastro) => atracoesComFalta({ atracoes: atracoesDoCadastro(cadastro), palpites: false });

  const tipos = {
    [KEYS_DA_ATRACAO]: {
      preparar: lerAgora,
      rotulo: ({ contexto: c }) => `${c.nome}: keys ${c.keys.join(', ')}`,
      verbo: () => 'Tirar as keys',
      // a marca são os ids das keys que o passo deu: tiradas todas por fora, o passo conta como desfeito
      voltou: ({ alvo, marca }, atracoes) => !(daAtracao(atracoes, alvo)?.keys ?? []).some((k) => marca.split(',').includes(k.id)),
      conferir({ alvo, contexto }, atracoes) {
        if (!daAtracao(atracoes, alvo)) return 'A atração não está mais no cadastro.';
        // a key gravada em conflito que o "fica com" deixou só com esta atração: tirar agora a deixaria sem ninguém
        const resolvida = (contexto.conflito ?? []).find((k) => !atracoes.some((a) => a.id !== alvo && a.keys.some((x) => x.key === k)));
        return resolvida ? `O conflito da key ${resolvida} já foi resolvido na Configuração: ela ficou só com esta atração.` : null;
      },
      async desfazer({ alvo, marca }, _por, atracoes) {
        const dadas = marca.split(',');
        for (const k of (daAtracao(atracoes, alvo)?.keys ?? []).filter((x) => dadas.includes(x.id))) await cadastros().remover('keyAtracao', k.id);
        return {};
      },
    },
    [CATEGORIA_DA_ATRACAO]: {
      preparar: lerAgora,
      rotulo: ({ contexto: c }) => `${c.nome}: categoria ${c.depois}`,
      verbo: ({ contexto: c }) => (c.antes ? `Voltar a ${c.antes}` : 'Voltar sem categoria'),
      voltou: () => false,
      // a marca é a categoria gravada: trocada depois, não se desfaz
      conferir({ alvo, marca }, atracoes) {
        const a = daAtracao(atracoes, alvo);
        if (!a) return 'A atração não está mais no cadastro.';
        return (a.categoria ?? '') === marca ? null : `A categoria mudou desde então: agora é ${a.categoria || 'nenhuma'}.`;
      },
      async desfazer({ alvo, contexto: c }) {
        await cadastros().mudarAtracao(alvo, { categoria: c.antes });
        return {};
      },
    },
    [PASTA_DA_ATRACAO]: {
      preparar: lerAgora,
      rotulo: ({ contexto: c }) => `${c.nome}: ${c.area} ${c.depois}`,
      verbo: ({ contexto: c }) => (c.antes ? 'Voltar ao caminho de antes' : `Voltar sem ${c.area}`),
      voltou: () => false,
      // a marca é o caminho gravado: trocado depois, não se desfaz
      conferir({ alvo, marca, contexto: c }, atracoes) {
        const a = daAtracao(atracoes, alvo);
        if (!a) return 'A atração não está mais no cadastro.';
        const agora = a.pastas?.[c.area] ?? '';
        return agora === marca ? null : `O ${c.area} mudou desde então: agora é ${agora || 'nenhum'}.`;
      },
      // o passo foi dado nas Pendências, que só o Administrador vê: ele muda as pastas de todas as áreas
      async desfazer({ alvo, contexto: c }) {
        await cadastros().mudarAtracao(alvo, { campos: { [c.campo]: c.antes } }, { pastas: CAMPOS_DO_CAMINHO });
        return {};
      },
    },
  };

  /**
   * Grava a falta de uma atração. @param corpo { atracao, campo: 'keys' (valor: [key]) | 'categoria' (valor), mesmoAssim? }
   * @returns { itens } (os itens do passo, que a casca guarda) | { conferir } (keys de outra atração, sem gravar) | { status, corpo: { erro } }
   */
  async function gravar({ atracao, campo, valor, mesmoAssim = false }, eu) {
    const c = cadastros();
    if (!c?.ligado) return { status: 503, corpo: { erro: 'O cadastro das atrações não está ligado no servidor.' } };
    if (typeof atracao !== 'string' || !/^rec\w{1,40}$/.test(atracao)) return { status: 400, corpo: { erro: 'Falta a atração.' } };
    const atracoes = await lerAgora();
    const a = daAtracao(atracoes, atracao);
    if (!a) return { status: 404, corpo: { erro: 'Esta atração não está mais no cadastro.' } };
    if (campo === 'keys') {
      const pedidas = Array.isArray(valor) ? valor.filter((k) => typeof k === 'string').slice(0, 20) : [];
      if (!pedidas.some((k) => k.trim())) return { status: 400, corpo: { erro: 'Escreva a key.' } };
      let dadas;
      try {
        dadas = await c.novasKeys(atracao, pedidas, { conflito: mesmoAssim === true });
      } catch (e) {
        if (e?.status === 409 && e.donas?.length) return { conferir: avisoDasKeysDeOutra(e.donas) };
        throw e;
      }
      if (!dadas.length) return { status: 409, corpo: { erro: 'Esta atração já tem essas keys.' } };
      for (const d of dadas) console.log(`[cadastros] ${eu.email} deu a key ${d.key} para ${atracao}`);
      // as keys gravadas em conflito: o desfazer confere se o "fica com" já resolveu
      const conflito = dadas.map((d) => d.key).filter((k) => atracoes.some((o) => o.id !== atracao && o.keys.some((x) => x.key === k)));
      return { itens: [{ tipo: KEYS_DA_ATRACAO, alvo: atracao, marca: dadas.map((d) => d.id).join(','), contexto: { nome: a.nome, keys: dadas.map((d) => d.key), ...(conflito.length ? { conflito } : {}) } }] };
    }
    if (campo === 'categoria') {
      const categoria = typeof valor === 'string' ? valor.trim() : '';
      if (!categoria) return { status: 400, corpo: { erro: 'Escolha a categoria.' } };
      const feito = await c.mudarAtracao(atracao, { categoria });
      console.log(`[cadastros] ${eu.email} mudou a atração ${feito.nome}: categoria`);
      return { itens: [{ tipo: CATEGORIA_DA_ATRACAO, alvo: atracao, marca: feito.categoria, contexto: { nome: a.nome, antes: a.categoria ?? '', depois: feito.categoria } }] };
    }
    if (CAMPOS_DO_CAMINHO.includes(campo)) {
      const caminho = typeof valor === 'string' ? valor.trim() : '';
      if (!caminho) return { status: 400, corpo: { erro: `Escreva o caminho do ${campo}.` } };
      if (!temRaiz(caminho)) return { status: 400, corpo: { erro: `O ${campo} é o caminho inteiro, desde o servidor, o volume ou a letra do disco.` } };
      const digitado = camposDigitados(await c.ler())[campo];
      if (!digitado) return { status: 409, corpo: { erro: `O cadastro das atrações não tem um campo só para o ${campo}.` } };
      const feito = await c.mudarAtracao(atracao, { campos: { [digitado]: caminho } }, { pastas: pastasDe(eu) });
      console.log(`[cadastros] ${eu.email} mudou a atração ${feito.nome}: campos`);
      const gravado = daAtracao(await lerAgora(), atracao)?.pastas?.[campo] ?? caminho;
      return { itens: [{ tipo: PASTA_DA_ATRACAO, alvo: atracao, marca: gravado, contexto: { nome: a.nome, area: campo, campo: digitado, antes: a.pastas?.[campo] ?? '', depois: gravado } }] };
    }
    return { status: 400, corpo: { erro: 'Diga o que gravar: as keys, o caminho ou a categoria.' } };
  }

  return { ler, contar, gravar, tipos };
}
