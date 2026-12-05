/* A arte no texto do roteiro e nos itens do card: a regra de casar o trecho sublinhado com um nome (`textoNovoDaArte`),
   o tipo do fim do item ("HOJE (RDP)"), os itens irmãos e a arte com o endereço espalhado (#369). #487 (ADR 0014): a
   mudança de arte do card não reescreve mais o texto do roteiro; o que ficou aqui serve à dica de leitura, aos irmãos e à
   leitura do texto. */
import { chaveDeArte } from './diferencas.ts';

export interface Renomeio {
  antes: string;
  depois: string;
  /** #369: só a marca com este id (a versão que leva o endereço das outras, `renomeiosNasMarcas`) */
  id?: string;
}

/** O tipo no fim do nome do item ("PAREDAO (GC)"): a arte de vários tipos vira um item por tipo no card. */
const TIPO_NO_FIM = /\s*\(([^()]+)\)\s*$/;

/**
 * O texto novo do trecho da arte, quando o trecho (sem caixa, acento e pontuação) é o `antes` de algum renomeio: o
 * mesmo nome, ou o nome sem o tipo do fim, quando o `depois` tem o mesmo tipo (o tipo não vai para o texto).
 * @returns { renomeio, texto } ou null
 */
export function textoNovoDaArte(trecho: string, renomear: readonly Renomeio[], id?: unknown): { renomeio: Renomeio; texto: string } | null {
  const k = chaveDeArte(trecho);
  if (!k) return null;
  for (const r of renomear) {
    if (r.id !== undefined && r.id !== id) continue;
    if (chaveDeArte(r.antes) === k) return { renomeio: r, texto: r.depois.trim() };
    const tipo = TIPO_NO_FIM.exec(r.antes)?.[1];
    const doDepois = TIPO_NO_FIM.exec(r.depois)?.[1];
    if (tipo && doDepois && chaveDeArte(tipo) === chaveDeArte(doDepois) && chaveDeArte(r.antes.replace(TIPO_NO_FIM, '')) === k) return { renomeio: r, texto: r.depois.replace(TIPO_NO_FIM, '').trim() };
  }
  return null;
}

/** O texto e a classe da marca "mudou" (#271): a do Hoje, o card que mudou desde a última vez que a pessoa o abriu (a
    `EtiquetaMudou`, src/ui/ConversaDoCard.tsx). #487: a arte que mudou no Trello ou no card não leva mais a marca. */
export const TEXTO_DO_MUDOU = 'mudou';
export const CLASSE_DO_MUDOU = 'prod-mudou';

/** O rótulo da sugestão da mudança de arte no escrito (#364, #367; #371: de onde veio), pelo papel que o servidor dava a
    ela; null na sugestão de uma pessoa. #487: o servidor não sugere mais; o rótulo fica para as sugestões já guardadas. */
export function rotuloDaSugestaoDaArte(papel: string): string | null {
  return ({ Trello: 'Mudou a arte no Trello:', Card: 'Mudou a arte na lista do card:', Revisão: 'Mudou a arte na lista da revisão:' } as Record<string, string>)[papel] ?? null;
}

/** O nome sem o tipo do fim ("HOJE (RDP)" → "HOJE"; sem tipo, o próprio nome). */
export const semOTipo = (nome: string) => nome.replace(TIPO_NO_FIM, '').trim();

/**
 * Os itens irmãos de uma arte renomeada (#364): a arte de vários tipos é um item por tipo no card ("HOJE (RDP)",
 * "HOJE (CRT)"); quando um muda de nome (o nome sem o tipo), os outros acompanham, cada um com o tipo dele. Os que já
 * estão sendo renomeados ficam de fora.
 * @param artes os itens do card de agora
 * @returns os renomeios dos irmãos
 */
export function irmaosRenomeados(artes: readonly string[], renomear: readonly Renomeio[]): Renomeio[] {
  const k = chaveDeArte;
  const extras: Renomeio[] = [];
  const jaVai = (a: string) => renomear.some((r) => k(r.antes) === k(a)) || extras.some((r) => k(r.antes) === k(a));
  for (const r of renomear) {
    if (!TIPO_NO_FIM.test(r.antes)) continue;
    const [base, novo] = [semOTipo(r.antes), semOTipo(r.depois)];
    if (!k(novo) || k(base) === k(novo)) continue;
    for (const a of artes) {
      const tipo = TIPO_NO_FIM.exec(a)?.[1];
      if (!tipo || k(semOTipo(a)) !== k(base) || jaVai(a)) continue;
      extras.push({ antes: a, depois: `${novo} (${tipo.trim()})` });
    }
  }
  return extras;
}

/** O nome da arte no texto, de um renomeio dos itens do card: o tipo igual nos dois sai (o tipo não vai para o texto). */
export function renomeioNoTexto(r: Renomeio): Renomeio {
  const [ta, td] = [TIPO_NO_FIM.exec(r.antes)?.[1], TIPO_NO_FIM.exec(r.depois)?.[1]];
  return ta && td && chaveDeArte(ta) === chaveDeArte(td) ? { antes: semOTipo(r.antes), depois: semOTipo(r.depois) } : r;
}

/** A arte com o endereço espalhado (#369): o nome inteiro, o trecho da marca da versão e o id da marca. */
export interface ArteEspalhada {
  id: string;
  texto: string;
  noTexto?: string;
}

/**
 * A leitura de antes do #367 (a versão sem o endereço, "HOJE") vale como a de agora ("VEJA EM EXEMPLO.COM/BBB HOJE"),
 * #369: a diferença que é só o endereço espalhado não é mudança no card. O nome inteiro que a leitura já tem fica.
 * @param visto os itens da última leitura (com o tipo no fim, "HOJE (RDP)", quando a arte tem vários)
 * @param espalhadas as artes do texto de agora com `noTexto`
 */
export function vistoComOEndereco(visto: readonly string[], espalhadas: readonly ArteEspalhada[]): string[] {
  const k = chaveDeArte;
  const tem = new Set(visto.map((v) => k(semOTipo(v))));
  return visto.map((v) => {
    const a = espalhadas.find((x) => x.noTexto && k(x.noTexto) === k(semOTipo(v)) && !tem.has(k(x.texto)));
    if (!a) return v;
    return `${a.texto}${v.slice(semOTipo(v).length)}`;
  });
}
