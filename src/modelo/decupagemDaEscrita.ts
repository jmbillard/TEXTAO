/* A decupagem da folha de escrita (a C do protótipo do editor, #460): cada timecode do roteiro, o de fala (na sonora) e o
   de imagem (o TC com a descrição), uma vez só, na ordem do material. Uma regra pura: quem usa passa o texto de cada
   trecho, se ele é sonora e onde está na folha. Não é o bloco de decupagem ("BL 01 - TC", `blocosDaDecupagem`). */
import { fichasDoTexto } from './trecho';

/** Um trecho da folha: o texto, se é sonora e onde está (a posição no documento, para levar à linha). */
export interface TrechoDaFolha {
  texto: string;
  sonora: boolean;
  onde: number;
}

/** Um TC da decupagem: o timecode (HH:MM:SS:FF), o que é (a fala ou a imagem), quem fala, onde aparece primeiro, em
    quantos trechos e em que trecho (contando só os que têm texto, de 1 em diante). */
export interface TcDaDecupagem {
  tc: string;
  oque: string;
  quem: string;
  tipo: 'fala' | 'imagem';
  onde: number;
  vezes: number;
  trecho: number;
}

/** O ponto no material como HH:MM:SS:FF: com dois números, minutos e segundos ("03.59" → 00:03:59:00); com três, horas;
    com quatro, já tem os quadros. */
export function comoTimecode(ponto: string): string {
  const p = ponto.split(/[.:;]/).map((n) => n.padStart(2, '0'));
  if (p.length === 2) return `00:${p[0]}:${p[1]}:00`;
  if (p.length === 3) return `${p[0]}:${p[1]}:${p[2]}:00`;
  return p.slice(0, 4).join(':');
}

/** O TC curto, como se escreve no texto ("06:28"), quando não tem hora nem quadro. */
export const tcCurto = (tc: string) => (/^00:\d\d:\d\d:00$/.test(tc) ? tc.slice(3, 8) : tc);

/** O TC no começo do trecho, mesmo o que não vira ficha ("12;22", "01:10POR DENTRO"). */
const TC_NO_COMECO = /^\s*(\d{1,2}(?:[:.;]\d{2}){1,3})\s*/;
/** Quem fala na sonora: o nome antes dos dois-pontos ("Valdecy: Nosso banco…"). */
const QUEM_FALA = /^([^:]{2,70}):\s*(.*)$/;

/** Os timecodes do trecho (as fichas de timecode; o "aos 1'20''" fica de fora, que não é ponto do material). */
function tcsDoTexto(texto: string): string[] {
  return fichasDoTexto(texto)
    .filter((f) => f.tipo === 'timecode' && !/['’]/.test(f.texto))
    .map((f) => comoTimecode(/(\d{1,2}(?:[.:;]\d{2}){1,3})\s*$/.exec(f.completo ?? f.texto)?.[1] ?? f.texto));
}

/** Os TCs da folha, um por timecode, na ordem do material; o que se repete conta as vezes e fica no primeiro trecho. */
export function decupagemDaEscrita(trechos: readonly TrechoDaFolha[]): TcDaDecupagem[] {
  const porTc = new Map<string, TcDaDecupagem>();
  let trecho = 0;
  for (const { texto: bruto, sonora, onde } of trechos) {
    if (!bruto.trim()) continue;
    trecho++;
    const comeco = TC_NO_COMECO.exec(bruto);
    let tcs = tcsDoTexto(bruto);
    if (!tcs.length && comeco) tcs = [comoTimecode(comeco[1])];
    if (!tcs.length) continue;
    let oque = comeco ? bruto.slice(comeco[0].length) : bruto;
    for (const f of fichasDoTexto(oque).filter((x) => x.tipo !== 'arquivo').reverse()) oque = oque.slice(0, f.ini) + oque.slice(f.fim);
    oque = oque.replace(/\s+/g, ' ').trim();
    const fala = sonora ? QUEM_FALA.exec(oque) : null;
    for (const tc of tcs) {
      const ja = porTc.get(tc);
      if (ja) ja.vezes++;
      else porTc.set(tc, { tc, oque: fala ? fala[2] : oque, quem: fala ? fala[1].trim() : '', tipo: sonora ? 'fala' : 'imagem', onde, vezes: 1, trecho });
    }
  }
  return [...porTc.values()].sort((a, b) => a.tc.localeCompare(b.tc));
}

/** Quantos trechos com texto a folha tem (o "de M" do "trecho N de M"). */
export const trechosComTexto = (trechos: readonly TrechoDaFolha[]) => trechos.filter((t) => t.texto.trim()).length;
