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

/** Pergunta ao servidor se o pedaço que não chegou sumiu dele: a versão trocou. Sem rede ou com o servidor fora, não. */
async function sumiuDoServidor(erro: unknown): Promise<boolean> {
  // o navegador diz na mensagem o arquivo que falhou, menos o Safari: nele, vale a página do servidor já ser outra
  const arquivo = /\S*\/assets\/[\w.-]+/.exec(erro instanceof Error ? erro.message : '')?.[0];
  const r = await fetch(arquivo ?? '/', { credentials: 'same-origin', cache: 'no-store' }).catch(() => null);
  // o servidor de antes do 404 respondia o arquivo que falta com a página de início
  if (arquivo) return r?.status === 404 || !!(r?.ok && r.headers.get('content-type')?.includes('html'));
  if (!r?.ok) return false;
  const texto = await r.text().catch(() => '');
  return arquivosDe(new DOMParser().parseFromString(texto, 'text/html')).some((a) => !arquivosDe(document).includes(a));
}

const NAO_CHEGOU = /failed to fetch|dynamically imported module|importing a module script|unable to preload css|networkerror|load failed/i;
/** O que dizer do exportar ou do importar que parou porque um arquivo do PROMeiro não chegou, no lugar do texto do
    navegador em inglês; `null` quando o erro é outro. Aqui a página não recarrega sozinha: só a tela pedida. */
export async function fraseDoQueNaoChegou(erro: unknown): Promise<string | null> {
  if (!(erro instanceof Error) || !NAO_CHEGOU.test(erro.message)) return null;
  return (await sumiuDoServidor(erro)) ? 'O PROMeiro foi atualizado. Recarregue a página e tente de novo.' : 'Sem conexão. Tente de novo quando a internet voltar.';
}

/**
 * A tela que a pessoa pediu e não chegou (#477). Com uma versão nova no ar, o pedaço da velha some do servidor: a página
 * recarrega no mesmo endereço, uma vez só. Em qualquer outro caso (sem rede, o servidor fora), a falha segue para quem
 * pediu: recarregar sem rede perderia a tela aberta.
 */
export async function recarregarSeSumiu(erro: unknown): Promise<never> {
  if (await sumiuDoServidor(erro)) {
    const antes = Number(sessionStorage.getItem('promeiro.recarregou-a-versao') || 0);
    if (Date.now() - antes >= 60_000) {
      sessionStorage.setItem('promeiro.recarregou-a-versao', String(Date.now()));
      location.reload();
      // a tela fica na espera até a página sair
      return new Promise<never>(() => {});
    }
  }
  throw erro;
}
