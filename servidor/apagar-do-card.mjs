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
 *
 * A lixeira das Duplicadas (`linhaDoTeable`, com `trello`) apaga a Produção do PROMeiro, o card no Trello e a linha
 * dela no Teable (a cópia). Tudo espera o prazo do desfazer ('pendente'); passado o prazo, as artes do acervo ligadas à
 * linha passam para a linha da Produção que fica (`fica`; se ela também foi apagada, a que ficou no apagar dela, até
 * uma viva), como no Apagar das Duplicadas (#67), e o card sai do Trello. A linha quem tira é o fluxo PROMO: DB do
 * n8n, quando o card some (como no Apagar das Duplicadas): o PROMeiro não apaga a mesma linha junto, e a varredura do
 * n8n não tem card para recriá-la. Sem card no Trello (a Produção sem
 * card ou fora do Trello), é o PROMeiro que tira a linha; a que já sumiu (404) conta como tirada. Sem o Teable (ou sem
 * a linha), não há o que tirar lá ('sem-linha'). A Produção apagada assim não conta mais como a linha da produção da
 * arte (servidor/producoes-locais.mjs). Com o card, a cópia no Registro leva o card que fica, as artes que passaram para
 * ele e o roteiro guardado, que também passa a ele: o Recriar devolve tudo ao card novo (#596).
 *
 * Os Resolvidos das Pendências (#596) desfazem pelo `desfazerOuRecriar`: antes de o card sair do Trello, a Produção
 * volta (o desfazer); depois, o card é recriado pelo Registro (#68). O `mudouDesde` diz por que o desfazer não vale mais.
 */

/** A caixinha do desfazer do apagar fica 60 s à vista (src/ui/apagarDoCard.tsx). */
export const PRAZO_DO_APAGAR_MS = 60_000;
/** O Trello espera a caixinha sumir, com uma folga para o desfazer que sai no último segundo. */
export const ESPERA_DO_TRELLO_MS = PRAZO_DO_APAGAR_MS + 5_000;

/**
 * @param deps.producoes o módulo das Produções (uma, apagar, devolver, mudarApagada, apagadasPendentes)
 * @param deps.duplicadas () => o módulo das Duplicadas de agora (`apagarDoCard`)
 * @param deps.teable () => { pode, apagarLinha(registro), religarAcervo({ de, para }) }: a linha da produção da arte no
 *   Teable (`pode`: o Teable configurado para apagar a linha; `apagarLinha` não falha com a linha que já sumiu)
 * @param deps.prazoMs quanto o Trello espera depois do apagar
 * @param deps.agendar (f, ms) => um cancelador (setTimeout, nos testes outro)
 * @param deps.relogio () => o instante de agora
 * @returns { apagar, desfazer, desfazerOuRecriar, mudouDesde, executar, retomar, parar }
 */
export function criarApagarDoCard({ producoes, duplicadas, teable = () => null, prazoMs = ESPERA_DO_TRELLO_MS, agendar = agendarComTimeout, relogio = () => new Date() }) {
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
   * O desfazer: a Produção volta como estava. O card que já saiu do Trello não volta por aqui (o Recriar do Registro).
   * @returns { status, corpo }
   */
  function desfazer(id, { por }) {
    const p = typeof id === 'string' && id ? producoes.uma(id) : null;
    if (!p?.apagada) return { status: 404, corpo: { erro: 'Essa Produção não está apagada.' } };
    if (executando.has(id) || p.apagada.trello === 'feito') return { status: 409, corpo: { erro: 'O card já saiu do Trello: recrie pelo Registro das Duplicadas.' } };
    if (p.apagada.teable === 'feito') return { status: 409, corpo: { erro: 'A linha já saiu do Teable: o desfazer passou do prazo.' } };
    agendados.get(id)?.();
    agendados.delete(id);
    producoes.devolver(id);
    console.log(`[apagar] ${por.email} desfez o apagar da Produção de ${p.claquete}`);
    return { status: 200, corpo: { feito: true, producao: id } };
  }

  /** O prazo do desfazer passou: as artes do acervo passam para a que fica e a linha sai do Teable (ou, com o card,
      o card sai do Trello, pelo Apagar das Duplicadas, com a cópia no Registro, e o n8n tira a linha). */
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
      const r = await duplicadas().apagarDoCard({ card: p.cardId, claquete: p.claquete, praca: p.praca, por: p.apagada.por, ...queFica });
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

  /**
   * A Produção apagada pela lixeira das Duplicadas: as artes do acervo passam para a que fica e, com `linha` (sem card
   * no Trello), a linha sai do Teable. Falhou, o card também fica no Trello: sem o acervo passado, a linha não pode sair.
   */
  async function tirarDoTeable(id, p, { linha }) {
    try {
      const t = teable();
      if (!t?.pode) throw new Error('o Teable não está configurado');
      const fica = vivaQueFica(id);
      const religadas = fica?.teableRegistro ? await t.religarAcervo({ de: p.teableRegistro, para: fica.teableRegistro }) : [];
      if (linha) await t.apagarLinha(p.teableRegistro);
      anotar(id, { teable: 'feito', ...(religadas.length ? { religadas } : {}) });
      const passaram = religadas.length ? `${religadas.length} arte(s) do acervo de ${p.claquete} passaram para a que fica` : '';
      if (linha) console.log(`[apagar] a linha de ${p.claquete} saiu do Teable${passaram ? ` (${passaram})` : ''}`);
      else if (passaram) console.log(`[apagar] ${passaram}`);
      return { ok: true, religadas: religadas.length };
    } catch (e) {
      const erro = e instanceof Error ? e.message : String(e);
      console.warn(`[apagar] a linha de ${p.claquete} não saiu do Teable: ${erro}`);
      anotar(id, { teable: 'falhou', ...(p.apagada.trello === 'pendente' ? { trello: 'falhou' } : {}), erro });
      return { status: 502, erro };
    }
  }

  /**
   * Por que o desfazer pelos Resolvidos não vale mais para o apagar de `marca` (a hora dele), ou null: a Produção foi
   * apagada de novo, o card já foi recriado (ou o recriar está desligado), ou a linha já saiu do Teable.
   */
  function mudouDesde(id, marca) {
    const a = producoes.uma(id)?.apagada;
    if (!a) return 'A Produção já voltou.';
    if (a.em !== marca) return 'A Produção foi apagada de novo depois deste passo.';
    if (a.trello === 'feito') return duplicadas().recusaDoRecriar(a.registro)?.erro ?? null;
    if (a.teable === 'feito' && a.trello !== 'pendente') return 'A linha já saiu do Teable: o desfazer passou do prazo.';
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
      const r = await duplicadas().recriar(a.registro, { por });
      return r.ok ? { recriado: r.resultado } : { erro: r.erro };
    }
    const r = desfazer(id, { por });
    return r.status === 200 ? { producao: id } : { erro: r.corpo.erro };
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

  return { apagar, desfazer, desfazerOuRecriar, mudouDesde, executar, retomar, parar };
}

function agendarComTimeout(f, ms) {
  const t = setTimeout(f, ms);
  t.unref?.();
  return () => clearTimeout(t);
}
