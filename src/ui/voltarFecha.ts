/* #645: no celular, o voltar do aparelho fecha o card aberto em vez de sair da tela. O card que abre põe marcas no
   histórico, com o endereço da própria tela; o voltar gasta uma marca e fecha o que está por cima (um balão, a conversa,
   a linha do tempo, e só então o card), como o Esc. Fechado de outro jeito (o ×, o Esc, o véu), o card tira as marcas.

   São algumas marcas, e não uma: o navegador pula, no voltar, a página que se pôs no histórico sem um toque da pessoa.
   Com uma de reserva para cada balão, dois ou três gestos seguidos fecham um de cada vez; o toque repõe as gastas.

   No computador nada disto liga: o voltar do navegador segue trocando de tela. */
import { TELA_DE_CELULAR, TELA_DEITADA } from './util';

/** O celular em pé ou deitado; a janela estreita do computador deitada fica de fora, pelo ponteiro. */
const NO_CELULAR = `${TELA_DE_CELULAR}, ${TELA_DEITADA} and (pointer: coarse)`;
const MARCAS = 3;
/** O voltar que não respondeu (a página sem entrada para trás): segue como se tivesse voltado. */
const ESPERA_DO_VOLTAR_MS = 1000;

/** O que se abre por cima do card e trata o próprio Esc; a cópia que esmaece ao fechar (o `useQueSai`, inerte) não conta. */
const POR_CIMA = '.cfg-escolher, [role="menu"], [role="listbox"], [role="dialog"], .conversa-do-card, .caixa-que-sobe.aberta';

interface CardNaPilha {
  camada: () => HTMLElement | null;
  fechar: () => void;
}

const pilha: CardNaPilha[] = [];
/** o endereço da tela onde o card abriu */
let endereco = '';
/** a marca em que a página estava: menor que ela é voltar; maior, avançar */
let marca = 0;
/** o `history.go` daqui, a caminho */
let voltando: ReturnType<typeof setTimeout> | null = null;
/** o que o último voltar tentou fechar */
let tentado: Element | null = null;

const marcasAgora = () => Number((history.state as { marcaDoCard?: number } | null)?.marcaDoCard ?? 0);

function porMarcas() {
  try {
    for (let n = marcasAgora() + 1; n <= MARCAS; n++) history.pushState({ marcaDoCard: n }, '');
    marca = marcasAgora();
  } catch {
    /* páginas embutidas podem não permitir mexer no histórico */
  }
}

/** Deixa o histórico como a pilha pede: sem card, sem marcas; com card, ao menos uma. */
function acertar() {
  if (voltando !== null) return;
  const marcas = marcasAgora();
  if (pilha.length) return void (marcas || porMarcas());
  if (!marcas) return;
  voltando = setTimeout(() => (voltando = null), ESPERA_DO_VOLTAR_MS);
  history.go(-marcas);
}

const acertarLogo = () => void setTimeout(acertar, 0);
/** A marca nasce dentro do toque que abriu o card, sempre que houver um: sem ele, o navegador a pula no voltar. */
const acertarNoGesto = () => (navigator.userActivation?.isActive ? acertar() : acertarLogo());

function oQueEstaPorCima(camada: HTMLElement | null): Element | null {
  if (!camada) return null;
  const abertos = [...document.querySelectorAll(POR_CIMA)].filter((el) => !el.closest('[inert]') && !el.classList.contains('card-aberto') && el.getClientRects().length > 0 && (camada.contains(el) || !!(camada.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)));
  return abertos.at(-1) ?? null;
}

function fecharODeCima() {
  const card = pilha.at(-1)!;
  const cima = oQueEstaPorCima(card.camada());
  // o que não fechou com o Esc de antes não segura a pessoa no card
  if (!cima || cima === tentado) return card.fechar();
  tentado = cima;
  cima.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
}

if (typeof window !== 'undefined') {
  // registrado antes do `popstate` do App (o módulo carrega antes de ele montar): o voltar gasto aqui não troca de tela
  window.addEventListener('popstate', (e) => {
    const voltou = marcasAgora() < marca;
    marca = marcasAgora();
    if (voltando !== null) {
      clearTimeout(voltando);
      voltando = null;
      e.stopImmediatePropagation();
      return acertar();
    }
    if (pilha.length && location.href === endereco) {
      e.stopImmediatePropagation();
      if (voltou) fecharODeCima();
    }
    // o avançar (ou o voltar de outra tela) que cai numa marca sem card: sai dela
    acertarLogo();
  });
  window.addEventListener(
    'click',
    () => {
      // o que a pessoa abriu de novo com o toque ganha outra vez a chance de fechar sozinho
      tentado = null;
      if (pilha.length > 0 && voltando === null && location.href === endereco) porMarcas();
    },
    true,
  );
  // recarregado com o card aberto: a página abre sem ele, na marca
  if (marcasAgora()) acertarLogo();
}

/**
 * O card aberto entra na conta do voltar (só no celular).
 * @param camada a camada do card na página, para saber o que está por cima dele
 * @param fechar fecha o card, com a animação
 * @returns tira o card da conta (ele fechou, ou a tela mudou)
 */
export function voltarFecha(camada: () => HTMLElement | null, fechar: () => void): () => void {
  if (!window.matchMedia?.(NO_CELULAR).matches) return () => {};
  const card: CardNaPilha = { camada, fechar };
  pilha.push(card);
  endereco = location.href;
  tentado = null;
  acertarNoGesto();
  return () => {
    const i = pilha.indexOf(card);
    if (i < 0) return;
    pilha.splice(i, 1);
    acertarLogo();
  };
}
