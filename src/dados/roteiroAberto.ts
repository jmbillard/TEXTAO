import type * as Y from 'yjs';
import type { ConteudoVersao } from './armazenamento';
import { metaVazia, type Meta, type Roteiro } from '../modelo/tipos';

/* O Roteiro aberto (#482, a spec #478): o Roteiro que alguém tem aberto numa tela, com a sala ao vivo e a gravação
   juntas, sem React. As telas (a escrita e a revisão, #483) só o abrem e pedem: mudar a meta, avisar que o texto
   mudou, registrar um marco, restaurar uma versão e desfazer a volta. O núcleo cuida do resto:

   - quem mexeu: só quem mudou alguma coisa assina o roteiro (a meta mudada pelo app sozinho não assina); a gravação de
     quem ainda não mexeu vai ao servidor como automática: abrir não é revisar (#638);
   - o salvar parado: a gravação sai um instante depois da última mudança, e o que muda enquanto ela vai e volta grava na
     próxima; o roteiro só fica salvo quando nada mudou desde a gravação que voltou;
   - o salvar ao sair: com algo por gravar, grava de uma vez (o `pagehide` e a tela que sai);
   - o marco do histórico (exportou, restaurou, desfez a volta): vai com a gravação seguinte, e o marco que ainda não foi
     gravado grava antes de um novo tomar o lugar dele (8fff656: o "restaurou" desfeito logo depois sumia);
   - restaurar e desfazer: o texto e a meta de uma versão entram como um marco, e o desfazer devolve os de antes;
   - a sala ao vivo: a meta mudada aqui vai à sala, para os colegas; a que chega dela não é mexer. Na sala que grava
     (a do Roteiro escrito, #191), o texto e a meta se gravam por ela, e a gravação daqui leva só o resto (quem vê).
     Antes de a sala liberar a folha, nada se grava (a folha ainda vazia não vai por cima do texto).

   Sem sala (o modo navegador, quem só lê o roteiro sem sala e o tour), é o mesmo núcleo, liberado desde o começo.
   A gravação fica atrás de um adaptador (o `armazenamento`, ou o em memória daqui) e o texto também (o editor, ou o em
   memória daqui). */

/** A parte da sala ao vivo que o núcleo usa: o documento compartilhado e o mapa "meta" dele. */
export interface SalaDoRoteiro {
  doc: Y.Doc;
  meta: Y.Map<unknown>;
}

/** A costura com quem guarda o roteiro: gravar (com o marco do histórico) e ler uma versão guardada. `automatico`: ninguém
    mexeu ainda (o app gravou sozinho, como o "o que pede revisão" recalculado ao abrir): o servidor não conta como revisão. */
export interface GravacaoDoRoteiro {
  salvar(roteiro: Roteiro, marco?: string, automatico?: boolean): Promise<unknown>;
  lerVersao(id: string, n: number): Promise<Pick<ConteudoVersao, 'doc' | 'meta'>>;
}

/** A costura com o texto (o editor): o texto de agora e a troca dele por outro (uma edição, que entra no desfazer). */
export interface TextoDoRoteiro {
  ler(): Roteiro['doc'];
  trocar(doc: Roteiro['doc']): void;
  /** o texto de um colega já chegou e espera fora do documento (a composição de um acento, veja `SelecaoNaSala`) */
  esperando?(): boolean;
  /** põe no documento o que espera */
  soltar?(): void;
}

/** Como está a gravação daqui: tudo gravado, gravando (ou esperando para gravar) ou a última gravação falhou. */
export type Salvamento = 'salvo' | 'salvando' | 'erro';

/** A volta a uma versão que ainda pode ser desfeita (a caixinha do desfazer), com a vez dela (o instante). */
export interface VoltaDaVersao {
  n: number;
  vez: number;
}

export interface EstadoDoRoteiroAberto {
  meta: Meta;
  salvamento: Salvamento;
  volta: VoltaDaVersao | null;
}

