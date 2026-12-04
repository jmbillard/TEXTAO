import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { lerVersaoDoTextoDoCard, type TextoDoCard } from '../dados/armazenamento';
import { ArtesMudadas, redecorarArtesMudadas } from '../editor/artesMudadas';
import { extensoesDoRoteiro, Reconhecimento } from '../editor/extensoes';
import type { PedacoDaFolha } from '../modelo/diferencas';
import { SOMEM_NA_BARRA, somemNaBarra } from '../modelo/arranjoDoCard';
import { diaEHoraDoPrazo, diaEscrito, hojeEmSaoPaulo, quandoEscrito } from '../modelo/prazo';
import { seloCurto } from '../modelo/vocabularios';
import { fraseDaVersao } from '../modelo/versoesDoTexto';
import { exportar } from '../modelo/exportar';
import type { Meta, NoJSON } from '../modelo/tipos';
import { FolhaComDiferencas } from './Comparar';
import { pedacosDaVersao } from './VersaoDoTexto';
import { Icone } from './icones';
import './textoDoCard.css';

/* O texto do roteiro no card aberto (#408, a C do #409): o texto da revisão, só para ler, com as artes marcadas e o
   nome de antes riscado (o `ArtesMudadas` da revisão, #371), no lugar da coluna da direita do card. No topo, "Texto do
   roteiro" e as versões num `.segmento` (agora e as guardadas antes dela); embaixo da versão, quem mudou, o quê e
   quando. A versão antiga mostra a `FolhaComDiferencas` do "ver" da linha do tempo da revisão, com "o que mudou desde
   então" (sem o "restaurar": ele é da revisão). No pé, o redator e o "abrir a revisão". A rolagem fica num filho
   interno, dentro do raio. No celular, o card põe a caixa dentro da seção "Texto do roteiro", que recolhe; recolhida, a
   linha dela é o mesmo pé (o `PeDoTexto`, #417). */

/** Quantas versões guardadas o seletor mostra, além do "agora". */
const VERSOES_NO_SELETOR = 3;

const docVazio: NoJSON = { type: 'doc', content: [{ type: 'paragraph' }] } as NoJSON;
const textoCorrido = (meta: Meta | undefined, doc: NoJSON | undefined) => (meta && doc ? exportar({ id: '', meta, doc, revisao: 1, criadoEm: '', atualizadoEm: '' }).texto.completo : '');

/** A frase de uma versão no card: "v3 · Bia mudou … · hoje 09:30". */
export function sobreAVersao(v: { n: number; criadoEm: string; por: { nome: string } | null; motivo: string }) {
  return { n: `v${v.n}`, frase: fraseDaVersao(v, true), quando: quandoEscrito(v.criadoEm).curto };
}

/**
 * O pé do texto: o redator (à esquerda) e o "abrir a revisão". O mesmo pé embaixo do texto e, no celular, na linha da
 * seção "Texto do roteiro" recolhida (#417): dá para ver quem escreveu e ir direto à revisão sem abrir a seção.
 * @param recolhida na linha da seção recolhida (sem o fio de cima e sem o recuo da caixa)
 */
export function PeDoTexto({ pe, revisao, recolhida = false }: { pe?: ReactNode; revisao?: string; recolhida?: boolean }) {
  if (!pe && !revisao) return null;
  return (
    <div className={`cu-texto-pe${recolhida ? ' recolhida' : ''}`}>
      <span className="cu-texto-redator">{pe}</span>
      {revisao && (
        <a className="botao-texto cu-texto-revisao" href={revisao}>
          abrir a revisão
        </a>
      )}
    </div>
  );
}

