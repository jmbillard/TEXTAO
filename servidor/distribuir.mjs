/* Montar a pauta, a coluna lateral (#126): o que a coordenação faz arrastando (ou pelo "Escalar na…" e o "Mover
   para…", no celular), no SQLite do PROMeiro. Nada vai ao Teable.
   - "Para distribuir": a lista escrita ou colada vira uma claquete por linha (no padrão), no fim da lista do dia
     (escala_para_distribuir, a mesma tabela das demandas tiradas de quem saiu do dia, em ausencias.mjs); levar uma
     para uma posição a tira da lista e a põe nas demandas da posição;
   - mover uma demanda de uma posição para outra, ou devolvê-la para "Para distribuir" (com de quem era);
   - escalar quem está sem escala numa vaga (ou no lugar de quem está na posição) ou numa posição nova de um turno;
   - mudar de lugar na Pauta a claquete que já tem dia: de um dia ou de um editor para outro, e a volta;
   - distribuir sozinho (#151) toda a lista nos editores escalados (pela continuidade, pela carga e pelo sorteio), e
     desfazer essa distribuição de uma vez: as claquetes voltam para a lista, com de quem eram.
   Cada ação lê o rascunho do dia, aplica a regra pura (src/modelo/distribuir.ts, a mesma do navegador) e grava o dia
   inteiro, numa transação só com a lista "Para distribuir". O SQL é portável (vale também no Postgres). */
import { randomUUID } from 'node:crypto';
import { demandaNoPadrao } from '../src/modelo/escala.ts';
import { acrescentarDemanda, distribuirAsClaquetes, escalarNa, linhasParaDistribuir, lugarDaDemanda, moverDemanda, tirarDemanda } from '../src/modelo/distribuir.ts';
import { nomeComparavel } from '../src/modelo/ligarPeloNome.ts';
import { juntarDeNovo, separarPosicoes } from '../src/modelo/pautaPorPraca.ts';

const ID = /^[\w-]{1,40}$/;
/** Os limites: bem acima de uma lista de verdade, para um pedido errado não encher o banco. */
const LIMITES = { linhas: 60, texto: 200, lista: 200, editor: 80 };

const erro = (mensagem) => Object.assign(new Error(mensagem), { status: 400 });
const conflito = (mensagem) => Object.assign(new Error(mensagem), { status: 409 });
const mesmaPessoa = (a, b) => nomeComparavel(a) === nomeComparavel(b);
const diaCurto = (dia) => `${Number(dia.slice(8))}/${Number(dia.slice(5, 7))}`;
/** As posições separadas como se gravam, sem a "PRACAS" de onde cada uma saiu. */
export const soOGravado = (posicoes) => posicoes.map((p) => ({ ...p, demandas: p.demandas.map(({ id, texto }) => ({ id, texto })) }));
const minusculo = (email) => String(email ?? '').trim().toLowerCase();
const umId = (v, oQue) => {
  if (typeof v !== 'string' || !ID.test(v)) throw erro(`Falta ${oQue}.`);
  return v;
};

/**
 * @param db o SQLite do PROMeiro, com as tabelas da escala e das ausências já criadas
 * @param escala o rascunho do dia (criarEscala): lerDia e gravarDia
 * @param chaveNoDia (dia) => (texto, escrita) => a chave da claquete no dia (src/modelo/pauta.ts, chaveNoDia)
 * @param porPraca (texto, dia) => as claquetes de uma "PRACAS", uma por card (src/modelo/pautaPorPraca.ts)
 * @param gravarSeparadas (dia, posicoes, por) grava o dia em que uma "PRACAS" virou uma claquete por card, ou voltou a ser
 *   uma: não é mexer nas claquetes, e não passa pela conferência das praças da pessoa
 */
