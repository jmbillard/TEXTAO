import { useSyncExternalStore } from 'react';
import { gravarApelido, lerApelidos, type AlvoDoApelido, type ApelidoGuardado } from './armazenamento';

/* Os apelidos das Claquetes (#120), um por Claquete, pelo id dela (ADR 0015), no navegador: lidos do servidor quando uma
   tela que os mostra abre (e de novo depois de um tempo) e quando alguém muda um (o aviso da fila). Cada tela acha o
   apelido pelo roteiro, pela Produção ou pelo card, nunca pelo nome da claquete: a do ano seguinte, com o mesmo nome, não
   herda nada. Só para mostrar: o envio ao Trello e a gravação no Teable continuam com a claquete original. O apelido
   traz também as versões feitas à mão (#152), que valem sobre a planilha da edição e sobre o roteiro (#334); o apelido só
   com elas tem o nome vazio. */

interface Apelidos {
  doRoteiro: ReadonlyMap<string, string>;
  daProducao: ReadonlyMap<string, string>;
  doCard: ReadonlyMap<string, string>;
  /** as versões à mão (#152), pelo roteiro e pela Produção: o código no padrão */
  versoesDoRoteiro: ReadonlyMap<string, string>;
  versoesDaProducao: ReadonlyMap<string, string>;
}
let apelidos: Apelidos = { doRoteiro: new Map(), daProducao: new Map(), doCard: new Map(), versoesDoRoteiro: new Map(), versoesDaProducao: new Map() };
let lidosEm = 0;
const ouvintes = new Set<() => void>();
/** Uma tela que abre relê os apelidos se a última leitura passou disto. */
const RELER_MS = 30_000;

function registrar(lista: readonly ApelidoGuardado[]) {
  const por = (de: (a: ApelidoGuardado) => readonly string[], valor: (a: ApelidoGuardado) => string) => new Map(lista.flatMap((a) => (valor(a) ? de(a).map((k) => [k, valor(a)] as const) : [])));
  apelidos = {
    doRoteiro: por((a) => a.roteiros, (a) => a.apelido),
    daProducao: por((a) => a.producoes, (a) => a.apelido),
    doCard: por((a) => a.cards, (a) => a.apelido),
    versoesDoRoteiro: por((a) => a.roteiros, (a) => a.versoes),
    versoesDaProducao: por((a) => a.producoes, (a) => a.versoes),
  };
  lidosEm = Date.now();
  for (const f of ouvintes) f();
}

/** Relê os apelidos do servidor (também o aviso de que alguém mudou um). Sem resposta, ficam os de antes. */
export const relerApelidos = () => lerApelidos().then(registrar, () => {});

/** A leitura de quem abre, já indo ao servidor: as telas (e os cards) que abrem enquanto ela não volta esperam a mesma,
    em vez de pedir outra. Na tela de produções cada card assina os apelidos: eram centenas de leituras juntas, e cada
    resposta redesenhava todos os cards. */
let aoAbrir: Promise<void> | null = null;
const lerAoAbrir = () => (aoAbrir ??= relerApelidos().finally(() => (aoAbrir = null)));

/** O apelido da Claquete do roteiro, ou '' sem apelido. */
export const apelidoDoRoteiro = (id: string | undefined) => (id && apelidos.doRoteiro.get(id)) || '';
/** O apelido da Claquete da Produção, ou '' sem apelido. */
export const apelidoDaProducao = (id: string | undefined) => (id && apelidos.daProducao.get(id)) || '';
/** O apelido do card do Trello: o da Claquete da Produção dele (ou do roteiro que foi para ele), ou '' sem apelido. */
export const apelidoDoCard = (id: string | undefined) => (id && apelidos.doCard.get(id)) || '';

/** As versões feitas à mão no apelido da claquete do roteiro (#152), no padrão ("AH"); '' sem elas. */
export const versoesAMaoDoRoteiro = (id: string | undefined) => (id && apelidos.versoesDoRoteiro.get(id)) || '';
/** As versões feitas à mão no apelido da claquete da Produção (#152); '' sem elas. */
export const versoesAMaoDaProducao = (id: string | undefined) => (id && apelidos.versoesDaProducao.get(id)) || '';

/** Dá, troca ou tira ('' é "voltar ao original") o apelido da Claquete do alvo; vale na hora para quem mudou. */
export const mudarApelido = async (alvo: AlvoDoApelido, apelido: string) => registrar(await gravarApelido(alvo, { apelido }));

function assinar(f: () => void) {
  ouvintes.add(f);
  if (Date.now() - lidosEm > RELER_MS) void lerAoAbrir();
  return () => void ouvintes.delete(f);
}
const atuais = () => apelidos;

/** Redesenha a tela quando os apelidos mudam. */
export function useApelidos(): void {
  useSyncExternalStore(assinar, atuais, atuais);
}
