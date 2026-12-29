import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Editor } from '@tiptap/core';
import { confirmarOsPalpites, palpitesDeArteNoDoc, trechosEmPalpiteNoDoc } from '../editor/escrita';
import { comoDuracao, duracaoDaChamada, tempoDaChamada } from '../modelo/tempoDaChamada';
import { fraseDosPalpites, resumoDoEnviar, resumoDoMandar, rotuloDoMandar, textoCorrido, type ArteSemTipo, type AvisoDoMandar, type ResumoDoMandar as Resumo } from '../modelo/resumoDoMandar';
import { camposDaClaquete, type IdDoCampoDaClaquete } from '../modelo/progressoDaClaquete';
import type { Meta } from '../modelo/tipos';
import { artesNaLista } from './artesNaLista';
import { useDocDoEditor } from './docDoEditor';
import { BalaoDeEscolha } from './BalaoDeEscolha';
import { Icone } from './icones';
import { msDoToken } from './msDoToken';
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
  if (a.id === 'parece-arte')
    return (
      <>
        <b>{plural(a.n, 'trecho', 'trechos')}</b> {a.n === 1 ? 'parece arte e não está sublinhado' : 'parecem arte e não estão sublinhados'}
      </>
    );
  return (
    <>
      <b>{plural(a.n, 'comentário aberto', 'comentários abertos')}</b> no texto
    </>
  );
}

/** Uma linha do resumo: a bolinha do estado, o texto e a seta; o toque fecha o balão e leva ao lugar dela. */
function LinhaDoResumo({ id, estado, texto, tocar }: { id: string; estado: string; texto: ReactNode; tocar: () => void }) {
  return (
    <button type="button" className="resumo-do-mandar-linha" data-linha={id} onClick={tocar}>
      <BolinhaDeEstado estado={estado} />
      <span>{texto}</span>
      <Icone nome="direita" tam={14} traco={2} />
    </button>
  );
}

/** O que vai, na caixa do alto do balão: o nome e o valor de cada campo. */
type CampoQueVai = [nome: string, valor: ReactNode];

/**
 * A casca do resumo, a mesma no Mandar para aprovar e no Enviar da revisão (B-S1): o balão preso ao botão (no celular,
 * no alto da tela), o título, a caixa do que vai, o corpo, e no pé o Cancelar e o botão que manda (o Enter). Fecha como
 * abre, no `--rapido`, e só então manda ou leva ao lugar da linha.
 * @param corpo as seções do meio; `sair` fecha o balão e, fechado, faz o que pediram
 * @param aoMandar o que o botão principal (ou o Enter) faz, depois de o balão fechar
 */
function CascaDoResumo({ ancora, celular, titulo, subtitulo, pode, rotulo, vai, corpo, aoMandar, fechar, emLinha }: { emLinha?: boolean; ancora: DOMRect; celular: boolean; titulo: string; subtitulo: string; pode: boolean; rotulo: ReactNode; vai: CampoQueVai[]; corpo: (sair: (entao?: () => void) => void) => ReactNode; aoMandar: () => void; fechar: () => void }) {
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
      semMovimento() ? 0 : msDoToken('--rapido'),
    );
    return () => clearTimeout(t);
  }, [fechando]);
  const mandarAgora = () => pode && !fechando && sair(aoMandar);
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
    if (emLinha) return;
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [emLinha]);
  return (
    <BalaoDeEscolha
      emLinha={emLinha}
      className={`resumo-do-mandar${fechando ? ' fechando' : ''}`}
      // P28 (teste de uso, 19/12/2026): o segundo clique no botão que abriu não fecha o resumo
      ancoraFica
      // em janela baixa, o resumo fica na tela: o meio rola e o pé fica à vista
      naTela
      // #613: aberto pelo teclado (o Ctrl+Enter), o foco abre no botão que manda: o Enter manda, com ou sem avisos; o
      // Tab leva aos avisos
      focoEm=".resumo-do-mandar-mandar"
      titulo={titulo}
      subtitulo={subtitulo}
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
            {vai.map(([nome, valor]) => (
              <div key={nome}>
                <dt>{nome}</dt>
                <dd>{valor}</dd>
              </div>
            ))}
          </dl>
          {corpo(sair)}
        </div>
      }
      pe={
        <div className="escrita-reprovar-pe resumo-do-mandar-pe">
          <button type="button" className="botao-texto" onClick={() => sair()}>
            Cancelar
          </button>
          <button type="button" className="botao primario resumo-do-mandar-mandar" disabled={!pode} onClick={mandarAgora}>
            {rotulo} {!celular && <kbd>Enter</kbd>}
          </button>
        </div>
      }
    />
  );
}

