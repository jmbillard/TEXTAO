/* O jeito único de o servidor chamar os webhooks do n8n. O fetch do Node se apresenta como "node" (ou "undici"), e o
   nó Webhook com "Ignore Bots" ligado recusa esse User-Agent com 403 ("the user agent matches a bot"). Por isso toda
   chamada ao n8n leva um User-Agent próprio e estável, que não parece robô. Só "PROMeiro/<versão>" não basta: o filtro
   (isbot) trata como robô o que não começa como navegador, e só passa a forma "Mozilla/5.0 (compatible; PROMeiro/<versão>)"
   (conferido no webhook de saúde da leitura). */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSAO = (() => {
  try {
    return String(JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'package.json'), 'utf8')).version || '0');
  } catch {
    return '0';
  }
})();

export const AGENTE_DO_N8N = `Mozilla/5.0 (compatible; PROMeiro/${VERSAO})`;

/** O `buscar` que põe o User-Agent do PROMeiro nas chamadas ao n8n (quem já mandou um cabeçalho `user-agent` fica com o dele). */
export function comAgenteDoN8n(buscar = fetch) {
  return (endereco, opcoes = {}) => {
    const cabecalhos = new Headers(opcoes.headers);
    if (!cabecalhos.has('user-agent')) cabecalhos.set('user-agent', AGENTE_DO_N8N);
    return buscar(endereco, { ...opcoes, headers: cabecalhos });
  };
}
