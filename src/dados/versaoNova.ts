/* A versão nova do PROMeiro que entra no ar com a página aberta: o servidor reinicia, a escuta cai e volta. Na volta, a
   página pergunta quais arquivos o início usa agora e deixa os novos no cache do navegador, sem executar nada nem mexer
   no que está aberto: a próxima abertura não baixa o código de novo. */

type Conexao = Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
/** A rede pede economia (o "economizar dados" ligado ou o 2G). */
export const redeEconomica = () => {
  const c = (navigator as Conexao).connection;
  return !!c && (!!c.saveData || /2g/.test(c.effectiveType ?? ''));
};

const arquivosDe = (raiz: ParentNode) => [...raiz.querySelectorAll('link[href*="/assets/"], script[src*="/assets/"]')].map((e) => e.getAttribute('href') ?? e.getAttribute('src') ?? '');

/** Deixa no cache os arquivos do início que mudaram. Nunca falha alto. */
export async function adiantarAVersaoNova() {
  if (import.meta.env.DEV || redeEconomica()) return;
  const r = await fetch('/', { credentials: 'same-origin', cache: 'no-store' }).catch(() => null);
  if (!r?.ok) return;
  const tenho = new Set(arquivosDe(document));
  for (const href of arquivosDe(new DOMParser().parseFromString(await r.text(), 'text/html'))) {
    if (tenho.has(href)) continue;
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = href;
    document.head.append(link);
  }
}