export interface OpcoesDoRoteiroAberto {
  inicial: Roteiro;
  /** a sala ao vivo; null sem ela */
  sala: SalaDoRoteiro | null;
  /** a sala grava o texto e a meta (a do Roteiro escrito); a gravação daqui leva só o resto */
  salaGrava?: boolean;
  gravacao: GravacaoDoRoteiro;
  /** quem abriu escreve no roteiro: sem isso, nada se grava */
  escreve: boolean;
  /** quanto esperar parado antes de gravar, em ms */
  espera: number;
  /** o roteiro como a tela o grava: a base (o inicial com a meta e o texto de agora) mais o que é da tela; `mexeu`:
      alguém mexeu (a assinatura) */
  montar?: (base: Roteiro, mexeu: boolean) => Roteiro;
  /** a gravação falhou */
  aoFalhar?: (e: Error) => void;
  /** o texto daqui não é mais o do roteiro: a tela lê de novo */
  aoTrocar?: () => void;
}

export interface RoteiroAberto {
  ler(): EstadoDoRoteiroAberto;
  /** a mudança do estado; devolve o "parar de ouvir" */
  ouvir(f: () => void): () => void;
  /** o roteiro como está agora, com tudo o que já chegou dos colegas: o que se grava, se envia ou se exporta */
  roteiro(): Roteiro;
  /** o roteiro como está na tela: para o que se desenha, sem mexer no documento */
  naTela(): Roteiro;
  /** alguém mexeu desde que abriu */
  mexeu(): boolean;
  /** muda a meta aqui (e na sala); `silencioso`: o app atualizando sozinho, que grava mas não assina */
  mudarMeta(parte: Partial<Meta>, opcoes?: { silencioso?: boolean }): void;
  /** a meta que chega (da sala, do servidor): não é mexer e não grava */
  receberMeta(parte: Partial<Meta>): void;
  /** o texto mudou aqui, por quem digitou (o que chega dos colegas não passa por aqui) */
  textoMudou(): void;
  /** mudou o que não é texto nem meta (quem vê o roteiro): grava sempre por aqui */
  mudou(): void;
  /** um marco do histórico (exportou), com a gravação seguinte */
  marcar(motivo: string): void;
  /** volta o texto e a meta a uma versão guardada, como um marco; false se a versão não veio */
  restaurar(n: number): Promise<boolean>;
  /** desfaz a última volta a uma versão: o texto e a meta de antes, como um marco */
  desfazerAVolta(): void;
  /** a caixinha do desfazer fechou: a volta não se desfaz mais */
  esquecerAVolta(): void;
  /** a sala liberou a folha (o texto chegou): a gravação pode sair */
  liberar(): void;
  /** liga o texto (o editor) ao núcleo; null desliga */
  ligarTexto(texto: TextoDoRoteiro | null): void;
  /** a tela sai (o `pagehide` ou a tela que desmonta): o que falta gravar grava de uma vez */
  sair(): void;
  /** uma versão nova tomou o lugar do texto, ou o roteiro foi apagado: nada mais se grava daqui, e a tela lê de novo */
  largar(): void;
  /** o Ctrl+S (P31 do teste de uso, 19/12/2026): o que espera para gravar grava já, sem esperar a pausa */
  gravarJa(): void;
}

/** Quanto se espera para entregar de novo o que o servidor não recebeu. */
const ENTREGAR_DE_NOVO_MS = 5000;

