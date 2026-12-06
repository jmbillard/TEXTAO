/*
 * O tempo de cada trecho de uma leitura do servidor no log (#499): o card aberto que demora a mostrar as artes, e o
 * aviso do Trello que demora a chegar à tela, dizem onde foi o tempo. Uma linha curta por leitura, só quando ela passa
 * do limite:
 *
 *   [tempo] /aberta 812 ms (inteira): trello 540, caminhos 12, vocabulario 3, pauta 230, montar 4
 *
 * O limite vem do PROMEIRO_TEMPOS: vazio, 300 ms; "sempre" (ou "1"), toda leitura; "nunca" (ou "0"), nenhuma; outro
 * número, esse limite em ms. Os trechos medidos com `medir` correm juntos (o Promise.all): cada um diz o dele, e a soma
 * pode passar do total.
 */

/** O limite padrão: a leitura que passa disto vai ao log. */
export const LIMITE_PADRAO_MS = 300;

/** O limite pelo PROMEIRO_TEMPOS (ms; Infinity desliga). */
export function limiteDosTempos(env = process.env) {
  const v = String(env?.PROMEIRO_TEMPOS ?? '').trim().toLowerCase();
  if (!v) return LIMITE_PADRAO_MS;
  if (v === 'sempre' || v === '1') return 0;
  if (v === 'nunca' || v === '0') return Infinity;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : LIMITE_PADRAO_MS;
}

/**
 * @param o.limite o limite em ms (limiteDosTempos)
 * @param o.agora o relógio em ms (performance.now)
 * @param o.log onde vai a linha (console.log)
 * @returns { comecar(nome, desde?) → { marcar(trecho), medir(trecho, promessa), somar(trecho, ms), fim(detalhe?) → total },
 *   agora }
 */
export function criarTempos({ limite = limiteDosTempos(), agora = () => performance.now(), log = (l) => console.log(l) } = {}) {
  /** @param desde o começo da medida, quando foi antes (o aviso recebido, no relógio `agora`) */
  function comecar(nome, desde = null) {
    const inicio = desde ?? agora();
    let ultima = inicio;
    const trechos = new Map();
    const somar = (trecho, ms, falhou = false) => {
      const t = trechos.get(trecho) ?? { ms: 0, falhou: false };
      t.ms += ms;
      t.falhou ||= falhou;
      trechos.set(trecho, t);
    };
    return {
      /** O trecho desde a marca anterior (ou o começo). */
      marcar(trecho) {
        const t = agora();
        somar(trecho, t - ultima);
        ultima = t;
      },
      /** O trecho que corre junto com outros: do pedido até a promessa resolver (ou falhar). Devolve a mesma promessa. */
      medir(trecho, promessa) {
        const de = agora();
        return Promise.resolve(promessa).then(
          (v) => (somar(trecho, agora() - de), v),
          (e) => {
            somar(trecho, agora() - de, true);
            throw e;
          },
        );
      },
      /** Um trecho medido fora (ms). */
      somar: (trecho, ms) => somar(trecho, ms),
      /** Fecha a medida: a linha vai ao log se o total passou do limite. @returns o total em ms */
      fim(detalhe = '') {
        const total = agora() - inicio;
        if (total >= limite && limite !== Infinity) {
          const partes = [...trechos].map(([t, { ms, falhou }]) => `${t} ${Math.round(ms)}${falhou ? ' (falhou)' : ''}`);
          log(`[tempo] ${nome} ${Math.round(total)} ms${detalhe ? ` (${detalhe})` : ''}${partes.length ? `: ${partes.join(', ')}` : ''}`);
        }
        return total;
      },
    };
  }
  return { comecar, limite, agora };
}
