/* A Linha do tempo (#89, ADR 0006): os eventos de uma Produção em frases curtas do dia a dia, na ordem em que
   aconteceram ("entrou 26/11 9h40 · Rafael pegou 10h02 · 3 de 5 artes · entregue 15h20"). Puro: recebe a Produção
   (o estado de agora) e os eventos como a rota da linha do tempo devolve, e as horas saem no relógio local, como a
   agenda mostra. O dia só aparece na primeira frase com hora e quando muda de uma frase para a outra. */
import { diaEmSaoPaulo, horaEmSaoPaulo } from './saoPaulo.ts';
import { contaDasArtes, itensDaLinhaDoTempo } from './alteracoes.ts';
import type { CampoDoEvento, TipoDoEvento } from './avisoDoTrello.ts';
import type { Etapa } from './producao.ts';
import { diaEHoraDoPrazo, horaCurta } from './prazo.ts';
import { nivelDaPrioridade } from './prioridade.ts';
import { fraseDoAjuste } from './caminhosDoCard.ts';
import { marcaNaTela, PRIMEIRA } from './letraEVersao.ts';
import { acaoDoMotivo, juntarNoTempo } from './versoesDoTexto.ts';
import { nivelDeUsoDeIa, textoDoUsoDeIa } from './usoDeIa.ts';

/** O evento como a linha do tempo lê (o que a rota devolve a qualquer pessoa: sem os ids do Trello). */
export interface EventoDaLinha {
  tipo: TipoDoEvento;
  /** o campo mudado; no "fogo" (#147, #160), a arte */
  campo?: CampoDoEvento | (string & {});
  antes: string | null;
  depois: string | null;
  /** o nome de quem fez, quando o Trello diz */
  quem: string | null;
  /** ISO */
  quando: string;
  /** de onde veio: 'PROMeiro' (a tela de produções), 'Padeiro' (a janela do After); sem ela, o Teable ou o Trello */
  origem?: string;
  /** o evento desfez outro (o desfazer) */
  desfez?: boolean;
  /** a mudança de arte (#338): de onde veio ('roteiro', 'lista' ou 'trello') */
  deOnde?: string;
  /** a mudança de arte (#341): 'alteracao' ou 'acerto', quando quem mudou disse */
  tipoDaMudanca?: string;
  /** #403: o evento gravado só com o nome de quem fez, sem o id (a bolinha fica neutra) */
  quemSemId?: boolean;
  /** a ação de uma automação do Trello (#399: feita por um app, como o Butler, ou pelo membro do token), sem ninguém
      do PROMeiro por trás; o quem é "automação do Trello" */
  automacao?: boolean;
}

/** O que a linha do tempo lê da Produção: o estado de agora (para a Produção sem eventos) e o total de artes. */
export interface ProducaoDaLinha {
  etapa: Etapa;
  entradaEm: string | null;
  entregaEm: string | null;
  artes: readonly string[];
  artesQuantidade: number | null;
  arquivada: boolean;
}

const instante = (s: string | null | undefined) => {
  const t = s ? Date.parse(s) : NaN;
  return Number.isNaN(t) ? null : new Date(t);
};
/** O dia e a hora de São Paulo, seja qual for o fuso da máquina. */
const diaDe = (d: Date) => {
  const [, mes, dia] = diaEmSaoPaulo(d).split('-').map(Number);
  return `${dia}/${mes}`;
};
const horaDe = (d: Date) => horaCurta(horaEmSaoPaulo(d));

/** A etapa para onde a Produção foi, em português do dia a dia ("voltou" quando andou para trás no fluxo). */
function daEtapa(antes: string | null, depois: string | null): string | null {
  const ordem = ['entrada', 'produzindo', 'entregue'];
  const voltou = ordem.indexOf(String(antes)) > ordem.indexOf(String(depois));
  if (depois === 'entregue') return 'entregue';
  if (depois === 'produzindo') return voltou ? 'voltou para a produção' : 'em produção';
  if (depois === 'entrada') return 'voltou para a entrada';
  if (depois === 'arquivada') return 'arquivada';
  return null;
}

/** O campo mudado: "prioridade alta", "sem prioridade", "praça SP". */
/** #441: o título do filme no evento do card (o JSON { id, titulo }; o texto solto, de algum evento antigo, vale igual). */
function tituloDoFilme(depois: string | null): string {
  if (!depois) return '';
  try {
    const f = JSON.parse(depois) as { titulo?: unknown } | null;
    return typeof f?.titulo === 'string' ? f.titulo.trim() : '';
  } catch {
    return depois.trim();
  }
}

