/*
 * A atração da Produção (#648): de onde o nome vem, numa regra só. São quatro fontes, nesta ordem: a escolhida no card
 * (#160; '' é a desligada, e vale), a do Roteiro ligado, a que a claquete reconhece pelas keys do cadastro e o título do
 * filme. A mesma em todas as telas.
 *
 * No card da sessão e no card do filme (o da prévia), o filme é só o vínculo (o pôster e os caminhos do filme, #282,
 * #312): a claquete que nomeia a sessão antes do filme ("SESSÃO DE SÁBADO 26/12 - SHREK (2001)") com a sessão fora do
 * cadastro deixa o card sem atração, e o seletor oferece cadastrar (#281). Só o card de filme antigo da produção da arte,
 * cuja claquete é o próprio filme ("Filme da Tarde 21/11"), fica com o título.
 */
import { isDeepStrictEqual } from 'node:util';
import { atracaoPelaEstrutura } from '../src/modelo/estruturaDaClaquete.ts';
import { lembrarPeloTexto } from '../src/modelo/lembrar.ts';
import { codigosRegistrados } from '../src/modelo/codigosDeVersao.ts';
import { pracasRegistradas } from '../src/modelo/pracas.ts';

/** A claquete que nomeia a sessão antes do filme, como a exibição ("SESSÃO DD/MM - TÍTULO"): a sessão é a atração (#312). */
const SESSAO_ANTES_DO_FILME = /\S\s+\d{1,2}\/\d{1,2}\s+-\s+\S/;

/**
 * A atração que a claquete reconhece pelas keys dos cadastros, com a regra do navegador (`acharPrograma`): a estrutura
 * da claquete (#448), a key mais longa no começo da cabeça, fora do parêntese (também depois da praça escrita na frente,
 * "RIO"); sem key, o nome da atração (8 letras ou mais) na cabeça. O que só está dentro do parêntese não decide.
 * @param programas [{ nome, chaves }]  @returns o nome, ou '' se nenhuma reconhece
 */
export function atracaoPelaClaquete(claquete, programas, pracas = pracasRegistradas()) {
  let lidas = atracoesLidas.get(programas);
  // os códigos de versão também decidem: o parêntese que é código não é complemento
  if (lidas?.pracas !== pracas || lidas.codigos !== codigosRegistrados()) atracoesLidas.set(programas, (lidas = { pracas, codigos: codigosRegistrados(), ler: lembrarPeloTexto((c) => atracaoPelaEstrutura(c, programas, pracas).naCabeca[0] ?? '') }));
  return lidas.ler(String(claquete ?? ''));
}
/* a atração de cada claquete, lembrada por lista de atrações: a mesma claquete é lida em toda tela */
const atracoesLidas = new WeakMap();

/** A atração do Roteiro ligado (a meta em JSON), ou ''; com a meta ilegível, a Produção conta como sem Roteiro. */
export function programaDaMeta(meta) {
  try {
    return String(JSON.parse(meta ?? 'null')?.programa ?? '').trim();
  } catch {
    return '';
  }
}
const programaDe = (l) => l.programa ?? programaDaMeta(l.roteiro_meta);
const tituloDoFilme = (l) => String(l.filme_titulo ?? '').trim();

/**
 * A leitura da atração com uma lista de atrações, que não muda depois de criada.
 * @returns { da(linha) → { nome, vemDe: 'escolhida' | 'roteiro' | 'claquete' | 'filme' | null }, daClaquete(texto) → o nome
 *   ou '', para quem não tem Produção, keysDe(nome) → as keys da atração }. A `linha` da Produção tem `atracao`,
 *   `claquete`, `filme_titulo` e a meta do Roteiro (`roteiro_meta`, ou o `programa` já lido)
 */
function leituraCom(programas, pracas) {
  const daClaquete = (claquete) => atracaoPelaClaquete(claquete, programas, pracas);
  function da(l) {
    if (l.atracao != null) return { nome: l.atracao, vemDe: 'escolhida' };
    const programa = programaDe(l);
    if (programa) return { nome: programa, vemDe: 'roteiro' };
    const reconhecida = daClaquete(l.claquete);
    if (reconhecida) return { nome: reconhecida, vemDe: 'claquete' };
    const filme = SESSAO_ANTES_DO_FILME.test(String(l.claquete ?? '')) ? '' : tituloDoFilme(l);
    return filme ? { nome: filme, vemDe: 'filme' } : { nome: '', vemDe: null };
  }
  return { da, daClaquete, keysDe: (nome) => programas.find((p) => p.nome === nome)?.chaves ?? [] };
}

/** A atração como a lista do Padeiro a recebe hoje (`atr`): o título do filme antes da claquete. É a ordem de antes da
    #282, que só as telas trocaram. O Padeiro acha a Produção do filme pelo título no `atr`: a ordem só muda depois que ele
    ler o título num campo próprio (#648). */
export const atrDoPadeiro = (l, leitura) => l.atracao ?? (programaDe(l) || tituloDoFilme(l) || leitura.daClaquete(l.claquete));

/**
 * A atração da Produção com o cadastro de agora. As duas são funções, lidas a cada `comoAgora()`, porque a configuração
 * troca as praças e o vocabulário inteiros.
 * @param programas () => [{ nome, chaves }], síncrona
 * @param pracas () => as praças da Configuração
 * @returns { comoAgora() → a leitura (`leituraCom`) }: a mesma enquanto a lista e as praças forem iguais, para a
 *   claquete já lida não ser interpretada de novo. Cada listagem pega a leitura uma vez, e não uma por linha: dentro de
 *   uma transação o cadastro é relido a cada `comoAgora()`. Renomear, juntar e separar fichas usam a leitura de antes da
 *   transação: lá dentro a ficha já mudou, e a leitura nova não acha o nome de antes
 */
export function criarAtracaoDaProducao({ programas, pracas } = {}) {
  if (typeof programas !== 'function' || typeof pracas !== 'function') throw new TypeError('A atração da Produção precisa das funções `programas` e `pracas`.');
  let guardada = null;
  let avisou = false;
  /** A lista de agora ou, com o cadastro fora do ar, a última boa. */
  function lista() {
    try {
      const lida = programas();
      avisou = false;
      return lida;
    } catch (e) {
      if (!avisou) console.warn(`[atração] não li o cadastro das atrações, vale ${guardada ? 'a última lista' : 'a lista vazia'}: ${e instanceof Error ? e.message : e}`);
      avisou = true;
      return guardada?.programas ?? [];
    }
  }
  return {
    comoAgora() {
      const [lida, dasPracas] = [lista(), pracas()];
      if (guardada?.pracas === dasPracas) {
        if (guardada.lida === lida) return guardada.leitura;
        if (isDeepStrictEqual(guardada.programas, lida)) {
          guardada.lida = lida;
          return guardada.leitura;
        }
      }
      guardada = { lida, programas: lida, pracas: dasPracas, leitura: leituraCom(lida, dasPracas) };
      return guardada.leitura;
    },
  };
}