/** Onde o resumo se prende: o botão que abriu ou, no celular e sem o botão à vista, o canto de cima da tela. */
export const ancoraDoResumo = (celular: boolean, botao: Element | null | undefined): DOMRect => {
  const r = botao?.getBoundingClientRect();
  return celular || !r?.width ? new DOMRect(window.innerWidth - 12, 58, 0, 0) : r;
};

/**
 * @param ancora o botão que abriu (`ancoraDoResumo`)
 * @param pronto o texto já salvo e nada sendo mandado: o "Mandar para aprovar" do pé espera por ele
 * @param ir leva ao lugar da linha (o título, a praça, a régua, o texto, os comentários); o balão fecha antes
 * @param confirmarTodos confirma os palpites (os tipos e a duração lida do texto)
 * @param mandar manda; com palpites, o botão principal os confirma antes (`comPalpites`: há o que gravar antes de ir)
 * @param fechar chamado depois que o balão termina de fechar
 */
export function ResumoDoMandar({ ancora, resumo, vai, celular = false, pronto = true, ir, confirmarTodos, mandar, fechar, emLinha }: { /** o balão no lugar (a Vitrine) */ emLinha?: boolean; ancora: DOMRect; resumo: Resumo; vai: OQueVai; celular?: boolean; pronto?: boolean; ir: (linha: LinhaDoMandar) => void; confirmarTodos: () => void; mandar: (comPalpites: boolean) => void; fechar: () => void }) {
  const { palpites } = resumo;
  const campos: CampoQueVai[] = [
    ['Claquete', vai.claquete || '—'],
    ['Praça', vai.praca || '—'],
    [
      'Duração',
      <>
        {vai.duracao ? comoDuracao(vai.duracao.seg) : '—'}
        {vai.duracao?.palpite && <i className="resumo-do-mandar-palpite">?</i>}
      </>,
    ],
    ['Tempo', <TempoEmNumero key="tempo" segundos={vai.segundos} duracao={vai.duracao} />],
  ];
  // P2 (teste de uso, 19/12/2026): com palpites, o principal é "Confirmar os 3 tipos e mandar" (antes, ia com os "?")
  const aoMandar = () => {
    if (resumo.palpites) confirmarTodos();
    mandar(!!resumo.palpites);
  };
  return (
    <CascaDoResumo
      emLinha={emLinha}
      ancora={ancora}
      celular={celular}
      titulo={resumo.titulo}
      subtitulo={resumo.subtitulo}
      pode={resumo.pode && pronto}
      rotulo={rotuloDoMandar(palpites)}
      vai={campos}
      aoMandar={aoMandar}
      fechar={fechar}
      corpo={(sair) => {
        const linha = (id: LinhaDoMandar, estado: string, texto: ReactNode) => <LinhaDoResumo id={id} estado={estado} texto={texto} tocar={() => sair(() => ir(id))} />;
        const avisa: { chave: string; id: LinhaDoMandar; texto: ReactNode }[] = [
          ...resumo.faltam.map((f) => ({ chave: f, id: f, texto: textoDaFalta(f) })),
          ...resumo.avisos.map((a) => ({ chave: a.id, id: a.id, texto: textoDoAviso(a) })),
          // P2: a arte sem tipo só avisa (Jean, 20/12)
          ...resumo.artesSemTipo.map((a, i) => ({ chave: `arte-${i}`, id: `arte:${a.marca ?? ''}` as const, texto: textoDaArte(a) })),
        ];
        return (
          <>
            {resumo.barra.length > 0 && (
              <section className="resumo-do-mandar-grupo" aria-label="O que barra">
                <h3>Barra o mandar</h3>
                <ul>{resumo.barra.map((f) => <li key={f}>{linha(f, 'falta', textoDaFalta(f))}</li>)}</ul>
              </section>
            )}
            <Vagas itens={avisa.length ? [avisa] : []} chave={() => 'avisa'}>
              {(linhas) => (
                <section className="resumo-do-mandar-grupo" aria-label="O que avisa">
                  <h3>Avisa, sem barrar</h3>
                  <ul>
                    <Vagas itens={linhas} chave={(l) => l.chave} como="li">
                      {(l) => linha(l.id, 'palpite', l.texto)}
                    </Vagas>
                  </ul>
                </section>
              )}
            </Vagas>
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
            {resumo.pode && !avisa.length && !palpites && <p className="resumo-do-mandar-nada">Nada falta. Quem aprova recebe no Hoje, em Para aprovar.</p>}
          </>
        );
      }}
    />
  );
}