function doCampo(campo: EventoDaLinha['campo'], depois: string | null): string | null {
  const valor = String(depois ?? '').trim();
  if (campo === 'praca') return valor ? `praça ${valor}` : 'sem praça';
  // a prioridade é com ou sem (#247): a MÉDIA que chegou é "sem prioridade"
  if (campo === 'prioridade') return nivelDaPrioridade(valor) ? 'prioridade alta' : 'sem prioridade';
  if (campo === 'complexidade') return valor ?`${campo} ${valor.toLowerCase()}` : `sem ${campo}`;
  return null;
}

/** Uma frase: o texto e, quando tem, o instante que vai depois dele (a hora, e o dia se mudou). */
interface Pedaco {
  texto: string;
  quando: Date | null;
}

/** De qual lado o evento chegou, para o eco (#397, #399): feito no PROMeiro ou no Padeiro (os dois escrevem no
    Trello), ou lido do aviso do Trello (sem origem, ou a do Trello). */
function ladoDoEco(e: EventoDaLinha): 'daqui' | 'aviso' | null {
  if (e.origem === 'PROMeiro' || e.origem === 'Padeiro') return 'daqui';
  if (!e.origem || e.origem === 'Trello') return 'aviso';
  return null;
}

/** Os eventos em ordem de quando aconteceram, sem o eco (#390, #397, #399): o mesmo evento (o tipo, o campo, o antes e
    o depois) no mesmo minuto, feito pelo PROMeiro ou pelo Padeiro e chegando de novo pelo aviso do Trello (o "pegou"
    que volta segundos depois, ou que o Trello data de um instante antes), conta uma vez só, e fica o daqui. O autor do
    aviso não conta, como no servidor (ecoDoPROMeiro, #325): o Trello devolve com o dono do token ou com a automação.
    Cada eco junta com um evento só; as ações repetidas da própria pessoa (voltar, desfazer e voltar de novo) aparecem
    todas, e o PROMeiro e o Padeiro não são eco um do outro. */
function emOrdemSemRepetidos(eventos: readonly EventoDaLinha[]): EventoDaLinha[] {
  const ordem = [...eventos].filter((e) => instante(e.quando)).sort((a, b) => Date.parse(a.quando) - Date.parse(b.quando));
  const semPar = new Map<string, { daqui: EventoDaLinha[]; aviso: EventoDaLinha[] }>();
  const eco = new Set<EventoDaLinha>();
  for (const e of ordem) {
    const lado = ladoDoEco(e);
    if (!lado) continue;
    const chave = JSON.stringify([e.tipo, e.campo ?? null, e.antes, e.depois, Math.floor(Date.parse(e.quando) / 60_000)]);
    const pares = semPar.get(chave) ?? { daqui: [], aviso: [] };
    semPar.set(chave, pares);
    const par = pares[lado === 'daqui' ? 'aviso' : 'daqui'].shift();
    if (par) eco.add(lado === 'aviso' ? e : par);
    else pares[lado].push(e);
  }
  return ordem.filter((e) => !eco.has(e));
}

/**
 * As frases da linha do tempo, em ordem. Sem eventos, só o estado atual ("na produção desde 20/11" e, se saiu, a
 * entrega); sem nada, nenhuma. A Produção que já estava lá antes do primeiro evento (a da carga do Teable) começa por
 * "na produção desde". As marcações de arte seguidas viram uma frase só, com a conta até ali ("3 de 5 artes"; sem o
 * total, "3 artes marcadas"); as artes e o prazo de entrega não levam hora.
 */
