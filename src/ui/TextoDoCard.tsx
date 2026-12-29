import { Suspense, useLayoutEffect, useRef, type ReactNode } from 'react';
import type { TextoDoCard } from '../dados/armazenamento';
import { SOMEM_NA_BARRA, somemNaBarra } from '../modelo/arranjoDoCard';
import { diaEHoraDoPrazo, diaEscrito, hojeEmSaoPaulo, quandoEscrito } from '../modelo/prazo';
import { seloCurto } from '../modelo/vocabularios';
import type { NoJSON } from '../modelo/tipos';
import { Icone } from './icones';
import { TextoParaLer } from './telasSobDemanda';
import './textoDoCard.css';

/* O texto do roteiro no card aberto (#408, a C do #409): o texto da revisão, só para ler, com as artes marcadas (#487:
   sem o riscado do nome de antes, que saiu com a ponte de volta ao roteiro), no lugar da coluna da direita do card. No topo, "Texto do
   roteiro"; embaixo, a linha curta da versão mais nova (#459: "V2 · qui 17:47", sem seletor de versões: as de antes
   ficam na linha do tempo e na revisão). #508: a versão é a do roteiro, a mesma do selo do título (a V1 não aparece), e
   não a conta das cópias do texto, que fica só na linha do tempo da revisão (exportar não cria versão). No pé, o redator e o "abrir a revisão". A rolagem fica num filho
   interno, dentro do raio. No celular, o card põe a caixa dentro da seção "Roteiro", que recolhe; recolhida, a
   linha dela é o mesmo pé (o `PeDoTexto`, #417). */

/** A versão no card, curta (#459): "V2" e "hoje 09:30". #508: a versão é a do roteiro ("B V2"; '' na A V1), não o
    número da cópia; o quando é o da cópia mais nova do texto. */
export function sobreAVersao(v: { criadoEm: string }, versaoDoRoteiro: string) {
  return { n: versaoDoRoteiro, quando: quandoEscrito(v.criadoEm).curto };
}

/**
 * O pé do texto: o redator (à esquerda) e a porta do roteiro: o "abrir a revisão" (o anexado) ou o "Ver o roteiro" (o
 * escrito no PROMeiro, que abre o último envio, só para ler). O mesmo pé embaixo do texto e, no celular, na linha da
 * seção "Roteiro" recolhida (#417): dá para ver quem escreveu e ir direto à revisão sem abrir a seção.
 * @param recolhida na linha da seção recolhida (sem o fio de cima e sem o recuo da caixa)
 */
export function PeDoTexto({ pe, revisao, nomeDaRevisao = 'abrir a revisão', recolhida = false }: { pe?: ReactNode; revisao?: string; /** o nome do link: quem sabe o destino diz */ nomeDaRevisao?: string; recolhida?: boolean }) {
  if (!pe && !revisao) return null;
  return (
    <div className={`cu-texto-pe${recolhida ? ' recolhida' : ''}`}>
      <span className="cu-texto-redator">{pe}</span>
      {revisao && (
        <a className="botao-texto cu-texto-revisao" href={revisao}>
          {nomeDaRevisao}
        </a>
      )}
    </div>
  );
}

/**
 * A barra do texto do roteiro recolhido (#471, como no protótipo do card da edição): uma linha só, em qualquer largura.
 * Depois do rótulo da seção, a versão do roteiro e o dia ("V2 · sex 4/12"; #508: sem a V1), o tempo da chamada ("sem tempo" sem ele), o chip do
 * locutor e o do selo e, à direita, o pé do texto (o redator e o "abrir a revisão", o `PeDoTexto`). Sem o nome do
 * arquivo. Quando a linha não cabe, as peças somem na ordem de `SOMEM_NA_BARRA` (o selo antes do locutor), medidas na
 * largura de verdade (o `ResizeObserver`), nunca quebrando para a segunda linha.
 */
