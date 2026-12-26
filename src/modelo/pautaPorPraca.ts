/* "Feira 28/12 PRACAS" na pauta quer dizer que aquele editor faz todas: vira uma claquete por card, cada uma com a praça
   dela no nome, no mesmo dia e com o mesmo editor. A que também está escrita à parte no dia fica só com a escrita à
   parte. A leitura não grava nada; mexer numa delas, ou publicar, grava as separadas (servidor/distribuir.mjs). O mesmo
   módulo serve ao navegador e ao servidor. */
import type { DemandaDaEscala, PosicaoDaEscala } from './escala.ts';
import { claqueteComPraca, codigoDasVersoes, cruzarComAProducao, lerVersoesConhecidas, linhaDaPauta, pracaDoCard, tipoDaLinha, type LinhaDaPauta, type ProducaoNaPauta } from './pauta.ts';
import { MARCA_TODAS, pracasDoTrello, semATodas, type Praca } from './pracas.ts';

/** Uma das claquetes de uma linha "PRACAS"; `sufixo`, o que o id dela leva ('' na primeira, que fica com o da linha). */
export interface ClaqueteDaPraca {
  texto: string;
  sufixo: string;
}
/** (texto, dia) => as claquetes de uma linha "PRACAS"; [] nas outras. */
export type PorPraca = (texto: string, dia: string) => ClaqueteDaPraca[];
/** (texto, dia, escrita) => a chave da claquete no dia (chaveNoDia). */
type ChaveDaClaquete = (texto: string, dia: string, escrita?: boolean) => string;

/** O texto pode ser de uma "PRACAS"? Só o olhar rápido, antes de ler as Produções. */
export const dizTodas = (texto: string) => texto.toUpperCase().includes(MARCA_TODAS);

/** As claquetes de uma linha "PRACAS", uma por praça que tem card, na ordem das praças; [] na que não diz "PRACAS" ou não
    tem card. */
export function claquetesPorPraca(texto: string, dia: string, producoes: readonly ProducaoNaPauta[], semPraca: (chave: string) => string, pracas: readonly Praca[]): ClaqueteDaPraca[] {
  const { versoes, semVersao } = lerVersoesConhecidas(texto, dia);
  const semTodas = semATodas(semVersao);
  if (semTodas === null) return [];
  const base = [semTodas, codigoDasVersoes(versoes)].filter(Boolean).join(' ');
  return pracasDoTrello(pracas)
    .flatMap(({ sigla }) => {
      const daPraca = claqueteComPraca(base, sigla, pracas);
      const l = linhaDaPauta({ id: '', claquete: daPraca, data: dia });
      const [p] = (l && cruzarComAProducao([l], producoes, semPraca, pracas)[0]?.producoes) || [];
      return p && pracaDoCard(p, pracas) === sigla ? [{ texto: daPraca, sigla }] : [];
    })
    .map(({ texto: t, sigla }, i) => ({ texto: t, sufixo: i ? `-${sigla}` : '' }));
}

/** Uma demanda separada de uma "PRACAS": `deTodas` é a demanda como está gravada. */
export type DemandaSeparada = DemandaDaEscala & { deTodas?: DemandaDaEscala };
type PosicaoSeparada = Omit<PosicaoDaEscala, 'demandas'> & { demandas: DemandaSeparada[] };

const ehInfo = (texto: string) => tipoDaLinha(texto.trim(), false) === 'info';

/** As infos de uma "PRACAS" que não estão, iguais, entre as que a claquete já tem. */
const infosQueFaltam = <T extends { texto: string }>(infos: readonly T[], ja: readonly { texto: string }[]) => infos.filter((x) => !ja.some((j) => j.texto.trim() === x.texto.trim()));

/**
 * As posições do dia com cada "PRACAS" separada, as infos dela repetidas em cada uma. Os ids são sempre os mesmos: a
 * primeira praça fica com o da demanda, e as outras levam a sigla no fim. Com todas as praças já escritas à parte, a
 * "PRACAS" sai, e as infos dela passam às que estão à parte.
 * @param o.so separa só esta demanda
 * @param o.naLista os textos de "Para distribuir", que também valem como escritos à parte
 */
