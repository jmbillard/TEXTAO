/* O Montar a pauta com duas permissões (#373): a pauta é o que cada editor edita (as claquetes e as infos, os avisos,
   o recado do dia, distribuir, conferir e publicar); a Escala da edição, onde cada um está (as posições: o editor, o
   turno, a ilha e o horário), as ausências e o Repetir. Quem tem uma das duas entra no Montar e mexe só na sua parte.
   As mesmas regras no servidor (que recusa com 403) e no navegador (que só deixa para ler). Só sintaxe que o Node
   apaga. */
import type { Permissao } from './papeis';

type Lista = readonly string[] | null | undefined;

/** O que a pessoa pode no Montar a pauta: entrar, a pauta, a escala e o Colar da planilha (que traz as duas juntas). */
export interface OQuePodeNoMontar {
  entra: boolean;
  pauta: boolean;
  escala: boolean;
  colar: boolean;
}

export function oQuePodeNoMontar(permissoes: Lista): OQuePodeNoMontar {
  const pauta = !!permissoes?.includes('pauta');
  const escala = !!permissoes?.includes('escala-edicao');
  return { entra: pauta || escala, pauta, escala, colar: pauta && escala };
}

/** Quem vê o motivo da ausência (o tipo, o período e a observação) na Pauta e na Minha escala, e o bloco Ausências do
    Hoje (#380): quem monta a pauta ou tem a Escala da edição, que cuida das ausências. Os outros veem só "ausente". */
export const veOMotivoDaAusencia = (permissoes: Lista): boolean => oQuePodeNoMontar(permissoes).entra;

/** O motivo de quem não tem a parte: o mesmo texto no servidor e na tela. */
export const SO_QUEM_MONTA_A_PAUTA = 'Só quem monta a pauta mexe nas claquetes, nas infos, nos avisos e no recado do dia.';
export const SO_QUEM_TEM_A_ESCALA = 'Só quem tem a Escala da edição mexe nas posições do dia (o editor, o turno, a ilha e o horário), nas ausências e no Repetir.';

/** As ações do Montar (a coluna, a publicação e as ausências) e a permissão de cada uma. */
const DA_ESCALA = ['repetir', 'escalar', 'ausencias', 'ausencias/apagar', 'tirar'];
const DA_PAUTA = ['conferida', 'publicar', 'desfazer', 'distribuir', 'desfazer-distribuicao', 'escolher', 'para-distribuir', 'levar', 'mover', 'devolver', 'para-distribuir/tirar'];

/** A permissão de uma ação do Montar ('repetir', 'publicar', 'ausencias'…), ou null quando não é ação de uma parte só. */
export function permissaoDaAcaoNoMontar(acao: string): Permissao | null {
  if (DA_ESCALA.includes(acao)) return 'escala-edicao';
  if (DA_PAUTA.includes(acao)) return 'pauta';
  return null;
}

/** Por que a pessoa não pode esta ação, ou null quando pode. */
export function recusaDaAcaoNoMontar(permissoes: Lista, acao: string): string | null {
  const precisa = permissaoDaAcaoNoMontar(acao);
  if (!precisa || permissoes?.includes(precisa)) return null;
  return precisa === 'pauta' ? SO_QUEM_MONTA_A_PAUTA : SO_QUEM_TEM_A_ESCALA;
}

interface PosicaoComparada {
  id: string;
  turno: string;
  editor: string;
  ilha?: string;
  horario: string;
  vaga?: string;
  demandas?: readonly { id: string; texto: string }[];
  avisos?: readonly { id: string; texto: string }[];
}
interface DiaComparado {
  posicoes: readonly PosicaoComparada[];
  recado?: string;
}

/** A parte da escala de uma posição (onde o editor está); a da pauta (o que ele edita, e os avisos para ele). */
const daEscala = (p: PosicaoComparada | undefined) => (p ? JSON.stringify([p.turno, p.editor, p.ilha ?? '', p.horario, p.vaga ?? '']) : null);
const daPauta = (p: PosicaoComparada | undefined) => JSON.stringify([(p?.demandas ?? []).map((d) => [d.id, d.texto]), (p?.avisos ?? []).map((a) => [a.id, a.texto])]);

/**
 * Por que a pessoa não pode gravar o dia assim (de `antes`, o gravado, para `depois`), ou null quando pode. Sem a
 * Escala da edição, nenhuma posição entra, sai ou muda de editor, turno, ilha, horário ou vaga; sem a pauta, nenhuma
 * claquete, info ou aviso muda (a posição entra e sai só vazia) e o recado fica.
 */
export function recusaDoDiaNoMontar(permissoes: Lista, antes: DiaComparado, depois: DiaComparado): string | null {
  const pode = oQuePodeNoMontar(permissoes);
  const ids = [...new Set([...antes.posicoes, ...depois.posicoes].map((p) => p.id))];
  const de = (dia: DiaComparado, id: string) => dia.posicoes.find((p) => p.id === id);
  if (!pode.escala && ids.some((id) => daEscala(de(antes, id)) !== daEscala(de(depois, id)))) return SO_QUEM_TEM_A_ESCALA;
  if (!pode.pauta && (ids.some((id) => daPauta(de(antes, id)) !== daPauta(de(depois, id))) || (antes.recado ?? '') !== (depois.recado ?? ''))) return SO_QUEM_MONTA_A_PAUTA;
  return null;
}
