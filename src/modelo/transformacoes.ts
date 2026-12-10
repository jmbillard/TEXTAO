/* As transformações (#407, ADR 0012): uma Produção, várias versões. A arte é uma só; as versões seguintes (a A e a H
   depois da N que vai primeiro ao ar) são transformações dentro da mesma Produção. O designer produz as artes de todas
   as versões que o roteiro indica; o editor monta e substitui. Na Pauta, cada claquete mostra as letras das versões
   (do roteiro e da planilha, sem repetir), cada uma com o estado da edição (montada ou falta, guardado no PROMeiro por
   Produção e versão) e o da arte daquela versão (a arte que diz a versão, pela mesma leitura das versões do roteiro).
   A claquete só fica editada quando todas as versões estão montadas. Regras puras, as mesmas no servidor e no
   navegador (só sintaxe que o Node apaga). */
import { ORDEM_DAS_VERSOES, letraDoPadrao, type Versao } from './pauta.ts';
import { contaAsProntas } from './alteracoes.ts';
import { reconhecerPraca } from './pracas.ts';
import { versoesDoRoteiro } from './versoesDoRoteiro.ts';

/** Uma letra das versões da chamada, no padrão (M D P N A H). */
export type LetraDaVersao = (typeof ORDEM_DAS_VERSOES)[number];
const ehLetra = (l: string): l is LetraDaVersao => (ORDEM_DAS_VERSOES as readonly string[]).includes(l);

import type { EstadoDaEdicao } from './producoesDaEdicao.ts';
export type { EstadoDaEdicao };

/** As letras de uma lista de versões: DIA é D, MÊS é M; o MNT e o código desconhecido ficam de fora. */
const letrasDe = (versoes: readonly Versao[]) => versoes.filter((v) => v.conhecida).map((v) => letraDoPadrao(v.codigo).toUpperCase()).filter(ehLetra);

/**
 * As versões a montar da claquete (#407): as que valem (as da planilha, ou as feitas à mão) e as lidas do roteiro,
 * juntas, sem repetir, na ordem de exibição (M D P N A H, #280). O MNT (manutenção da grade) e o código que o PROMeiro
 * não conhece não são versões a montar.
 * @param valem as versões que a claquete sabe (`versoesDaChamada`)
 * @param lidas as versões lidas do roteiro da Produção
 */
export function letrasDaClaquete(valem: readonly Versao[], lidas: readonly Versao[]): LetraDaVersao[] {
  const todas = new Set([...letrasDe(valem), ...letrasDe(lidas)]);
  return ORDEM_DAS_VERSOES.filter((l) => todas.has(l));
}

/** Quantas artes dizem a versão e quantas delas estão prontas. */
export interface ArtesDaVersao {
  artes: number;
  prontas: number;
}
/** As artes de cada letra e, em `comum`, as que não dizem versão (contam para todas as letras). */
export type ArtesPorVersao = Partial<Record<LetraDaVersao | 'comum', ArtesDaVersao>>;

/**
 * As artes de cada versão (#407): a arte é da versão que ela diz ("VEJA EM EXEMPLO.COM/BBB HOJE" é a H, "AMANHÃ" é a
 * A, "NESTA SEXTA" é a N com o dia conferido pela data da claquete), pela mesma leitura das versões do roteiro
 * (`versoesDoRoteiro`). A arte que não diz versão é a comum (`comum`): conta para todas as letras. O card entregue ou arquivado conta todas como
 * prontas (#382, #395, `contaAsProntas`).
 * @param artes as artes da Produção, cada uma com a feita (as do checklist)
 * @param claquete a claquete da Produção (a data dela confere o dia da semana)
 * @param hoje AAAA-MM-DD: só escolhe o ano da data da claquete
 */
export function artesPorVersao(artes: readonly { nome: string; feita: boolean }[], claquete: string, hoje: string, etapa: string | null): ArtesPorVersao {
  const tudoPronto = !contaAsProntas(etapa);
  const saida: ArtesPorVersao = {};
  for (const a of artes) {
    const letras = letrasDe(versoesDoRoteiro([a.nome], claquete, hoje));
    for (const l of letras.length ? letras : (['comum'] as const)) {
      const c = (saida[l] ??= { artes: 0, prontas: 0 });
      c.artes += 1;
      if (tudoPronto || a.feita) c.prontas += 1;
    }
  }
  return saida;
}

/** Uma versão da claquete na Pauta: montada ou não, e a arte dela pronta, a fazer ou sem ligação (null). */
export interface VersaoNaPauta {
  letra: LetraDaVersao;
  montada: boolean;
  arte: 'pronta' | 'falta' | null;
}

/**
 * As versões da claquete como a Pauta mostra (#407): cada letra com o estado da edição (montada, pela Produção) e o da
 * arte daquela versão: as artes que dizem a versão junto com as comuns (as que não dizem versão contam para todas).
 * Sem nenhuma das duas, a arte fica sem estado (null).
 * @param montadas as letras montadas da Produção
 */
