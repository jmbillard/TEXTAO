/*
 * As marcas de cada arte do card, num lugar só. A regra: a feita, o fogo, o uso de IA, os designers e o vínculo com o
 * roteiro acompanham a arte quando ela muda de nome, e as da apagada nunca passam para outra. A arte incluída com o nome
 * de uma apagada (à mão, no Trello ou de volta ao texto do roteiro) é ela mesma voltando, com as marcas.
 *
 * Onde cada marca mora:
 * - a feita e o vínculo, pela chave do item ("HOJE (RDP)"); a feita também pode estar no nome da arte ("HOJE");
 * - os designers, pela chave da arte (a de vários tipos é uma só);
 * - o fogo e o uso de IA, pela chave da arte, na meta do Roteiro ligado ou, sem ele, na Produção. A arte renomeada no card
 *   lê os da arte do roteiro (o nome de origem).
 *
 * O nome que já tem as marcas de outra arte (a apagada, ou a do texto do roteiro) não serve de casa para quem chega:
 * - `guardadas`: o que a apagada deixou na Produção sai do nome e volta quando quem o tomou o deixa (uma pilha por nome);
 * - `aParte`: o fogo e o uso de IA de quem chega, só desta arte. O nível que falta ali é o da arte do roteiro.
 */
import { chaveDeArte } from '../src/modelo/diferencas.ts';
import { semOTipo } from '../src/modelo/arteNoTexto.ts';
import { origemDaArte } from '../src/modelo/copiaDasArtes.ts';
import { nivelDeUsoDeIa } from '../src/modelo/usoDeIa.ts';
import { tirarDoCard } from '../src/modelo/designerDaArte.ts';
import { artesAgrupadas } from './trello.mjs';

const k = chaveDeArte;

/** O fogo e o uso de IA: o campo da meta do Roteiro, os níveis que se guardam e o nível da arte sem marca. */
export const NIVEIS = {
  fogo: { campo: 'complexidade', marcada: (n) => n === 2 || n === 3, semMarca: 1 },
  ia: { campo: 'usoDeIa', marcada: (n) => nivelDeUsoDeIa(n) === n && n > 0, semMarca: 0 },
};
const MARCAS = Object.keys(NIVEIS);

/** O nível guardado para a chave: o do Roteiro ou, sem ele, o da Produção; null sem marca. */
export function guardado({ meta, daProducao }, marca, chave) {
  const { campo, marcada } = NIVEIS[marca];
  return [meta?.[campo]?.[chave], daProducao?.[marca]?.[chave]].find(marcada) ?? null;
}

/**
 * O nível da arte como a tela mostra.
 * @param casas { meta (a do Roteiro ligado; vazia sem ele), daProducao: { fogo, ia }, aParte }
 * @param origem o nome da arte no roteiro, quando ela tem vínculo
 */
export function nivelDaArte(casas, marca, nome, origem) {
  const chave = k(nome);
  const aParte = casas.aParte?.[chave];
  const doNome = aParte ? (aParte[marca] ?? null) : guardado(casas, marca, chave);
  return doNome ?? (origem ? guardado(casas, marca, k(origem)) : null) ?? NIVEIS[marca].semMarca;
}

/** Tira a pessoa que saiu do card das marcas que as apagadas deixaram guardadas. @returns mudou? */
export function semODesigner(guardadas, nome) {
  let mudou = false;
  for (const x of Object.values(guardadas).flat()) {
    const r = tirarDoCard({ dela: x.designers ?? [] }, nome);
    if (!r.de.length) continue;
    mudou = true;
    x.designers = r.artes.dela;
  }
  return mudou;
}

/** As chaves das artes que os itens formam, com e sem o tipo. */
const comEsemOTipo = (itens) => new Set(itens.flatMap((i) => [k(i), k(semOTipo(i))]));

/**
 * Acompanha as artes de uma Produção enquanto os eventos as mudam: `renomeou`, `incluiu` e `apagou` dizem de onde veio
 * cada item; no fim, `itens` e `niveis` levam as marcas.
 * @param antes { artes (os itens), apagadas, origens ({ item: origem }), casas }
 */