export function separarPosicoes(posicoes: readonly PosicaoDaEscala[], dia: string, porPraca: PorPraca, chaveDe: ChaveDaClaquete, { so, naLista = [] }: { so?: string; naLista?: readonly string[] } = {}): PosicaoSeparada[] {
  const doDia = posicoes.flatMap((p) => p.demandas);
  const todas = new Map(doDia.map((d) => [d.id, porPraca(d.texto, dia)] as const).filter(([, partes]) => partes.length));
  if (!todas.size) return posicoes as PosicaoSeparada[];
  const chave = (texto: string) => chaveDe(texto, dia, true);
  const aParte = new Map(doDia.filter((d) => !todas.has(d.id) && !ehInfo(d.texto)).map((d) => [chave(d.texto), d.id]));
  const daLista = new Set(naLista.filter((t) => !porPraca(t, dia).length).map(chave));
  // as infos da "PRACAS" que saiu, pelo id da claquete à parte
  const herdadas = new Map<string, DemandaDaEscala[]>();
  const separadas: PosicaoSeparada[] = posicoes.map((p) => {
    const demandas: DemandaSeparada[] = [];
    for (let i = 0; i < p.demandas.length; i++) {
      const d = p.demandas[i];
      const partes = todas.get(d.id);
      if (!partes || (so && d.id !== so)) {
        demandas.push(d);
        continue;
      }
      const infos: DemandaDaEscala[] = [];
      while (p.demandas[i + 1] && ehInfo(p.demandas[i + 1].texto)) infos.push(p.demandas[++i]);
      const naoEscritas = partes.filter((x) => !aParte.has(chave(x.texto)));
      const foraDaLista = naoEscritas.filter((x) => !daLista.has(chave(x.texto)));
      // a info não tem para onde ir na lista: a "PRACAS" com info fica na posição
      const ficam = foraDaLista.length || !infos.length ? foraDaLista : naoEscritas;
      for (const { texto, sufixo } of ficam) demandas.push({ id: `${d.id}${sufixo}`, texto, deTodas: d }, ...infos.map((x) => ({ ...x, id: `${x.id}${sufixo}` })));
      if (ficam.length) continue;
      for (const { texto, sufixo } of partes) {
        const id = aParte.get(chave(texto));
        if (id) herdadas.set(id, [...(herdadas.get(id) ?? []), ...infos.map((x) => ({ ...x, id: `${x.id}${sufixo}` }))]);
      }
    }
    return { ...p, demandas };
  });
  if (!herdadas.size) return separadas;
  return separadas.map((p) => ({
    ...p,
    demandas: p.demandas.flatMap((d, i) => {
      // depois das infos que a claquete à parte já tem
      let dona = i;
      while (dona > 0 && ehInfo(p.demandas[dona].texto)) dona--;
      const ultima = !p.demandas[i + 1] || !ehInfo(p.demandas[i + 1].texto);
      const novas = ultima ? herdadas.get(p.demandas[dona].id) : undefined;
      return novas ? [d, ...infosQueFaltam(novas, p.demandas.slice(dona + 1, i + 1))] : [d];
    }),
  }));
}

/** O contrário de separar: a "PRACAS" gravada de volta, quando as claquetes dela estão juntas na mesma posição, como a
    separação as deixou; null quando não estão. */
export function juntarDeNovo(posicoes: readonly PosicaoDaEscala[], dia: string, todas: DemandaDaEscala, porPraca: PorPraca): PosicaoDaEscala[] | null {
  const [primeira, ...outras] = porPraca(todas.texto, dia);
  const dona = posicoes.find((p) => p.demandas.some((d) => d.id === todas.id && d.texto === primeira?.texto));
  if (!dona || !outras.every((o) => dona.demandas.some((d) => d.id === `${todas.id}${o.sufixo}` && d.texto === o.texto))) return null;
  const daPrimeira = dona.demandas.findIndex((d) => d.id === todas.id);
  const infos: string[] = [];
  for (const d of dona.demandas.slice(daPrimeira + 1)) {
    if (!ehInfo(d.texto)) break;
    infos.push(d.id);
  }
  const saem = new Set(outras.flatMap((o) => [todas.id, ...infos].map((id) => `${id}${o.sufixo}`)));
  return posicoes.map((p) => (p === dona ? { ...p, demandas: p.demandas.filter((d) => !saem.has(d.id)).map((d) => (d.id === todas.id ? { ...d, texto: todas.texto } : d)) } : p));
}

