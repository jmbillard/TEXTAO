/*
 * Juntar cards (#495, ADR 0015 item 8; GLOSSARY "Associar e juntar cards"): quem quer um card só junta o card novo no
 * outro da mesma praça. O de destino fica com o nome e a claquete dele.
 *
 * - No PROMeiro (servidor/producoes.mjs, `juntar`): as artes do card que sai entram nas Artes do card de destino, com
 *   o estado e quem fez; os designers vão junto; o destino entregue que recebe arte por fazer reabre (a regra do
 *   Reabrir); a linha do tempo dos dois registra; a Produção do card que sai é apagada, para não contar duas vezes.
 * - No Trello, antes de gravar no PROMeiro e tudo ou nada (`executar`): os itens entram no checklist do destino, marcados
 *   ou não; os designers entram como membros; o destino reaberto volta à entrada da praça; o card que sai ganha o
 *   comentário que aponta para o destino e é arquivado. O Trello que recusa não deixa nada mudado.
 * - No Teable, nada: a linha do card que sai fica, e a Produção apagada deixa de contar como linha da produção da arte
 *   (servidor/producoes-locais.mjs).
 *
 * Os anexos do card que sai passam ao destino no PROMeiro (o espelho deles no Trello fica no card arquivado).
 * O desfazer, logo depois (DESFAZER_MS), faz o caminho de volta nos dois.
 */
import { chaveDeArte } from '../src/modelo/diferencas.ts';
import { mesmaPraca } from '../src/modelo/juntarCards.ts';
import { pracaDasListas } from '../src/modelo/pracas.ts';
import { executar, passoDoCardMovido, passoDoMembro, reabrir } from './etapa-da-producao.mjs';

/** Até quando o juntar se desfaz (a caixinha fica 60 s; o servidor dá folga para a rede). */
export const DESFAZER_MS = 10 * 60_000;

const NAO_ESTA = { status: 404, corpo: { erro: 'Esse card não está mais na tela.' } };
const semTrello = (t) => !t?.ligado || !t.arquivarCard;

/**
 * @param deps.producoes o módulo das Produções
 * @param deps.anexos os anexos do card (`doCard`, `umDoCard`, `passarParaAProducao`, `noTrello`)
 * @param deps.trello () => o Trello de agora
 * @param deps.pracas () => as praças da Configuração
 * @param deps.membroDe (nome) => o id do membro do Trello do designer, ou null
 * @returns { juntar, desfazer }
 */
