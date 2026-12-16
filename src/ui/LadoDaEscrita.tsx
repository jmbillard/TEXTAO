import { useMemo, useRef, useState } from 'react';
import type { Editor } from '@tiptap/core';
import type { EnviosDoEscrito } from '../dados/armazenamento';
import { tipoDoNo } from '../editor/escrita';
import { listarMarcas, type MarcaNoDoc } from '../editor/extensoes';
import { chaveDeArte } from '../modelo/diferencas';
import { duracaoDaChamada, folgaDoTempo, seloDaChamada, tempoDaChamada } from '../modelo/tempoDaChamada';
import { arquivosDoRoteiro, decupagemDaEdicao, origemPeloArquivo, type ArquivoDoRoteiro } from '../modelo/materialDoRoteiro';
import { artesDoTexto, SOBRE_O_TIPO } from '../modelo/trecho';
import { nomesDosTipos, normalizarSubtipo, type Meta, type NoJSON } from '../modelo/tipos';
import { AJUDA_DAS_ARTES, ArtesQueRecolhem, CartaoQueRecolhe } from './ArtesQueRecolhem';
import { BotaoDosCartoes, CartaoDaDecupagem, DecupagemDaEdicao, DivisorDaDecupagem, irALinha, useCartoesDaColuna, type DecupagemLida, type OrigemDoTc } from './DecupagemDoRoteiro';
import { useColunaQueCabe } from './colunaQueCabe';
import { EnviosDaEscrita } from './EnviarDaEscrita';
import { useVersaoDoEditor } from './EscritaNaFolha';
import { MaterialDoRoteiro } from './MaterialDoRoteiro';
import { Claquete, type NaEscrita } from './pecas';
import { ReguaDoTempo, TempoEmNumero } from './ReguaDoTempo';
import { atalho } from './util';
import { Vagas } from './vagas';

/* O lado da folha de escrita (saiu da `TelaDeEscrita` e da `EscritaNaFolha`, #460). A lateral fica parada (D3a): nada
   abre ou recolhe sozinho; recolhido, cada cartão mostra o número que importa, e só a pessoa abre e fecha (o navegador
   lembra). Na ordem: a claquete preta, só para ler (a claquete se escreve no título); o Tempo, com a régua; os Arquivos
   citados no texto; o andamento da arte com os envios (#194); e as Artes (#190). No tablet e no celular, a claquete sobe para cima da folha (CSS).
   A edição (#460), que lê o último aprovado: a claquete só para ler, o Material primeiro (com o ponto de montagem do MC
   deste computador), o Tempo, a Decupagem com todo TC e as Artes; abaixo de 1000 px, a lateral vem antes da folha.
   De 1000 px para cima (#460, a C do protótipo), a lateral é a Decupagem, ao lado da folha, com o divisor; a claquete e os
   outros cartões ficam atrás do botão "Claquete e cartões" (de 1000 a 1180 px, a claquete sobe para cima das duas). */

/** O que fica livre embaixo da coluna da Decupagem: o rodapé da escrita e o respiro acima dele. */
const PE_DA_COLUNA = 34 + 56;

/** O que a claquete da escrita mostra e muda (na edição, #460, só mostra). */
export interface ClaqueteNoLado {
  meta: Meta;
  /** quem escreve (a redação) */
  autor: string;
  /** sem ele (a edição), a claquete só se lê */
  trocar?: () => void;
  mudarMeta?: (parte: Partial<Meta>) => void;
  escolherPraca?: (praca: string) => void;
  pracaTravada?: string;
  /** a praça que o aprovador trocou, antes de aprovar */
  praca: string;
  /** o Mandar pediu a praça que falta: o seletor fica marcado */
  pracaPedida?: boolean;
}

interface Props {
  id: string;
  /** o andamento da arte e os envios, depois do primeiro Enviar */
  comEnvios: boolean;
  /** muda a cada envio feito: os envios são relidos */
  vezDosEnvios: number;
  aoLerEnvios: (e: EnviosDoEscrito) => void;
  editor: Editor | null;
  escreve: boolean;
  arteAberta: string | null;
  abrirArte: (id: string | null) => void;
  claquete?: ClaqueteNoLado;
  /** a duração escolhida (a do envio, sem a claquete) */
  duracaoAlvoSeg: number | null;
  /** a edição, que lê o último aprovado: o Material (no lugar dos Arquivos) e a Decupagem */
  edicao?: boolean;
  /** o aviso do copiar caminho */
  avisar: (texto: string) => void;
  /** a Decupagem ao lado da folha (de 1000 px para cima) */
  aoLado?: DecupagemAoLado;
  /** a claquete fica em cima da folha (`ClaqueteNoTopo`), fora da lateral */
  semClaquete?: boolean;
}

