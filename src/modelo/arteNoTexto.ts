/* A marca da arte no texto do roteiro reescrita (#340): a mudança de arte vinda do Trello ou do card (servidor/
   mudanca-de-arte.mjs) troca o trecho sublinhado da arte pelo nome novo, com a mesma marca (o id, o tipo), em todas as
   vezes que ela aparece. Aqui, no JSON do roteiro (a cópia da fila com a sala fechada); a sala ao vivo tem a dela
   (servidor/arte-na-sala.mjs), com a mesma regra de casar. */
import { chaveDeArte } from './diferencas.ts';

export interface Renomeio {
  antes: string;
  depois: string;
}

type Marca = { type: string; attrs?: Record<string, unknown> };
type No = { type: string; text?: string; content?: No[]; marks?: Marca[]; attrs?: Record<string, unknown> };

/** O tipo no fim do nome do item ("PAREDAO (GC)"): a arte de vários tipos vira um item por tipo no card. */
const TIPO_NO_FIM = /\s*\(([^()]+)\)\s*$/;

/**
 * O texto novo do trecho da arte, quando o trecho (sem caixa, acento e pontuação) é o `antes` de algum renomeio: o
 * mesmo nome, ou o nome sem o tipo do fim, quando o `depois` tem o mesmo tipo (o tipo não vai para o texto).
 * @returns { renomeio, texto } ou null
 */
export function textoNovoDaArte(trecho: string, renomear: readonly Renomeio[]): { renomeio: Renomeio; texto: string } | null {
  const k = chaveDeArte(trecho);
  if (!k) return null;
  for (const r of renomear) {
    if (chaveDeArte(r.antes) === k) return { renomeio: r, texto: r.depois.trim() };
    const tipo = TIPO_NO_FIM.exec(r.antes)?.[1];
    const doDepois = TIPO_NO_FIM.exec(r.depois)?.[1];
    if (tipo && doDepois && chaveDeArte(tipo) === chaveDeArte(doDepois) && chaveDeArte(r.antes.replace(TIPO_NO_FIM, '')) === k) return { renomeio: r, texto: r.depois.replace(TIPO_NO_FIM, '').trim() };
  }
  return null;
}

/** O espaço da ponta do trecho fica (a marca às vezes leva o espaço depois da palavra). */
export const comAsPontas = (trecho: string, novo: string) => `${/^\s*/.exec(trecho)![0]}${novo}${/\s*$/.exec(trecho)![0]}`;

const idDaArte = (n: No) => (n.type === 'text' ? n.marks?.find((m) => m.type === 'arte')?.attrs?.id : undefined);

/**
 * Reescreve as artes do texto. Não muda o documento recebido.
 * @returns { doc (o novo), reescritas (os renomeios que acharam a arte no texto, cada um uma vez) }
 */
export function reescreverArtes<D extends No>(doc: D, renomear: readonly Renomeio[]): { doc: D; reescritas: Renomeio[] } {
  const achados = new Set<Renomeio>();
  const noParagrafo = (filhos: No[]): No[] => {
    const out: No[] = [];
    for (let i = 0; i < filhos.length; ) {
      const id = idDaArte(filhos[i]);
      if (id === undefined) {
        out.push(filhos[i++]);
        continue;
      }
      let j = i;
      let trecho = '';
      while (j < filhos.length && idDaArte(filhos[j]) === id) trecho += filhos[j++].text ?? '';
      const novo = textoNovoDaArte(trecho, renomear);
      if (novo && novo.texto) {
        achados.add(novo.renomeio);
        out.push({ ...filhos[i], text: comAsPontas(trecho, novo.texto) });
      } else out.push(...filhos.slice(i, j));
      i = j;
    }
    return out;
  };
  const andar = (n: No): No => {
    if (!n.content) return n;
    if (n.type === 'paragraph') return { ...n, content: noParagrafo(n.content) };
    return { ...n, content: n.content.map(andar) };
  };
  const novo = andar(doc) as D;
  const reescritas = renomear.filter((r) => achados.has(r));
  return { doc: reescritas.length ? novo : doc, reescritas };
}

/** O texto e a classe da marca "mudou" (#271, #364): a mesma no Hoje (o card que mudou desde a última vez que a pessoa
    o abriu) e na arte que mudou no Trello ou no card (#340): a `EtiquetaMudou` (src/ui/ConversaDoCard.tsx), e a do
    texto da revisão (src/editor/artesMudadas.ts), que é montada à mão com os mesmos. */
export const TEXTO_DO_MUDOU = 'mudou';
export const CLASSE_DO_MUDOU = 'prod-mudou';

/** A marca da arte que mudou no Trello ou no card (#340), como as telas mostram. */
export interface MarcaDaArte {
  deOnde: string;
  quem: string | null;
  quando: string;
  antes: string;
}

