import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as TeclaReact, type MouseEvent, type ReactNode } from 'react';
import { corDe, iniciais } from '../dados/cores';
import { mencaoSendoDigitada, papelDaEquipe, pedacosComMencoes, podeMexerNaMensagem, quemCombina, type Comentario, type Quem } from '../modelo/comentarios';
import { Icone } from './icones';
import { BolinhaDeAviso } from './pecas';
import { haQuantoTempo } from './util';
import { rotuloDaSugestaoDaArte } from '../modelo/arteNoTexto';
import { TextoDaBolinha } from './TextoDaBolinha';
import './areas.css';
import './comentarios.css';

/* As peças do fio de comentário que valem fora da folha de escrita (#234, #246): o item do fio, a nota da alteração e a
   caixa de escrever. Moram fora do `ComentariosDaFolha.tsx` porque não precisam do editor: o card aberto e a conversa
   do card as usam sem puxar o tiptap e o ProseMirror para o pacote inicial (#477). */

/** Um comentário (ou resposta) do fio: a bolinha com as iniciais na cor da pessoa, o nome, o papel e a hora, e o texto
    com as menções destacadas. As opções da conversa do card (#246): `avatar` (a bolinha que abre o balão da pessoa, no
    lugar da bolinha simples), `editado` (a marca depois da hora), `acoes` (editar e apagar, ao lado do nome) e
    `editando` (a caixa de escrever no lugar do texto) e `anexo` (#526: os arquivos, embaixo do texto, que pode faltar). */
export function ItemDoFio({ c, pessoas, novo, avatar, editado, acoes, editando, anexo, corrigir }: { c: Comentario; pessoas: Quem[]; novo?: boolean; avatar?: ReactNode; editado?: boolean; acoes?: ReactNode; editando?: ReactNode; anexo?: ReactNode; corrigir?: () => void }) {
  return (
    <div className="comentario-item">
      {avatar ?? (
        <span className="comentario-avatar" style={{ background: corDe(c.autor.email) }} aria-hidden="true">
          <TextoDaBolinha texto={iniciais(c.autor.nome)} />
        </span>
      )}
      <div className="comentario-corpo">
        <p className="comentario-quem">
          <b>{c.autor.nome}</b>
          {novo && <BolinhaDeAviso rotulo="novo para você" />}
          {acoes}
        </p>
        <p className="comentario-papel">
          {c.papel && `${c.papel} · `}
          <time dateTime={c.criadoEm} title={new Date(c.criadoEm).toLocaleString('pt-BR')}>
            {haQuantoTempo(c.criadoEm)}
          </time>
          {editado && <span className="comentario-editado"> · editado</span>}
        </p>
        {editando ? (
          editando
        ) : c.sugestao && c.ancora ? (
          <p className="sugestao-troca">
            {/* #364, #367: a mudança de arte que veio do Trello (o papel "Trello") ou da lista (o "Card") diz de onde veio */}
            <span className="sugestao-rotulo">{rotuloDaSugestaoDaArte(c.papel) ?? 'Sugere, na revisão:'}</span>{' '}
            <del>{c.ancora.trecho}</del>
            {c.sugestao.texto ? (
              <>
                {' '}
                <span className="sugestao-seta" aria-label="por">→</span> <ins>{c.sugestao.texto}</ins>
              </>
            ) : (
              <span className="sugestao-apagar"> (apagar)</span>
            )}
          </p>
        ) : c.apagado ? (
          <p className="comentario-texto comentario-apagado">mensagem apagada</p>
        ) : (
        c.texto && <p
          className={`comentario-texto${corrigir ? ' comentario-corrigivel' : ''}`}
          {...(corrigir
            ? {
                role: 'button',
                tabIndex: 0,
                title: 'Clique para corrigir',
                onClick: (e: MouseEvent) => (e.stopPropagation(), corrigir()),
                onKeyDown: (e: TeclaReact) => {
                  if (e.key === 'Enter') (e.preventDefault(), corrigir());
                },
              }
            : {})}
        >
          {pedacosComMencoes(c.texto, pessoas).map((p, i) =>
            p.mencao ? (
              <span key={i} className="comentario-mencao">
                {p.texto}
              </span>
            ) : (
              <span key={i}>{p.texto}</span>
            ),
          )}
        </p>
        )}
        {anexo}
      </div>
    </div>
  );
}

/**
 * P7 (teste de uso, 19/12/2026): a mensagem do fio que quem escreveu pode corrigir e apagar. A lixeira aparece ao
 * passar o mouse (ou com o foco) na mensagem da pessoa; o clique no texto dela abre a caixa de corrigir (Enter grava,
 * Esc desiste). As das outras pessoas são o `ItemDoFio` de sempre. `pode`: o balão está aberto (no fechado, o clique
 * abre o balão).
 */