/**
 * A barra do texto do roteiro recolhido (#471, como no protótipo do card da edição): uma linha só, em qualquer largura.
 * Depois do rótulo da seção, a versão e o dia ("v3 · sex 4/12"), o tempo da chamada ("sem tempo" sem ele), o chip do
 * locutor e o do selo e, à direita, o pé do texto (o redator e o "abrir a revisão", o `PeDoTexto`). Sem o nome do
 * arquivo. Quando a linha não cabe, as peças somem na ordem de `SOMEM_NA_BARRA` (o selo antes do locutor), medidas na
 * largura de verdade (o `ResizeObserver`), nunca quebrando para a segunda linha.
 */
export function BarraDoTextoRecolhido({ texto, tempo, locutor, selo, pe, revisao }: { texto: TextoDoCard; tempo?: ReactNode; locutor?: string; selo?: string; pe?: ReactNode; revisao?: string }) {
  const barra = useRef<HTMLDivElement>(null);
  const v = texto.versoes?.[0];
  const dia = v && !Number.isNaN(Date.parse(v.criadoEm)) ? diaEscrito(diaEHoraDoPrazo(v.criadoEm).dia, hojeEmSaoPaulo()) : '';
  const chave = `${v?.n}|${dia}|${locutor}|${selo}|${!!tempo}`;
  useLayoutEffect(() => {
    const el = barra.current;
    if (!el) return;
    const medir = () => {
      // tira uma de cada vez até caber (o selo primeiro); o atributo é só do CSS
      let n = 0;
      for (; n <= SOMEM_NA_BARRA.length; n++) {
        el.dataset.sem = somemNaBarra(n).join(' ');
        if (el.scrollWidth <= el.clientWidth + 1) break;
      }
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    if (el.parentElement) ro.observe(el.parentElement);
    return () => ro.disconnect();
  }, [chave]);
  return (
    <div className="cu-barra-texto" ref={barra}>
      {v && (
        <span className="cu-barra-versao" title={`${sobreAVersao(v).n} · ${quandoEscrito(v.criadoEm).completo}`}>
          <b>v{v.n}</b>
          {dia && <span className="cu-barra-dia"> · {dia}</span>}
        </span>
      )}
      <span className="cu-barra-tempo">{tempo || <span className="cu-barra-sem-tempo">sem tempo</span>}</span>
      {locutor && (
        <span className="cu-barra-chip cu-barra-locutor" title={`Locutor: ${locutor}`}>
          <b>LOC</b> {locutor}
        </span>
      )}
      {selo && (
        <span className="cu-barra-chip cu-barra-selo" title={`Selo: ${selo}`}>
          selo: {seloCurto(selo)}
        </span>
      )}
      <PeDoTexto recolhida pe={pe} revisao={revisao} />
    </div>
  );
}

/**
 * A caixa do texto do roteiro no card.
 * @param titulo sem ele (o celular, dentro da seção que já diz), só as versões no topo
 * @param pe o que vai no pé, à esquerda (o redator)
 * @param revisao o endereço da revisão (o "abrir a revisão")
 * @param encolher #441: o título vira o rótulo que encolhe o roteiro (a setinha, como o da `Secao`): as seções numa
 *   coluna só
 * @param duracao #441: o tempo da chamada, no fim da linha da versão
 */
export function TextoDoRoteiroNoCard({ producao, texto, titulo = true, pe, revisao, encolher, duracao }: { producao: string; texto: TextoDoCard; titulo?: boolean; pe?: ReactNode; revisao?: string; encolher?: () => void; duracao?: ReactNode }) {
  const versoes = texto.versoes ?? [];
  // as guardadas antes da mais nova (a mais nova é o "agora")
  const antigas = versoes.slice(1, 1 + VERSOES_NO_SELETOR);
  const [escolhida, setEscolhida] = useState<number | null>(null);
  const vista = escolhida === null ? null : (versoes.find((v) => v.n === escolhida) ?? null);
  const sobre = vista ?? versoes[0] ?? null;
  const s = sobre && sobreAVersao(sobre);
  return (
    <section className="cu-texto-caixa" aria-label="Texto do roteiro" data-versao={vista ? vista.n : 'agora'}>
      {(titulo || antigas.length > 0) && (
        <div className="cu-texto-cabeca">
          {titulo &&
            (encolher ? (
              <div className="cu-rotulo cu-texto-rotulo">
                <h3>
                  <button type="button" id="cu-rotulo-texto-ao-lado" aria-expanded="true" title="Encolher o roteiro: as seções numa coluna só" onClick={encolher}>
                    Texto do roteiro
                    <Icone nome="baixo" tam={13} traco={2} />
                  </button>
                </h3>
              </div>
            ) : (
              <h3>Texto do roteiro</h3>
            ))}
          {antigas.length > 0 && (
            <div className="segmento cu-texto-versoes" role="radiogroup" aria-label="Versão do texto">
              <button type="button" role="radio" aria-checked={!vista} title="O texto de agora" onClick={() => setEscolhida(null)}>
                agora
              </button>
              {antigas.map((v) => (
                <button key={v.n} type="button" role="radio" aria-checked={vista?.n === v.n} title={`A versão ${v.n}, com o que mudou desde então`} onClick={() => setEscolhida(v.n)}>
                  v{v.n}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {/* sem a versão (o texto sem histórico), a linha fica só com o tempo da chamada */}
      {(s || duracao) && (
        <p className="cu-texto-sobre">
          {s && (
            <>
              <b>{s.n}</b> · {s.frase} · {s.quando}
            </>
          )}
          {s && duracao && ' · '}
          {duracao}
        </p>
      )}
      <div className="cu-texto-rolar">{!texto.doc ? <p className="suave cu-texto-lendo">Lendo o texto…</p> : vista ? <VersaoNoCard producao={producao} n={vista.n} agora={textoCorrido(texto.meta, texto.doc)} /> : <TextoParaLer texto={texto} />}</div>
      <PeDoTexto pe={pe} revisao={revisao} />
    </section>
  );
}

/** O texto de agora, como a revisão mostra (o mesmo schema e as mesmas marcas), só para ler. */
function TextoParaLer({ texto }: { texto: TextoDoCard }) {
  const mudadas = useMemo(() => texto.mudadas ?? [], [texto.mudadas]);
  // o plugin lê as de agora na hora de decorar
  const agora = useRef(mudadas);
  agora.current = mudadas;
  const editor = useEditor({
    extensions: [...extensoesDoRoteiro(), Reconhecimento, ArtesMudadas.configure({ mudadas: () => agora.current })],
    content: texto.doc ?? docVazio,
    editable: false,
    editorProps: { attributes: { class: 'texto', lang: 'pt-BR', 'aria-label': 'O texto do roteiro', 'aria-readonly': 'true' } },
  });
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.commands.setContent(texto.doc ?? docVazio, false);
  }, [editor, texto.doc]);
  useEffect(() => {
    if (editor && !editor.isDestroyed) redecorarArtesMudadas(editor.view);
  }, [editor, mudadas]);
  return <EditorContent editor={editor} className="cu-texto-folha" />;
}

/** Uma versão guardada: o texto dela com o que mudou desde então (a `FolhaComDiferencas` do "ver" da revisão). */
function VersaoNoCard({ producao, n, agora }: { producao: string; n: number; agora: string }) {
  const [pedacos, setPedacos] = useState<PedacoDaFolha[] | null>(null);
  useEffect(() => {
    let vivo = true;
    setPedacos(null);
    lerVersaoDoTextoDoCard(producao, n).then(
      (v) => vivo && setPedacos(pedacosDaVersao(agora, v)),
      () => vivo && setPedacos([]),
    );
    return () => {
      vivo = false;
    };
  }, [producao, n, agora]);
  if (pedacos === null) return <p className="suave cu-texto-lendo">Abrindo a versão…</p>;
  const mudou = pedacos.some((p) => p.marcado);
  return <FolhaComDiferencas pedacos={pedacos} rotulo={`O texto da versão ${n}`} anotacao={mudou ? 'o que mudou desde então' : 'igual ao texto de agora'} />;
}
