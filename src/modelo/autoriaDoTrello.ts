/* A autoria das ações do Trello (#399): quase tudo o que acontece no quadro é feito por automação e chega com o nome do
   dono do token (o usuário que ligou o PROMeiro ao Trello). A ação do membro do token, ou de uma automação (Butler),
   não mostra esse nome: mostra quem fez de verdade, quando o PROMeiro sabe (a mesma ação gravada pelo PROMeiro ou pelo
   Padeiro perto da hora), ou "automação do Trello". A regra vale na leitura: os eventos já gravados são lidos do mesmo
   jeito. São dois sinais: o app que fez a ação (o appCreator do Trello: o Butler ou outro app, guardado no evento) e o
   membro dono do token; os eventos antigos, sem o app guardado, só têm o segundo. O id do membro do token vem da
   configuração (TRELLO_MEMBRO_DO_TOKEN) ou, sem ela, do próprio token (members/me, na subida); nenhum id no código.
   O mesmo módulo serve ao servidor e ao navegador: só sintaxe que o Node apaga. */

/** Como a linha do tempo e o histórico chamam a ação do membro do token e a da automação. */
export const AUTOMACAO_DO_TRELLO = 'automação do Trello';

/** O evento como a autoria lê (o que o servidor guarda de cada um). */
export interface EventoComAutor {
  tipo: string;
  campo?: string | null;
  antes?: string | null;
  depois: string | null;
  quando: string;
  /** 'PROMeiro' ou 'Padeiro' quando foi feito aqui; sem ela (ou 'Trello'), lido do Trello */
  origem?: string | null;
  quem: { id: string; nome: string } | null;
  /** o app do Trello que fez a ação (o appCreator: o Butler ou outro app), quando o Trello diz */
  app?: string | null;
}

/** Quem a linha do tempo mostra e se é a automação do Trello (a tela mostra a automação diferente). */
export interface Autoria {
  nome: string | null;
  automacao: boolean;
}

/** Quão perto da hora da ação do Trello a mesma ação gravada aqui conta como quem fez de verdade (a janela do eco). */
const PERTO_MS = 60_000;

const doTrello = (e: EventoComAutor) => !e.origem || e.origem === 'Trello';
const daqui = (e: EventoComAutor) => e.origem === 'PROMeiro' || e.origem === 'Padeiro';
/** O campo como o eco compara: o due do card é o eco do prazo. */
const campoDoEco = (e: EventoComAutor) => (e.tipo === 'campo' && e.campo === 'entrega' ? 'prazo' : (e.campo ?? ''));
const valor = (e: EventoComAutor) => e.depois ?? e.antes ?? '';

/** O id do membro dono do token, da configuração; vazio sem ela. */
export function membroDoTokenDaConfiguracao(env: Record<string, string | undefined>): string {
  return String(env.TRELLO_MEMBRO_DO_TOKEN ?? '').trim();
}

/** A ação do Trello é de uma automação: feita por um app, ou pelo membro do token? */
export function ehDaAutomacao(e: EventoComAutor, membroDoToken: string | null | undefined): boolean {
  if (!doTrello(e)) return false;
  const id = e.quem?.id ?? '';
  return !!String(e.app ?? '').trim() || (!!id && !!membroDoToken && id === membroDoToken);
}

/** A pessoa cadastrada com o membro do Trello (#408: a tabela designers, o designer_ID): o nome e o id do membro. */
export interface PessoaDoTrello {
  nome: string;
  idNoTrello: string;
}

/** O nome do cadastro do membro do Trello, pelo id do membro (#408); '' sem o id ou sem ninguém com ele. O Trello manda o
    nome que a pessoa pôs lá (ou o nome de usuário cru), que não é o do cadastro. */
export function nomeDoMembro(id: string | null | undefined, pessoas: readonly PessoaDoTrello[]): string {
  const i = String(id ?? '').trim();
  return (i && pessoas.find((p) => String(p.idNoTrello ?? '').trim() === i)?.nome.trim()) || '';
}

/**
 * Quem mostrar em cada evento, na mesma ordem: o de quem fez; na ação do Trello de uma automação (feita por um app, ou
 * pelo membro do token), o de quem gravou a mesma ação (o tipo, o campo e o valor) pelo PROMeiro ou pelo Padeiro até um
 * minuto antes ou depois, ou, sem ninguém, "automação do Trello", marcada como automação. nome null quando não se sabe
 * quem fez. #408: a ação do Trello de uma pessoa leva o nome do cadastro dela, casada pelo id do membro (`pessoas`).
 * @param membroDoToken o id do membro do Trello dono do token; sem ele, só o app conta
 * @param pessoas os designers do cadastro com o id do membro do Trello (o designer_ID)
 */
export function autoriaDosEventos(eventos: readonly EventoComAutor[], membroDoToken: string | null | undefined, pessoas: readonly PessoaDoTrello[] = []): Autoria[] {
  const locais = eventos.filter((e) => daqui(e) && String(e.quem?.nome ?? '').trim());
  return eventos.map((e) => {
    const nome = (doTrello(e) && nomeDoMembro(e.quem?.id, pessoas)) || String(e.quem?.nome ?? '').trim() || null;
    if (!ehDaAutomacao(e, membroDoToken)) return { nome, automacao: false };
    const t = Date.parse(e.quando);
    const deVerdade = Number.isNaN(t)
      ? null
      : locais
          .filter((l) => l.tipo === e.tipo && campoDoEco(l) === campoDoEco(e) && valor(l) === valor(e) && Math.abs(Date.parse(l.quando) - t) <= PERTO_MS)
          .sort((a, b) => Math.abs(Date.parse(a.quando) - t) - Math.abs(Date.parse(b.quando) - t))[0];
    return deVerdade ? { nome: String(deVerdade.quem?.nome).trim(), automacao: false } : { nome: AUTOMACAO_DO_TRELLO, automacao: true };
  });
}
