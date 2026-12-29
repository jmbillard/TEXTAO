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
 * @param daClaquete (claquete) => nome, ou ''
 * @returns { da(linha) → { nome, vemDe: 'escolhida' | 'roteiro' | 'claquete' | 'filme' | null }, daClaquete }. A `linha`
 *   da Produção tem `atracao`, `claquete`, `filme_titulo` e a meta do Roteiro (`roteiro_meta`, ou o `programa` já lido)
 */
export function leituraDaAtracao(daClaquete) {
  function da(l) {
    if (l.atracao != null) return { nome: l.atracao, vemDe: 'escolhida' };
    const programa = programaDe(l);
    if (programa) return { nome: programa, vemDe: 'roteiro' };
    const reconhecida = daClaquete(l.claquete);
    if (reconhecida) return { nome: reconhecida, vemDe: 'claquete' };
    const filme = SESSAO_ANTES_DO_FILME.test(String(l.claquete ?? '')) ? '' : tituloDoFilme(l);
    return filme ? { nome: filme, vemDe: 'filme' } : { nome: '', vemDe: null };
  }
  return { da, daClaquete };
}

/** A atração como a lista do Padeiro a recebe hoje (`atr`): o título do filme antes da claquete. É a ordem de antes da
    #282, que só as telas trocaram. O Padeiro acha a Produção do filme pelo título no `atr`: a ordem só muda depois que ele
    ler o título num campo próprio (#648). */
export const atrDoPadeiro = (l, leitura) => l.atracao ?? (programaDe(l) || tituloDoFilme(l) || leitura.daClaquete(l.claquete));