/**
 * O que a marca diz: o rótulo curto ("mudou no Trello", "mudou no card") e a dica com quem, quando e o nome de antes
 * ("Juliana Ficticia mudou no Trello em 1/12 14h02 · antes: AO VIVO HOJE XYZ"). A hora sai no relógio local.
 */
export function textoDaMarca(m: MarcaDaArte): { rotulo: string; dica: string } {
  const rotulo = m.deOnde === 'lista' ? 'mudou no card' : 'mudou no Trello';
  const t = Date.parse(m.quando);
  const d = Number.isNaN(t) ? null : new Date(t);
  const quando = d ? ` em ${d.getDate()}/${d.getMonth() + 1} ${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}` : '';
  const quem = m.quem ? `${m.quem} ` : '';
  return { rotulo, dica: `${quem}${rotulo}${quando} · antes: ${m.antes}` };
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

/** Dois renomeios da mesma arte do texto (os irmãos "HOJE (RDP)" → "AGORA (RDP)" e "HOJE (CRT)" → "AGORA (CRT)"). */
export const mesmaArteNoTexto = (a: Renomeio, b: Renomeio) => {
  const [x, y] = [renomeioNoTexto(a), renomeioNoTexto(b)];
  return chaveDeArte(x.antes) === chaveDeArte(y.antes) && chaveDeArte(x.depois) === chaveDeArte(y.depois);
};

/**
 * O texto corrido do documento (JSON), como o editor o monta (src/editor/comentarios.ts, `textoCorrido`): os parágrafos
 * separados por quebra de linha, a imagem e a quebra como um caractere. É nele que a âncora das sugestões é achada.
 * @returns { texto, artes: [{ id, de, ate }] } (os trechos de cada marca de arte, juntos quando seguidos)
 */
export function corridoComAsArtes(doc: No): { texto: string; artes: { de: number; ate: number }[] } {
  let texto = '';
  const artes: { de: number; ate: number; id: unknown }[] = [];
  const andar = (n: No) => {
    if (n.type === 'paragraph') {
      // como o editor: a quebra só depois de alguma letra (os parágrafos vazios do começo não contam)
      if (texto.length) texto += '\n';
      for (const f of n.content ?? []) {
        if (f.type !== 'text') {
          texto += '￼';
          continue;
        }
        const id = idDaArte(f);
        const de = texto.length;
        texto += f.text ?? '';
        if (id === undefined) continue;
        const ultima = artes[artes.length - 1];
        if (ultima && ultima.id === id && ultima.ate === de) ultima.ate = texto.length;
        else artes.push({ id, de, ate: texto.length });
      }
      return;
    }
    for (const f of n.content ?? []) andar(f);
  };
  andar(doc);
  return { texto, artes: artes.map(({ de, ate }) => ({ de, ate })) };
}

/**
 * As sugestões ao escrito do redator de uma mudança de arte (#364): cada trecho da arte que diz o nome de antes vira uma
 * sugestão (o trecho de como está e o texto com o nome novo), pela regra de casar de `textoNovoDaArte`.
 * @param doc o texto do escrito, com o trecho do tipo arte já coberto pela marca (`docParaAFila`)
 * @returns [{ renomeio, de, ate, texto (o corrido), sugerido }]
 */
export function sugestoesDaArte(doc: No, renomear: readonly Renomeio[]): { renomeio: Renomeio; de: number; ate: number; texto: string; sugerido: string }[] {
  const { texto, artes } = corridoComAsArtes(doc);
  return artes.flatMap(({ de, ate }) => {
    const trecho = texto.slice(de, ate);
    const novo = textoNovoDaArte(trecho, renomear);
    return novo && novo.texto ? [{ renomeio: novo.renomeio, de, ate, texto, sugerido: comAsPontas(trecho, novo.texto) }] : [];
  });
}

/**
 * O que a meta do roteiro guarda pela chave da arte e acompanha o nome novo (#364, o fogo): a complexidade e a arte do
 * acervo devolvida à lista (`produzir`).
 */
export function metaComONome<M extends { complexidade?: Record<string, number>; produzir?: string[] }>(meta: M, antes: string, depois: string): M {
  const [ka, kd] = [chaveDeArte(antes), chaveDeArte(depois)];
  if (!ka || !kd || ka === kd) return meta;
  const r = { ...meta };
  if (meta.complexidade && ka in meta.complexidade) {
    const { [ka]: nivel, ...resto } = meta.complexidade;
    r.complexidade = kd in resto ? resto : { ...resto, [kd]: nivel };
  }
  if (meta.produzir?.includes(ka)) r.produzir = [...new Set(meta.produzir.map((x) => (x === ka ? kd : x)))];
  return r;
}