/** O que vai para a produção da arte no Enviar da revisão, na caixa do alto do balão. */
export interface OQueEnvia {
  claquete: string;
  praca: string;
  /** as artes a produzir */
  artes: number;
  /** o nome da complexidade do card (a maior das artes) */
  complexidade: string;
}

/**
 * O resumo do Enviar da revisão (B-S1, a auditoria de 22/12/2026): a mesma casca do Mandar para aprovar. A caixa diz o
 * que vai (a claquete, a praça, as artes e a complexidade), as pendências de "Para revisar" avisam sem barrar (cada
 * linha leva a elas), e a frase do pé diz o que o envio faz. O Enter envia.
 * @param rotulo o nome do botão principal da revisão ("Enviar" ou "Atualizar"), também no botão do balão
 * @param oQueFaz a frase do que o envio faz ("Cria o card com as artes, os campos e o PDF e abre o próximo")
 * @param pronto nada sendo mandado: o botão do balão espera por ele
 * @param ir leva às pendências; o balão fecha antes
 */
export function ResumoDoEnviar({ ancora, celular = false, vai, pendencias, rotulo, icone, oQueFaz, pronto = true, ir, enviar, fechar, emLinha }: { emLinha?: boolean; ancora: DOMRect; celular?: boolean; vai: OQueEnvia; pendencias: readonly { id: string; texto: string }[]; rotulo: string; icone?: ReactNode; oQueFaz: string; pronto?: boolean; ir: (pendencia: string) => void; enviar: () => void; fechar: () => void }) {
  const { titulo, subtitulo } = resumoDoEnviar(pendencias.length, rotulo);
  const campos: CampoQueVai[] = [
    ['Claquete', vai.claquete || '—'],
    ['Praça', vai.praca || '—'],
    ['Artes', vai.artes],
    ['Complexidade', vai.complexidade],
  ];
  return (
    <CascaDoResumo
      emLinha={emLinha}
      ancora={ancora}
      celular={celular}
      titulo={titulo}
      subtitulo={subtitulo}
      pode={pronto}
      rotulo={
        <>
          {icone}
          {rotulo}
        </>
      }
      vai={campos}
      aoMandar={enviar}
      fechar={fechar}
      corpo={(sair) => (
        <>
          {pendencias.length > 0 && (
            <section className="resumo-do-mandar-grupo" aria-label="O que avisa">
              <h3>Avisa, sem barrar</h3>
              <ul>
                {pendencias.map((p) => (
                  <li key={p.id}>
                    <LinhaDoResumo id={p.id} estado="palpite" texto={p.texto} tocar={() => sair(() => ir(p.id))} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p className="resumo-do-mandar-nada">{oQueFaz}.</p>
        </>
      )}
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
  const { segundos, tiposEmPalpite, parecemArte, corrido } = useMemo(() => ({ segundos: tempoDaChamada(doc).segundos, tiposEmPalpite: trechosEmPalpiteNoDoc(no).length, parecemArte: palpitesDeArteNoDoc(no).length, corrido: textoCorrido(doc) }), [no, doc]);
  const duracao = useMemo(() => duracaoDaChamada(meta.duracaoAlvoSeg, doc), [meta.duracaoAlvoSeg, doc]);
  // P2: a mesma conta da barra do preenchimento (os 7 campos) e as artes ainda sem tipo
  const campos = useMemo(() => camposDaClaquete(meta, doc, new Date(), siglas), [meta, doc, siglas]);
  const artesSemTipo = useMemo(() => artesNaLista(no, doc).filter((a) => !a.subtipo).map((a) => ({ texto: a.texto, marca: a.marca?.id ?? null })), [no, doc]);
  const resumo = resumoDoMandar({ campos, artesSemTipo, segundos, duracao, comentariosAbertos, tiposEmPalpite, parecemArte, igualA: origem && corrido === origem.texto ? origem.claquete : null });
  const confirmarTodos = () => {
    const p = resumo.palpites;
    if (!p) return;
    confirmarOsPalpites(editor);
    if (p.duracao !== null) mudarDuracao?.(p.duracao);
    avisar(`Palpites confirmados: ${fraseDosPalpites(p)}.`);
  };
  return <ResumoDoMandar {...balao} resumo={resumo} vai={{ claquete: meta.titulo.trim(), praca: meta.praca, duracao, segundos }} confirmarTodos={confirmarTodos} />;
}