export function criarJuntarCards({ producoes, anexos, trello, pracas, membroDe = () => null, relogio = () => new Date() }) {
  /** Os passos no Trello do juntar, e o que o desfazer precisa para voltar (`feito`, preenchido ao fazer). */
  async function passosDoJuntar(plano, t, por) {
    const { sai, fica } = plano;
    const feito = { itens: [], marcados: [], membros: [], comentario: null, arquivou: false, reabriu: null };
    const passos = [];
    if (fica.cardId) {
      const lidos = await t.itensDoCard(fica.cardId);
      const lista = lidos[0]?.lista ?? null;
      const existe = new Set(lidos.map((i) => chaveDeArte(i.nome)));
      for (const { item, feita } of plano.artes.filter((a) => !existe.has(chaveDeArte(a.item)))) {
        let posto = null;
        passos.push({
          nome: 'item-incluido',
          fazer: async () => {
            posto = await t.incluirItemNoCard(fica.cardId, lista, item, feita);
            feito.itens.push(posto);
          },
          desfazer: () => (posto?.id ? t.apagarItemDoCard(posto.lista, posto.id) : Promise.resolve()),
        });
      }
      for (const membro of plano.designers.map(membroDe).filter(Boolean)) {
        const p = passoDoMembro(fica, true, membro, t);
        passos.push({ ...p, fazer: async () => ((await p.fazer()) === false ? false : void feito.membros.push(membro)) });
      }
      const ficaFeitas = new Set(plano.ficaFeitas.map(chaveDeArte));
      for (const i of lidos.filter((x) => !x.feito && ficaFeitas.has(chaveDeArte(x.nome))))
        passos.push({ nome: 'item-marcado', fazer: async () => ((await t.marcarItemDoCard(fica.cardId, i.id, true)), feito.marcados.push(i.id)), desfazer: () => t.marcarItemDoCard(fica.cardId, i.id, false) });
      if (plano.reabre) {
        const r = reabrir(fica, { trello: t, pracas: pracas() });
        const praca = pracaDasListas(fica, pracas());
        passos.push(r.passo.erro ? r.passo : { ...r.passo, fazer: async () => ((await r.passo.fazer()), (feito.reabriu = { entrada: praca?.entrada || '', saida: praca?.saida || '' })) });
      }
    }
    if (sai.cardId) {
      const destino = fica.cardId ? `https://trello.com/c/${fica.cardId}` : 'só no PROMeiro, sem card no Trello';
      passos.push({
        nome: 'comentario',
        fazer: async () => void (feito.comentario = await t.comentar(sai.cardId, `${por.nome} juntou este card a ${fica.claquete} pelo PROMeiro (${destino}). As artes estão lá agora.`)),
        desfazer: () => (feito.comentario ? t.apagarComentario(feito.comentario) : Promise.resolve()),
      });
      passos.push({ nome: 'card-arquivado', fazer: async () => ((await t.arquivarCard(sai.cardId, true)), (feito.arquivou = true)), desfazer: () => t.arquivarCard(sai.cardId, false) });
    }
    return { passos, feito };
  }

  /**
   * Junta `producao` (o card que sai) em `destino`. Quem chama confere a permissão.
   * @returns { status, corpo: { feito, producao, destino (o id) } | { erro } }
   */
  async function juntar({ producao, destino }, { por }) {
    if (!producao || !destino) return { status: 400, corpo: { erro: 'Falta o card que sai e o de destino.' } };
    if (producao === destino) return { status: 400, corpo: { erro: 'Escolha outro card: um card não se junta nele mesmo.' } };
    const plano = producoes.planoDoJuntar(producao, destino);
    if (!plano) return NAO_ESTA;
    if (plano.sai.arquivada || plano.fica.arquivada) return NAO_ESTA;
    if (!mesmaPraca(plano.sai, plano.fica)) return { status: 400, corpo: { erro: `Só se junta na mesma praça: ${plano.sai.claquete} é do ${plano.sai.praca} e ${plano.fica.claquete}, do ${plano.fica.praca}.` } };
    const t = trello();
    let doTrello = null;
    if (plano.sai.cardId || plano.fica.cardId) {
      if (semTrello(t)) return { status: 503, corpo: { erro: 'O Trello não está configurado: o card não sai de lá. Nada mudou.' } };
      try {
        const { passos, feito } = await passosDoJuntar(plano, t, por);
        const r = await executar(plano.sai, passos);
        if (r.erro) return { status: 502, corpo: { erro: r.erro } };
        doTrello = feito;
      } catch (e) {
        return { status: 502, corpo: { erro: `O Trello recusou: ${e instanceof Error ? e.message : String(e)}. Nada mudou.` } };
      }
    }
    const passaram = anexos.doCard(producao).filter((a) => anexos.passarParaAProducao(a.id, producao, destino, plano.fica.cardId));
    const espelhos = passaram.map((a) => ({ id: a.id, trello: anexos.umDoCard(a.id)?.trello ?? null }));
    // o espelho no Trello fica no card arquivado: no destino, o anexo está só no PROMeiro
    for (const a of espelhos) if (a.trello) anexos.noTrello(a.id, { trello: null });
    producoes.juntar(plano, { quem: por, trello: { ...(doTrello ?? {}), anexos: espelhos } });
    console.log(`[juntar] ${por.email} juntou ${plano.sai.claquete} em ${plano.fica.claquete} (${plano.artes.length} arte(s))`);
    return { status: 200, corpo: { feito: true, producao, destino } };
  }

  /**
   * O desfazer: o Trello volta (o card sai do arquivo, o comentário e os itens saem, o destino volta à saída) e, só então,
   * o PROMeiro.
   * @returns { status, corpo: { feito, producao, destino } | { erro } }
   */
  async function desfazer({ producao }) {
    const p = producao ? producoes.uma(producao) : null;
    const j = p?.apagada?.juntada;
    if (!j) return { status: 404, corpo: { erro: 'Esse card não foi juntado a outro.' } };
    if (relogio().getTime() - Date.parse(p.apagada.em) > DESFAZER_MS) return { status: 409, corpo: { erro: 'Já passou o tempo de desfazer a junção.' } };
    const fica = producoes.uma(j.fica);
    const f = j.trello ?? {};
    const passos = [];
    const t = trello();
    if (f.arquivou) passos.push({ nome: 'card-desarquivado', fazer: () => t.arquivarCard(p.cardId, false), desfazer: () => t.arquivarCard(p.cardId, true) });
    if (f.comentario) passos.push({ nome: 'comentario-apagado', fazer: () => t.apagarComentario(f.comentario) });
    for (const i of f.itens ?? []) passos.push({ nome: 'item-apagado', fazer: () => t.apagarItemDoCard(i.lista, i.id) });
    for (const item of f.marcados ?? []) passos.push({ nome: 'item-desmarcado', fazer: () => t.marcarItemDoCard(fica.cardId, item, false) });
    for (const membro of f.membros ?? []) passos.push(passoDoMembro(fica, false, membro, t));
    if (f.reabriu?.saida) passos.push(passoDoCardMovido(fica, f.reabriu.saida, f.reabriu.entrada, t));
    if (passos.length) {
      if (semTrello(t)) return { status: 503, corpo: { erro: 'O Trello não está configurado: o card não volta lá. Nada mudou.' } };
      const r = await executar(p, passos);
      if (r.erro) return { status: 502, corpo: { erro: r.erro } };
    }
    for (const a of f.anexos ?? []) {
      anexos.passarParaAProducao(a.id, j.fica, producao, p.cardId);
      if (a.trello) anexos.noTrello(a.id, { trello: a.trello });
    }
    producoes.desfazerOJuntar(producao);
    console.log(`[juntar] desfeita a junção de ${p.claquete} em ${fica?.claquete ?? j.fica}`);
    return { status: 200, corpo: { feito: true, producao, destino: j.fica } };
  }

  return { juntar, desfazer };
}
