import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Editor } from '@tiptap/core';
import { confirmarOsPalpites, trechosEmPalpiteNoDoc } from '../editor/escrita';
import { comoDuracao, duracaoDaChamada, tempoDaChamada } from '../modelo/tempoDaChamada';
import { fraseDosPalpites, resumoDoMandar, rotuloDoMandar, textoCorrido, type ArteSemTipo, type AvisoDoMandar, type ResumoDoMandar as Resumo } from '../modelo/resumoDoMandar';
import { camposDaClaquete, type IdDoCampoDaClaquete } from '../modelo/progressoDaClaquete';
import type { Meta } from '../modelo/tipos';
import { artesNaLista } from './artesNaLista';
import { useDocDoEditor } from './docDoEditor';
import { BalaoDeEscolha } from './BalaoDeEscolha';
import { Icone } from './icones';
import { BolinhaDeEstado } from './pecas';
import { TempoEmNumero, type DuracaoDaChamada } from './ReguaDoTempo';
import { plural, semMovimento } from './util';
import { Vagas } from './vagas';
import './resumoDoMandar.css';

/* O resumo do Mandar para aprovar (#460): o botão abre sempre este balão (o `BalaoDeEscolha` sem a lista), preso a ele.
   "Pronto para mandar · nada falta" ou "Falta para mandar · N coisas"; a caixa com o que vai (a claquete, a praça, a
   duração e o tempo); o que barra; o que avisa sem barrar; os palpites com o "Confirmar todos". Cada linha leva ao lugar
   dela. No pé, Cancelar e "Mandar para aprovar" (o Enter). O balão fecha como abre. A regra está em
   `modelo/resumoDoMandar.ts`. */

/** O que vai para aprovação, na caixa do alto do balão. */
export interface OQueVai {
  claquete: string;
  praca: string;
  duracao: DuracaoDaChamada | null;
  segundos: number;
}

/** Para onde leva cada linha: o campo da claquete, o aviso ou a arte sem tipo (`arte:` e o id da marca dela). */
export type LinhaDoMandar = IdDoCampoDaClaquete | AvisoDoMandar['id'] | `arte:${string}`;

const ms = (token: string, padrao: number) => (parseFloat(getComputedStyle(document.documentElement).getPropertyValue(token)) || padrao / 1000) * 1000;

/** O campo que falta, como a claquete o chama (P2: os 7 da barra do preenchimento, não só o título e a praça). */
const FALTA_DO_CAMPO: Record<Exclude<IdDoCampoDaClaquete, 'titulo'>, [artigo: string, nome: string]> = {
  atracao: ['a', 'atração'],
  exibicao: ['a', 'exibição'],
  praca: ['a', 'praça'],
  redator: ['o', 'redator'],
  duracao: ['a', 'duração'],
  classificacao: ['a', 'classificação'],
};

function textoDaFalta(f: IdDoCampoDaClaquete): ReactNode {
  if (f === 'titulo')
    return (
      <>
        Falta a <b>claquete</b>: escreva no título
      </>
    );
  const [artigo, nome] = FALTA_DO_CAMPO[f];
  return (
    <>
      Falta {artigo} <b>{nome}</b>
    </>
  );
}

function textoDaArte(a: ArteSemTipo): ReactNode {
  return (
    <>
      <b>{a.texto}</b> sem tipo: escolher o tipo
    </>
  );
}

function textoDoAviso(a: AvisoDoMandar): ReactNode {
  if (a.id === 'tempo')
    return (
      <>
        O tempo passou da duração: <b>{comoDuracao(a.segundos)}</b> de {comoDuracao(a.duracao)}
      </>
    );
  if (a.id === 'igual')
    return (
      <>
        O texto está <b>igual</b> ao de {a.claquete}, de onde veio
      </>
    );
  return (
    <>
      <b>{plural(a.n, 'comentário aberto', 'comentários abertos')}</b> no texto
    </>
  );
}

/**
 * @param ancora o botão que abriu (no celular, o canto de cima da tela)
 * @param pronto o texto já salvo e nada sendo mandado: o "Mandar para aprovar" do pé espera por ele
 * @param ir leva ao lugar da linha (o título, a praça, a régua, o texto, os comentários); o balão fecha antes
 * @param confirmarTodos confirma os palpites (os tipos e a duração lida do texto)
 * @param mandar manda; com palpites, o botão principal os confirma antes (`comPalpites`: há o que gravar antes de ir)
 * @param fechar chamado depois que o balão termina de fechar
 */