/** A Decupagem ao lado: os TCs lidos e o arrasto de quem escreve. */
export interface DecupagemAoLado {
  lida: DecupagemLida;
  arrasta: boolean;
}

export function LadoDaEscrita({ id, comEnvios, vezDosEnvios, aoLerEnvios, editor, escreve, arteAberta, abrirArte, claquete, duracaoAlvoSeg, edicao, avisar, aoLado, semClaquete = false }: Props) {
  // a coluna da Decupagem cabe na tela já antes de rolar: vai de onde começa até acima do rodapé
  const eu = useRef<HTMLElement>(null);
  const cartoes = useCartoesDaColuna(eu);
  useColunaQueCabe(eu, eu, aoLado ? 'coluna' : null, { alto: 16, pe: PE_DA_COLUNA });
  return (
    <aside ref={eu} className={`escrita-lado${aoLado ? ` coluna-da-decupagem${cartoes.classe}` : ''}`} aria-label="Ao lado do roteiro" data-edicao={edicao ? '' : undefined}>
      {aoLado && <BotaoDosCartoes abertos={cartoes.abertos} alternar={cartoes.alternar} />}
      {aoLado && <DivisorDaDecupagem />}
      {claquete && editor && !semClaquete && <ClaqueteDaFolha editor={editor} {...claquete} />}
      {edicao && editor && <MaterialDoLado editor={editor} edicao avisar={avisar} />}
      {editor && <CartaoDoTempo editor={editor} duracaoAlvoSeg={duracaoAlvoSeg} />}
      {!edicao && editor && <MaterialDoLado editor={editor} avisar={avisar} />}
      {/* ao lado da folha, a Decupagem é a da coluna (com a origem); abaixo de 1000 px, a tabela da edição */}
      {edicao && editor && !aoLado && <DecupagemDoAprovado editor={editor} />}
      {comEnvios && <EnviosDaEscrita id={id} vez={vezDosEnvios} aoLer={aoLerEnvios} />}
      {editor && <ArtesDaEscrita editor={editor} escreve={escreve} arteAberta={arteAberta} abrirArte={abrirArte} />}
      {aoLado && <DecupagemDoLado editor={editor} edicao={!!edicao} {...aoLado} />}
    </aside>
  );
}

/** A claquete em cima da folha e da Decupagem (de 1000 a 1180 px), fora da lateral. */
export function ClaqueteNoTopo({ editor, claquete }: { editor: Editor; claquete: ClaqueteNoLado }) {
  return (
    <div className="claquete-no-topo">
      <ClaqueteDaFolha editor={editor} {...claquete} />
    </div>
  );
}

/** A Decupagem ao lado da folha: aberta de começo; o recolhido fica neste navegador. Na vista da edição, cada TC com a
    origem, como na tabela da edição. */
