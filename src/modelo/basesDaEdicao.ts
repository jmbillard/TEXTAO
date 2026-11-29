/* A regra das bases da edição (#220): a pasta por onde a edição manda as bases para o design trabalhar é
   `EDIT RJ / CATEGORIA / ATRAÇÃO / CLAQUETE`. A praça da claquete decide RJ ou SP (só a SP vai para EDIT SP). O
   PROMeiro só mostra o caminho certo para copiar (na ficha da atração, na Pauta e no card da Produção): não cria
   pastas, e as antigas ficam como estão. Sem categoria (ou sem atração), a parte que falta aparece marcada e o caminho
   não se copia. Regra pura, sem rede; só sintaxe que o Node apaga. */

import { nomeSemOCodigo } from './versoesDoRoteiro.ts';

export type PastaDaEdicao = 'EDIT RJ' | 'EDIT SP';

/** A pasta da edição pela praça: só a SP vai para EDIT SP; as outras (e a claquete sem praça), para EDIT RJ. */
export const pastaDaEdicao = (praca: string): PastaDaEdicao => (praca.trim().toUpperCase() === 'SP' ? 'EDIT SP' : 'EDIT RJ');

/** O nome de uma pasta da base: em maiúsculas, com o acento, sem o que o Windows recusa no nome (a barra da data vira
    hífen; aspas, dois-pontos, asterisco, interrogação, sinais de maior e menor e a barra vertical saem), sem espaço
    repetido e sem ponto ou espaço no fim. */
export function nomeDaPastaDaBase(texto: string): string {
  return texto
    .toUpperCase()
    .replace(/[/\\]/g, '-')
    .replace(/[:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.\s]+$/, '');
}

/** Uma parte do caminho: `falta` é a que não se sabe ("CATEGORIA?"); `claquete`, a última, em destaque. */
export interface ParteDaBase {
  texto: string;
  falta?: true;
  claquete?: true;
}

export interface BaseDaEdicao {
  partes: ParteDaBase[];
  /** todas as partes conhecidas: só assim o caminho se copia */
  completa: boolean;
  /** o caminho para copiar, no Windows e no Mac; '' quando falta alguma parte */
  win: string;
  mac: string;
}

/** A base da edição de uma claquete: EDIT RJ (ou SP) / CATEGORIA / ATRAÇÃO / CLAQUETE, a claquete sem o código das
    versões (#233: igual em todo lugar). */
export function baseDaEdicao({ praca, categoria, atracao, claquete }: { praca: string; categoria: string; atracao: string; claquete: string }): BaseDaEdicao {
  const parte = (valor: string, faltando: string): ParteDaBase => (nomeDaPastaDaBase(valor) ? { texto: nomeDaPastaDaBase(valor) } : { texto: faltando, falta: true });
  const partes: ParteDaBase[] = [{ texto: pastaDaEdicao(praca) }, parte(categoria, 'CATEGORIA?'), parte(atracao, 'ATRAÇÃO?'), { texto: nomeDaPastaDaBase(nomeSemOCodigo(claquete)), claquete: true }];
  const completa = partes.every((p) => !p.falta && p.texto);
  const textos = partes.map((p) => p.texto);
  return { partes, completa, win: completa ? textos.join('\\') : '', mac: completa ? textos.join('/') : '' };
}