export function frasesDaLinhaDoTempo(p: ProducaoDaLinha, eventos: readonly EventoDaLinha[]): string[] {
  const ordem = emOrdemSemRepetidos(eventos);
  const pedacos: Pedaco[] = [];
  const entrada = instante(p.entradaEm);
  if (entrada && ordem[0]?.tipo !== 'criada') pedacos.push({ texto: `na produção desde ${diaDe(entrada)}`, quando: null });
  if (!ordem.length) {
    const entrega = instante(p.entregaEm);
    if (entrega) pedacos.push({ texto: 'entregue', quando: entrega });
  }
  const total = p.artesQuantidade ?? (p.artes.length || null);
  const marcadas = new Set<string>();
  let emGrupo = false;
  for (const e of ordem) {
    const quando = instante(e.quando);
    const arte = e.tipo === 'arte-marcada' || e.tipo === 'arte-desmarcada';
    if (arte) {
      const nome = String(e.depois ?? e.antes ?? '').trim().toLowerCase();
      if (e.tipo === 'arte-marcada') marcadas.add(nome);
      else marcadas.delete(nome);
      const n = marcadas.size;
      const texto = total ? contaDasArtes(n, total, null, { palavra: true }).texto : `${n} ${n === 1 ? 'arte marcada' : 'artes marcadas'}`;
      if (emGrupo) pedacos[pedacos.length - 1].texto = texto;
      else pedacos.push({ texto, quando: null });
      emGrupo = true;
      continue;
    }
    emGrupo = false;
    // o designer é o do evento (quem fez a ação pode ser outra pessoa, que pôs o designer no card)
    const quem = String((e.tipo === 'designer-saiu' ? e.antes : e.depois) ?? '').trim();
    if (e.tipo === 'criada') pedacos.push({ texto: 'entrou', quando });
    else if (e.tipo === 'designer-entrou' || e.tipo === 'designer-saiu') pedacos.push({ texto: `${quem || 'alguém'} ${e.tipo === 'designer-entrou' ? 'pegou' : 'saiu'}`, quando });
    else if (e.tipo === 'desarquivada') pedacos.push({ texto: 'desarquivada', quando });
    else if (e.tipo === 'abriu-o-projeto') pedacos.push({ texto: `${quem || 'alguém'} abriu o projeto`, quando });
    else if (e.tipo === 'etapa' || e.tipo === 'arquivada') {
      const texto = daEtapa(e.antes, e.depois);
      if (texto) pedacos.push({ texto, quando });
    } else if (e.tipo === 'campo' && e.campo === 'prazo') {
      // o prazo da Produção (#222), com a hora; o de antes era só o dia
      const prazo = e.depois && e.depois.includes('T') ? instante(e.depois) : null;
      pedacos.push({ texto: prazo ? `prazo ${diaDe(prazo)} ${horaDe(prazo)}` : e.depois ? `prazo ${diaCurto(e.depois)}` : 'tirou o prazo', quando });
    } else if (e.tipo === 'campo' && e.campo === 'entrega') {
      const prazo = instante(e.depois);
      pedacos.push({ texto: prazo ? `prazo ${diaDe(prazo)} ${horaDe(prazo)}` : 'sem prazo', quando: null });
    } else if (e.tipo === 'campo') {
      const texto = doCampo(e.campo, e.depois);
      if (texto) pedacos.push({ texto, quando });
    }
  }
  let ultimoDia = '';
  return pedacos.map(({ texto, quando }) => {
    if (!quando) return texto;
    const dia = diaDe(quando);
    const comDia = dia !== ultimoDia;
    ultimoDia = dia;
    return `${texto} ${comDia ? `${dia} ` : ''}${horaDe(quando)}`;
  });
}

/** Uma linha da linha do tempo do card aberto (#160): o instante, a frase e se foi feita no PROMeiro. */
export interface ItemDaLinhaDoTempo {
  quando: string;
  /** a frase inteira, com quem fez na frente (a busca e a chave da lista) */
  texto: string;
  /** quem fez (#403: a bolinha e o nome à esquerda), null quando o evento não diz */
  quem: string | null;
  /** a ação, sem o nome de quem fez (à direita) */
  acao: string;
  /** feita no PROMeiro (a tela de produções): foi ao Trello */
  doPROMeiro: boolean;
  /** a ação de uma automação do Trello (#399), para a tela mostrar diferente */
  automacao?: boolean;
  /** a etapa em que o evento aconteceu (#403: o agrupar por etapa), tirada das mudanças de etapa */
  etapa?: EtapaDaLinha;
  /** o evento é a mudança para a etapa (a tela põe a `BolinhaDeEstado` dela na ação) */
  abreEtapa?: boolean;
  /** quem fez veio só pelo nome, sem o id (a bolinha com as iniciais na cor neutra) */
  quemSemId?: boolean;
  /** #487: a arte mexida no card que o roteiro mudou: o nome no roteiro e o do card (a tela põe o "usar a do roteiro") */
  doRoteiro?: { roteiro: string; card: string };
}

/** As etapas da linha do tempo (#403): as do fluxo e, na revisão, a de antes do card. O arquivar não abre etapa. #427:
    antes de tudo, a escrita e a aprovação do Roteiro escrito no PROMeiro. */
export const ETAPAS_DA_LINHA = ['entregue', 'produzindo', 'entrada', 'revisao', 'escrita'] as const;
export type EtapaDaLinha = (typeof ETAPAS_DA_LINHA)[number];
const doFluxo = (v: string | null | undefined): Exclude<EtapaDaLinha, 'revisao' | 'escrita'> | null => (v === 'entrada' || v === 'produzindo' || v === 'entregue' ? v : null);
/** A etapa que o evento abre: a mudança de etapa (ou o desarquivar) para uma do fluxo; null para o resto. */
const etapaQueAbre = (e: EventoDaLinha) => (e.tipo === 'etapa' || e.tipo === 'arquivada' || e.tipo === 'desarquivada' ? doFluxo(e.depois) : null);
/** #427: o evento da escrita ou da aprovação que vem do Roteiro escrito (a versão, o mandou, o reprovou, o reenviou). */
const doEscrito = (e: EventoDaLinha) => e.tipo === 'escrita' || (e.tipo === 'aprovacao' && (e.campo === 'mandou' || e.campo === 'reenviou' || e.campo === 'reprovou'));