function DecupagemDoLado({ editor, lida, arrasta, edicao }: { editor: Editor | null; edicao: boolean } & DecupagemAoLado) {
  const [recolhida, alternar] = useRecolhidoNoNavegador('promeiro:escrita.decupagem-ao-lado', true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const origem = useMemo(() => (edicao && editor ? origemNaEdicao(editor) : undefined), [edicao, editor, lida]);
  return <CartaoDaDecupagem editor={editor} lida={lida} recolhida={recolhida} alternar={alternar} arrasta={arrasta} origem={origem} />;
}

/** A origem de cada TC na vista da edição: a do próprio TC ou o arquivo citado no roteiro acima do trecho dele. */
function origemNaEdicao(editor: Editor): OrigemDoTc {
  const arquivos = arquivosDoRoteiro(editor.getJSON() as NoJSON);
  const trechos: number[] = [];
  editor.state.doc.descendants((no, pos) => {
    if (no.type.name !== 'paragraph') return true;
    trechos.push(pos);
    return false;
  });
  return (t) => (t.origem ? { origem: t.origem, origemIncerta: false } : origemPeloArquivo(arquivos, trechos.indexOf(t.onde)));
}

/** O recolhido de um cartão da lateral, lembrado neste navegador; começa recolhido (a lateral parada), salvo o que a
    edição abre para trabalhar (`comecaAberto`). */
function useRecolhidoNoNavegador(chave: string, comecaAberto = false): [boolean, () => void] {
  const [recolhido, setRecolhido] = useState(() => {
    try {
      const guardado = localStorage.getItem(chave);
      return guardado ? guardado !== 'aberto' : !comecaAberto;
    } catch {
      return !comecaAberto;
    }
  });
  const alternar = () =>
    setRecolhido((r) => {
      try {
        localStorage.setItem(chave, r ? 'aberto' : 'recolhido');
      } catch {
        // sem o armazenamento do navegador, a escolha vale até sair da folha
      }
      return !r;
    });
  return [recolhido, alternar];
}

/** A claquete preta da escrita: a opção `escrita` da `Claquete`, com a duração e o selo lidos do texto ao vivo. */
function ClaqueteDaFolha({ editor, meta, autor, trocar, mudarMeta, escolherPraca, pracaTravada, praca, pracaPedida }: { editor: Editor } & ClaqueteNoLado) {
  useVersaoDoEditor(editor);
  const [recolhida, alternar] = useRecolhidoNoNavegador('promeiro:escrita.claquete');
  const doc = editor.getJSON() as NoJSON;
  const duracao = duracaoDaChamada(meta.duracaoAlvoSeg, doc);
  const escrita: NaEscrita = {
    recolhida,
    alternar,
    trocar,
    duracaoPalpite: !!duracao?.palpite,
    mudarDuracao: mudarMeta && ((seg) => mudarMeta({ duracaoAlvoSeg: seg })),
    escolherPraca,
    pracaTravada,
    pracaPedida,
    mudarSelo: mudarMeta && ((selo) => mudarMeta({ selo })),
  };
  return <Claquete dados={{ claquete: meta.titulo || meta.claquete, redator: autor, editor: meta.editor, dataExibicao: meta.dataExibicao, programa: meta.programa, praca, duracaoAlvoSeg: duracao?.seg ?? null, selo: seloDaChamada(meta.selo, doc) }} escrita={escrita} />;
}

/** Onde o ponto de montagem do MC fica guardado: neste computador (cada ilha monta o MC num lugar). */
const CHAVE_DA_MONTAGEM = 'promeiro:montagemDoMC';
const montagemGuardada = () => {
  try {
    return localStorage.getItem(CHAVE_DA_MONTAGEM) ?? '';
  } catch {
    return '';
  }
};

/** A posição do trecho de número `n` no documento. */
function posDoTrecho(editor: Editor, n: number): number | null {
  let i = 0;
  let alvo: number | null = null;
  editor.state.doc.descendants((no, pos) => {
    if (alvo !== null) return false;
    if (no.type.name !== 'paragraph') return true;
    if (i++ === n) alvo = pos;
    return false;
  });
  return alvo;
}

/** O Material da edição, aberto de começo, com o ponto de montagem deste computador; para quem escreve e lê, os
    Arquivos (#460), depois do Tempo, recolhidos de começo. O clique leva ao trecho. */
function MaterialDoLado({ editor, edicao = false, avisar }: { editor: Editor; edicao?: boolean; avisar: (texto: string) => void }) {
  useVersaoDoEditor(editor);
  const [recolhido, alternar] = useRecolhidoNoNavegador(edicao ? 'promeiro:escrita.material' : 'promeiro:escrita.arquivos', edicao);
  const [montagem, setMontagem] = useState(montagemGuardada);
  const guardarMontagem = (m: string) => {
    setMontagem(m);
    try {
      localStorage.setItem(CHAVE_DA_MONTAGEM, m);
    } catch {
      avisar('Este navegador não guarda o ponto de montagem: ele vale até sair do roteiro.');
    }
  };
  const ir = (a: ArquivoDoRoteiro) => {
    const pos = posDoTrecho(editor, a.trecho);
    if (pos !== null) irALinha(editor, pos);
  };
  return <MaterialDoRoteiro arquivos={arquivosDoRoteiro(editor.getJSON() as NoJSON)} edicao={edicao ? { montagem, guardarMontagem } : undefined} recolhida={recolhido} alternar={alternar} ir={ir} avisar={avisar} />;
}

/** A Decupagem do último aprovado: todo TC, com a origem; aberta de começo. */
function DecupagemDoAprovado({ editor }: { editor: Editor }) {
  useVersaoDoEditor(editor);
  const [recolhido, alternar] = useRecolhidoNoNavegador('promeiro:escrita.decupagem', true);
  return <DecupagemDaEdicao linhas={decupagemDaEdicao(editor.getJSON() as NoJSON)} recolhida={recolhido} alternar={alternar} />;
}

/** O cartão Tempo: o número só na cabeça (à vista também recolhido) e, aberto, a régua. */
function CartaoDoTempo({ editor, duracaoAlvoSeg }: { editor: Editor; duracaoAlvoSeg: number | null }) {
  useVersaoDoEditor(editor);
  const [recolhido, alternar] = useRecolhidoNoNavegador('promeiro:escrita.tempo');
  const doc = editor.getJSON() as NoJSON;
  const tempo = tempoDaChamada(doc);
  const duracao = duracaoDaChamada(duracaoAlvoSeg, doc);
  const ir = (trecho: number) => {
    const alvo = posDoTrecho(editor, trecho);
    if (alvo === null) return;
    editor.chain().setTextSelection(alvo + 1).run();
    const el = editor.view.nodeDOM(alvo);
    if (el instanceof HTMLElement) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    editor.view.focus();
  };
  const estado = (
    <>
      <TempoEmNumero segundos={tempo.segundos} duracao={duracao} />
      {duracao && <> · {folgaDoTempo(tempo.segundos, duracao.seg).texto}</>}
    </>
  );
  return (
    <CartaoQueRecolhe
      className="cartao-do-tempo"
      palavras={['fala', 'falas']}
      rotulo="Tempo"
      bloco
      cabeca={{ icone: 'relogio', seta: 'na-ponta', estado, ajuda: 'O tempo é um só: a locução e as falas das sonoras, no ritmo médio de chamada, contra a duração da claquete. É uma estimativa: a fala escrita não é o corte que vai ao ar. Na trilha, a locução e a sonora em tons diferentes; as artes e os TCs viram pinos; o clique leva ao trecho.' }}
      recolhida={recolhido}
      alternar={alternar}
    >
      <ReguaDoTempo tempo={tempo} duracao={duracao} ir={ir} />
    </CartaoQueRecolhe>
  );
}

interface ArteNaLista {
  ordem: number;
  texto: string;
  vezes: number;
  marca: MarcaNoDoc | null;
  onde: string;
  subtipo: string;
}

/** As artes do texto (numeradas, sem repetir) com a primeira marca de cada uma: onde ela está e o tipo da arte. */
function artesNaLista(editor: Editor): ArteNaLista[] {
  const marcas = listarMarcas(editor.state.doc, 'arte');
  return artesDoTexto(editor.getJSON() as NoJSON).map((a) => {
    const k = chaveDeArte(a.texto);
    const marca = marcas.find((m) => chaveDeArte(m.texto) === k) ?? null;
    let onde = '';
    if (marca) {
      const $m = editor.state.doc.resolve(marca.from);
      const tipo = $m.parent.type.name === 'paragraph' ? tipoDoNo($m.parent).tipo : 'texto';
      onde = tipo === 'arte' ? 'trecho de arte' : tipo === 'texto' ? 'marcada no texto' : `marcada na ${SOBRE_O_TIPO[tipo].nome.toLowerCase()}`;
    }
    return { ...a, marca, onde, subtipo: normalizarSubtipo(marca?.attrs.subtipo) };
  });
}

/** A lista das artes ao lado da folha, como a da revisão: numeradas e sem repetir, no `ArtesQueRecolhem` (recolhe pelo
    cabeçalho e pelo Ctrl+Alt+A, como a da revisão). O clique leva à arte no texto e abre o balão dela (o tipo da arte,
    opcional, e a observação). */
function ArtesDaEscrita({ editor, escreve, abrirArte, arteAberta }: { editor: Editor; escreve: boolean; abrirArte: (id: string | null) => void; arteAberta: string | null }) {
  useVersaoDoEditor(editor);
  const artes = artesNaLista(editor);
  const ir = (a: ArteNaLista) => {
    if (!a.marca) return;
    editor.chain().setTextSelection(a.marca.to).scrollIntoView().run();
    const el = editor.view.domAtPos(a.marca.from).node;
    (el instanceof HTMLElement ? el : el.parentElement)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (escreve) abrirArte(a.marca.id);
  };
  return (
    <ArtesQueRecolhem className="artes-da-escrita" rotulo="Artes" bloco n={artes.length} cabeca={{ icone: 'arte', seta: 'na-ponta', estado: 'vão para a arte', ajuda: AJUDA_DAS_ARTES }}>
      <ol className="artes so-lista">
        <Vagas
          itens={artes}
          chave={(a) => chaveDeArte(a.texto)}
          como="li"
          vazio={
            <p className="suave pequeno artes-da-escrita-vazio">
              {escreve ? (
                <>
                  Selecione um trecho e use <kbd>{atalho('Mod-u')}</kbd>: a arte aparece aqui.
                </>
              ) : (
                'Nenhuma arte no texto ainda.'
              )}
            </p>
          }
        >
          {(a) => (
            <div className={`arte-da-escrita${a.marca && a.marca.id === arteAberta ? ' ativa' : ''}`}>
              <button type="button" className="arte-linha" onClick={() => ir(a)}>
                <span className="b">{a.ordem}</span>
                <span className="txt">
                  <b>{a.texto}</b>
                  <span className={a.subtipo ? '' : 'pede'}>
                    {[a.onde, a.subtipo ? nomesDosTipos(a.marca?.attrs.subtipo) : 'sem tipo', a.vezes > 1 ? `${a.vezes} vezes` : ''].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </button>
            </div>
          )}
        </Vagas>
      </ol>
    </ArtesQueRecolhem>
  );
}