export function acompanhar(antes) {
  const grupos = artesAgrupadas(antes.artes);
  const grupoDe = new Map(grupos.flatMap((g) => g.itens.map((i) => [k(i), g])));
  const niveisDe = (g) => Object.fromEntries(MARCAS.map((m) => [m, nivelDaArte(antes.casas, m, g.nome, origemDaArte(g.itens, antes.origens))]));
  const mostrava = new Map(grupos.map((g) => [k(g.nome), niveisDe(g)]));
  // a chave de agora de cada item: a de antes; null no item novo, undefined no que voltou (a apagada incluída de novo)
  const veioDe = new Map(antes.artes.map((a) => [k(a), k(a)]));
  // os apagados nestes eventos, como estavam em `veioDe`: o item apagado e recriado de uma vez continua o mesmo
  const apagados = new Map();
  let mudancas = [];

  /** As artes de agora que mudaram de nome (`de`: a arte de antes) ou são novas (`de` null). */
  function mudadas(artes) {
    return artesAgrupadas(artes).flatMap((g) => {
      const chave = k(g.nome);
      const deles = g.itens.map((i) => veioDe.get(k(i)));
      if (deles.some((d) => d && grupoDe.has(d) && k(grupoDe.get(d).nome) === chave) || deles.every((d) => d === undefined)) return [];
      const de = deles.find((d) => d && grupoDe.has(d));
      return [{ ...g, chave, de: de ? grupoDe.get(de) : null }];
    });
  }

  return {
    renomeou(de, para) {
      const [a, b] = [k(de), k(para)];
      if (a === b) return;
      const origem = veioDe.get(a);
      veioDe.delete(a);
      if (!veioDe.has(b)) veioDe.set(b, origem);
    },
    incluiu(item) {
      const chave = k(item);
      if (veioDe.has(chave)) return;
      veioDe.set(chave, apagados.has(chave) ? apagados.get(chave) : ocupada(chave) ? undefined : null);
    },
    apagou(item) {
      const chave = k(item);
      if (veioDe.has(chave)) apagados.set(chave, veioDe.get(chave));
      veioDe.delete(chave);
    },

    /**
     * A feita, o vínculo, os designers e o que fica a parte vão com a arte; o que a apagada deixou no nome fica guardado, e
     * volta quando o nome fica livre.
     * @param e { artes, apagadas, marcadas (listas de nomes), origens, designers, aParte, guardadas (por chave) }
     */
    itens(e) {
      const { artes } = e;
      const vivos = new Set(artes.map(k));
      const vivas = new Set(artesAgrupadas(artes).map((g) => k(g.nome)));
      mudancas = mudadas(artes);
      const movidos = artes.flatMap((nome) => {
        const de = veioDe.get(k(nome));
        return de && de !== k(nome) ? [{ nome, de }] : [];
      });
      const saiuDoCard = new Map(apagadas().map((a) => [k(a), a]));
      const tirar = (mapa, chave) => {
        const v = mapa[chave];
        delete mapa[chave];
        return v;
      };
      const desmarcar = (chave) => {
        const tinha = e.marcadas.some((x) => k(x) === chave);
        e.marcadas = e.marcadas.filter((x) => k(x) !== chave);
        return tinha;
      };
      const doItem = (chave) => ({ feita: desmarcar(chave), origem: e.origens && tirar(e.origens, chave) });
      const daArte = (chave) => ({ designers: tirar(e.designers, chave), aParte: tirar(e.aParte, chave) });

      const levados = movidos.map((m) => ({ ...m, ...doItem(m.de) }));
      const trocadas = mudancas.filter((m) => m.de);
      const levadas = new Map();
      for (const { de } of trocadas) {
        const chave = k(de.nome);
        if (levadas.has(chave)) continue;
        // a arte que se dividiu e ainda existe com o nome fica com o que é dela
        const continua = vivasDeAntes(chave, vivas);
        const feitaNoNome = !de.itens.some((i) => k(i) === chave) && e.marcadas.some((x) => k(x) === chave);
        if (feitaNoNome && !continua) desmarcar(chave);
        levadas.set(chave, { ...(continua ? { designers: e.designers[chave] } : daArte(chave)), feitaNoNome });
      }

      const guardadosAgora = new Set();
      const guardar = (chave, membros, daArteToda) => {
        const itens = membros.flatMap((c) => {
          const nome = saiuDoCard.get(c);
          e.apagadas = e.apagadas.filter((a) => k(a) !== c);
          if (nome) guardadosAgora.add(c);
          const deixou = { nome, ...doItem(c) };
          return Object.values(deixou).some(Boolean) ? [{ chave: c, ...deixou }] : [];
        });
        const deixou = { itens, ...(daArteToda ? daArte(chave) : {}) };
        if (itens.length || deixou.designers || deixou.aParte) e.guardadas[chave] = [...(e.guardadas[chave] ?? []), deixou];
      };
      const chegou = (i) => veioDe.get(k(i)) === null || movidos.some((m) => m.nome === i);
      const comNomeNovo = mudancas.filter((m) => m.de || ocupada(m.chave));
      for (const { chave, itens } of comNomeNovo) {
        // as apagadas que a tela juntaria a esta arte (o mesmo nome, com ou sem os tipos)
        const familia = artesAgrupadas([...itens, ...saiuDoCard.values()]).find((g) => k(g.nome) === chave)?.itens ?? [];
        guardar(chave, [...new Set([chave, ...itens.filter(chegou).map(k), ...familia.map(k).filter((c) => saiuDoCard.has(c) && !vivos.has(c))])].filter((c) => !vivos.has(c) || itens.some((i) => k(i) === c && chegou(i))), true);
      }
      for (const i of artes) if (chegou(i) && !comNomeNovo.some((m) => m.itens.includes(i))) guardar(k(i), [k(i)], false);

      for (const { nome, feita, origem } of levados) {
        if (feita) e.marcadas.push(nome);
        if (origem) e.origens[k(nome)] = origem;
      }
      for (const { chave, itens, de } of trocadas) {
        const { designers, feitaNoNome } = levadas.get(k(de.nome));
        if (designers) e.designers[chave] = designers;
        if (feitaNoNome) for (const i of itens) if (grupoDe.get(veioDe.get(k(i))) === de && !e.marcadas.some((x) => k(x) === k(i))) e.marcadas.push(i);
      }

      const livres = [...levados.map((l) => l.de), ...levadas.keys()].filter((c) => !vivos.has(c) && !vivas.has(c));
      for (const chave of new Set(livres)) {
        const pilha = e.guardadas[chave];
        const volta = pilha?.pop();
        if (pilha && !pilha.length) delete e.guardadas[chave];
        if (!volta) continue;
        for (const { chave: c, nome, feita, origem } of volta.itens) {
          if (nome && !e.apagadas.some((a) => k(a) === c)) e.apagadas.push(nome);
          if (feita) e.marcadas.push(nome ?? c);
          if (origem && e.origens) e.origens[c] = origem;
        }
        if (volta.designers) e.designers[chave] = volta.designers;
        if (volta.aParte) e.aParte[chave] = volta.aParte;
      }
      // o nome tomado e largado nos mesmos eventos: a apagada continua apagada
      for (const a of antes.apagadas) if (!vivos.has(k(a)) && !guardadosAgora.has(k(a)) && !e.apagadas.some((x) => k(x) === k(a))) e.apagadas.push(a);
    },

    /**
     * O vínculo que muda, sem a arte mudar de nome. O item novo com o nome de uma arte do texto do roteiro que o card não
     * tem é ela, e ganha o vínculo. A arte que passa a ser a do texto leva os níveis dela para o Roteiro; a que perde o
     * vínculo com um nome diferente do dela, ou cujo nome (o dela ou o de origem) passa a ser de outra arte do card ou do
     * texto, fica com os que mostrava a parte.
     * @param e { artes, apagadas, origens, guardadas (mudam aqui), casas (`aParte` muda) }
     * @param o.eram o vínculo de antes, por chave
     * @param o.visto os itens do texto de agora
     * @returns { fogo, ia }: o que gravar no Roteiro, por chave
     */
    vinculos({ artes, apagadas, origens, guardadas, casas }, { eram, visto }) {
      const novo = (chave) => veioDe.get(chave) === null;
      for (const chave of artes.map(k).filter((c) => novo(c) && origens[c] === undefined)) {
        const noTexto = visto.find((v) => k(v) === chave);
        if (noTexto !== undefined && !artes.some((x) => k(origens[k(x)] ?? '') === chave)) origens[chave] = noTexto;
      }
      const tomados = new Set(artes.map(k).filter((c) => k(origens[c] ?? '') === c && k(eram[c] ?? '') !== c));
      const gravar = Object.fromEntries(MARCAS.map((m) => [m, {}]));
      const comOrigem = (itens, mapa) => origemDaArte(itens, Object.fromEntries(itens.map((i) => [i, mapa[k(i)]])));
      const mostrados = (nome, origem, aParte) => Object.fromEntries(MARCAS.map((m) => [m, nivelDaArte({ ...casas, aParte: aParte ? { [k(nome)]: aParte } : {} }, m, nome, origem)]));
      const deOutroNome = (nome, origem) => origem !== undefined && k(origem) !== k(nome);
      const doNovoTexto = new Set(visto.flatMap((v) => [k(v), k(semOTipo(v))]));
      const trocou = new Set(mudancas.map((m) => m.chave));
      const aParte = {};
      for (const g of [...artesAgrupadas(artes).filter((x) => !trocou.has(k(x.nome))), ...artesAgrupadas(apagadas)]) {
        const chave = k(g.nome);
        const era = comOrigem(g.itens, eram);
        const niveis = mostrados(g.nome, era, casas.aParte[chave]);
        if (g.itens.some((i) => tomados.has(k(i)))) {
          if (!casas.aParte[chave] && !deOutroNome(g.nome, era)) continue;
          aParte[chave] = undefined;
          for (const m of MARCAS) gravar[m][chave] = NIVEIS[m].marcada(niveis[m]) ? niveis[m] : null;
        } else if (deOutroNome(g.nome, era) && (comOrigem(g.itens, origens) !== era || (!casas.aParte[chave] && doNovoTexto.has(chave)) || g.itens.some((i) => tomados.has(k(eram[k(i)] ?? ''))))) {
          // a parte, o nome deixa de ser lido: os níveis que ele guardava desta arte saem dele
          if (!casas.aParte[chave]) for (const m of MARCAS) if (guardado(casas, m, chave) !== null) gravar[m][chave] = null;
          aParte[chave] = niveis;
        }
      }
      for (const [chave, pilha] of Object.entries(guardadas))
        for (const x of pilha) {
          const era = origemDaArte(x.itens.map((i) => i.nome ?? i.chave), Object.fromEntries(x.itens.map((i) => [i.nome ?? i.chave, i.origem])));
          if (tomados.has(chave) || x.itens.some((i) => tomados.has(k(i.origem ?? '')) || tomados.has(i.chave))) x.aParte = mostrados(chave, era, x.aParte);
        }
      for (const [chave, niveis] of Object.entries(aParte)) {
        if (niveis) casas.aParte[chave] = niveis;
        else delete casas.aParte[chave];
      }
      return gravar;
    },

    /**
     * O fogo e o uso de IA, depois do vínculo novo: a arte fica com os que mostrava.
     * @param o.origens { item: origem } de agora
     * @param o.vinculadas os nomes de origem de todas as artes que o card teve, com as apagadas
     * @param o.casas onde os níveis moram agora; `aParte` muda aqui
     * @param o.doTexto quem deu o nome foi o texto do roteiro: o nível que o Roteiro já tem para ele vale
     * @param o.textos as chaves das artes do texto do roteiro
     * @returns { fogo, ia }: o que gravar no Roteiro (ou na Produção), por chave (null tira)
     */
    niveis({ artes, origens, vinculadas, casas, doTexto, textos }) {
      const vivas = new Set(artesAgrupadas(artes).map((g) => k(g.nome)));
      const daCopia = comEsemOTipo(vinculadas);
      const doRoteiro = new Set([...textos, ...daCopia]);
      // a casa que a arte deixa (a do texto do roteiro fica com ele)
      const largadas = new Set(
        mudancas
          .filter(({ de }) => de && !antes.casas.aParte[k(de.nome)] && k(origemDaArte(de.itens, antes.origens) ?? '') !== k(de.nome))
          .map(({ de }) => k(de.nome))
          .filter((c) => !doRoteiro.has(c) && !vivasDeAntes(c, vivas)),
      );
      const gravar = Object.fromEntries(MARCAS.map((m) => [m, Object.fromEntries([...largadas].map((c) => [c, null]))]));
      const naCasa = (m, chave) => (largadas.has(chave) ? null : guardado(casas, m, chave));
      for (const { itens, chave, de } of mudancas) {
        const origem = origemDaArte(itens, origens);
        const temMarca = MARCAS.some((m) => naCasa(m, chave) !== null);
        if (!de) {
          // o nível que o Roteiro (ou a Produção) já tem para o nome vale para ela, a não ser que seja o de outra arte
          if (daCopia.has(chave) && !doTexto && origem === undefined) casas.aParte[chave] = Object.fromEntries(MARCAS.map((m) => [m, NIVEIS[m].semMarca]));
          continue;
        }
        const quer = mostrava.get(k(de.nome));
        const doProprio = origem !== undefined && k(origem) === chave;
        const deOutra = doProprio ? doTexto && ocupada(chave) : doRoteiro.has(chave) || temMarca || ocupada(chave);
        if (deOutra) casas.aParte[chave] = {};
        for (const m of MARCAS) {
          const { marcada, semMarca } = NIVEIS[m];
          if (doProprio && !deOutra) {
            if (!doTexto || naCasa(m, chave) === null) gravar[m][chave] = marcada(quer[m]) ? quer[m] : null;
            continue;
          }
          const daOrigem = (origem && !doProprio ? naCasa(m, k(origem)) : null) ?? semMarca;
          if (daOrigem === quer[m]) continue;
          if (!casas.aParte[chave] && marcada(quer[m])) gravar[m][chave] = quer[m];
          else aParteCom(chave, m, quer[m]);
        }
      }
      return gravar;

      function aParteCom(chave, m, nivel) {
        // com um nível a parte, os dois ficam: o do nome deixa de ser lido, e nada dela fica gravado nele
        if (!casas.aParte[chave]) {
          casas.aParte[chave] = {};
          for (const x of MARCAS.filter((x) => gravar[x][chave])) {
            casas.aParte[chave][x] = gravar[x][chave];
            gravar[x][chave] = null;
          }
        }
        casas.aParte[chave][m] = nivel;
      }
    },
  };

  /** A arte ainda existe com o nome, a mesma de antes (a que só perdeu um tipo)? */
  function vivasDeAntes(chave, vivas) {
    return vivas.has(chave) && !mudancas.some((m) => m.chave === chave);
  }

  /** O nome é o de uma apagada (de antes, ou nestes eventos), com ou sem o tipo? */
  function ocupada(chave) {
    return comEsemOTipo(apagadas()).has(chave);
  }

  /** As apagadas de antes, sem as que voltaram, e as apagadas nestes eventos. */
  function apagadas() {
    const ficaram = new Set(veioDe.values());
    const voltou = (a) => veioDe.has(k(a)) && veioDe.get(k(a)) === undefined;
    return [...antes.apagadas.filter((a) => !voltou(a)), ...antes.artes.filter((a) => !ficaram.has(k(a)))];
  }
}