export function MensagemDoFio({ c, pessoas, novo, eu, pode = true, editar, apagar, avisar }: { c: Comentario; pessoas: Quem[]; novo?: boolean; eu?: string; pode?: boolean; editar: (texto: string) => Promise<void>; apagar: () => void; avisar: (t: string) => void }) {
  const [editando, setEditando] = useState(false);
  const minha = pode && podeMexerNaMensagem(c, eu);
  return (
    <ItemDoFio
      c={c}
      pessoas={pessoas}
      novo={novo}
      editado={!!c.editadoEm}
      corrigir={minha && !editando ? () => setEditando(true) : undefined}
      acoes={
        minha && !editando ? (
          <button type="button" className="botao-icone pequeno mensagem-apagar" aria-label="Apagar a sua mensagem" title="Apagar a sua mensagem" onClick={(e) => (e.stopPropagation(), apagar())}>
            <Icone nome="lixo" tam={13} traco={1.9} />
          </button>
        ) : undefined
      }
      editando={
        editando ? (
          <CaixaDeComentario
            pessoas={pessoas}
            rotulo="Guardar"
            dica="A sua mensagem…"
            inicial={c.texto}
            foco
            enviar={async (t) => {
              if (t !== c.texto) await editar(t);
              setEditando(false);
            }}
            cancelar={() => setEditando(false)}
            avisar={avisar}
          />
        ) : undefined
      }
    />
  );
}

/**
 * A nota de uma alteração do card aberto (#234): o mesmo balão de comentário da escrita, sem o trecho, preso à linha da
 * alteração: o fio (quem escreveu, o papel, a hora e o texto) e a caixa de escrever ("Comentar" a primeira, "Responder"
 * as outras). Quem não escreve só lê.
 */
export function BalaoDaNota({ notas, escrever, fechar, avisar }: { notas: readonly Comentario[]; escrever?: (texto: string) => Promise<void>; fechar: () => void; avisar: (t: string) => void }) {
  return (
    <div className="comentarios-sem-trecho nota-da-alteracao">
      <article className="balao-comentario ativo" aria-label={notas.length ? `A nota de ${notas[0].autor.nome}` : 'A nota da alteração'}>
        <button type="button" className="balao-fechar" aria-label="Fechar a nota" onClick={fechar}>
          <Icone nome="fechar" tam={13} traco={2} />
        </button>
        {notas.map((c) => (
          <ItemDoFio key={c.id} c={c} pessoas={[]} />
        ))}
        {!notas.length && !escrever && <p className="nota-vazia">sem nota</p>}
        {escrever && <CaixaDeComentario pessoas={[]} rotulo={notas.length ? 'Responder' : 'Comentar'} dica={notas.length ? 'Responder…' : 'O que muda nesta alteração (opcional)…'} enviar={escrever} cancelar={fechar} foco avisar={avisar} />}
      </article>
    </div>
  );
}

/** O que foi escrito e não foi enviado, pela conversa de cada card: volta quando a caixa abre de novo (até recarregar). */
const rascunhos = new Map<string, string>();

/** A caixa de escrever um comentário ou uma resposta: cresce com o texto; Enter envia (Shift+Enter quebra a linha), Esc
    cancela; o @ abre a lista de quem chamar (setas e Enter, ou o clique). A mesma da nota da alteração (#234). */