export function abrirRoteiro({ inicial, sala, salaGrava = false, gravacao, escreve, espera, montar = (b) => b, aoFalhar, aoTrocar }: OpcoesDoRoteiroAberto): RoteiroAberto {
  let estado: EstadoDoRoteiroAberto = { meta: { ...metaVazia(), ...inicial.meta }, salvamento: 'salvo', volta: null };
  const ouvintes = new Set<() => void>();
  let texto: TextoDoRoteiro | null = null;
  // sem sala, não há o que esperar: o texto é o do roteiro
  let liberado = !sala;
  let largado = false;
  // o que sobrou ao largar ainda não chegou ao servidor
  let entregando = false;
  let saiu = false;
  let mexeu = false;
  // quantas mudanças houve: a gravação que volta só deixa salvo se nada mudou enquanto ela ia e voltava
  let mudancas = 0;
  let marco: string | undefined;
  let prazo: ReturnType<typeof setTimeout> | undefined;
  let antesDaVolta: { doc: Roteiro['doc']; meta: Meta } | null = null;

  const mudar = (parte: Partial<EstadoDoRoteiroAberto>) => {
    estado = { ...estado, ...parte };
    ouvintes.forEach((f) => f());
  };
  const naTela = (): Roteiro => montar({ ...inicial, meta: estado.meta, doc: texto ? texto.ler() : inicial.doc, atualizadoEm: new Date().toISOString() }, mexeu);
  const roteiro = () => {
    texto?.soltar?.();
    return naTela();
  };
  const podeGravar = () => escreve && liberado && !largado;

  const gravarAgora = () => {
    prazo = undefined;
    const m = marco;
    marco = undefined;
    const vez = mudancas;
    gravacao.salvar(roteiro(), m, !mexeu).then(
      () => mudancas === vez && mudar({ salvamento: 'salvo' }),
      (e: Error & { status?: number }) => {
        if (e.status === 409 || e.status === 410) return largar();
        mudar({ salvamento: 'erro' });
        aoFalhar?.(e);
      },
    );
  };
  const largar = () => {
    if (largado) return;
    clearTimeout(prazo);
    const falta = podeGravar() && mexeu && estado.salvamento !== 'salvo';
    largado = true;
    if (falta) entregar();
    else aoTrocar?.();
  };
  /** o que falta gravar vai assim mesmo: o servidor recusa e o guarda no histórico. Até ele receber, a tela não lê de
      novo: o texto só existe nela */
  const entregar = () => {
    prazo = undefined;
    entregando = true;
    const entregue = () => {
      entregando = false;
      aoTrocar?.();
    };
    gravacao.salvar(roteiro(), marco).then(entregue, (e: Error & { status?: number }) => {
      if (e.status === 409 || e.status === 410) return entregue();
      if (estado.salvamento !== 'erro') aoFalhar?.(e);
      mudar({ salvamento: 'erro' });
      if (!saiu) prazo = setTimeout(entregar, ENTREGAR_DE_NOVO_MS);
    });
  };
  const agendar = () => {
    clearTimeout(prazo);
    // o que espera entra logo: a gravação que pode esperar não corta a composição
    prazo = podeGravar() ? setTimeout(() => (texto?.esperando?.() ? agendar() : gravarAgora()), espera) : undefined;
  };
  /** uma mudança que se grava por aqui; `assina`: conta como alguém ter mexido. Quem não escreve não deixa nada por
      gravar (a marca continua salva): o exportar de quem só lê não é mexer */
  const mudou = (assina: boolean) => {
    if (!escreve) return;
    if (assina) mexeu = true;
    mudancas++;
    if (estado.salvamento !== 'salvando') mudar({ salvamento: 'salvando' });
    agendar();
  };
  /** o marco que ainda não foi gravado grava antes, com o texto dele: senão o novo toma o lugar e o histórico o perde */
  const novoMarco = (motivo: string) => {
    if (!escreve) return;
    if (marco && podeGravar()) {
      const pendente = marco;
      marco = undefined;
      void gravacao.salvar(roteiro(), pendente, !mexeu).catch(() => {});
    }
    marco = motivo;
  };
  const naSalaQueGrava = () => !!sala && salaGrava;

  const mudarMeta: RoteiroAberto['mudarMeta'] = (parte, { silencioso = false } = {}) => {
    if (sala) sala.doc.transact(() => Object.entries(parte).forEach(([k, v]) => (v === undefined ? sala.meta.delete(k) : sala.meta.set(k, v))));
    mudar({ meta: { ...estado.meta, ...parte } });
    if (!naSalaQueGrava()) mudou(!silencioso);
  };
  /** volta o texto e a meta a um conteúdo guardado, como um marco do histórico */
  const porNoTexto = (doc: Roteiro['doc'], meta: Meta, motivo: string) => {
    if (!texto) return;
    novoMarco(motivo);
    texto.trocar(doc);
    mudarMeta(meta);
    // na sala que grava, o texto e a meta vão por ela; o marco vai por aqui
    mudou(true);
  };

  return {
    ler: () => estado,
    ouvir: (f) => {
      ouvintes.add(f);
      return () => void ouvintes.delete(f);
    },
    roteiro,
    naTela,
    mexeu: () => mexeu,
    mudarMeta,
    receberMeta: (parte) => mudar({ meta: { ...estado.meta, ...parte } }),
    textoMudou: () => {
      if (!naSalaQueGrava()) mudou(true);
    },
    mudou: () => mudou(true),
    marcar: (motivo) => {
      novoMarco(motivo);
      mudou(true);
    },
    restaurar: async (n) => {
      if (!texto) return false;
      let versao: Pick<ConteudoVersao, 'doc' | 'meta'>;
      try {
        versao = await gravacao.lerVersao(inicial.id, n);
      } catch {
        return false;
      }
      if (!texto) return false;
      antesDaVolta = { doc: roteiro().doc, meta: estado.meta };
      porNoTexto(versao.doc, versao.meta, `restaurou a versão ${n}`);
      mudar({ volta: { n, vez: Date.now() } });
      return true;
    },
    desfazerAVolta: () => {
      const { volta } = estado;
      if (!volta || !antesDaVolta) return;
      const antes = antesDaVolta;
      antesDaVolta = null;
      porNoTexto(antes.doc, antes.meta, `desfez a volta à versão ${volta.n}`);
      mudar({ volta: null });
    },
    esquecerAVolta: () => {
      antesDaVolta = null;
      if (estado.volta) mudar({ volta: null });
    },
    liberar: () => {
      if (liberado) return;
      liberado = true;
      if (estado.salvamento === 'salvando') agendar();
    },
    ligarTexto: (t) => {
      texto = t;
    },
    largar,
    gravarJa: () => {
      if (!podeGravar() || estado.salvamento === 'salvo') return;
      if (prazo === undefined && estado.salvamento !== 'erro') return;
      clearTimeout(prazo);
      gravarAgora();
    },
    sair: () => {
      clearTimeout(prazo);
      prazo = undefined;
      saiu = true;
      if ((podeGravar() || entregando) && mexeu && estado.salvamento !== 'salvo') void gravacao.salvar(roteiro(), marco).catch(() => {});
    },
  };
}

