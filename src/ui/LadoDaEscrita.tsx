import type { Editor } from '@tiptap/core';
import type { EnviosDoEscrito } from '../dados/armazenamento';
import { tipoDoNo } from '../editor/escrita';
import { listarMarcas, type MarcaNoDoc } from '../editor/extensoes';
import { chaveDeArte } from '../modelo/diferencas';
import { artesDoTexto, SOBRE_O_TIPO } from '../modelo/trecho';
import { nomesDosTipos, normalizarSubtipo, type NoJSON } from '../modelo/tipos';
import { ArtesQueRecolhem } from './ArtesQueRecolhem';
import { EnviosDaEscrita } from './EnviarDaEscrita';
import { useVersaoDoEditor } from './EscritaNaFolha';
import { atalho } from './util';
import { Vagas } from './vagas';

/* O lado da folha de escrita (saiu da `TelaDeEscrita` e da `EscritaNaFolha`, #460): o andamento da arte com os envios
   (#194) e a lista das artes (#190). */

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
}

export function LadoDaEscrita({ id, comEnvios, vezDosEnvios, aoLerEnvios, editor, escreve, arteAberta, abrirArte }: Props) {
  return (
    <aside className="escrita-lado" aria-label="Ao lado do roteiro">
      {comEnvios && <EnviosDaEscrita id={id} vez={vezDosEnvios} aoLer={aoLerEnvios} />}
      {editor && <ArtesDaEscrita editor={editor} escreve={escreve} arteAberta={arteAberta} abrirArte={abrirArte} />}
    </aside>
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
    <ArtesQueRecolhem className="artes-da-escrita" n={artes.length} extra={<span className="rotulo">vão para a arte</span>}>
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
      {/* em leitura, sem o atalho de escrever */}
      <p className="artes-da-escrita-nota suave pequeno">{escreve ? <>As artes saem do texto: o trecho de arte e o que você marca com {atalho('Mod-u')}.</> : 'As artes saem do texto: o trecho de arte e o sublinhado.'}</p>
    </ArtesQueRecolhem>
  );
}