export function CaixaDeComentario({
  pessoas,
  rotulo,
  dica,
  enviar,
  cancelar,
  foco,
  avisar,
  inicial = '',
  mensagem,
  antesDoCampo,
  acimaDoCampo,
  vazioVale = false,
  esperando = false,
  rascunho,
}: {
  pessoas: Quem[];
  rotulo: string;
  dica: string;
  enviar: (texto: string) => Promise<void>;
  cancelar?: () => void;
  foco?: boolean;
  avisar: (t: string) => void;
  /** o texto que a caixa já traz (editar o comentário da conversa do card, #246) */
  inicial?: string;
  /** #468: o estilo dos apps de mensagem: o campo de uma linha que cresce e o botão de enviar só com o ícone, à direita */
  mensagem?: boolean;
  /** #526 (com `mensagem`): o que fica antes do campo (o clipe) e em cima dele (o que vai junto) */
  antesDoCampo?: ReactNode;
  acimaDoCampo?: ReactNode;
  /** o texto vazio também vai (o comentário com arquivo) */
  vazioVale?: boolean;
  /** ainda não dá para enviar (o arquivo subindo) */
  esperando?: boolean;
  /** #645: onde fica o texto não enviado quando a conversa ou o card fecham (o gesto de voltar) */
  rascunho?: string;
}) {
  const [texto, setTexto] = useState(() => (rascunho && rascunhos.get(rascunho)) || inicial);
  const [cursor, setCursor] = useState(texto.length);
  useEffect(() => {
    if (!rascunho) return;
    if (texto.trim()) rascunhos.set(rascunho, texto);
    else rascunhos.delete(rascunho);
  }, [rascunho, texto]);
  const [escolha, setEscolha] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const caixa = useRef<HTMLTextAreaElement>(null);
  // o cursor depois do nome citado, posto junto com o texto novo (antes da próxima tecla)
  const cursorDepois = useRef<number | null>(null);
  useLayoutEffect(() => {
    const t = caixa.current;
    if (!t) return;
    t.style.height = 'auto';
    t.style.height = `${t.scrollHeight}px`;
    if (cursorDepois.current !== null) {
      t.setSelectionRange(cursorDepois.current, cursorDepois.current);
      cursorDepois.current = null;
    }
  }, [texto]);
  useEffect(() => {
    if (!foco) return;
    caixa.current?.focus({ preventScroll: true });
    // o texto que já veio (editar): o cursor no fim
    caixa.current?.setSelectionRange(caixa.current.value.length, caixa.current.value.length);
  }, [foco]);
  const digitado = mencaoSendoDigitada(texto.slice(0, cursor));
  const sugestoes = digitado === null ? [] : quemCombina(digitado, pessoas);
  const citar = (p: Quem) => {
    const antes = texto.slice(0, cursor).replace(/@[^@]*$/, `@${p.nome} `);
    const novo = antes + texto.slice(cursor);
    cursorDepois.current = antes.length;
    setTexto(novo);
    setCursor(antes.length);
    setEscolha(0);
    caixa.current?.focus();
  };
  const desistir = cancelar && (() => {
    if (rascunho) rascunhos.delete(rascunho);
    cancelar();
  });
  const podeMandar = (!!texto.trim() || vazioVale) && !enviando && !esperando;
  const mandar = () => {
    const t = texto.trim();
    if (!podeMandar) return;
    setEnviando(true);
    enviar(t).then(
      () => {
        if (rascunho) rascunhos.delete(rascunho);
        setTexto('');
        setEnviando(false);
      },
      (e: Error) => {
        setEnviando(false);
        avisar(e.message || 'Não consegui enviar o comentário.');
      },
    );
  };
  const tecla = (e: TeclaReact<HTMLTextAreaElement>) => {
    if (sugestoes.length) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setEscolha((i) => (i + (e.key === 'ArrowDown' ? 1 : sugestoes.length - 1)) % sugestoes.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        citar(sugestoes[Math.min(escolha, sugestoes.length - 1)]);
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      mandar();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      if (desistir) desistir();
      else (e.currentTarget as HTMLTextAreaElement).blur();
    }
  };
  return (
    <div className={`caixa-de-comentario${mensagem ? ' mensagem' : ''}`} onClick={(e) => e.stopPropagation()}>
      {acimaDoCampo}
      <div className="caixa-de-comentario-campo">
      {antesDoCampo}
      <textarea
        ref={caixa}
        rows={1}
        value={texto}
        placeholder={dica}
        aria-label={rotulo === 'Comentar' ? 'O seu comentário' : rotulo === 'Guardar' ? 'O comentário editado' : 'A sua resposta'}
        disabled={enviando}
        onChange={(e) => {
          setTexto(e.target.value);
          setCursor(e.target.selectionStart);
          setEscolha(0);
        }}
        onSelect={(e) => setCursor(e.currentTarget.selectionStart)}
        onKeyDown={tecla}
      />
      {mensagem && (
        <button type="button" className="caixa-de-comentario-enviar" aria-label={rotulo} title={rotulo} disabled={!podeMandar} onClick={mandar}>
          <Icone nome="enviar" tam={17} traco={1.9} />
        </button>
      )}
      </div>
      {sugestoes.length > 0 && (
        <ul className="mencao-lista" role="listbox" aria-label="Chamar alguém">
          {sugestoes.map((p, i) => (
            <li
              key={p.email}
              role="option"
              aria-selected={i === escolha}
              onMouseDown={(e) => {
                e.preventDefault();
                citar(p);
              }}
            >
              {papelDaEquipe(p) ? (
                // P32: a equipe (todo mundo com o papel) tem o ícone de pessoas no lugar das iniciais
                <span className="comentario-avatar pequeno mencao-equipe" aria-hidden="true">
                  <Icone nome="pessoas" tam={12} traco={2} />
                </span>
              ) : (
                <span className="comentario-avatar pequeno" style={{ background: corDe(p.email) }} aria-hidden="true">
                  <TextoDaBolinha texto={iniciais(p.nome)} />
                </span>
              )}
              {p.nome}
            </li>
          ))}
        </ul>
      )}
      {!mensagem && (
        <div className="caixa-de-comentario-acoes">
          <button type="button" className="botao" disabled={!podeMandar} onClick={mandar}>
            {enviando ? 'Enviando…' : rotulo}
          </button>
          {desistir && (
            <button type="button" className="botao-texto" onClick={desistir}>
              Cancelar
            </button>
          )}
        </div>
      )}
    </div>
  );
}