export function ResumoDoMandar({ ancora, resumo, vai, celular = false, pronto = true, ir, confirmarTodos, mandar, fechar }: { ancora: DOMRect; resumo: Resumo; vai: OQueVai; celular?: boolean; pronto?: boolean; ir: (linha: LinhaDoMandar) => void; confirmarTodos: () => void; mandar: (comPalpites: boolean) => void; fechar: () => void }) {
  const [fechando, setFechando] = useState(false);
  const depois = useRef<(() => void) | null>(null);
  const aoFechar = useRef(fechar);
  aoFechar.current = fechar;
  const sair = (entao?: () => void) => {
    depois.current = entao ?? null;
    setFechando(true);
  };
  useEffect(() => {
    if (!fechando) return;
    const t = setTimeout(
      () => {
        aoFechar.current();
        depois.current?.();
      },
      semMovimento() ? 0 : ms('--rapido', 150),
    );
    return () => clearTimeout(t);
  }, [fechando]);
  const pode = resumo.pode && pronto;
  // P2 (teste de uso, 19/12/2026): com palpites, o principal é "Confirmar os 3 tipos e mandar" (antes, ia com os "?")
  const mandarAgora = () =>
    pode &&
    !fechando &&
    sair(() => {
      if (resumo.palpites) confirmarTodos();
      mandar(!!resumo.palpites);
    });
  // o Enter manda, também com o foco no botão que abriu; fica de fora o que tem o Enter dele (um campo, o texto, os
  // botões do balão)
  const enter = useRef(mandarAgora);
  enter.current = mandarAgora;
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.defaultPrevented || (e.target as HTMLElement).closest?.('textarea, input, [contenteditable="true"], .resumo-do-mandar button')) return;
      e.preventDefault();
      enter.current();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);
  const linha = (id: LinhaDoMandar, estado: string, texto: ReactNode, chave: string = id) => (
    <li key={chave}>
      <button type="button" className="resumo-do-mandar-linha" data-linha={id} onClick={() => sair(() => ir(id))}>
        <BolinhaDeEstado estado={estado} />
        <span>{texto}</span>
        <Icone nome="direita" tam={14} traco={2} />
      </button>
    </li>
  );
  const { palpites } = resumo;
  return (
    <BalaoDeEscolha
      className={`resumo-do-mandar${fechando ? ' fechando' : ''}`}
      // P28 (teste de uso, 19/12/2026): o segundo clique no Mandar para aprovar não fecha o resumo
      ancoraFica
      // #613: aberto pelo teclado (o Ctrl+Enter), o foco abre no botão que manda: o Enter manda, com ou sem avisos; o
      // Tab leva aos avisos
      focoEm=".resumo-do-mandar-mandar"
      titulo={resumo.titulo}
      subtitulo={resumo.subtitulo}
      semLista
      busca={false}
      largura={celular ? window.innerWidth - 24 : 400}
      ancora={ancora}
      opcoes={[]}
      candidatos={[]}
      atuais={[]}
      escolher={() => {}}
      fechar={() => !fechando && sair()}
      antes={
        <div className="resumo-do-mandar-corpo">
          <dl className="resumo-do-mandar-vai" aria-label="O que vai">
            <div>
              <dt>Claquete</dt>
              <dd>{vai.claquete || '—'}</dd>
            </div>
            <div>
              <dt>Praça</dt>
              <dd>{vai.praca || '—'}</dd>
            </div>
            <div>
              <dt>Duração</dt>
              <dd>
                {vai.duracao ? comoDuracao(vai.duracao.seg) : '—'}
                {vai.duracao?.palpite && <i className="resumo-do-mandar-palpite">?</i>}
              </dd>
            </div>
            <div>
              <dt>Tempo</dt>
              <dd>
                <TempoEmNumero segundos={vai.segundos} duracao={vai.duracao} />
              </dd>
            </div>
          </dl>
          {resumo.barra.length > 0 && (
            <section className="resumo-do-mandar-grupo" aria-label="O que barra">
              <h3>Barra o mandar</h3>
              <ul>{resumo.barra.map((f) => linha(f, 'falta', textoDaFalta(f)))}</ul>
            </section>
          )}
          {resumo.faltam.length + resumo.avisos.length + resumo.artesSemTipo.length > 0 && (
            <section className="resumo-do-mandar-grupo" aria-label="O que avisa">
              <h3>Avisa, sem barrar</h3>
              <ul>
                {resumo.faltam.map((f) => linha(f, 'palpite', textoDaFalta(f)))}
                {resumo.avisos.map((a) => linha(a.id, 'palpite', textoDoAviso(a)))}
                {/* P2: a arte sem tipo só avisa (Jean, 20/12) */}
                {resumo.artesSemTipo.map((a, i) => linha(`arte:${a.marca ?? ''}`, 'palpite', textoDaArte(a), `arte-${i}`))}
              </ul>
            </section>
          )}
          <Vagas itens={palpites ? [palpites] : []} chave={() => 'palpites'}>
            {(p) => (
              <section className="resumo-do-mandar-grupo resumo-do-mandar-palpites" aria-label="Os palpites">
                <h3>Palpites</h3>
                <p>{fraseDosPalpites(p)}</p>
                <button type="button" className="botao" onClick={confirmarTodos}>
                  Confirmar todos
                </button>
              </section>
            )}
          </Vagas>
          {resumo.pode && !resumo.faltam.length && !resumo.avisos.length && !resumo.artesSemTipo.length && !palpites && <p className="resumo-do-mandar-nada">Nada falta. Quem aprova recebe no Hoje, em Para aprovar.</p>}
        </div>
      }
      pe={
        <div className="escrita-reprovar-pe resumo-do-mandar-pe">
          <button type="button" className="botao-texto" onClick={() => sair()}>
            Cancelar
          </button>
          <button type="button" className="botao primario resumo-do-mandar-mandar" disabled={!pode} onClick={mandarAgora}>
            {rotuloDoMandar(palpites)} {!celular && <kbd>Enter</kbd>}
          </button>
        </div>
      }
    />
  );
}

