/* O cartão da prévia de filmes no Teams (#396): o PROMeiro passa a mandar o aviso da prévia de filmes no lugar do n8n.
   O gatilho é o de hoje: a prévia em PDF que chega por e-mail (o n8n manda o anexo a POST /api/publico/filmes/previa,
   #157) e é nova (a resposta `existente: false`; a repetida não avisa). O template é o do nó "Cartão da prévia" do ramo
   da prévia no n8n (#158): o 🎬, o título "Prévia de filmes" (ou "· correção"), quando o e-mail chegou, o texto
   "Chegou a prévia de <mês>" e o botão da aba Filmes. Vai pelo endereço do cartão dos filmes da Configuração › Teams
   (#388), no corpo de sempre ({ card: o Adaptive Card em texto }); sem endereço, nada é mandado (e o n8n, enquanto o
   nó dele estiver ligado, continua avisando). Cada envio (ou falha) vai ao Histórico da Configuração, em nome do
   Sistema, sem o endereço. Uma tentativa só, como no n8n. */
import { relogioDeSaoPaulo } from '../src/modelo/horariosDoCartao.ts';
import { motivoDoErro } from './webhooks-do-teams.mjs';

/** Quem anota no Histórico os envios do cartão. */
const QUEM_ENVIA = 'Sistema';

/** De que é a prévia, pelo nome do arquivo, como o n8n lia: "PRÉVIA DEZEMBRO- 2026.pdf" → "Dezembro 2026". */
export function deQueEAPrevia(nome) {
  const arquivo = String(nome ?? '');
  const de = arquivo
    .replace(/\.pdf$/i, '')
    .replace(/\(\d+\)\s*$/, '')
    .replace(/^\s*pr[eé]via\s*/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .split(' ')
    .map((p, k) => (p.length > 2 || k === 0 ? p.charAt(0).toUpperCase() + p.slice(1) : p))
    .join(' ');
  return de || arquivo;
}

/** "27/11 às 09:12", no relógio de São Paulo. */
function quando(instante) {
  const { dia, hora } = relogioDeSaoPaulo(new Date(instante));
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)} às ${hora}`;
}

const texto = (text, extra = {}) => ({ type: 'TextBlock', text, wrap: true, ...extra });

/**
 * O Adaptive Card da prévia, igual ao do n8n (#158).
 * @param o.nome o nome do arquivo; o.correcao se é a prévia corrigida do mesmo mês; o.chegouEm quando o e-mail chegou
 *   (ISO); o.link o endereço da aba Filmes ('' sem: sem o link e sem o botão)
 */
export function cartaoDaPrevia({ nome, correcao = false, chegouEm, link = '' }) {
  const de = deQueEAPrevia(nome);
  const url = String(link ?? '').trim();
  return {
    type: 'AdaptiveCard',
    $schema: 'https://adaptivecards.io/schemas/adaptive-card.json',
    version: '1.3',
    body: [
      {
        type: 'ColumnSet',
        style: 'emphasis',
        columns: [
          { type: 'Column', width: '50px', items: [texto('🎬', { horizontalAlignment: 'Center', size: 'ExtraLarge', height: 'stretch' })] },
          {
            type: 'Column',
            width: 'stretch',
            items: [
              texto(correcao ? 'Prévia de filmes · correção' : 'Prévia de filmes', { style: 'heading', size: 'Large', color: 'Accent', maxLines: 1 }),
              texto(`chegou por e-mail em ${quando(chegouEm)}`, { spacing: 'None', size: 'Small', isSubtle: true, maxLines: 1 }),
            ],
          },
        ],
      },
      texto(correcao ? `Chegou uma correção da prévia de ${de} · está na aba Filmes do PROMeiro` : `Chegou a prévia de ${de} · está na aba Filmes do PROMeiro`, { spacing: 'Medium', size: 'Small' }),
      ...(url ? [texto(`[${url}](${url})`, { spacing: 'Small', size: 'Small' })] : []),
      texto('quem abrir a prévia primeiro dispara o preparo e a leitura das páginas.', { spacing: 'Large', size: 'Small', isSubtle: true }),
    ],
    ...(url ? { actions: [{ type: 'Action.OpenUrl', title: 'Abrir a aba Filmes', url }] } : {}),
  };
}

/**
 * @param endereco () => o endereço do cartão dos filmes (Configuração › Teams, #388); '' sem
 * @param link () => o endereço da aba Filmes ('' sem)
 * @param anotar (linhas) => vai ao Histórico da Configuração (em nome do Sistema)
 * @param enviar (url, init) o fetch do Teams (os testes trocam pelo falso); relogio () => o instante de agora
 * @returns chegou(previa) manda o cartão da prévia nova (nunca lança, não espera); emDia() espera os envios em curso
 */
export function criarCartaoDosFilmes({ endereco: doCartao = () => '', link = () => '', anotar = () => {}, enviar = fetch, relogio = () => new Date() }) {
  let fila = Promise.resolve();
  const historico = (depois) => anotar([{ oque: 'Teams: Cartão dos filmes', antes: '—', depois }], { por: QUEM_ENVIA });

  async function mandar({ nome, correcao, chegouEm }) {
    const para = String(doCartao() ?? '').trim();
    if (!para) return;
    const oQue = `prévia de ${deQueEAPrevia(nome)}${correcao ? ' (correção)' : ''}`;
    let erro = null;
    try {
      const cartao = cartaoDaPrevia({ nome, correcao, chegouEm: chegouEm ?? relogio().toISOString(), link: link() });
      const r = await enviar(para, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ card: JSON.stringify(cartao) }) });
      if (!r.ok) erro = `o Teams respondeu ${r.status}`;
    } catch (e) {
      // o erro nunca leva o endereço (#388)
      erro = motivoDoErro(e, para);
    }
    historico(erro ? `${oQue}: não foi ao Teams (${erro})` : `${oQue}: enviado`);
    if (erro) console.warn(`[teams] não mandei o cartão da ${oQue}: ${erro}`);
    else console.log(`[teams] mandei o cartão da ${oQue}`);
  }

  return {
    /** A prévia que chegou por e-mail: só a nova (`existente: false`) avisa. Vai em fila, sem segurar a resposta. */
    chegou(previa) {
      if (previa?.existente !== false) return fila;
      fila = fila.then(() => mandar(previa)).catch((e) => console.warn(`[teams] ${e instanceof Error ? e.message : e}`));
      return fila;
    },
    emDia: () => fila,
  };
}
