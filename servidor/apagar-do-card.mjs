/*
 * Apagar no card aberto (#297): qualquer pessoa que mexe nos cards da praça (a permissão "producoes", na praça da
 * Produção; a rota confere) apaga a Produção pelo card aberto. Ela sai na hora de todas as leituras da tela (as
 * Produções, a Pauta, o Hoje, as contagens): o PROMeiro guarda que foi apagada (servidor/producoes.mjs, a coluna
 * `apagada`) e a linha do Teable fica. O desfazer (60 s, a caixinha da tela) devolve tudo igual: só a marca sai.
 *
 * Com "apagar também no Trello", o card sai do Trello DEPOIS do desfazer (o desfazer não recria nada): o apagar fica
 * 'pendente' e, passado o prazo (`prazoMs`, um pouco mais que a caixinha), vai pelo caminho do Apagar das Duplicadas
 * (servidor/duplicadas.mjs, `apagarDoCard`): a cópia no Registro, de onde se recria, e o DELETE no Trello. O pendente
 * sobrevive à queda do servidor: na subida, `retomar` agenda de novo (ou já executa o que passou do prazo).
 *
 * O card que não está mais no Trello (a marca "fora do Trello") não oferece o Trello: o apagar é só no PROMeiro.
 */

/** A caixinha do desfazer do apagar fica 60 s à vista (src/ui/apagarDoCard.tsx). */
export const PRAZO_DO_APAGAR_MS = 60_000;
/** O Trello espera a caixinha sumir, com uma folga para o desfazer que sai no último segundo. */
export const ESPERA_DO_TRELLO_MS = PRAZO_DO_APAGAR_MS + 5_000;

/**
 * @param deps.producoes o módulo das Produções (uma, apagar, devolver, mudarApagada, apagadasComTrelloPendente)
 * @param deps.duplicadas () => o módulo das Duplicadas de agora (`apagarDoCard`)
 * @param deps.prazoMs quanto o Trello espera depois do apagar
 * @param deps.agendar (f, ms) => um cancelador (setTimeout, nos testes outro)
 * @param deps.relogio () => o instante de agora
 * @returns { apagar, desfazer, executar, retomar, parar }
 */
export function criarApagarDoCard({ producoes, duplicadas, prazoMs = ESPERA_DO_TRELLO_MS, agendar = agendarComTimeout, relogio = () => new Date() }) {
  const agendados = new Map(); // id da Produção → cancelar
  const executando = new Set();

  const agendarTrello = (id, ms) => {
    agendados.get(id)?.();
    agendados.set(id, agendar(() => void executar(id), Math.max(0, ms)));
  };

  /**
   * Apaga a Produção no PROMeiro; com `trello`, o card sai do Trello depois do prazo.
   * @returns { status, corpo }
   */
  function apagar(id, { trello = false, por }) {
    const p = typeof id === 'string' && id ? producoes.uma(id) : null;
    if (!p || p.apagada) return { status: 404, corpo: { erro: 'Essa Produção não está mais na tela.' } };
    // o card fora do Trello (ou a Produção sem card) não tem o que apagar lá
    const comTrello = !!trello && !!p.cardId && !p.foraDoTrello;
    const apagada = producoes.apagar(id, { quem: por, trello: comTrello });
    if (!apagada) return { status: 404, corpo: { erro: 'Essa Produção não está mais na tela.' } };
    if (comTrello) agendarTrello(id, prazoMs);
    console.log(`[apagar] ${por.email} apagou a Produção de ${p.claquete}${comTrello ? ' (e o card sai do Trello depois do desfazer)' : ' (só no PROMeiro)'}`);
    return { status: 200, corpo: { feito: true, producao: id, trello: comTrello } };
  }

  /**
   * O desfazer: a Produção volta como estava. O card que já saiu do Trello não volta por aqui (o Recriar do Registro).
   * @returns { status, corpo }
   */
  function desfazer(id, { por }) {
    const p = typeof id === 'string' && id ? producoes.uma(id) : null;
    if (!p?.apagada) return { status: 404, corpo: { erro: 'Essa Produção não está apagada.' } };
    if (executando.has(id) || p.apagada.trello === 'feito') return { status: 409, corpo: { erro: 'O card já saiu do Trello: recrie pelo Registro das Duplicadas.' } };
    agendados.get(id)?.();
    agendados.delete(id);
    producoes.devolver(id);
    console.log(`[apagar] ${por.email} desfez o apagar da Produção de ${p.claquete}`);
    return { status: 200, corpo: { feito: true, producao: id } };
  }

  /** O card sai do Trello (o prazo do desfazer passou): pelo Apagar das Duplicadas, com a cópia no Registro. */
  async function executar(id) {
    agendados.delete(id);
    const p = producoes.uma(id);
    if (!p?.apagada || p.apagada.trello !== 'pendente' || executando.has(id)) return null;
    executando.add(id);
    try {
      const r = await duplicadas().apagarDoCard({ card: p.cardId, claquete: p.claquete, praca: p.praca, por: p.apagada.por });
      const agora = producoes.uma(id);
      // desfeito no meio (não deveria: o desfazer espera) não muda nada
      if (!agora?.apagada) return r;
      producoes.mudarApagada(id, { ...agora.apagada, trello: r.ok ? 'feito' : 'falhou', ...(r.ok ? { registro: r.resultado.registro } : { erro: r.erro }) });
      return r;
    } catch (e) {
      const erro = e instanceof Error ? e.message : String(e);
      console.warn(`[apagar] o card de ${p.claquete} não saiu do Trello: ${erro}`);
      const agora = producoes.uma(id);
      if (agora?.apagada) producoes.mudarApagada(id, { ...agora.apagada, trello: 'falhou', erro });
      return { status: 502, erro };
    } finally {
      executando.delete(id);
    }
  }

  /** Na subida: os apagares que esperam o Trello voltam a esperar (o que já passou do prazo vai já). */
  function retomar() {
    const agora = relogio().getTime();
    for (const { id, apagada } of producoes.apagadasComTrelloPendente()) agendarTrello(id, Date.parse(apagada.em) + prazoMs - agora);
  }

  /** Para os agendados (o servidor fechando); o pendente fica guardado para a próxima subida. */
  function parar() {
    for (const cancelar of agendados.values()) cancelar();
    agendados.clear();
  }

  return { apagar, desfazer, executar, retomar, parar };
}

function agendarComTimeout(f, ms) {
  const t = setTimeout(f, ms);
  t.unref?.();
  return () => clearTimeout(t);
}