/** A marca de salvo do Roteiro aberto: a gravação daqui junto com a da sala (o que ela diz do texto). */
export function marcaDeSalvo(salvamento: Salvamento, sala: 'salvo' | 'salvando' | 'sem-conexao' | 'recusada'): Salvamento {
  if (salvamento === 'erro' || sala === 'sem-conexao' || sala === 'recusada') return 'erro';
  return salvamento === 'salvando' || sala === 'salvando' ? 'salvando' : 'salvo';
}

/** A gravação em memória (os testes): guarda cada gravação, com o marco, e as versões que se pode restaurar. Segura as
    respostas até `soltar` e recusa com `falhar`. */
export function gravacaoEmMemoria(versoes: Record<number, Pick<ConteudoVersao, 'doc' | 'meta'>> = {}) {
  const gravados: { roteiro: Roteiro; marco?: string; automatico: boolean }[] = [];
  let segurando = false;
  let falha: Error | null = null;
  const esperando: (() => void)[] = [];
  return {
    gravados,
    /** os marcos gravados, em ordem */
    marcos: () => gravados.flatMap((g) => (g.marco ? [g.marco] : [])),
    segurar: () => void (segurando = true),
    soltar: () => {
      segurando = false;
      esperando.splice(0).forEach((f) => f());
    },
    falhar: (e: Error | null) => void (falha = e),
    salvar(roteiro: Roteiro, marco?: string, automatico = false) {
      gravados.push({ roteiro, ...(marco ? { marco } : {}), automatico });
      const erro = falha;
      const responder = () => (erro ? Promise.reject(erro) : Promise.resolve());
      return segurando ? new Promise<void>((ok, nao) => esperando.push(() => void responder().then(ok, nao))) : responder();
    },
    lerVersao: async (_id: string, n: number) => {
      const v = versoes[n];
      if (!v) throw new Error('Não achei essa versão.');
      return v;
    },
  } satisfies GravacaoDoRoteiro & Record<string, unknown>;
}

/** O texto em memória (os testes): o documento de agora, trocado inteiro. */
export function textoEmMemoria(inicial: Roteiro['doc']): TextoDoRoteiro & { doc: Roteiro['doc'] } {
  const t = {
    doc: inicial,
    ler: () => t.doc,
    trocar: (doc: Roteiro['doc']) => void (t.doc = doc),
  };
  return t;
}