/**
 * As linhas da pauta com cada "PRACAS" separada, como `separarPosicoes`, com as infos que vêm depois dela na mesma
 * posição.
 * @param outras os textos de outras fontes da pauta do mesmo dia (o publicado), que também valem como escritos à parte
 */
export function separarLinhas(linhas: readonly LinhaDaPauta[], porPraca: PorPraca, chaveDe: ChaveDaClaquete, outras: readonly { dia: string; texto: string }[] = []): LinhaDaPauta[] {
  const todas = new Map(linhas.flatMap((l) => (l.tipo === 'claquete' ? [[l, porPraca(l.texto, l.dia)] as const] : [])).filter(([, partes]) => partes.length));
  if (!todas.size) return [...linhas];
  const naChave = (dia: string, texto: string) => `${dia}|${chaveDe(texto, dia, true)}`;
  const dias = new Set([...todas.keys()].map((l) => l.dia));
  const aParte = new Set([...linhas.filter((l) => l.tipo === 'claquete' && !todas.has(l)), ...outras].filter((l) => dias.has(l.dia) && !porPraca(l.texto, l.dia).length).map((l) => naChave(l.dia, l.texto)));
  const naLinha = new Map(linhas.flatMap((l) => (l.tipo === 'claquete' && !todas.has(l) && dias.has(l.dia) ? [[naChave(l.dia, l.texto), l] as const] : [])));
  /** As infos que vêm depois da linha, na mesma posição. */
  const infosDepois = (l: LinhaDaPauta) => {
    const infos: LinhaDaPauta[] = [];
    for (const x of linhas.slice(linhas.indexOf(l) + 1)) {
      if (x.dia !== l.dia || x.editor !== l.editor || x.tipo === 'aviso') continue;
      if (x.tipo !== 'info') break;
      infos.push(x);
    }
    return infos;
  };
  const infosDe = new Set([...todas.keys()].flatMap(infosDepois));
  // as infos da "PRACAS" que saiu, pela claquete à parte
  const herdadas = new Map<LinhaDaPauta, LinhaDaPauta[]>();
  const saida: LinhaDaPauta[] = [];
  for (const l of linhas) {
    if (infosDe.has(l)) continue;
    const partes = todas.get(l);
    if (!partes) {
      saida.push(l);
      continue;
    }
    const infos = infosDepois(l);
    const ficam = partes.filter((p) => !aParte.has(naChave(l.dia, p.texto)));
    for (const { texto, sufixo } of ficam) saida.push({ ...l, id: `${l.id}${sufixo}`, texto, ...lerVersoesConhecidas(texto, l.dia), dePracas: true as const }, ...infos.map((x) => ({ ...x, id: `${x.id}${sufixo}` })));
    if (ficam.length || !infos.length) continue;
    const donas = partes.flatMap(({ texto, sufixo }) => {
      const dona = naLinha.get(naChave(l.dia, texto));
      return dona ? [{ dona, sufixo }] : [];
    });
    for (const { dona, sufixo } of donas) herdadas.set(dona, [...(herdadas.get(dona) ?? []), ...infos.map((x) => ({ ...x, id: `${x.id}${sufixo}`, editor: dona.editor, turno: dona.turno }))]);
    // a claquete está à parte só no publicado: a info fica na posição de quem a tinha
    if (!donas.length) saida.push(...infos.map((x) => ({ ...x, naPosicao: true as const })));
  }
  for (const [dona, novas] of herdadas) {
    const ja = infosDepois(dona);
    saida.splice(saida.indexOf(ja.at(-1) ?? dona) + 1, 0, ...infosQueFaltam(novas, ja));
  }
  return saida;
}
