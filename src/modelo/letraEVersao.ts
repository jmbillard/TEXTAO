/* A letra da chamada e a versão do roteiro (#156, #166): o ponto do ciclo da chamada em que o roteiro está. A claquete
   começa sem letra e sem versão (vale como A V1); um ajuste antes de a chamada ser liberada para exibição sobe a versão
   (V2, V3…); depois de liberada, o ajuste faz a chamada virar a letra seguinte (B, C…), de volta à V1. Sem imports de
   código: o servidor também lê daqui (o título das Produções e da Pauta). */
import type { Meta } from './tipos';

/** A versão do roteiro (#156): a guardada (a versão nova que substituiu a anterior na fila), senão a V2 do roteiro que
    respondeu "é v2" (atualiza o card que já estava na produção da arte), senão a V1. É a versão dentro da letra (#166). */
export const versaoDoRoteiro = (meta: Pick<Meta, 'versao' | 'v2De'>): number => Math.max(meta.versao ?? 1, meta.v2De ? 2 : 1);

/** A letra da chamada (#166): a guardada, senão a A (o roteiro sem letra, também os de antes do #166). */
export const letraDoRoteiro = (meta: Pick<Meta, 'letra'>): string => (/^[B-Z]$/.test(meta.letra ?? '') ? meta.letra! : 'A');

/** A letra e a versão do roteiro, juntas (#166): o ponto do ciclo da chamada em que ele está. */
export interface LetraEVersao {
  letra: string;
  versao: number;
}

export const letraEVersaoDoRoteiro = (meta: Pick<Meta, 'letra' | 'versao' | 'v2De'>): LetraEVersao => ({ letra: letraDoRoteiro(meta), versao: versaoDoRoteiro(meta) });

/**
 * A próxima letra e versão do roteiro que substitui o anterior (#166), pelo ciclo da chamada: a chamada ainda não
 * liberada para exibição ganha a versão seguinte na mesma letra (V2, V3…); a já liberada vira a letra seguinte (B, C…),
 * de volta à V1. Depois da Z, fica na Z.
 */
export function proximaLetraEVersao(anterior: LetraEVersao, liberada: boolean): LetraEVersao {
  if (!liberada) return { letra: anterior.letra, versao: anterior.versao + 1 };
  const letra = anterior.letra >= 'Z' ? 'Z' : String.fromCharCode(anterior.letra.charCodeAt(0) + 1);
  return { letra, versao: 1 };
}

/** O que o título e a claquete mostram da letra e da versão (#166): só o que não é o início. "" na A V1; "B", "V2",
    "B V2" nas outras. */
export const marcaDaLetraEVersao = ({ letra, versao }: LetraEVersao): string => [letra !== 'A' ? letra : '', versao > 1 ? `V${versao}` : ''].filter(Boolean).join(' ');

export const PRIMEIRA = 'a primeira';

/** A marca guardada ("V1", "A V1", "B V1") como vai para a tela: a A e a V1 nunca aparecem (regra de 08/12/2026), então
    "A V1" e "V1" viram "a primeira" e "B V1" fica "B". Para as frases do histórico, que guardam a marca por extenso. */
export function marcaNaTela(marca: string | null | undefined): string {
  const limpa = (marca ?? '').trim().replace(/^A(?=\s|$)/, '').replace(/\s*V1$/, '').trim();
  return limpa || PRIMEIRA;
}

/** A letra e a versão como vão para a tela: "V2", "B", "B V2"; a A V1 vira 'a primeira'. */
export const letraEVersaoNaTela = (lv: LetraEVersao): string => marcaNaTela(marcaDaLetraEVersao(lv));

/** A letra e a versão escritas no fim do nome, com espaço, "_" ou "-" antes: "V2", "B V2" (a letra maiúscula). */
const VERSAO_NO_FIM = /[\s_-]+(?:([B-Z])[\s_-]+)?[Vv]([1-9]\d{0,2})$/;
/** Só a letra no fim ("… B", "… - B"), maiúscula, da B em diante: a A não aparece. */
const LETRA_NO_FIM = /\s+(?:[-–]\s*)?([B-Z])$/;
/** A letra depois do traço ("… - H"): é sempre a da chamada, também a M, a P, a N, a H e a A. */
const LETRA_DEPOIS_DO_TRACO = /\s[-–]\s*[A-Z]$/;

/**
 * A letra e a versão do roteiro escritas no fim do nome (#508): "VEM AI 2027 V2", "… B", "… B V2". Volta o nome sem
 * elas e a marca no padrão ("V2", "B", "B V2"; '' na V1, que não aparece), ou null quando o nome não termina nelas. O
 * nome sozinho ("V2") não perde nada.
 */
export function letraEVersaoNoFimDoNome(nome: string): { nome: string; marca: string } | null {
  const texto = nome.trimEnd();
  const v = VERSAO_NO_FIM.exec(texto);
  if (v && texto.slice(0, v.index).trim()) return { nome: texto.slice(0, v.index), marca: marcaDaLetraEVersao({ letra: v[1] ?? 'A', versao: Number(v[2]) }) };
  const l = LETRA_NO_FIM.exec(texto);
  if (l && texto.slice(0, l.index).trim()) return { nome: texto.slice(0, l.index), marca: l[1] };
  return null;
}

/** Na pauta, a letra sozinha no fim é a da chamada ("Feira 28/12 D" é a quarta), menos M, P, N e H, que ali são o
    código das versões, a menos que venham depois do traço. No nome do arquivo e da Produção, toda letra sozinha é a da chamada: `letraSozinhaNoNome`. */
export const terminaNaLetraDaChamada = (nome: string): boolean => LETRA_DEPOIS_DO_TRACO.test(nome.trimEnd()) || /^[^MPNH]$/.test(LETRA_NO_FIM.exec(nome.trimEnd())?.[1] ?? '');

/** O nome sem a letra A escrita depois do traço ("Feira 28/12 - A"): é a primeira chamada, que não aparece. */
export const semOATracejado = (nome: string): string => nome.replace(/\s+[-–]\s*A$/, '');

/** O nome do arquivo ou da Produção termina numa letra sozinha: faz parte do nome ("Feira 28/12 N" é a chamada N, "Copa
    28/12 Serie A"), porque o código das versões só vem da pauta. */
export const letraSozinhaNoNome = (nome: string): boolean => /\s[A-Z]$/i.test(nome.trimEnd());

/** A letra e a versão de quem fica, guardadas na meta (#166), com a anterior e a resposta para corrigir depois. */
export const comLetraEVersao = (meta: Meta, anterior: LetraEVersao, liberada: boolean): Meta => {
  const { letra, versao } = proximaLetraEVersao(anterior, liberada);
  return { ...meta, letra: letra === 'A' ? undefined : letra, versao, substituiu: { ...anterior, liberada } };
};

/** A resposta de "Essa chamada já foi liberada para exibição?" corrigida no detalhe do card (#166): a letra e a versão
    são refeitas a partir da anterior guardada. Sem ela (o roteiro que não substituiu outro), a meta fica como está. */
export const corrigirLiberacao = (meta: Meta, liberada: boolean): Meta => (meta.substituiu ? comLetraEVersao(meta, meta.substituiu, liberada) : meta);
