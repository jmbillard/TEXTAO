import { flushSync } from 'react-dom';
import type { Sistema } from '../modelo/caminhosDoCard';
import type { Meta } from '../modelo/tipos';
import { periodoDaClaquete, semAcento } from '../modelo/vocabularios';
import { horaCurta } from '../modelo/prazo';
import { diaEmSaoPaulo, horaEmSaoPaulo } from '../modelo/saoPaulo';

/** A troca de um caminho para o sistema de quem vê (Windows ou Mac), para as peças que mostram ou sugerem caminho. */
export { caminhoNoSistema, servidoresDosCaminhos } from '../modelo/caminhosDaArte';

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "2026-10-27" → "terça, 27 de outubro" */
export function dataPorExtenso(iso: string, comAno = false): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return '';
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return `${DIAS[d.getDay()]}, ${+m[3]} de ${MESES[+m[2] - 1]}${comAno ? ` de ${m[1]}` : ''}`;
}

/** "de hoje às 14h20", "de ontem às 9h05", "de sexta, 11 de dezembro às 18h": quando o último aprovado foi para a fila. */
export function quandoFoiAprovado(em: string, agora = new Date()): string {
  const diaEmSP = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const hora = horaCurta(horaEmSaoPaulo(new Date(em)));
  const dia = diaEmSP(new Date(em));
  const ontem = diaEmSP(new Date(agora.getTime() - 86_400_000));
  const qual = dia === diaEmSP(agora) ? 'hoje' : dia === ontem ? 'ontem' : dataPorExtenso(dia);
  return `de ${qual} às ${hora}`;
}

export const dataCurta = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}` : '';
};

/** "sáb, 11/07": o dia da semana ajuda a bater o olho na exibição. */
const SEMANA_CURTA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
/** O dia no padrão da agenda (#171): "sex 27/11" (do dia AAAA-MM-DD, ou do começo de um instante ISO). */
export const diaDaAgenda = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${SEMANA_CURTA[new Date(+m[1], +m[2] - 1, +m[3]).getDay()]} ${m[3]}/${m[2]}`;
};
/** Um instante no padrão da agenda (#171), na hora de São Paulo: "sex 27/11 23h35". */
export const instanteDaAgenda = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${diaDaAgenda(diaEmSaoPaulo(d))} ${horaCurta(horaEmSaoPaulo(d))}`;
};

export const dataCurtaComDia = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return '';
  const dia = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(+m[1], +m[2] - 1, +m[3]).getDay()];
  return `${dia}, ${m[3]}/${m[2]}`;
};

/** "20/9": o dia e o mês, sem o zero na frente. */
export const diaEMes = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${+m[3]}/${+m[2]}` : '';
};

/**
 * O texto da exibição com o período da claquete (#342, #346), um só para todas as telas: o de duas datas ("26/12 A
 * 10/1") e o do mesmo mês ("8 A 20/9"), quando ele começa na exibição (`periodoDaClaquete`). `dia` escreve cada dia no
 * jeito da tela (`dataCurtaComDia` na Fila, `dataPorExtenso` na revisão, o `diaEscrito` do card).
 * - 'inteiro' (a Fila, a revisão e o card): "sáb, 26/12 a dom, 10/01"; sem período, o dia.
 * - 'ate' (junto do dia, na agenda e na pauta, que já mostram o começo): "até 10/1"; sem período, nada.
 */
export function textoDaExibicao(claquete: string | null | undefined, iso: string, forma: 'inteiro' | 'ate' = 'inteiro', dia: (iso: string) => string = forma === 'ate' ? diaEMes : dataCurtaComDia): string {
  const periodo = periodoDaClaquete(claquete ?? '', iso);
  if (forma === 'ate') return periodo ? `até ${dia(periodo.ate)}` : '';
  return periodo ? `${dia(periodo.de)} a ${dia(periodo.ate)}` : dia(iso);
}

