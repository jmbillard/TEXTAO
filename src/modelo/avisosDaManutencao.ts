/* A aba Manutenção das Pendências (#602): os avisos de uma Produção que ficou pela metade entre o PROMeiro, o Trello e o
   Teable. Três tipos: a Produção cujo card saiu do Trello (apagado no quadro ou movido para outro), o apagar que parou
   no meio (o Teable ou o Trello não respondeu) e o juntar que o Trello não aceitou voltar (#608). O servidor monta os avisos (servidor/manutencao-das-pendencias.mjs);
   aqui ficam o formato e a lista, que entra em `LISTAS_A_RESOLVER` como as outras. */
import type { ListaAResolver } from './pendencias.ts';

/** O caso de Duplicadas ligado ao aviso (o "Também"): o caso e os códigos dos outros cards dele. */
export interface CasoLigado {
  caso: string;
  codigos: string[];
}

interface AvisoBase {
  /** o tipo e a Produção ("fora:…", "apagar:…", "juntar:…") */
  id: string;
  producao: string;
  /** a claquete */
  titulo: string;
  praca: string;
  /** o fim do link do card ('' sem card) */
  codigo: string;
  /** quando aconteceu (ISO): a saída do Trello, ou o apagar */
  em: string | null;
  /** o card que ainda abre no Trello (o movido para outro quadro); null sem ele */
  url: string | null;
  tambem: CasoLigado | null;
}

/** A Produção cujo card saiu do Trello. */
export interface ForaDoTrello extends AvisoBase {
  tipo: 'fora';
  /** apagado no quadro, ou movido para outro quadro (o link ainda abre) */
  como: 'apagado' | 'movido';
  artes: { entregues: number; total: number };
  /** o código do card que a pessoa apagou hoje nas Duplicadas deixando este (o "Você apagou hoje a duplicada") */
  apagadaHoje: string | null;
}

/** O apagar que parou no meio. */
export interface ApagarQueParou extends AvisoBase {
  tipo: 'apagar';
  /** quem apagou */
  por: string;
  /** o que falhou: a linha (ou o acervo) no Teable, o card no Trello */
  teable: boolean;
  trello: boolean;
  erro: string | null;
}

/** O juntar que não valeu, ou foi desfeito, e deixou no Trello o que ele não aceita voltar. A Produção é a do card que ficava. */
export interface JuntarQueParou extends AvisoBase {
  tipo: 'juntar';
  /** o outro card da junção */
  outro: { titulo: string; codigo: string };
  /** foi o desfazer (sem isto, o juntar não chegou a valer) */
  desfeita: boolean;
  erro: string | null;
}

export type AvisoDaManutencao = ForaDoTrello | ApagarQueParou | JuntarQueParou;

/** O "Deixar no Teable" só serve quando o que falta é só o Teable: com o card ainda no Trello, o n8n tiraria a linha. */
export const podeDeixarNoTeable = (a: ApagarQueParou) => a.teable && !a.trello;

const quando = (iso: string | null) => (iso ? Date.parse(iso) : Infinity);

export const MANUTENCAO: ListaAResolver<AvisoDaManutencao> = {
  nome: 'Manutenção',
  icone: 'ajustes',
  unidade: { um: 'aviso', varios: 'avisos' },
  claquetes: true,
  desligada: '',
  praca: (a) => a.praca,
  titulo: (a) => a.titulo,
  textos: (a) => [a.titulo, a.codigo],
  // o que espera há mais tempo primeiro
  ordem: (a, b) => quando(a.em) - quando(b.em) || a.id.localeCompare(b.id),
  // a Produção fora do Trello apagada agora nesta janela sai
  semApagadas: (a, apagadas) => (a.tipo === 'fora' && apagadas.has(a.producao) ? null : a),
};
