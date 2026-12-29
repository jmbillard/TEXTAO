import { useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { yDocToProsemirrorJSON, yUndoPluginKey } from 'y-prosemirror';
import { armazenamento, roteiroDa } from '../dados/armazenamento';
import { corDe, presentes as listarPresentes, salaVazia, type Presente, type Sala } from '../dados/colaboracao';
import { devolverOTexto } from '../dados/textoQueSobrou';
import { metaVazia, type Meta, type Pessoa, type Roteiro } from '../modelo/tipos';
import { textoDaVersao } from '../modelo/versoesDoTexto';
import { focarJa } from '../editor/focarJa';

/* A sala ao vivo de um roteiro (Yjs por WebSocket, src/dados/colaboracao.ts), com o texto no fragmento "doc" e o
   cabeçalho no mapa "meta". É a mesma regra no editor de revisão e na folha de escrita (#191, spec #186): as duas telas
   chamam este hook, e o que muda entre elas vem nas opções.

   O preenchimento: a sala vazia (sem texto e sem metadados, `salaVazia`) é preenchida uma vez só, pela aba que o
   servidor escolheu (`semear`, a vez é da aba); as outras esperam o texto chegar e, se a aba da vez desistiu, perguntam
   de novo. Até lá a folha fica travada (`liberado` falso), para nada ser escrito nem salvo por cima de uma folha vazia
   (recarregar no meio não duplica o texto). Preencher e liberar não são edições: não passam pelo `onUpdate` do editor
   nem entram no desfazer. A sala do Novo roteiro (`sala.nascimento`) já vem preenchida, e a folha abre liberada, com o
   cursor no texto na mesma vez da tecla que a abriu. */

/** Quanto a primeira conexão da sala pode demorar antes de a marca dizer que falta conexão. */
const PRIMEIRA_CONEXAO_MS = 10_000;

/** O que a sala diz da gravação: tudo gravado, gravando o que esta aba mudou, sem conexão com o que falta gravar, ou o
    servidor não aceitou criar o roteiro. */
export type GravacaoDaSala = 'salvo' | 'salvando' | 'sem-conexao' | 'recusada';

interface Opcoes {
  inicial: Roteiro;
  pessoa?: Pessoa;
  /** quem abriu pode escrever no roteiro: pergunta logo se a vez de preencher passou para ele */
  escreve: boolean;
  /** a folha fica editável ao liberar (padrão: `escreve`). Lido no momento de liberar; depois, quem muda o modo é a tela */
  editavel?: boolean;
  /** ao liberar uma folha editável, põe o cursor no fim do texto, pronta para digitar */
  focarAoLiberar?: boolean;
  /** os metadados da sala (os que chegaram de outra pessoa, ou os que já estavam nela ao abrir) */
  aoMudarMeta: (meta: Partial<Meta>) => void;
}

/* A sala sai da conexão na vez seguinte, e não na hora: o modo estrito do React desmonta e monta de novo o efeito, e
   fechar a conexão que ainda está abrindo avisa no console a cada página. Quem volta à mesma sala antes disso cancela. */
const saindo = new WeakMap<Sala, ReturnType<typeof setTimeout>>();

/** Por quanto tempo a sala de quem saiu sem conexão tenta entregar o que falta. */
const ENTREGAR_MS = 60 * 60_000;
/** O código do servidor para o texto entregue de um roteiro que foi apagado, sem versão nova que fique com ele. */
const TEXTO_SEM_ROTEIRO = 4410;
/** Quanto se espera a conexão fechar antes de dá-la como muda. */
const FECHAR_MS = 3000;

/**
 * Fecha a sala de vez: sem destruir a conexão e o documento, os relógios deles seguem rodando e seguram o texto na
 * memória. Se falta gravar algo desta aba, só destrói quando o servidor recebeu tudo: a conexão que fecha limpa entregou
 * o que levava; a que estava caída (ou muda, com a rede fora) conecta de novo, sem presença, até entregar.
 * O texto é de quem digitou (`autor`, o e-mail): com outra pessoa na sessão, o servidor recusa e a sala segue tentando. Se
 * o documento de onde ele saiu não existe mais (substituído ou apagado), o servidor encerra, e a sala para.
 * @param aoSobrar o roteiro foi apagado, e o texto não tem para onde ir: o documento, ainda inteiro
 */
export function fecharSala(sala: Sala, autor: string, aoSobrar?: (doc: Sala['doc']) => void) {
  const { provedor, doc } = sala;
  let prazo: ReturnType<typeof setTimeout> | undefined;
  let muda: ReturnType<typeof setTimeout> | undefined;
  const destruir = () => {
    clearTimeout(prazo);
    clearTimeout(muda);
    provedor.destroy();
    doc.destroy();
  };
  const entregar = () => {
    const conexao = provedor.ws;
    // antes de sincronizar, o que se digitou sem conexão ainda não foi
    if (!provedor.synced || !conexao) return insistir();
    // com a rede muda, o navegador leva perto de um minuto para desistir de fechar: não espera por ele
    muda = setTimeout(insistir, FECHAR_MS);
    conexao.addEventListener(
      'close',
      (e) => {
        clearTimeout(muda);
        if (e.wasClean) destruir();
        else insistir();
      },
      { once: true },
    );
    provedor.disconnect();
  };
  const insistir = () => {
    if (!prazo) {
      prazo = setTimeout(destruir, ENTREGAR_MS);
      // quem saiu não aparece mais no roteiro, nem repassa a presença da sala que ele abrir de novo
      provedor.awareness.destroy();
      provedor.maxBackoffTime = 10_000;
      provedor.params = { ...provedor.params, entrega: autor };
      // nem passa o texto às outras abas deste navegador, que o mandariam com o nome de quem está nelas
      provedor.disableBc = true;
      // a conexão que já estava abrindo não diz que é entrega: larga dela e abre outra
      provedor.disconnect();
      provedor.on('closed', ({ code }: { code: number }) => {
        if (code === TEXTO_SEM_ROTEIRO) aoSobrar?.(doc);
        destruir();
      });
      provedor.on('sync', (ok: boolean) => ok && entregar());
    }
    provedor.connect();
  };
  if (sala.pendente()) entregar();
  else destruir();
}

const sobrouOTexto = (doc: Sala['doc']) => {
  const meta = { ...metaVazia(), ...(doc.getMap('meta').toJSON() as Partial<Meta>) };
  devolverOTexto({ claquete: meta.claquete || meta.titulo, texto: textoDaVersao(meta, yDocToProsemirrorJSON(doc, 'doc') as Roteiro['doc']) });
};

export function useSalaAoVivo(sala: Sala | null, editor: Editor | null, { inicial, pessoa, escreve, editavel = escreve, focarAoLiberar = false, aoMudarMeta }: Opcoes) {
  // sem sala, não há o que esperar: o texto é o do roteiro
  const [sincronizado, setSincronizado] = useState(!sala || !!sala.nascimento);
  const [liberado, setLiberado] = useState(!sala);
  const [presentes, setPresentes] = useState<Presente[]>([]);
  const [gravacao, setGravacao] = useState<GravacaoDaSala>('salvo');
  const meta = useRef(aoMudarMeta);
  meta.current = aoMudarMeta;
  const editavelRef = useRef(editavel);
  editavelRef.current = editavel;
  const email = pessoa?.email ?? '';
  const nome = pessoa?.nome ?? '';

  // a conexão: quem está aqui, os metadados que chegam e a marca de salvo
  useEffect(() => {
    if (!sala) return;
    // a mesma sala de volta logo depois de sair (o modo estrito do React): a conexão continua, e o estado dela vale
    clearTimeout(saindo.get(sala));
    const { nascimento } = sala;
    nascimento?.aoEntregar(null);
    let conectado = sala.provedor.wsconnected === true;
    // a primeira conexão do roteiro que acabou de nascer ainda é a criação dele; se ela falha ou demora, falta conexão
    let primeira = !!nascimento && !sala.provedor.wsUnsuccessfulReconnects;
    let prazoDaPrimeira: ReturnType<typeof setTimeout> | undefined;
    if (sala.provedor.synced) setSincronizado(true);
    const aoSincronizar = (ok: boolean) => ok && setSincronizado(true);
    // a presença muda a cada tecla e a cada movimento de mouse dos colegas: só redesenha quando muda quem está aqui
    const aoMudarPresenca = () => {
      const novo = listarPresentes(sala, email);
      setPresentes((antes) => (JSON.stringify(antes) === JSON.stringify(novo) ? antes : novo));
    };
    const aoMudarMeta = (e: { transaction: { local: boolean } }) => {
      if (!e.transaction.local) meta.current(sala.meta.toJSON() as Partial<Meta>);
    };
    const conferir = () => {
      const criacao = sala.nascimento?.ler();
      if (primeira && criacao === 'nasceu') prazoDaPrimeira ??= setTimeout(aoFalharAPrimeira, PRIMEIRA_CONEXAO_MS);
      if (sala.nascimento ? sala.nascimento.gravouTudo() : !sala.pendente()) setGravacao('salvo');
      else if (criacao === 'recusado') setGravacao('recusada');
      else setGravacao(conectado || criacao === 'criando' || (criacao === 'nasceu' && primeira) ? 'salvando' : 'sem-conexao');
    };
    const aoFalharAPrimeira = () => {
      primeira = false;
      conferir();
    };
    const aoMudar = (_u: Uint8Array, origem: unknown) => origem !== sala.provedor && conferir();
    const aoMudarConexao = ({ status }: { status: string }) => {
      conectado = status === 'connected';
      conferir();
    };
    sala.provedor.on('sync', aoSincronizar);
    sala.provedor.on('status', aoMudarConexao);
    sala.provedor.on('connection-close', aoFalharAPrimeira);
    sala.provedor.awareness.on('change', aoMudarPresenca);
    sala.meta.observe(aoMudarMeta);
    sala.doc.on('update', aoMudar);
    const pararDeOuvir = sala.aoGravar(conferir);
    const pararDeOuvirONascimento = nascimento?.ouvir(conferir);
    sala.provedor.awareness.setLocalStateField('user', { name: nome || 'Alguém', email, color: corDe(email) });
    if (nascimento) conferir();
    if (!nascimento || nascimento.ler() === 'nasceu') sala.provedor.connect();
    return () => {
      sala.provedor.off('sync', aoSincronizar);
      sala.provedor.off('status', aoMudarConexao);
      sala.provedor.off('connection-close', aoFalharAPrimeira);
      clearTimeout(prazoDaPrimeira);
      sala.provedor.awareness.off('change', aoMudarPresenca);
      sala.meta.unobserve(aoMudarMeta);
      sala.doc.off('update', aoMudar);
      pararDeOuvir();
      pararDeOuvirONascimento?.();
      const fechar = () => fecharSala(sala, email, sobrouOTexto);
      saindo.set(sala, setTimeout(() => (sala.nascimento ? sala.nascimento.aoEntregar(fechar) : fechar())));
    };
  }, [sala, email, nome]);

  // depois de sincronizar: preenche a sala vazia, se a vez for desta aba, e libera a folha
  useEffect(() => {
    if (!sala || !editor || !sincronizado) return;
    const preencher = (r: Roteiro) => {
      editor.commands.setContent(r.doc, false);
      sala.doc.transact(() => Object.entries(r.meta).forEach(([k, v]) => v !== undefined && sala.meta.set(k, v)));
      // preencher não é uma edição: o desfazer começa depois disso
      (yUndoPluginKey.getState(editor.state) as { undoManager?: { clear: () => void } } | undefined)?.undoManager?.clear();
    };
    const liberar = () => {
      if (sala.meta.size) meta.current(sala.meta.toJSON() as Partial<Meta>);
      // mudar o modo não é uma edição: não avisa o onUpdate
      editor.setEditable(editavelRef.current, false);
      if (focarAoLiberar && editavelRef.current) {
        if (sala.nascimento) focarJa(editor, sala.nascimento.cursor);
        else editor.commands.focus('end');
      }
      setLiberado(true);
    };
    if (!salaVazia(sala)) return liberar();
    if (inicial.semear) {
      preencher(inicial);
      return liberar();
    }
    // vazia, mas a vez de preencher é de outra aba: espera o texto chegar; se ela desistiu, o servidor passa a vez
    let ativo = true;
    let prazo: ReturnType<typeof setTimeout>;
    const tentar = async () => {
      if (!ativo) return;
      if (!salaVazia(sala)) return liberar();
      const r = roteiroDa(await armazenamento.ler(inicial.id, true));
      if (!ativo) return;
      if (!salaVazia(sala)) return liberar();
      if (r?.semear) {
        preencher(r);
        return liberar();
      }
      prazo = setTimeout(tentar, 2000);
    };
    prazo = setTimeout(tentar, escreve ? 600 : 2000);
    return () => {
      ativo = false;
      clearTimeout(prazo);
    };
  }, [sala, editor, sincronizado]); // eslint-disable-line react-hooks/exhaustive-deps

  return { sincronizado, liberado, presentes, gravacao };
}