export function criarDistribuicao(db, escala, chaveNoDia, porPraca = () => [], gravarSeparadas = (dia, posicoes, por) => escala.gravarDia(dia, posicoes, por)) {
  const q = {
    lista: db.prepare('SELECT id, texto, de_quem FROM escala_para_distribuir WHERE dia = ? ORDER BY ordem'),
    item: db.prepare('SELECT id, texto, de_quem FROM escala_para_distribuir WHERE dia = ? AND id = ?'),
    ultimaOrdem: db.prepare('SELECT MAX(ordem) AS n FROM escala_para_distribuir WHERE dia = ?'),
    usado: db.prepare('SELECT 1 AS sim FROM escala_para_distribuir WHERE id = ?'),
    diaDoItem: db.prepare('SELECT dia FROM escala_para_distribuir WHERE id = ?'),
    inserir: db.prepare('INSERT INTO escala_para_distribuir (id, dia, ordem, texto, de_quem, por, em) VALUES (?, ?, ?, ?, ?, ?, ?)'),
    tirar: db.prepare('DELETE FROM escala_para_distribuir WHERE dia = ? AND id = ?'),
    mudarTexto: db.prepare('UPDATE escala_para_distribuir SET texto = ? WHERE dia = ? AND id = ?'),
    doPeriodo: db.prepare('SELECT dia, texto FROM escala_para_distribuir WHERE dia >= ? AND dia <= ?'),
  };
  const posicoesDe = (dia) => escala.lerDia(dia).posicoes;
  const separadas = (dia, posicoes, so) => separarPosicoes(posicoes, dia, porPraca, chaveNoDia(dia), { so, naLista: q.lista.all(dia).map((l) => l.texto) });
  /** A lista do dia com cada "PRACAS" separada; `deTodas` é o item gravado. A claquete que também está escrita à parte, na
      lista ou numa posição, fica só com a escrita à parte. */
  const listaSeparada = (dia) => {
    const gravada = q.lista.all(dia).map((l) => ({ l, partes: porPraca(l.texto, dia) }));
    if (!gravada.some((x) => x.partes.length)) return gravada.map((x) => x.l);
    const chaveDe = chaveNoDia(dia);
    const escrita = (texto) => chaveDe(texto, true);
    const ja = new Set([...gravada.filter((x) => !x.partes.length).map((x) => x.l.texto), ...separadas(dia, posicoesDe(dia)).flatMap((p) => p.demandas.map((d) => d.texto))].map(escrita));
    return gravada.flatMap(({ l, partes }) => {
      if (!partes.length) return [l];
      const ficam = partes.filter(({ texto }) => !ja.has(escrita(texto)));
      for (const { texto } of ficam) ja.add(escrita(texto));
      return ficam.map(({ texto, sufixo }) => ({ ...l, id: `${l.id}${sufixo}`, texto, deTodas: l }));
    });
  };
  /** Grava na lista as claquetes de uma "PRACAS", no lugar dela. */
  const separarNaLista = (dia, item, por) => {
    const partes = listaSeparada(dia).filter((l) => l.deTodas?.id === item.id);
    if (partes[0]?.id === item.id) q.mudarTexto.run(partes.shift().texto, dia, item.id);
    else q.tirar.run(dia, item.id);
    porNaLista(dia, partes.map(({ id, texto }) => ({ id, texto, deQuem: item.de_quem })), por);
  };
  /** A claquete entre as do dia: a de mesmo texto ou, sem ela, a de mesma chave. */
  const acharNelas = (demandas, texto, mesma) => demandas.find((d) => d.texto === texto) ?? demandas.find(mesma);
  /** Põe os textos no fim da lista do dia (com de quem eram, '' quando vêm da lista escrita). */
  const porNaLista = (dia, itens, por) => {
    let ordem = (q.ultimaOrdem.get(dia)?.n ?? -1) + 1;
    const agora = new Date().toISOString();
    for (const { id, texto, deQuem } of itens) q.inserir.run(id && !q.usado.get(id) ? id : randomUUID(), dia, ordem++, texto, deQuem, minusculo(por), agora);
  };

  return {
    /** As claquetes em "Para distribuir" dos dias do período ({ dia, texto }): já têm dia (o "para escalar", #424). */
    doPeriodo: (primeiro, ultimo) => q.doPeriodo.all(primeiro, ultimo).map((l) => ({ dia: l.dia, texto: l.texto })),
    /** A lista "Para distribuir" do dia, na ordem. */
    paraDistribuir: (dia) => q.lista.all(dia).map((l) => ({ id: l.id, texto: l.texto, deQuem: l.de_quem })),

    /** A mesma, com cada "PRACAS" separada em uma claquete por card. */
    paraDistribuirPorPraca: (dia) => listaSeparada(dia).map((l) => ({ id: l.id, texto: l.texto, deQuem: l.de_quem })),

    /** Grava os textos de `itens` (os do `paraDistribuirPorPraca`, com o nome do card) na lista, cada "PRACAS" separada. */
    escreverNaLista(dia, itens, por) {
      for (const l of q.lista.all(dia)) if (porPraca(l.texto, dia).length) separarNaLista(dia, l, por);
      const gravados = new Map(q.lista.all(dia).map((l) => [l.id, l.texto]));
      for (const { id, texto } of itens) if (gravados.has(id) && gravados.get(id) !== texto) q.mudarTexto.run(texto, dia, id);
    },

    /** Escreve ou cola a lista: uma claquete por linha, no padrão, no fim da lista. Lança (400) a vazia ou longa demais. */
    acrescentar(dia, texto, por) {
      if (typeof texto !== 'string') throw erro('Falta a lista das claquetes.');
      const linhas = linhasParaDistribuir(texto);
      if (!linhas.length) throw erro('Falta a lista das claquetes.');
      if (linhas.length > LIMITES.linhas) throw erro(`Linhas demais de uma vez (até ${LIMITES.linhas}).`);
      if (linhas.some((l) => l.length > LIMITES.texto)) throw erro(`Uma linha longa demais (até ${LIMITES.texto} letras).`);
      if (q.lista.all(dia).length + linhas.length > LIMITES.lista) throw erro(`A lista "Para distribuir" está cheia (até ${LIMITES.lista}).`);
      porNaLista(dia, linhas.map((l) => ({ texto: demandaNoPadrao(l, dia), deQuem: '' })), por);
    },

    /**
     * Escolhe uma claquete da lista das Produções (#199, ADR 0008): no fim de "Para distribuir" ou, com `posicao`, nas
     * demandas dela (antes de `antesDe`, ou no fim). Quem chama já conferiu que ela casa com uma Produção. Devolve { id }.
     * A que já está no dia não é gravada outra vez (a lista não a oferece: outra pessoa a pôs, ou o pedido se repetiu) e
     * o retorno é { jaNoDia: { editor } }, com o editor dela ('' sem editor). A que só está em "Para distribuir", pedida
     * para uma posição, vai para ela: { id, daLista: { deQuem } }, para o desfazer a devolver à lista. Ler e gravar aqui
     * não esperam nada: dois pedidos não se cruzam.
     */
    escolher(dia, claquete, { posicao = null, antesDe = null, id = null } = {}, por) {
      const texto = demandaNoPadrao(String(claquete ?? '').trim().slice(0, LIMITES.texto), dia);
      if (!texto) throw erro('Falta a claquete.');
      const posicoes = posicoesDe(dia);
      if (posicao !== null && posicao !== undefined && !posicoes.some((p) => p.id === umId(posicao, 'a posição'))) throw erro('Essa posição não existe mais.');
      const chaveDe = chaveNoDia(dia);
      const chave = chaveDe(texto);
      const mesma = (d) => chave && chaveDe(d.texto) === chave;
      const comEla = separadas(dia, posicoes).find((p) => p.demandas.some(mesma));
      if (comEla) return { jaNoDia: { editor: comEla.editor } };
      const naLista = acharNelas(listaSeparada(dia), texto, mesma);
      if (naLista) {
        if (posicao === null || posicao === undefined) return { jaNoDia: { editor: '' } };
        if (naLista.deTodas) separarNaLista(dia, naLista.deTodas, por);
        this.levar(dia, naLista.id, posicao, antesDe, por);
        return { id: naLista.id, daLista: { deQuem: naLista.de_quem } };
      }
      const usados = new Set([...posicoes.flatMap((p) => [p.id, ...p.demandas.map((d) => d.id), ...(p.avisos ?? []).map((a) => a.id)]), ...q.lista.all(dia).map((l) => l.id)]);
      const novo = typeof id === 'string' && ID.test(id) && !usados.has(id) && !q.usado.get(id) ? id : `d-${randomUUID().slice(0, 24)}`;
      if (posicao === null || posicao === undefined) {
        if (q.lista.all(dia).length >= LIMITES.lista) throw erro(`A lista "Para distribuir" está cheia (até ${LIMITES.lista}).`);
        porNaLista(dia, [{ id: novo, texto, deQuem: '' }], por);
        return { id: novo };
      }
      escala.gravarDia(dia, acrescentarDemanda(posicoes, posicao, { id: novo, texto }, antesDe ?? null), por);
      return { id: novo };
    },

    /** Onde o rascunho põe a demanda agora, em qualquer dia: { dia, editor } ('' na vaga e em "Para distribuir"), ou null. */
    ondeEsta(demanda) {
      const naLista = q.diaDoItem.get(demanda);
      return escala.ondeEsta(demanda) ?? (naLista ? { dia: naLista.dia, editor: '' } : null);
    },

    /**
     * Muda de lugar uma claquete que já tem dia, com as infos dela, numa transação só. `foraDoRascunho`: a pauta de fora
     * do PROMeiro a tem em `de`; se o rascunho não a tem, ela entra nova. Lança (409) quando ela não está mais em `de`.
     * Devolve { id, volta }, o que `devolverAoLugar` pede, ou { jaNoDia: { editor } } quando o dia de destino já a tem.
     */
    mudarDeLugar(claquete, de, para, { foraDoRascunho = false }, por) {
      const texto = demandaNoPadrao(claquete, de.dia);
      const mesmaEm = (dia, escrita) => {
        const chaveDe = chaveNoDia(dia);
        const chave = chaveDe(texto, escrita);
        return (d) => !!chave && chaveDe(d.texto, escrita) === chave;
      };
      const mesma = mesmaEm(de.dia, false);
      // no mesmo dia, a "Feira 28/12" e a "Feira 28/12 SP" são duas, também quando só há o card de SP
      const mesmaNoDestino = mesmaEm(para.dia, para.dia === de.dia);
      const gravadas = posicoesDe(de.dia);
      const naPauta = separadas(de.dia, gravadas);
      const comEla = naPauta.filter((p) => p.demandas.some(mesma));
      const dona = comEla.find((p) => mesmaPessoa(p.editor, de.editor));
      const naLista = dona || de.editor ? null : acharNelas(listaSeparada(de.dia), texto, mesma);
      if (!dona && !naLista) {
        if (comEla.length) throw conflito(`A claquete já está com ${comEla[0].editor || 'ninguém'} em ${diaCurto(de.dia)}: alguém mexeu antes.`);
        if (!foraDoRascunho) throw conflito(`A claquete não está mais em ${diaCurto(de.dia)}: alguém mexeu antes.`);
      }
      const demanda = dona && acharNelas(dona.demandas, texto, mesma);
      const noDestino = separadas(para.dia, posicoesDe(para.dia)).find((p) => p.demandas.some((d) => mesmaNoDestino(d) && d.id !== demanda?.id));
      if (noDestino) return { jaNoDia: { editor: noDestino.editor } };
      if (dona?.id === para.posicao) return { jaNoDia: { editor: dona.editor } };
      if (!demanda && !naLista) {
        const novo = this.escolher(para.dia, claquete, { posicao: para.posicao }, por);
        if (novo.jaNoDia) return novo;
        escala.levou(novo.id, { ...de, claquete: texto });
        return { id: novo.id, volta: { nova: true } };
      }
      const lembrar = () => escala.levou((demanda ?? naLista).id, { ...de, claquete: texto });
      if (naLista) {
        if (naLista.deTodas) separarNaLista(de.dia, naLista.deTodas, por);
        const destino = acrescentarDemanda(posicoesDe(para.dia), para.posicao, { id: naLista.id, texto: naLista.texto });
        escala.gravarDia(para.dia, destino, por, undefined, () => {
          q.tirar.run(de.dia, naLista.id);
          if (foraDoRascunho) lembrar();
        });
        return { id: naLista.id, volta: { dia: de.dia, lista: true, deQuem: naLista.de_quem } };
      }
      // a claquete de uma "PRACAS" se separa das outras para sair; o desfazer as junta de novo
      const todas = demanda.deTodas;
      if (todas) gravarSeparadas(de.dia, soOGravado(separadas(de.dia, gravadas, todas.id)), por);
      const origem = todas ? posicoesDe(de.dia) : gravadas;
      const tirada = tirarDemanda(origem, demanda.id);
      const naOrigem = origem.find((p) => p.id === dona.id).demandas;
      const seguinte = naOrigem[naOrigem.findIndex((d) => d.id === demanda.id) + 1 + tirada.infos.length]?.id ?? null;
      // no mesmo dia, a linha que também está na pauta de fora continuaria lá com o editor de antes
      if (para.dia === de.dia) escala.gravarDia(de.dia, moverDemanda(origem, demanda.id, para.posicao), por, undefined, foraDoRascunho ? lembrar : undefined);
      else {
        const destino = acrescentarDemanda(posicoesDe(para.dia), para.posicao, tirada.demanda, null, tirada.infos);
        const estavaPublicada = escala.publicadas(de.dia, de.dia).some((p) => p.posicoes.some((x) => x.demandas.some((d) => d.id === demanda.id)));
        const lembrarAsPublicadas = () => {
          lembrar();
          for (const d of tirada.infos) escala.levou(d.id, { ...de, claquete: '' });
        };
        escala.gravarDias([{ dia: de.dia, posicoes: tirada.posicoes }, { dia: para.dia, posicoes: destino }], por, estavaPublicada ? lembrarAsPublicadas : undefined);
      }
      return { id: demanda.id, volta: { dia: de.dia, posicao: dona.id, antesDe: seguinte, ...(todas ? { todas: { id: todas.id, texto: todas.texto } } : {}) } };
    },

    /**
     * O desfazer do `mudarDeLugar`: a claquete, que tem de estar ainda em `agora` { dia, demanda, editor }, volta para a
     * `volta` que ele devolveu, com as infos, antes da mesma claquete de antes. Lança (409) quando alguém mexeu antes.
     */
    devolverAoLugar(agora, volta, por) {
      const posicoes = posicoesDe(agora.dia);
      const onde = lugarDaDemanda(posicoes, umId(agora.demanda, 'a claquete'));
      const dona = onde && posicoes.find((p) => p.id === onde.posicao);
      if (!dona || !mesmaPessoa(dona.editor, agora.editor)) throw conflito('Alguém mexeu nesta claquete depois: não dá para desfazer.');
      const tirada = tirarDemanda(posicoes, agora.demanda);
      if (volta.nova) return void escala.gravarDia(agora.dia, tirada.posicoes, por, undefined, () => escala.esquecerLevada(agora.demanda));
      const dia = String(volta.dia ?? '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw erro('Falta de onde a claquete saiu.');
      if (volta.lista) {
        const deQuem = String(volta.deQuem ?? '').trim().slice(0, LIMITES.editor);
        return void escala.gravarDia(agora.dia, tirada.posicoes, por, undefined, () => {
          porNaLista(dia, [{ id: tirada.demanda.id, texto: tirada.demanda.texto, deQuem }], por);
          escala.esquecerLevada(tirada.demanda.id);
        });
      }
      const posicao = umId(volta.posicao, 'a posição');
      const antesDe = typeof volta.antesDe === 'string' ? volta.antesDe : null;
      const base = dia === agora.dia ? tirada.posicoes : posicoesDe(dia);
      const destino = acrescentarDemanda(base, posicao, tirada.demanda, antesDe, tirada.infos);
      if (!destino) throw conflito(`O lugar de antes não existe mais em ${diaCurto(dia)}: não dá para desfazer.`);
      const esquecer = () => [tirada.demanda, ...tirada.infos].forEach((d) => escala.esquecerLevada(d.id));
      if (dia === agora.dia) escala.gravarDia(dia, destino, por, undefined, esquecer);
      else escala.gravarDias([{ dia: agora.dia, posicoes: tirada.posicoes }, { dia, posicoes: destino }], por, esquecer);
      const { id, texto } = volta.todas ?? {};
      const juntas = typeof id === 'string' && typeof texto === 'string' ? juntarDeNovo(posicoesDe(dia), dia, { id, texto }, porPraca) : null;
      if (juntas) gravarSeparadas(dia, juntas, por);
    },

    /** Leva uma claquete de "Para distribuir" para as demandas de uma posição (antes de `antesDe`, ou no fim). */
    levar(dia, id, posicao, antesDe, por) {
      const item = q.item.get(dia, umId(id, 'a claquete'));
      if (!item) throw erro('Essa claquete não está mais em "Para distribuir".');
      const novas = acrescentarDemanda(posicoesDe(dia), umId(posicao, 'a posição'), { id: item.id, texto: item.texto }, antesDe ?? null);
      if (!novas) throw erro('Essa posição não existe mais.');
      escala.gravarDia(dia, novas, por, undefined, () => q.tirar.run(dia, item.id));
    },

    /** Move a demanda para outra posição (ou para outro lugar da mesma), antes de `antesDe` ou no fim. */
    mover(dia, demanda, posicao, antesDe, por) {
      const novas = moverDemanda(posicoesDe(dia), umId(demanda, 'a demanda'), umId(posicao, 'a posição'), antesDe ?? null);
      if (!novas) throw erro('Essa claquete ou essa posição não existe mais.');
      escala.gravarDia(dia, novas, por);
    },

    /** Devolve a demanda para "Para distribuir", com de quem era. */
    devolver(dia, demanda, por) {
      const tirada = tirarDemanda(posicoesDe(dia), umId(demanda, 'a demanda'));
      if (!tirada) throw erro('Essa claquete não existe mais.');
      escala.gravarDia(dia, tirada.posicoes, por, undefined, () => porNaLista(dia, [{ id: tirada.demanda.id, texto: tirada.demanda.texto, deQuem: tirada.de }], por));
    },

    /**
     * Distribui sozinho (#151) a lista "Para distribuir" inteira nos editores escalados do dia (a regra pura
     * distribuirAsClaquetes), numa gravação só do dia: as claquetes saem da lista e entram nas posições. Devolve as
     * distribuídas, com a posição, o editor, o motivo e de quem eram. Lança (400) a lista vazia e o dia sem ninguém
     * escalado para receber. `podeMexer(texto)` (#212) deixa na lista as claquetes que a pessoa não pode mexer.
     */
    distribuir(dia, { historico, fora, sortear, podeMexer = () => true }, por) {
      const todos = q.lista.all(dia).map((l) => ({ id: l.id, texto: l.texto, deQuem: l.de_quem }));
      if (!todos.length) throw erro('Não há nada em "Para distribuir".');
      // só as que a pessoa pode mexer (#212: o Produtor só mexe nas claquetes da praça dele); as outras ficam na lista
      const itens = todos.filter((it) => podeMexer(it.texto));
      if (!itens.length) throw Object.assign(new Error('Nenhuma claquete de "Para distribuir" é da sua praça: as de outras praças ficam para quem é delas.'), { status: 403 });
      const r = distribuirAsClaquetes({ dia, posicoes: posicoesDe(dia), itens, historico, fora, sortear });
      if (!r.distribuidas.length) throw erro('Ninguém escalado no dia para receber as claquetes.');
      escala.gravarDia(dia, r.posicoes, por, undefined, () => {
        for (const d of r.distribuidas) q.tirar.run(dia, d.id);
      });
      return r.distribuidas;
    },

    /**
     * Desfaz a distribuição (#151): as demandas pedidas ({ id, deQuem }) saem das posições em que estão agora e voltam
     * para o fim de "Para distribuir", na ordem pedida, com de quem eram. As que já não estão no dia ficam de fora; lança
     * (400) quando nenhuma está.
     */
    recolher(dia, itens, por) {
      if (!Array.isArray(itens) || !itens.length || itens.length > LIMITES.lista) throw erro('Faltam as claquetes distribuídas.');
      let posicoes = posicoesDe(dia);
      const voltam = [];
      for (const it of itens) {
        const tirada = tirarDemanda(posicoes, umId(it?.id, 'a claquete'));
        if (!tirada) continue;
        posicoes = tirada.posicoes;
        const deQuem = typeof it.deQuem === 'string' ? it.deQuem.trim().slice(0, LIMITES.editor) : '';
        voltam.push({ id: tirada.demanda.id, texto: tirada.demanda.texto, deQuem });
      }
      if (!voltam.length) throw erro('Essas claquetes não estão mais no dia.');
      escala.gravarDia(dia, posicoes, por, undefined, () => porNaLista(dia, voltam, por));
    },

    /**
     * Escala a pessoa numa posição (a vaga, ou no lugar de quem está nela) ou numa posição nova do turno, com o
     * horário padrão dele. `fora(editor)` diz o motivo de quem está fora no dia (e aí recusa); `turnos` os que valem.
     * A posição nova fica com o `id` que a tela já mostra (o que ela criou antes da resposta), se ele ainda não existe
     * no dia; sem ele, ganha um novo.
     */
    escalar(dia, { editor, posicao, turno, id }, { turnos, fora }, por) {
      const nome = String(typeof editor === 'string' ? editor : '').trim().replace(/\s+/g, ' ');
      if (!nome || nome.length > LIMITES.editor) throw erro('Falta quem escalar.');
      const motivo = fora(nome);
      if (motivo) throw erro(`${nome} está ausente no dia (${motivo}).`);
      let alvo;
      if (posicao !== undefined && posicao !== null) alvo = { posicao: umId(posicao, 'a posição') };
      else {
        const t = turnos.find((x) => x.id === turno);
        if (!t) throw erro('Turno desconhecido.');
        // a posição nova fica com o id que a tela já mostrou (#131), se ele vale e ainda não está no dia
        const usados = new Set(posicoesDe(dia).flatMap((p) => [p.id, ...p.demandas.map((d) => d.id), ...(p.avisos ?? []).map((a) => a.id)]));
        const novoId = typeof id === 'string' && ID.test(id) && !usados.has(id) ? id : `p-${randomUUID().slice(0, 24)}`;
        alvo = { turno: t.id, nova: { id: novoId, turno: t.id, editor: '', ilha: '', horario: t.horario, demandas: [], avisos: [] } };
      }
      const novas = escalarNa(posicoesDe(dia), nome, alvo);
      if (!novas) throw erro('Essa posição não existe mais.');
      escala.gravarDia(dia, novas, por);
    },
  };
}