/** O que veio do "a partir do último" (#460): a claquete de onde o texto veio e o texto como chegou. */
export interface OrigemDoTexto {
  claquete: string;
  texto: string;
}

/**
 * O resumo na folha de escrita: mede o texto ao vivo (o tempo, a duração, os palpites, o igual ao de onde veio) e
 * confirma os palpites de uma vez (os tipos, num passo do desfazer, e a duração lida do texto).
 * @param meta o título, a praça e a duração escolhida
 * @param siglas as praças registradas
 */
export function MandarDaFolha({ editor, meta, siglas, comentariosAbertos, origem, mudarDuracao, avisar, ...balao }: { editor: Editor; meta: Meta; siglas: readonly string[]; comentariosAbertos: number; origem: OrigemDoTexto | null; mudarDuracao?: (seg: number) => void; avisar: (t: string) => void } & Pick<Parameters<typeof ResumoDoMandar>[0], 'ancora' | 'celular' | 'pronto' | 'ir' | 'mandar' | 'fechar'>) {
  const { no, json: doc } = useDocDoEditor(editor);
  const { segundos, tiposEmPalpite, corrido } = useMemo(() => ({ segundos: tempoDaChamada(doc).segundos, tiposEmPalpite: trechosEmPalpiteNoDoc(no).length, corrido: textoCorrido(doc) }), [no, doc]);
  const duracao = useMemo(() => duracaoDaChamada(meta.duracaoAlvoSeg, doc), [meta.duracaoAlvoSeg, doc]);
  // P2: a mesma conta da barra do preenchimento (os 7 campos) e as artes ainda sem tipo
  const campos = useMemo(() => camposDaClaquete(meta, doc, new Date(), siglas), [meta, doc, siglas]);
  const artesSemTipo = useMemo(() => artesNaLista(no, doc).filter((a) => !a.subtipo).map((a) => ({ texto: a.texto, marca: a.marca?.id ?? null })), [no, doc]);
  const resumo = resumoDoMandar({ campos, artesSemTipo, segundos, duracao, comentariosAbertos, tiposEmPalpite, igualA: origem && corrido === origem.texto ? origem.claquete : null });
  const confirmarTodos = () => {
    const p = resumo.palpites;
    if (!p) return;
    confirmarOsPalpites(editor);
    if (p.duracao !== null) mudarDuracao?.(p.duracao);
    avisar(`Palpites confirmados: ${fraseDosPalpites(p)}.`);
  };
  return <ResumoDoMandar {...balao} resumo={resumo} vai={{ claquete: meta.titulo.trim(), praca: meta.praca, duracao, segundos }} confirmarTodos={confirmarTodos} />;
}
