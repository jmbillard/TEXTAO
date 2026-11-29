/* A regra das bases da edição (#220): a pasta por onde a edição manda as bases para o design trabalhar é
   `EDIT RJ / CATEGORIA / ATRAÇÃO / CLAQUETE`. Desde o #244, a regra é escrita com os tokens dos caminhos, os mesmos do
   Padeiro (tokensDoCaminho.ts): `{edit}\{categoria}\{atracao}\{claquete}`. A praça da claquete decide RJ ou SP (só a
   SP vai para EDIT SP); a atração e a categoria saem como o Padeiro escreve as pastas (sem acento). O PROMeiro só
   mostra o caminho certo para copiar (na ficha da atração, na Pauta e no card da Produção): não cria pastas, e as
   antigas ficam como estão. Sem categoria (ou sem atração), a parte que falta aparece marcada e o caminho não se copia.
   Regra pura, sem rede; só sintaxe que o Node apaga. */

import { nomeDaPastaDaBase, pastaDaEdicao, preencherTokens, tokensQueFaltam, type PastaDaEdicao } from './tokensDoCaminho.ts';

export { nomeDaPastaDaBase, pastaDaEdicao, type PastaDaEdicao };

/** A regra das bases, com os tokens: a pasta da edição, a categoria, a atração e a claquete. */
export const REGRA_DAS_BASES = '{edit}\\{categoria}\\{atracao}\\{claquete}';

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

/** Como a parte que falta aparece, pelo token dela. */
const FALTANDO: Record<string, string> = { categoria: 'CATEGORIA?', tipo: 'CATEGORIA?', atracao: 'ATRAÇÃO?', letra: 'ATRAÇÃO?', claquete: 'CLAQUETE?' };

/** A base da edição de uma claquete, pela regra (a do #220, com os tokens): a claquete sem o código das versões (#233:
    igual em todo lugar). */
export function baseDaEdicao({ praca, categoria, atracao, claquete, regra = REGRA_DAS_BASES, agora }: { praca: string; categoria: string; atracao: string; claquete: string; regra?: string; agora?: Date }): BaseDaEdicao {
  const ctx = { praca, tipo: categoria, atracao, claquete, agora };
  const partes: ParteDaBase[] = regra
    .split(/[\\/]+/)
    .filter(Boolean)
    .map((seg) => {
      const texto = preencherTokens(seg, ctx);
      const falta = tokensQueFaltam(texto);
      const ehClaquete = seg.includes('{claquete}') || undefined;
      if (falta.length) return { texto: FALTANDO[falta[0]] ?? `${falta[0].toUpperCase()}?`, falta: true as const };
      return ehClaquete ? { texto, claquete: true as const } : { texto };
    });
  const completa = partes.every((p) => !p.falta && p.texto);
  const textos = partes.map((p) => p.texto);
  return { partes, completa, win: completa ? textos.join('\\') : '', mac: completa ? textos.join('/') : '' };
}
