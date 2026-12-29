/*
 * Apagar no card aberto (#297): qualquer pessoa que mexe nos cards da praça (a permissão "producoes", na praça da
 * Produção; a rota confere) apaga a Produção pelo card aberto. Ela sai na hora de todas as leituras da tela (as
 * Produções, a Pauta, o Hoje, as contagens): o PROMeiro guarda que foi apagada (servidor/producoes.mjs, a coluna
 * `apagada`) e a linha do Teable fica. O desfazer (60 s, a caixinha da tela) devolve tudo igual: só a marca sai.
 *
 * Com "apagar também no Trello", o card sai do Trello DEPOIS do desfazer (o desfazer não recria nada): o apagar fica
 * 'pendente' e, passado o prazo (`prazoMs`, um pouco mais que a caixinha), vai pela cópia do card
 * (servidor/copia-do-card.mjs, `apagarNoTrello`): a cópia guardada, de onde se recria, e o DELETE no Trello. O pendente
 * sobrevive à queda do servidor: na subida, `retomar` agenda de novo (ou já executa o que passou do prazo).
 *
 * O card que não está mais no Trello (a marca "fora do Trello") não oferece o Trello: o apagar é só no PROMeiro.
 *
 * A lixeira das Duplicadas das Pendências (`linhaDoTeable`, com `trello`) apaga a Produção do PROMeiro, o card no
 * Trello e a linha dela no Teable. Tudo espera o prazo do desfazer ('pendente'); passado o prazo, as artes do acervo
 * ligadas à linha passam para a linha da Produção que fica (`fica`; se ela também foi apagada, a que ficou no apagar
 * dela, até uma viva), e o card sai do Trello. A linha quem tira é o fluxo PROMO: DB do n8n, quando o card some: o
 * PROMeiro não apaga a mesma linha junto, e a varredura do n8n não tem card para recriá-la. Sem card no Trello (a
 * Produção sem card ou fora do Trello), é o PROMeiro que tira a linha; a que já sumiu (404) conta como tirada. Sem o
 * Teable (ou sem a linha), não há o que tirar lá ('sem-linha'). A Produção apagada assim não conta mais como a linha da
 * produção da arte (servidor/producoes-locais.mjs). Com o card, a cópia leva o card que fica, as artes que passaram para
 * ele e o roteiro guardado, que também passa a ele: o Recriar devolve tudo ao card novo (#596).
 *
 * Os Resolvidos das Pendências (#596) desfazem pelo `desfazerOuRecriar`: antes de o card sair do Trello, a Produção
 * volta (o desfazer); depois, o card é recriado da cópia (#68). O `mudouDesde` diz por que o desfazer não vale mais.
 *
 * O apagar que parou no meio (o Teable ou o Trello falhou, #602) aparece na Manutenção das Pendências: o `tentarDeNovo`
 * refaz só o que falhou, e o `deixarNoTeable` aceita que a linha fique lá (só quando o card não espera mais o Trello);
 * o `voltarAAvisar` desfaz o deixar.
 */

/** A caixinha do desfazer do apagar fica 60 s à vista (src/ui/apagarDoCard.tsx). */
export const PRAZO_DO_APAGAR_MS = 60_000;
/** O Trello espera a caixinha sumir, com uma folga para o desfazer que sai no último segundo. */
export const ESPERA_DO_TRELLO_MS = PRAZO_DO_APAGAR_MS + 5_000;

/**
 * @param deps.producoes o módulo das Produções (uma, apagar, devolver, mudarApagada, apagadasPendentes)
 * @param deps.copia a cópia do card (servidor/copia-do-card.mjs: `apagarNoTrello`, `recriar`, `recusaDoRecriar`)
 * @param deps.teable () => { pode, apagarLinha(registro), religarAcervo({ de, para }) }: a linha da produção da arte no
 *   Teable (`pode`: o Teable configurado para apagar a linha; `apagarLinha` não falha com a linha que já sumiu)
 * @param deps.prazoMs quanto o Trello espera depois do apagar
 * @param deps.agendar (f, ms) => um cancelador (setTimeout, nos testes outro)
 * @param deps.relogio () => o instante de agora
 * @returns { apagar, desfazer, desfazerOuRecriar, mudouDesde, queFalhou, paradas, tentarDeNovo, deixarNoTeable, voltarAAvisar, executar, retomar, parar }
 */