export function versoesNaPauta(letras: readonly LetraDaVersao[], montadas: readonly string[], artes: ArtesPorVersao): VersaoNaPauta[] {
  return letras.map((letra) => {
    const n = (artes[letra]?.artes ?? 0) + (artes.comum?.artes ?? 0);
    const prontas = (artes[letra]?.prontas ?? 0) + (artes.comum?.prontas ?? 0);
    return { letra, montada: montadas.includes(letra), arte: !n ? null : prontas >= n ? 'pronta' : 'falta' };
  });
}

/**
 * O estado da edição da claquete pelas versões (#407): só fica editada quando todas as versões estão montadas; enquanto
 * faltar alguma, editando, com as letras que faltam. Sem nenhuma montada, vale o marcado (na pauta ou editando), e a
 * editada marcada à mão espera as versões (editando). Sem versões, vale o marcado, como antes.
 */
export function estadoPelasVersoes(marcado: EstadoDaEdicao, versoes: readonly Pick<VersaoNaPauta, 'letra' | 'montada'>[]): { estado: EstadoDaEdicao; faltam: LetraDaVersao[] } {
  if (!versoes.length) return { estado: marcado, faltam: [] };
  const faltam = versoes.filter((v) => !v.montada).map((v) => v.letra);
  if (!faltam.length) return { estado: 'editada', faltam: [] };
  const algumaMontada = faltam.length < versoes.length;
  const estado: EstadoDaEdicao = algumaMontada || marcado !== 'entrada' ? 'editando' : 'entrada';
  return { estado, faltam: estado === 'editando' ? faltam : [] };
}

/**
 * A Produção da claquete da Pauta (a do card aberto, #233): a da praça escrita no fim da claquete (antes do código) ou
 * a que a regra das praças reconhece; sem praça, a primeira pela praça. null sem Produção.
 */
export function producaoDaLinha(texto: string, producoes: readonly { id: string; praca: string }[]): string | null {
  const ordem = [...producoes].sort((a, b) => a.praca.localeCompare(b.praca));
  const semCodigo = texto.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
  const daPraca = ordem.find((p) => p.praca && semCodigo.endsWith(` ${p.praca.toUpperCase()}`))?.praca ?? reconhecerPraca(texto);
  return (ordem.find((p) => daPraca && p.praca === daPraca) ?? ordem[0])?.id ?? null;
}

/**
 * O apelido e as versões à mão da linha da Pauta (ADR 0015): a Pauta casa pelo nome, perto do dia
 * (`cruzarComAProducao`), e a linha mostra o apelido da Claquete da Produção casada (a da praça da linha, como o card
 * aberto). A linha sem Produção mostra o nome como veio da planilha, sem apelido.
 * @param daProducao (id da Produção) => o apelido e as versões à mão da Claquete dela ('' sem eles)
 */
export function apelidoDaLinhaDaPauta(l: { texto: string; producoes?: readonly { id: string; praca: string }[] }, daProducao: (id: string) => { apelido: string; mao: string }): { apelido: string; mao: string } {
  const id = producaoDaLinha(l.texto, l.producoes ?? []);
  return id ? daProducao(id) : { apelido: '', mao: '' };
}

/**
 * As versões que o pedido da edição da claquete leva (#407, #418): o "Entregar" monta todas e o "Desmarcar editada"
 * desmarca todas; o desfazer de um ou de outro leva só as que o servidor disse que mudaram (`mudaram`), e cada uma volta
 * como estava. Sem a resposta, o desfazer não mexe em nenhuma: nunca desmarca todas.
 * @param daClaquete as letras da claquete na posição da Pauta
 * @param desfazer presente no desfazer, com o `mudaram` da resposta do pedido que ele desfaz
 */
export function versoesDoPedidoDaEdicao(daClaquete: readonly string[], desfazer?: { mudaram: readonly string[] | undefined }): string[] {
  if (!desfazer) return [...daClaquete];
  const mudaram = desfazer.mudaram ?? [];
  return daClaquete.filter((v) => mudaram.includes(v));
}

/** Quantos botões de entrega o card do editor mostra no pé (#504). */
export const BOTOES_DE_ENTREGA = 2;

/**
 * As entregas por versão do card do editor (#459, #504): só as versões ainda por entregar (a montada sai), na ordem da
 * claquete. As primeiras viram botões; as demais vão para o grupo Entregas do menu "…".
 */
export function entregasDoCard(versoes: readonly Pick<VersaoNaPauta, 'letra' | 'montada'>[], max = BOTOES_DE_ENTREGA): { botoes: LetraDaVersao[]; menu: LetraDaVersao[] } {
  const faltam = versoes.filter((v) => !v.montada).map((v) => v.letra);
  return { botoes: faltam.slice(0, max), menu: faltam.slice(max) };
}