/** O estado da edição da claquete (#233), como a linha do tempo conta. */
const ACAO_DA_EDICAO: Record<string, string> = { editada: 'marcou como editada', editando: 'começou a editar', entrada: 'voltou a edição para a Pauta' };
const NIVEL_DO_FOGO: Record<string, string> = { '1': 'baixa', '2': 'média', '3': 'alta' };
const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
/** "sex 4/12", do dia AAAA-MM-DD. */
const diaCurto = (dia: string) => {
  const d = new Date(`${dia}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? dia : `${DIAS_CURTOS[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
};

/** "seg 30/11 15h" (#222: o prazo com a hora de São Paulo); o prazo de antes, só o dia, "sex 4/12". */
const prazoCurto = (prazo: string) => {
  if (!prazo.includes('T')) return diaCurto(prazo);
  const t = Date.parse(prazo);
  if (Number.isNaN(t)) return prazo;
  const { dia, hora } = diaEHoraDoPrazo(prazo);
  return `${diaCurto(dia)} ${horaCurta(hora)}`;
};

/** De onde veio a mudança de arte (#338), como a linha do tempo diz. */
const DE_ONDE: Record<string, string> = { roteiro: 'no roteiro', lista: 'na lista', trello: 'no Trello' };
/** O que quem fez com a arte, pelo tipo da mudança (#341): a alteração, o acerto do texto ou só a mudança. */
const MUDOU: Record<string, string> = { alteracao: 'alterou a arte', acerto: 'acertou o texto da arte' };

/**
 * A mudança de arte (#338) com quem, de onde e o antes e o depois: "Ana Souza mudou a arte no roteiro: AO VIVO HOJE
 * XYZ → AO VIVO HOJE". O evento de antes, que vinha do texto sem nome ("O texto do roteiro"), diz só de onde.
 */
function deOndeDoEvento(e: EventoDaLinha): { quem: string; onde: string } | null {
  const quem = String(e.quem ?? '').trim();
  if (quem === 'O texto do roteiro') return { quem: '', onde: DE_ONDE.roteiro };
  const onde = e.deOnde ? DE_ONDE[e.deOnde] : undefined;
  if (!onde) return null;
  // o Trello não diz quem: "Trello mudou no Trello" fica só "mudou no Trello"
  return { quem: e.deOnde === 'trello' && quem === 'Trello' ? '' : quem, onde };
}

/** Quem fez (quando se sabe) e a ação, sem o nome (#403): a frase é os dois juntos. */
export interface QuemEAcao {
  quem: string | null;
  acao: string;
  /** #487: a mexida no card que o roteiro mudou (o "usar a do roteiro") */
  doRoteiro?: { roteiro: string; card: string };
}
/** A ação sem quem fez (o que não diz quem fez, ou não se mostra: null). */
const semQuem = (acao: string | null): QuemEAcao | null => (acao ? { quem: null, acao } : null);

/** A ação de um evento, com quem fez à parte quando se sabe (#403); null para o que não se mostra. */
function acaoDoEvento(e: EventoDaLinha, itens: string): QuemEAcao | null {
  const mudanca = e.tipo.startsWith('arte-') ? deOndeDoEvento(e) : null;
  if (mudanca) {
    const por = (verbo: string): QuemEAcao => ({ quem: mudanca.quem || null, acao: verbo });
    // #347: o desfazer da arte apontada no card ("qual arte é esta?") devolve o nome de antes
    if (e.tipo === 'arte-renomeada' && e.desfez) return por(`devolveu o nome da arte ${mudanca.onde}: ${e.antes ?? ''} → ${e.depois ?? ''}`);
    // #340: a resposta ao "qual arte é esta?" do card
    if (e.tipo === 'arte-renomeada' && e.campo === 'apontou') return por(`apontou a arte: ${e.antes ?? ''} → ${e.depois ?? ''}`);
    // #487 (ADR 0014): a marca "mudou" saiu; o "viu no roteiro a arte que mudou" (#340) já guardado não aparece
    if (e.tipo === 'arte-vista') return null;
    if (e.tipo === 'arte-renomeada') return por(`${MUDOU[e.tipoDaMudanca ?? ''] ?? 'mudou a arte'} ${mudanca.onde}: ${e.antes ?? ''} → ${e.depois ?? ''}`);
    if (e.tipo === 'arte-incluida') return por(`incluiu ${itens} ${mudanca.onde}`);
    /* #487 (ADR 0014): o roteiro mudou a arte mexida no card: o card fica com o nome dele, e a linha do tempo avisa, com o
       "usar a do roteiro" (quem fez é o roteiro, não a pessoa que mandou) */
    if (e.tipo === 'arte-mantida') return { quem: null, acao: `o roteiro mudou esta arte para ${e.antes ?? ''}; no card, ${e.depois ?? ''}`, doRoteiro: { roteiro: e.antes ?? '', card: e.depois ?? '' } };
    // #487: a feita que saiu do roteiro fica no card (sem selo na lista); a linha do tempo diz em que versão
    if (e.tipo === 'arte-saiu') return semQuem(`${itens} saiu do roteiro${e.depois ? ` na ${e.depois}` : ''}`);
  }
  const quem = String(e.quem ?? '').trim();
  const por = (verbo: string): QuemEAcao => ({ quem: quem || null, acao: verbo });
  // #403: sempre que se sabe quem fez, a pessoa aparece (a etapa, a prioridade, a praça, a complexidade, o prazo do card)
  const comQuem = (acao: string | null): QuemEAcao | null => (acao ? { quem: quem || null, acao } : null);
  switch (e.tipo) {
    case 'criada':
      return comQuem('entrou na Entrada');
    case 'designer-entrou':
      return quem && nomeIgual(quem, e.depois) ? por('pegou') : quem ? por(`atribuiu ${e.depois ?? 'alguém'}`) : semQuem(`${e.depois ?? 'alguém'} entrou`);
    case 'designer-saiu':
      return quem && nomeIgual(quem, e.antes) ? por('saiu') : quem ? por(`tirou ${e.antes ?? 'alguém'}`) : semQuem(`${e.antes ?? 'alguém'} saiu`);
    case 'designer-da-arte': {
      // #541: a pessoa posta numa arte (ou tirada dela); quem se pôs a si mesmo "pegou" a arte
      const pessoa = e.depois ?? e.antes ?? 'alguém';
      const arte = e.campo ?? '';
      if (quem && nomeIgual(quem, pessoa)) return por(e.depois ? `pegou a arte ${arte}` : `saiu da arte ${arte}`);
      return quem ? por(e.depois ? `pôs ${pessoa} na arte ${arte}` : `tirou ${pessoa} da arte ${arte}`) : semQuem(e.depois ? `${pessoa} entrou na arte ${arte}` : `${pessoa} saiu da arte ${arte}`);
    }
    case 'etapa':
      return e.depois === 'entregue' ? por('entregou') : comQuem(daEtapa(e.antes, e.depois));
    case 'arquivada':
      return comQuem('arquivada');
    case 'desarquivada':
      return comQuem('desarquivada');
    case 'fora-do-trello':
      // #297, #322: o card apagado direto no Trello (a Produção fica, com a marca); #324: o movido para outro quadro
      return por(e.depois === 'movido' ? 'moveu o card para outro quadro' : 'apagou o card no Trello');
    case 'abriu-o-projeto':
      return e.depois || quem ? { quem: e.depois || quem, acao: 'abriu o projeto' } : semQuem('alguém abriu o projeto');
    case 'arte-marcada':
      return por(`marcou ${itens}`);
    case 'arte-desmarcada':
      return por(`desmarcou ${itens}`);
    case 'arte-apagada':
      return por(`apagou ${itens}`);
    case 'arte-renomeada':
      // #255: o nome mudado no checklist do card (ou no texto do roteiro)
      return por(`renomeou ${e.antes ?? ''} para ${e.depois ?? ''}`);
    case 'arte-incluida':
      return por(e.desfez ? `devolveu ${itens} ao checklist` : `incluiu ${itens}`);
    case 'campanha-ligada':
      return por(`ligou à campanha ${e.depois ?? ''}`.trim());
    case 'campanha-tirada':
      return por(`tirou da campanha ${e.antes ?? ''}`.trim());
    case 'etiqueta':
      // as etiquetas da arte (#237): a automática é do sistema; as outras, de quem pôs ou tirou
      if (e.depois === 'automatica' || e.antes === 'automatica') return semQuem(`a etiqueta ${e.campo ?? ''} ${e.depois ? 'entrou' : 'saiu'} (automática)`);
      return por(`${e.depois ? 'pôs' : 'tirou'} a etiqueta ${e.campo ?? ''}`.trim());
    case 'anexo-incluido':
      // os anexos do card (#235): o nome do arquivo
      return por(e.desfez ? `devolveu o anexo ${e.depois ?? e.campo ?? ''}` : `anexou ${e.depois ?? e.campo ?? ''}`.trim());
    case 'anexo-tirado':
      return por(`tirou o anexo ${e.antes ?? e.campo ?? ''}`.trim());
    case 'etiqueta-da-edicao': {
      const dia = e.depois ?? e.antes;
      return por(`${e.depois ? 'pôs' : 'tirou'} a etiqueta da edição ${e.campo ?? ''}${dia ? ` (a da Pauta de ${diaCurto(dia)})` : ''}`);
    }
    case 'pedido': {
      // o Pedido avulso (#211): o card que nasceu dele, as artes juntadas e o desfazer
      const qual = e.depois === 'alteracao' || e.antes === 'alteracao' ? 'alteração' : 'arte nova';
      if (e.campo === 'criado') return por(`criou o card pelo pedido avulso (${qual})`);
      if (e.campo === 'juntado') return por(`juntou um pedido avulso (${qual})`);
      if (e.campo === 'desfeito') return por('desfez o pedido avulso');
      return null;
    }
    case 'cards-juntados':
      // juntar cards (#495): o card de destino recebeu as artes do outro; o que saiu foi juntado a ele; e o desfazer
      if (e.campo === 'desfeita') return por(`desfez a junção com ${e.depois ?? 'o outro card'}`);
      return por(e.campo === 'saiu' ? `juntou este card a ${e.depois ?? 'outro card'}` : `juntou o card ${e.depois ?? ''} a este`);
    case 'aprovacao':
      // a aprovação do roteiro escrito no PROMeiro (#426): a que fez a Produção nascer, o texto mudado depois (volta para
      // aprovação, e o card fica onde está) e a versão nova aprovada
      if (e.campo === 'aprovou') return por('aprovou o roteiro');
      // #427: os passos de antes (e de depois) do card, lidos do roteiro escrito
      if (e.campo === 'mandou') return por('mandou para aprovação');
      if (e.campo === 'reenviou') return por('reenviou para aprovação');
      if (e.campo === 'reprovou') {
        const n = Number(e.antes) || 0;
        return por(`reprovou o roteiro${n ? `, com ${n} ${n === 1 ? 'comentário' : 'comentários'}` : ''}${e.depois ? `: ${e.depois}` : ''}`);
      }
      if (e.campo === 'mudou') return por('mudou o texto aprovado: voltou para aprovação');
      if (e.campo === 'reaprovou') return por(`aprovou a versão nova${e.depois ? ` (${e.depois})` : ''}`);
      return null;
    case 'escrita':
      // #427: a versão guardada do roteiro escrito no PROMeiro, pelo motivo ("começou o texto", "corrigiu o texto")
      return por(acaoDoMotivo(String(e.campo ?? ''), false, true));
    case 'editada':
      // o estado da edição da claquete, mudado no card aberto (#233), com o dia da posição na Pauta
      return por(`${ACAO_DA_EDICAO[String(e.depois)] ?? 'mudou a edição'}${e.campo ? ` (a da Pauta de ${diaCurto(e.campo)})` : ''}`);
    case 'versao-do-roteiro':
      /* #508: a letra e a versão do roteiro que mudaram (o antes e o depois, "V1" no começo): a versão nova que ficou com
         o card ou a resposta "já foi liberada para exibição?" corrigida */
      if (e.campo === 'corrigida') return por(`corrigiu a versão do roteiro: ${marcaNaTela(e.antes)} → ${marcaNaTela(e.depois)}`);
      return por(`passou o roteiro para ${marcaNaTela(e.depois) === PRIMEIRA ? PRIMEIRA : `a ${marcaNaTela(e.depois)}`}`);
    case 'versao-montada':
      // a versão da claquete montada na Pauta (#407), uma por letra; o desfazer conta o que voltou
      if (e.desfez) return por(e.depois ? `devolveu a versão ${e.campo ?? ''} como montada` : `desfez a versão ${e.campo ?? ''} montada`);
      return por(e.depois ? `montou a versão ${e.campo ?? ''}` : `desmarcou a versão ${e.campo ?? ''} montada`);
    case 'fogo':
      return por(`mudou o fogo de ${e.campo ?? 'uma arte'} para ${NIVEL_DO_FOGO[String(e.depois)] ?? e.depois}`);
    case 'ia': {
      // #548, #564: o uso de IA da arte, na escala de 0 a 4 do controle
      const n = nivelDeUsoDeIa(e.depois);
      return por(n ? `mudou o uso de IA de ${e.campo ?? 'uma arte'} para ${textoDoUsoDeIa(n)}` : `tirou o uso de IA de ${e.campo ?? 'uma arte'}`);
    }
    case 'campo':
      if (e.campo === 'prazo') return por(e.depois ? `${e.antes ? 'mudou o prazo para' : 'definiu o prazo:'} ${prazoCurto(e.depois)}` : 'tirou o prazo');
      if (e.campo === 'atracao') return por(e.depois ? `ligou a atração ${e.depois}` : 'desligou a atração');
      // #441: o filme da sessão escolhido no card (o depois é o JSON { id, titulo })
      if (e.campo === 'filme') {
        const titulo = tituloDoFilme(e.depois);
        return por(titulo ? `escolheu o filme ${titulo}` : 'tirou o filme');
      }
      // #322: o nome do card mudado no Trello é a claquete
      if (e.campo === 'claquete') return e.depois ? por(`renomeou o card para ${e.depois}`) : null;
      // #608: o roteiro que veio do outro card ao juntar (o depois é o id dele)
      if (e.campo === 'roteiro') return por(e.depois ? 'trocou o roteiro do card' : 'tirou o roteiro do card');
      // os caminhos ajustados à mão, só neste card (#249)
      if (e.campo === 'caminhos') return por(fraseDoAjuste(e.antes, e.depois));
      // a Descrição do card (#253): só que mudou, sem o texto
      if (e.campo === 'descricao') return por(e.depois ? 'editou a descrição' : 'apagou a descrição');
      if (e.campo === 'entrega') {
        const prazo = instante(e.depois);
        return comQuem(prazo ? `prazo do card ${diaDe(prazo)} ${horaDe(prazo)}` : 'sem prazo no card');
      }
      return comQuem(doCampo(e.campo, e.depois));
  }
  return null;
}
/** A frase inteira: quem fez na frente da ação. */
export const fraseDe = ({ quem, acao }: QuemEAcao) => (quem ? `${quem} ${acao}` : acao);
const nomeIgual = (a: string, b: string | null) => a.trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

/**
 * A linha do tempo da revisão (#240, #343, #345; #371: aparece sempre): os eventos do card (com a Produção), as versões
 * do texto e o "chegou" do roteiro, com e sem a Produção, o mais recente primeiro (o empate fica na ordem dada).
 * @param eventos os da Produção do roteiro; null sem ela
 * @param chegou quando o roteiro chegou (ISO); vazio, sem o "chegou"
 * @param doTexto as versões guardadas do texto, já em itens (com o "ver" e o "restaurar")
 */
export function linhaDoTempoDaRevisao<T extends ItemDaLinhaDoTempo = ItemDaLinhaDoTempo>({ eventos, chegou, doTexto = [], etapaAtual, designers = [], entradaEm = null }: { eventos: readonly EventoDaLinha[] | null; chegou: string; doTexto?: readonly T[]; /** a etapa de agora da Produção (sem mudança de etapa, a dos eventos) */ etapaAtual?: string | null; /** #408: os designers de agora e a entrada da Produção (o designer sem evento, `designersSemEvento`) */ designers?: readonly string[]; entradaEm?: string | null }): (T | ItemDaLinhaDoTempo)[] {
  const doCard = eventos ? linhaDoTempoDoCard([...designersSemEvento(eventos, designers, entradaEm), ...eventos], etapaAtual) : [];
  const deCard = new Set<ItemDaLinhaDoTempo>(doCard);
  const juntos = juntarNoTempo<T | ItemDaLinhaDoTempo>(doCard, doTexto, chegou ? [{ quando: chegou, texto: 'chegou', quem: null, acao: 'chegou', doPROMeiro: true }] : []);
  // #403: o que é da revisão (o "chegou" e as versões do texto) fica na etapa do card naquela hora; antes dele, "Na revisão"
  // #427: a escrita e a aprovação são do roteiro escrito; o que é da revisão nunca entra no grupo delas
  let etapa: EtapaDaLinha = 'revisao';
  const comEtapa = new Map<T | ItemDaLinhaDoTempo, EtapaDaLinha>();
  for (const i of [...juntos].reverse()) {
    if (deCard.has(i) && i.etapa !== 'escrita') etapa = i.etapa ?? etapa;
    comEtapa.set(i, deCard.has(i) ? (i.etapa ?? etapa) : etapa);
  }
  return juntos.map((i) => (deCard.has(i) ? i : { ...i, etapa: comEtapa.get(i) }));
}

/**
 * A linha do tempo do card aberto da tela de produções (#160): um evento por linha, do mais novo para o mais velho,
 * com quem fez na frente ("Ana Souza ligou a atração X"). Os itens de uma arte mudados de uma vez (o mesmo tipo, a
 * mesma pessoa, o mesmo instante) viram uma linha só; o eco do PROMeiro ou do Padeiro no aviso do Trello, uma só
 * (#390, #397, #399).
 */
export function linhaDoTempoDoCard(eventos: readonly EventoDaLinha[], etapaAtual?: string | null): ItemDaLinhaDoTempo[] {
  const ordem = emOrdemSemRepetidos(eventos);
  const grupos: EventoDaLinha[][] = [];
  const arte = (e: EventoDaLinha) => e.tipo.startsWith('arte-');
  for (const e of ordem) {
    const u = grupos[grupos.length - 1]?.[0];
    if (u && arte(e) && u.tipo === e.tipo && u.quem === e.quem && u.quando === e.quando) grupos[grupos.length - 1].push(e);
    else grupos.push([e]);
  }
  // #403: a etapa de cada evento. Antes da primeira mudança de etapa, a de onde ela saiu; sem nenhuma, a de agora
  const primeira = ordem.find(etapaQueAbre);
  const doCard: EtapaDaLinha = (primeira ? doFluxo(primeira.antes) : doFluxo(etapaAtual)) ?? 'entrada';
  // #427: com a escrita do roteiro antes do card, o que vem antes do "criada" é da "Escrita e aprovação", e a aprovação
  // que fez o card nascer fecha esse grupo
  const nasceu = ordem.findIndex((e) => e.tipo === 'criada');
  const comEscrita = nasceu > 0 && ordem.slice(0, nasceu).some(doEscrito);
  let etapa: EtapaDaLinha = comEscrita ? 'escrita' : doCard;
  return grupos
    .flatMap((g) => {
      if (comEscrita && g[0].tipo === 'criada') etapa = doFluxo(g[0].depois) ?? doCard;
      etapa = etapaQueAbre(g[0]) ?? etapa;
      // as alterações (#234) sem o prefixo do checklist: "incluiu a alteração X"
      // #487: na que saiu do roteiro, o `depois` é a versão; a arte é o `antes`
      const qa = acaoDoEvento(g[0], itensDaLinhaDoTempo(g.map((e) => (e.tipo === 'arte-saiu' ? e.antes : e.depois ?? e.antes) ?? '')));
      const daqui: EtapaDaLinha = comEscrita && g[0].tipo === 'aprovacao' && g[0].campo === 'aprovou' ? 'escrita' : etapa;
      return qa ? [{ quando: g[0].quando, texto: fraseDe(qa), quem: qa.quem, acao: qa.acao, doPROMeiro: g[0].origem === 'PROMeiro', ...(g[0].automacao ? { automacao: true } : {}), etapa: daqui, ...(etapaQueAbre(g[0]) ? { abreEtapa: true } : {}), ...(qa.quem && g[0].quemSemId ? { quemSemId: true } : {}), ...(qa.doRoteiro ? { doRoteiro: qa.doRoteiro } : {}) }] : [];
    })
    .reverse();
}

/**
 * A linha do tempo do card aberto (#408): a do card (`linhaDoTempoDoCard`) e, para o designer de agora que nenhum
 * evento pôs no card, o "Fulano entrou" (sem quem fez) quando a Produção entrou. É a que nasceu da carga do Teable já
 * com o designer: a releitura só grava o que muda depois, e o designer do card não aparecia em nenhum momento.
 */
export function linhaDoTempoDaProducaoAberta(aberta: { eventos: readonly EventoDaLinha[]; producao?: { entradaEm?: string | null } | null }, card?: { etapa?: string | null; designers?: readonly string[] } | null): ItemDaLinhaDoTempo[] {
  return linhaDoTempoDoCard([...designersSemEvento(aberta.eventos, card?.designers ?? [], aberta.producao?.entradaEm ?? null), ...aberta.eventos], card?.etapa);
}

/** Os "designer-entrou" que faltam: o designer de agora sem nenhum evento que o pôs, na entrada da Produção (sem ela, no
    primeiro evento; sem nada, nenhum). */
export function designersSemEvento(eventos: readonly EventoDaLinha[], designers: readonly string[], entradaEm: string | null): EventoDaLinha[] {
  const datas = eventos.map((e) => e.quando).filter((q) => instante(q));
  const quando = (instante(entradaEm) && entradaEm) || datas.sort()[0];
  if (!quando) return [];
  const postos = eventos.filter((e) => e.tipo === 'designer-entrou');
  return designers.filter((d) => d.trim() && !postos.some((e) => nomeIgual(d, e.depois))).map((d) => ({ tipo: 'designer-entrou', antes: null, depois: d.trim(), quem: null, quando }));
}