export function criarApagarDoCard({ producoes, copia, teable = () => null, prazoMs = ESPERA_DO_TRELLO_MS, agendar = agendarComTimeout, relogio = () => new Date() }) {
  const agendados = new Map(); // id da Produção → cancelar
  const executando = new Set();

  const agendarTrello = (id, ms) => {
    agendados.get(id)?.();
    agendados.set(id, agendar(() => void executar(id), Math.max(0, ms)));
  };

  /**
   * Apaga a Produção no PROMeiro; com `trello`, o card sai do Trello depois do prazo; com `linhaDoTeable` (a lixeira das
   * Duplicadas), a linha do Teable sai depois do prazo, e as artes do acervo dela passam à da Produção `fica`.
   * @returns { status, corpo }
   */
  function apagar(id, { trello = false, linhaDoTeable = false, fica = null, por }) {
    const p = typeof id === 'string' && id ? producoes.uma(id) : null;
    if (!p || p.apagada) return { status: 404, corpo: { erro: 'Essa Produção não está mais na tela.' } };
    // o card fora do Trello (ou a Produção sem card) não tem o que apagar lá
    const comTrello = !!trello && !!p.cardId && !p.foraDoTrello;
    const comTeable = !!linhaDoTeable && !!p.teableRegistro && !!teable()?.pode;
    const doTeable = linhaDoTeable ? { teable: comTeable ? 'pendente' : 'sem-linha', ...(fica && fica !== id ? { fica } : {}) } : {};
    const apagada = producoes.apagar(id, { quem: por, trello: comTrello, ...doTeable });
    if (!apagada) return { status: 404, corpo: { erro: 'Essa Produção não está mais na tela.' } };
    if (comTrello || comTeable) agendarTrello(id, prazoMs);
    console.log(`[apagar] ${por.email} apagou a Produção de ${p.claquete}${comTrello ? ' (e o card sai do Trello depois do desfazer)' : ''}${comTeable && !comTrello ? ' (e a linha sai do Teable depois do desfazer)' : ''}${comTrello || comTeable ? '' : ' (só no PROMeiro)'}`);
    return { status: 200, corpo: { feito: true, producao: id, trello: comTrello, ...(linhaDoTeable ? { teable: comTeable } : {}) } };
  }

  /**
   * O desfazer: a Produção volta como estava. O card que já saiu do Trello não volta por aqui (o Recriar dos Resolvidos).
   * @returns { status, corpo }
   */
  function desfazer(id, { por }) {
    const p = typeof id === 'string' && id ? producoes.uma(id) : null;
    if (!p?.apagada) return { status: 404, corpo: { erro: 'Essa Produção não está apagada.' } };
    // a juntada a outro card (#495) volta pelo desfazer do juntar, que devolve também o card de destino
    if (p.apagada.como === 'juntada') return { status: 409, corpo: { erro: 'Esse card foi juntado a outro: desfaça a junção.' } };
    if (executando.has(id) || p.apagada.trello === 'feito') return { status: 409, corpo: { erro: 'O card já saiu do Trello: recrie pelos Resolvidos das Pendências.' } };
    if (p.apagada.teable === 'feito') return { status: 409, corpo: { erro: 'A linha já foi apagada do banco de dados: o desfazer passou do prazo.' } };
    agendados.get(id)?.();
    agendados.delete(id);
    producoes.devolver(id);
    console.log(`[apagar] ${por.email} desfez o apagar da Produção de ${p.claquete}`);
    return { status: 200, corpo: { feito: true, producao: id } };
  }

  /** O prazo do desfazer passou: as artes do acervo passam para a que fica e a linha sai do Teable (ou, com o card,
      o card sai do Trello, com a cópia guardada, e o n8n tira a linha). */
  async function executar(id) {
    agendados.delete(id);
    const p = producoes.uma(id);
    if (!p?.apagada || executando.has(id)) return null;
    const doTeable = p.apagada.teable === 'pendente';
    const doTrello = p.apagada.trello === 'pendente';
    if (!doTeable && !doTrello) return null;
    executando.add(id);
    try {
      if (doTeable) {
        const r = await tirarDoTeable(id, p, { linha: !doTrello });
        if (!r.ok || !doTrello) return r;
      }
      return await tirarDoTrello(id, p);
    } finally {
      executando.delete(id);
    }
  }

  const anotar = (id, mudou) => {
    const agora = producoes.uma(id);
    // desfeito no meio (não deveria: o desfazer espera) não muda nada
    if (agora?.apagada) producoes.mudarApagada(id, { ...agora.apagada, ...mudou });
  };

  async function tirarDoTrello(id, p) {
    try {
      // a lixeira das Duplicadas: a cópia leva o card que fica e as artes que passaram para ele (o apagar de antes do
      // #596 guardava só quantas)
      const fica = 'teable' in p.apagada ? vivaQueFica(id) : null;
      const religadas = producoes.uma(id)?.apagada?.religadas;
      const queFica = fica?.cardId ? { fica: fica.cardId, registroQueFica: fica.teableRegistro ?? null, religadas: Array.isArray(religadas) ? religadas : [] } : {};
      const r = await copia.apagarNoTrello({ card: p.cardId, claquete: p.claquete, praca: p.praca, por: p.apagada.por, ...queFica });
      anotar(id, { trello: r.ok ? 'feito' : 'falhou', ...(r.ok ? { registro: r.resultado.registro } : { erro: r.erro }) });
      return r;
    } catch (e) {
      const erro = e instanceof Error ? e.message : String(e);
      console.warn(`[apagar] o card de ${p.claquete} não saiu do Trello: ${erro}`);
      anotar(id, { trello: 'falhou', erro });
      return { status: 502, erro };
    }
  }

  /**
   * A que fica de verdade: a `fica` do apagar, ou, se ela também foi apagada depois (o caso de três cards, apagados um
   * depois do outro), a que ficou no apagar dela, até uma viva. Sem viva, nenhuma.
   */
  function vivaQueFica(id) {
    const vistas = new Set([id]);
    let fica = producoes.uma(id)?.apagada?.fica ?? null;
    while (fica && !vistas.has(fica)) {
      const p = producoes.uma(fica);
      if (p && !p.apagada) return p;
      vistas.add(fica);
      fica = p?.apagada?.fica ?? null;
    }
    return null;
  }

  /** As artes do acervo já religadas num apagar anterior que parou, mais as de agora. */
  function comAsDeAntes(id, agora) {
    const antes = producoes.uma(id)?.apagada?.religadas;
    return [...new Set([...(Array.isArray(antes) ? antes : []), ...agora])];
  }

  /**
   * A Produção apagada pela lixeira das Duplicadas: as artes do acervo passam para a que fica e, com `linha` (sem card
   * no Trello), a linha sai do Teable. Falhou, o card também fica no Trello: sem o acervo passado, a linha não pode sair.
   */
  async function tirarDoTeable(id, p, { linha }) {
    try {
      const t = teable();
      if (!t?.pode) throw new Error('o banco de dados não está configurado');
      const fica = vivaQueFica(id);
      const religadas = fica?.teableRegistro ? await t.religarAcervo({ de: p.teableRegistro, para: fica.teableRegistro }) : [];
      if (linha) await t.apagarLinha(p.teableRegistro);
      const todas = comAsDeAntes(id, religadas);
      anotar(id, { teable: 'feito', ...(todas.length ? { religadas: todas } : {}) });
      const passaram = religadas.length ? `${religadas.length} arte(s) do acervo de ${p.claquete} passaram para a que fica` : '';
      if (linha) console.log(`[apagar] a linha de ${p.claquete} saiu do Teable${passaram ? ` (${passaram})` : ''}`);
      else if (passaram) console.log(`[apagar] ${passaram}`);
      return { ok: true, religadas: religadas.length };
    } catch (e) {
      const erro = e instanceof Error ? e.message : String(e);
      console.warn(`[apagar] a linha de ${p.claquete} não saiu do Teable: ${erro}`);
      // o religar que parou no meio já passou parte do acervo: o Tentar de novo religa só o resto, e a cópia leva todas
      const todas = comAsDeAntes(id, Array.isArray(e?.religadas) ? e.religadas : []);
      anotar(id, { teable: 'falhou', ...(p.apagada.trello === 'pendente' ? { trello: 'falhou' } : {}), ...(todas.length ? { religadas: todas } : {}), erro });
      return { status: 502, erro };
    }
  }

  /**
   * Por que o desfazer pelos Resolvidos não vale mais para o apagar de `marca` (a hora dele), ou null: a Produção foi
   * apagada de novo, o card já foi recriado (ou não se recria agora), ou a linha já saiu do Teable.
   */
  function mudouDesde(id, marca) {
    const a = producoes.uma(id)?.apagada;
    if (!a) return 'A Produção já voltou.';
    if (a.em !== marca) return 'A Produção foi apagada de novo depois deste passo.';
    if (a.trello === 'feito') return copia.recusaDoRecriar(a.registro)?.erro ?? null;
    if (a.teable === 'feito' && a.trello !== 'pendente') return 'A linha já foi apagada do banco de dados: o desfazer passou do prazo.';
    return null;
  }

  /**
   * O desfazer dos Resolvidos: antes de o card sair do Trello, a Produção volta; depois, o card é recriado da cópia.
   * @returns { producao } | { recriado } | { erro }
   */
  async function desfazerOuRecriar(id, { por }) {
    if (executando.has(id)) return { erro: 'O card está saindo do Trello agora. Tente de novo daqui a pouco.' };
    const a = producoes.uma(id)?.apagada;
    if (a?.trello === 'feito') {
      const r = await copia.recriar(a.registro, { por });
      return r.ok ? { recriado: r.resultado } : { erro: r.erro };
    }
    const r = desfazer(id, { por });
    return r.status === 200 ? { producao: id } : { erro: r.corpo.erro };
  }

  /** O que falhou no apagar ({ teable, trello }), ou null quando nada falhou. */
  const queFalhou = (a) => (a && (a.teable === 'falhou' || a.trello === 'falhou') ? { teable: a.teable === 'falhou', trello: a.trello === 'falhou' } : null);

  /** Os apagares que pararam no meio: [{ id, apagada, falhou }] (o `falhou` do `queFalhou`). */
  const paradas = () => producoes.apagadasCom('falhou').flatMap((x) => (queFalhou(x.apagada) ? [{ ...x, falhou: queFalhou(x.apagada) }] : []));

  /**
   * Refaz já o que falhou no apagar: o Teable que falhou volta a 'pendente' (e, com ele, o Trello que esperava por ele),
   * o Trello que falhou depois do Teable feito vai sozinho.
   * @returns { status, corpo }: 200 { feito, producao } | 404 | 409 | 502 { erro }
   */
  async function tentarDeNovo(id) {
    const a = typeof id === 'string' && id ? producoes.uma(id)?.apagada : null;
    if (!a) return { status: 404, corpo: { erro: 'Essa Produção não está apagada.' } };
    const falhou = queFalhou(a);
    if (!falhou) return { status: 409, corpo: { erro: 'Este apagar não parou no meio.' } };
    if (executando.has(id)) return { status: 409, corpo: { erro: 'O apagar já está sendo refeito.' } };
    const { erro: _, ...semErro } = a;
    producoes.mudarApagada(id, { ...semErro, ...(falhou.teable ? { teable: 'pendente' } : {}), ...(falhou.trello ? { trello: 'pendente' } : {}) });
    await executar(id);
    const depois = producoes.uma(id)?.apagada;
    if (queFalhou(depois)) return { status: 502, corpo: { erro: `Parou de novo: ${(depois.erro ?? 'sem resposta').replace(/\.$/, '')}.` } };
    return { status: 200, corpo: { feito: true, producao: id } };
  }

  /**
   * A linha fica no Teable: o apagar que parou só no Teable termina assim. Com o card ainda no Trello, não (sair dele
   * tira a linha pelo n8n).
   * @returns { status, corpo, marca? }: 200 { feito, producao }, com a marca (a hora do apagar) | 404 | 409
   */
  function deixarNoTeable(id) {
    const a = typeof id === 'string' && id ? producoes.uma(id)?.apagada : null;
    const falhou = queFalhou(a);
    if (!falhou) return { status: 409, corpo: { erro: 'Este apagar não parou no banco de dados.' } };
    if (!falhou.teable || falhou.trello) return { status: 409, corpo: { erro: 'O card ainda espera sair do Trello: tente de novo.' } };
    producoes.mudarApagada(id, { ...a, teable: 'deixada' });
    return { status: 200, corpo: { feito: true, producao: id }, marca: a.em };
  }

  /** O desfazer do `deixarNoTeable`: o apagar volta a ter parado no Teable. @returns { producao } | { erro } */
  function voltarAAvisar(id) {
    const a = producoes.uma(id)?.apagada;
    if (a?.teable !== 'deixada') return { erro: 'Este apagar não está mais deixado no banco de dados.' };
    producoes.mudarApagada(id, { ...a, teable: 'falhou' });
    return {};
  }

  /** Na subida: os apagares que esperam o Trello ou o Teable voltam a esperar (o que já passou do prazo vai já). */
  function retomar() {
    const agora = relogio().getTime();
    for (const { id, apagada } of producoes.apagadasPendentes()) agendarTrello(id, Date.parse(apagada.em) + prazoMs - agora);
  }

  /** Para os agendados (o servidor fechando); o pendente fica guardado para a próxima subida. */
  function parar() {
    for (const cancelar of agendados.values()) cancelar();
    agendados.clear();
  }

  return { apagar, desfazer, desfazerOuRecriar, mudouDesde, queFalhou, paradas, tentarDeNovo, deixarNoTeable, voltarAAvisar, executar, retomar, parar };
}

function agendarComTimeout(f, ms) {
  const t = setTimeout(f, ms);
  t.unref?.();
  return () => clearTimeout(t);
}