export function BarraDoTextoRecolhido({ texto, versaoDoRoteiro = '', tempo, locutor, selo, pe, revisao, nomeDaRevisao }: { texto: TextoDoCard; /** #508: a letra e a versão do roteiro, as do selo do título ('' na A V1) */ versaoDoRoteiro?: string; tempo?: ReactNode; locutor?: string; selo?: string; pe?: ReactNode; revisao?: string; nomeDaRevisao?: string }) {
  const barra = useRef<HTMLDivElement>(null);
  const v = texto.versao;
  const dia = v && !Number.isNaN(Date.parse(v.criadoEm)) ? diaEscrito(diaEHoraDoPrazo(v.criadoEm).dia, hojeEmSaoPaulo()) : '';
  const chave = `${versaoDoRoteiro}|${dia}|${locutor}|${selo}|${!!tempo}`;
  useLayoutEffect(() => {
    const el = barra.current;
    if (!el) return;
    let largura = 0;
    const medir = () => {
      largura = el.clientWidth;
      // tira uma de cada vez até caber (o selo primeiro); o atributo é só do CSS
      let n = 0;
      for (; n <= SOMEM_NA_BARRA.length; n++) {
        el.dataset.sem = somemNaBarra(n).join(' ');
        if (el.scrollWidth <= el.clientWidth + 1) break;
      }
    };
    medir();
    // o observador avisa sempre uma vez ao começar: com a largura já medida, não mede de novo
    const ro = new ResizeObserver(() => el.clientWidth !== largura && medir());
    ro.observe(el);
    if (el.parentElement) ro.observe(el.parentElement);
    return () => ro.disconnect();
  }, [chave]);
  return (
    <div className="cu-barra-texto" ref={barra}>
      {v && (
        <span className="cu-barra-versao" title={`${versaoDoRoteiro ? `${versaoDoRoteiro} · ` : ''}${quandoEscrito(v.criadoEm).completo}`}>
          {versaoDoRoteiro && <b>{versaoDoRoteiro}</b>}
          {dia && (
            <span className="cu-barra-dia">
              {versaoDoRoteiro ? ' · ' : ''}
              {dia}
            </span>
          )}
        </span>
      )}
      <span className="cu-barra-tempo">{tempo || <span className="cu-barra-sem-tempo">sem tempo</span>}</span>
      {locutor && (
        <span className="cu-barra-chip cu-barra-locutor">
          <b>LOC:</b> {locutor}
        </span>
      )}
      {selo && (
        <span className="cu-barra-chip cu-barra-selo" title={`Selo: ${selo}`}>
          selo: {seloCurto(selo)}
        </span>
      )}
      <PeDoTexto recolhida pe={pe} revisao={revisao} nomeDaRevisao={nomeDaRevisao} />
    </div>
  );
}

/**
 * A caixa do texto do roteiro no card. #459 e #501: sempre e só a versão mais nova (sem o seletor de versões: as de
 * antes ficam na linha do tempo e na revisão); a linha da versão é curta, "V2 · qui 17:47 · 3''", #508: a versão do roteiro (quem mudou e o quê
 * ficam no "abrir a revisão" e na linha do tempo).
 * @param titulo sem ele (o celular, dentro da seção que já diz), sem o topo
 * @param pe o que vai no pé, à esquerda (o redator)
 * @param revisao o endereço da revisão (o "abrir a revisão")
 * @param encolher #441: o título vira o rótulo que encolhe o roteiro (a setinha, como o da `Secao`): as seções numa
 *   coluna só
 * @param duracao #441: o tempo da chamada, no fim da linha da versão
 * @param colunas #459: o roteiro numa coluna só vem repartido em Vídeo e Áudio, como os de duas colunas
 */
export function TextoDoRoteiroNoCard({ texto, versaoDoRoteiro = '', titulo = true, pe, revisao, nomeDaRevisao, encolher, duracao, colunas = false }: { producao: string; texto: TextoDoCard; /** #508: a letra e a versão do roteiro, as do selo do título ('' na A V1) */ versaoDoRoteiro?: string; titulo?: boolean; pe?: ReactNode; revisao?: string; nomeDaRevisao?: string; encolher?: () => void; duracao?: ReactNode; colunas?: boolean }) {
  const v = texto.versao ?? null;
  const s = v && sobreAVersao(v, versaoDoRoteiro);
  return (
    <section className="cu-texto-caixa" aria-label="Texto do roteiro">
      {titulo && (
        <div className="cu-texto-cabeca">
          {encolher ? (
            <div className="cu-rotulo cu-texto-rotulo">
              <h3>
                <button type="button" id="cu-rotulo-texto-ao-lado" aria-expanded="true" title="Encolher o roteiro: as seções numa coluna só" onClick={encolher}>
                  <Icone nome="folha" tam={15} traco={1.8} />
                  Roteiro
                  <Icone nome="baixo" tam={13} traco={2} />
                </button>
              </h3>
            </div>
          ) : (
            <h3>
              <Icone nome="folha" tam={15} traco={1.8} />
              Roteiro
            </h3>
          )}
        </div>
      )}
      {/* sem a versão (o texto sem histórico), a linha fica só com o tempo da chamada */}
      {(s || duracao) && (
        <p className="cu-texto-sobre">
          {s && (
            <>
              {s.n && (
                <>
                  <b>{s.n}</b> ·{' '}
                </>
              )}
              {s.quando}
            </>
          )}
          {s && duracao && ' · '}
          {duracao}
        </p>
      )}
      <div className="cu-texto-rolar">{!texto.doc ? <p className="suave cu-texto-lendo">Lendo o texto…</p> : (
          <Suspense fallback={<TextoEnquantoChega doc={texto.doc} />}>
            <TextoParaLer texto={texto} colunas={colunas} />
          </Suspense>
        )}</div>
      <PeDoTexto pe={pe} revisao={revisao} nomeDaRevisao={nomeDaRevisao} />
    </section>
  );
}

/** O texto enquanto o editor chega (#477): os parágrafos do roteiro em texto simples, no mesmo lugar e na mesma letra do
    texto da revisão, para a caixa não pular quando o editor aparece. */
function TextoEnquantoChega({ doc }: { doc: NoJSON }) {
  const textoDe = (n: NoJSON): string => (n.text ?? '') + (n.content ?? []).map(textoDe).join('');
  return (
    <div className="cu-texto-folha">
      <div className="texto" lang="pt-BR" aria-busy="true">
        {(doc.content ?? []).map((n, i) => (
          <p key={i}>{textoDe(n)}</p>
        ))}
      </div>
    </div>
  );
}