export function haQuantoTempo(iso: string, agora = Date.now()): string {
  const s = Math.max(0, Math.round((agora - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'agora há pouco';
  if (s < 3600) return `há ${Math.round(s / 60)} min`;
  if (s < 86400) return `há ${Math.round(s / 3600)} h`;
  const dias = Math.round(s / 86400);
  return dias === 1 ? 'ontem' : dias < 30 ? `há ${dias} dias` : new Date(iso).toLocaleDateString('pt-BR');
}

/** Depois de um particípio ("mexido", "mexida"), o "agora há pouco" se diz só "agora" (#634). */
export const agoraSemRodeio = (quando: string) => (quando === 'agora há pouco' ? 'agora' : quando);

export const nomeDoArquivo = (meta: Meta) =>
  // a claquete já é o nome da chamada (#460: VENTO(CENAS)6-12, os parênteses valem no Windows e no Mac); a barra
  // da data não cabe em nome de arquivo e vira hífen
  (meta.claquete ? [meta.claquete] : [meta.programa, meta.titulo, meta.titulo.includes(dataCurta(meta.dataExibicao)) ? '' : dataCurta(meta.dataExibicao)])
    .filter(Boolean)
    .join(' ')
    .replace(/\//g, '-')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w.()-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'roteiro';

/** O arquivo do roteiro escrito no PROMeiro (#460): o título é a claquete, e o nome sai só dela, como no protótipo. */
export const nomeDoArquivoDoEscrito = (meta: Meta) => nomeDoArquivo({ ...meta, claquete: meta.titulo.trim() || meta.claquete });

export function baixar(conteudo: Blob | string, nome: string, tipo = 'application/octet-stream') {
  const blob = typeof conteudo === 'string' ? new Blob([conteudo], { type: tipo }) : conteudo;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Copia texto. Em http:// (rede local, sem HTTPS) a área de transferência moderna não existe; usa o método antigo. */
export async function copiarTexto(texto: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(texto);
  const area = document.createElement('textarea');
  area.value = texto;
  area.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  if (!ok) throw new Error('cópia bloqueada');
}

/** O texto do jeito de buscar uma arte: sem acento, sem caixa, sem pontuação (como a chave da arte do servidor). */
export const chaveDeBusca = (s: string) =>
  semAcento(s)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();

/** Os elementos que estão recebendo o foco da tela, não da pessoa (#601). */
const focadosPelaTela = new WeakSet<Element>();
/** O foco que a tela passa sozinha (depois de gravar, o seguinte da fila): marcado enquanto chega, para quem abre algo
    no foco da pessoa (a lista do `CampoDeCaminho`) não abrir nele. */
export function focarPelaTela(el: HTMLElement) {
  focadosPelaTela.add(el);
  el.focus();
  focadosPelaTela.delete(el);
}
/** O foco que chega agora veio da tela (`focarPelaTela`), não da pessoa. */
export const focoPelaTela = (el: Element) => focadosPelaTela.has(el);

export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
/** O sistema de quem usa é o do Mac (o iPhone e o iPad também): os atalhos se escrevem com ⌘ ⌥ ⇧ ⌃ e ↩. */
export const ehMac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test((navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform || navigator.userAgent || '');
// só no Vite de desenvolvimento (o e2e e a Vitrine): em produção, um link com o ?sistema= não troca o sistema de ninguém
const SISTEMA_NO_ENDERECO = import.meta.env.DEV && typeof location !== 'undefined' ? new URLSearchParams(location.search).get('sistema') : null;
/** O sistema dos caminhos de quem vê (#233: a troca Windows / Mac saiu): o Mac no Mac; sem saber, o Windows. Vale para
    todo caminho à vista; a pasta que só existe no outro sistema aparece nele, com o "só no …". No e2e e na Vitrine,
    `?sistema=mac` ou `?sistema=win` no endereço confere o outro (#601). */
export const SISTEMA_DE_QUEM_VE: Sistema = SISTEMA_NO_ENDERECO === 'mac' || SISTEMA_NO_ENDERECO === 'win' ? SISTEMA_NO_ENDERECO : ehMac ? 'mac' : 'win';
const MODIFICADORES_DO_MAC: Record<string, string> = { Mod: '⌘', Shift: '⇧', Alt: '⌥', Ctrl: '⌃' };
const MODIFICADORES_DO_PC: Record<string, string> = { Mod: 'Ctrl', Shift: 'Shift', Alt: 'Alt', Ctrl: 'Ctrl' };
/**
 * O atalho na escrita do sistema (#460): "Mod-Shift-Enter" é "⌘⇧↩" no Mac e "Ctrl+Shift+Enter" nos outros;
 * "Alt-clique" é "⌥+clique" e "Alt+clique".
 */
export const atalho = (s: string, mac = ehMac) => {
  const partes = s.split('-');
  const tecla = partes.pop() ?? '';
  const nome = tecla === 'Enter' ? (mac ? '↩' : 'Enter') : tecla.length === 1 ? tecla.toUpperCase() : tecla;
  if (!mac) return [...partes.map((m) => MODIFICADORES_DO_PC[m] ?? m), nome].join('+');
  const mods = partes.map((m) => MODIFICADORES_DO_MAC[m] ?? m).join('');
  return tecla.length > 3 && tecla !== 'Enter' ? `${mods}+${nome}` : mods + nome;
};

/** Comentar o trecho selecionado na folha de escrita (#192): Ctrl+Alt+M (no Mac, ⌃⌥M; o ⌘⌥M também vale). */
export const ATALHO_DE_COMENTAR = atalho('Ctrl-Alt-m');

/** Recolher e abrir a lista das artes ao lado do texto (a da folha de escrita e a da revisão): Ctrl+Alt+A, como o comentar. */
export const ATALHO_DAS_ARTES = atalho('Ctrl-Alt-a');

/** A pessoa pediu ao sistema para reduzir o movimento: as animações viram só a troca. */
export const semMovimento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Chama `fazer` quando a rolagem suave da janela termina (o `scrollend`; no navegador sem ele, depois do tempo de uma
    rolagem). Sem movimento, na hora. */
export function depoisDeRolar(fazer: () => void) {
  if (semMovimento()) return fazer();
  let feito = false;
  const uma = () => {
    if (feito) return;
    feito = true;
    window.removeEventListener('scrollend', uma);
    fazer();
  };
  window.addEventListener('scrollend', uma);
  setTimeout(uma, 700);
}

/** A troca de exibição numa transição da página (#193, #231): o que sai esmaece e o que entra chega no lugar, sem pulo
    seco. A mudança vai de uma vez (`flushSync`), para a transição fotografar o depois; com o movimento reduzido, ou sem
    a transição no navegador, direto. */
export function trocarComTransicao(trocar: () => void, depois?: () => void) {
  // `depois`: o que acerta a página já trocada, antes da foto nova da transição (a rolagem, por exemplo)
  const feito = () => {
    flushSync(trocar);
    depois?.();
  };
  const doc = typeof document === 'undefined' ? null : (document as Document & { startViewTransition?: (f: () => void) => { ready: Promise<unknown>; finished: Promise<unknown> } });
  if (!doc?.startViewTransition || semMovimento()) return feito();
  const { ready, finished } = doc.startViewTransition(feito);
  // a troca seguinte pula esta (#653): as duas promessas rejeitam e não podem virar erro solto. O erro de dentro da
  // troca segue aparecendo, pelo `updateCallbackDone`, que fica sem tratar de propósito
  ready.catch(() => {});
  finished.catch(() => {});
}

/** A versão de celular: até 600px de largura (o mesmo corte das regras de tela em estilos.css). */
export const TELA_DE_CELULAR = '(max-width: 600px)';
/** #459: o celular deitado (e a janela baixa): larga, mas com até 500px de altura. O card aberto ocupa a tela toda, com a
    ficha só com os ícones e o Roteiro que abre ali mesmo (o mesmo corte das regras do card em cardUniversal.css). */
export const TELA_DEITADA = '(min-width: 601px) and (max-height: 500px)';
/** #459: a largura do tablet (e a janela estreita do computador): de 601 a 1100px, o mesmo corte do card em
    cardAberto.css e conversaDoCard.css. A Conversa do card é a gaveta, como a linha do tempo. */
export const TELA_DE_TABLET = '(min-width: 601px) and (max-width: 1100px)';
/** A Decupagem na página (#460): de 1000px para cima, no cartão da lateral da escrita e embaixo do texto da revisão;
    abaixo, na folha que sobe pelo "···". */
export const TELA_DA_DECUPAGEM_NA_PAGINA = '(min-width: 1000px)';
/** A tela é de celular agora? O tour e o "Tour desta tela" leem uma vez, na entrada: girar o aparelho ou estreitar a
    janela depois não muda o que já foi decidido. A agenda acompanha a largura (useTelaDeCelular, em faixa.ts). */
export const ehCelular = () => typeof window !== 'undefined' && !!window.matchMedia?.(TELA_DE_CELULAR).matches;
