/* Peça nova (#608): a confirmação do Juntar com as escolhas. É a `ConfirmarEntreCards` do #495 crescida: os dois cards
   lado a lado com a troca de quem fica, as escolhas das partes que diferem (as iguais não viram escolha), o que acontece
   em cada sistema (a mesma tabela, com as frases pelas escolhas) e os botões da `ConfirmacaoNoLugar`. Vale no arrasto,
   no card aberto e nas Duplicadas. Três jeitos de escolher, nas alternativas da moldura:
   A, a tabela: cada parte numa linha, um valor por card (e "juntar" nas listas), clicar no valor que fica;
   B, a comparação: a `ComparacaoDosCards` das Duplicadas em cima e um seletor por parte embaixo;
   C, o card como vai ficar: o card do quadro já com as escolhas e, ao lado, cada parte com a escolha no balão. */
import { useLayoutEffect, useRef, useState } from 'react';
import type { CardDaProducao } from '../../../src/modelo/producoesPorPraca';
import { EscolhaNoBalao } from '../../../src/ui/BalaoDeEscolha';
import { ComparacaoDosCards } from '../../../src/ui/ComparacaoDosCards';
import { ConfirmacaoNoLugar } from '../../../src/ui/ConfirmarApagar';
import { fraseDasArtes } from '../../../src/ui/EntreCards';
import { Icone } from '../../../src/ui/icones';
import { BolinhaDeEstado } from '../../../src/ui/pecas';
import { CardDaTela } from '../../../src/ui/Producoes';
import { semMovimento } from '../../../src/ui/util';
import { pecaNova } from '../../base/PecaNova';
import { naComparacao } from '../dados';
import { cardQueResulta, efeitosDoJuntar, escolhaDe, separarAsPartes, valoresQueFicam, type Escolha, type Escolhas, type Parte } from '../escolhas';
import './juntar.css';

interface Props {
  alt: 'A' | 'B' | 'C';
  /** o card arrastado (sai) e o de baixo (fica), antes da troca */
  arrastado: CardDaProducao;
  deBaixo: CardDaProducao;
  hoje: string;
  /** as cenas: começa invertido, ou com escolhas mexidas */
  inicio?: { invertido?: boolean; escolhas?: Escolhas };
  confirmar: (sai: CardDaProducao, fica: CardDaProducao, resultado: CardDaProducao) => void;
  cancelar: () => void;
}


function CardDoPar({ card, papel: p }: { card: CardDaProducao; papel: string }) {
  return (
    <div className="entre-card" data-pr-par={card.id}>
      <span className="entre-papel">{p}</span>
      <b className="entre-claquete">{card.claquete}</b>
      <span className="entre-sobre">
        <BolinhaDeEstado estado={card.etapa} /> {fraseDasArtes(card.artes.entregues, card.artes.aProduzir ?? 0)}
      </span>
    </div>
  );
}

/** Os dois cards, o que sai e o que fica; o "inverter" troca os dois de lugar, deslizando (FLIP). */
function ParQueTroca({ sai, fica, inverter }: { sai: CardDaProducao; fica: CardDaProducao; inverter: () => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const antes = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const els = [...(caixa.current?.querySelectorAll<HTMLElement>('[data-pr-par]') ?? [])];
    for (const el of els) {
      const x = el.getBoundingClientRect().left;
      const de = antes.current.get(el.dataset.prPar!);
      if (de !== undefined && de !== x && !semMovimento()) el.animate([{ transform: `translateX(${de - x}px)` }, { transform: 'none' }], { duration: 250, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      antes.current.set(el.dataset.prPar!, x);
    }
  }, [sai.id]);
  return (
    <div className="pr-par" ref={caixa}>
      <CardDoPar key={sai.id} card={sai} papel="sai" />
      <span className="pr-par-meio">
        <Icone nome="direita" tam={18} />
        <button type="button" className="botao-texto" title="Trocar: o outro card fica" onClick={inverter}>
          inverter
        </button>
      </span>
      <CardDoPar key={fica.id} card={fica} papel="fica" />
    </div>
  );
}

const Valores = ({ p, valores }: { p: Parte; valores: string[] }) => (valores.length ? <>{p.lista ? valores.map((v) => <span key={v}>{v}</span>) : valores[0]}</> : <span className="pr-valor-vazio">{p.vazio}</span>);

/** A: a tabela. Uma linha por parte; clicar no valor que fica. Nas listas, a terceira coluna é a junção. */
function Tabela({ partes, fica, sai, escolha, mexer }: { partes: Parte[]; fica: CardDaProducao; sai: CardDaProducao; escolha: (p: Parte) => Escolha; mexer: (p: Parte, e: Escolha) => void }) {
  const celula = (p: Parte, e: Escolha) => (
    <button type="button" role="radio" className="pr-valor" aria-checked={escolha(p) === e} onClick={() => mexer(p, e)}>
      <Valores p={p} valores={e === 'juntar' ? valoresQueFicam(p, 'juntar', fica, sai) : p.valores(e === fica.id ? fica : sai)} />
    </button>
  );
  return (
    <div className="pr-tabela">
      <span />
      <span className="pr-tabela-cabeca">do que fica</span>
      <span className="pr-tabela-cabeca">do que sai</span>
      <span className="pr-tabela-cabeca">os dois juntos</span>
      {partes.map((p) => (
        <div key={p.id} className="pr-tabela-linha" role="radiogroup" aria-label={p.nome}>
          <span className="pr-tabela-fio" />
          <span className="pr-tabela-parte">{p.nome}</span>
          {celula(p, fica.id)}
          {celula(p, sai.id)}
          {p.lista ? celula(p, 'juntar') : <span />}
        </div>
      ))}
    </div>
  );
}

/** B: a comparação das Duplicadas em cima e, embaixo, um seletor por parte com o que fica. */
function Seletores({ partes, fica, sai, escolha, mexer }: { partes: Parte[]; fica: CardDaProducao; sai: CardDaProducao; escolha: (p: Parte) => Escolha; mexer: (p: Parte, e: Escolha) => void }) {
  return (
    <>
      <ComparacaoDosCards titulo={fica.claquete} cards={[naComparacao(fica), naComparacao(sai)]} />
      <div className="pr-lista">
        {partes.map((p) => {
          const opcoes = [...(p.lista ? [{ id: 'juntar', nome: 'juntar' }] : []), { id: fica.id, nome: p.lista ? 'só do que fica' : 'do que fica' }, { id: sai.id, nome: p.lista ? 'só do que sai' : 'do que sai' }];
          const fica_ = valoresQueFicam(p, escolha(p), fica, sai);
          return (
            <div key={p.id} className="pr-lista-linha">
              <span className="pr-tabela-parte">{p.nome}</span>
              <div className="segmento" role="radiogroup" aria-label={p.nome}>
                {opcoes.map((o) => (
                  <button key={o.id} type="button" role="radio" aria-checked={escolha(p) === o.id} onClick={() => mexer(p, o.id)}>
                    {o.nome}
                  </button>
                ))}
              </div>
              <span className="pr-lista-fica">{fica_.length ? fica_.join(', ') : <span className="pr-valor-vazio">{p.vazio}</span>}</span>
            </div>
          );
        })}
      </div>
    </>
  );
}

/** C: o card do quadro já com as escolhas e, ao lado, cada parte com o que fica e a escolha no balão. */
function CardComoVaiFicar({ partes, fica, sai, escolha, mexer, resultado, hoje }: { partes: Parte[]; fica: CardDaProducao; sai: CardDaProducao; escolha: (p: Parte) => Escolha; mexer: (p: Parte, e: Escolha) => void; resultado: CardDaProducao; hoje: string }) {
  return (
    <div className="pr-resultado">
      <div className="pr-resultado-card">
        <span className="pr-resultado-titulo">o card que fica, depois de juntar</span>
        <CardDaTela c={resultado} hoje={hoje} acoes={null} abrir={() => {}} como="div" forma={{ forma: 'leve', sigla: false, densidade: 'card' }} />
      </div>
      <dl className="pr-resultado-partes">
        {partes.map((p) => {
          const e = escolha(p);
          const valores = valoresQueFicam(p, e, fica, sai);
          return (
            <div key={p.id}>
              <dt>{p.nome}</dt>
              <dd>{valores.length ? valores.join(', ') : <span className="pr-valor-vazio">{p.vazio}</span>}</dd>
              <EscolhaNoBalao
                rotulo={`De onde vem: ${p.nome}`}
                valor={e}
                opcoes={[...(p.lista ? [{ id: 'juntar', nome: 'os dois juntos' }] : []), { id: fica.id, nome: p.lista ? 'só do que fica' : 'do que fica' }, { id: sai.id, nome: p.lista ? 'só do que sai' : 'do que sai' }]}
                escolher={(id) => mexer(p, id)}
                largura={200}
              />
            </div>
          );
        })}
      </dl>
    </div>
  );
}

function ConfirmarJuntarSemMarca({ alt, arrastado, deBaixo, hoje, inicio, confirmar, cancelar }: Props) {
  const [invertido, setInvertido] = useState(!!inicio?.invertido);
  const [escolhas, setEscolhas] = useState<Escolhas>(inicio?.escolhas ?? {});
  const [sai, fica] = invertido ? [deBaixo, arrastado] : [arrastado, deBaixo];
  const { diferem, iguais } = separarAsPartes(fica, sai);
  const escolha = (p: Parte) => escolhaDe(p, escolhas, fica);
  const mexer = (p: Parte, e: Escolha) => setEscolhas((x) => ({ ...x, [p.id]: e }));
  const resultado = cardQueResulta(fica, sai, escolhas);
  const props = { partes: diferem, fica, sai, escolha, mexer };
  return (
    <ConfirmacaoNoLugar rotulo={`Juntar ${sai.claquete} a ${fica.claquete}`} acao="Juntar" noTeclado="junta" confirmar={() => confirmar(sai, fica, resultado)} cancelar={cancelar} className="entre-confirma">
      <ParQueTroca sai={sai} fica={fica} inverter={() => setInvertido((v) => !v)} />
      {alt === 'A' && <Tabela {...props} />}
      {alt === 'B' && <Seletores {...props} />}
      {alt === 'C' && <CardComoVaiFicar {...props} resultado={resultado} hoje={hoje} />}
      {!!iguais.length && <p className="pr-iguais">Igual nos dois, fica como está: {iguais.map((p) => p.nome.toLowerCase()).join(', ')}.</p>}
      <dl className="entre-efeitos">
        {efeitosDoJuntar(fica, sai, escolhas).map(([sistema, texto]) => (
          <div key={sistema}>
            <dt>{sistema}</dt>
            <dd>{texto}</dd>
          </div>
        ))}
      </dl>
    </ConfirmacaoNoLugar>
  );
}

export const ConfirmarJuntar = pecaNova('ConfirmarJuntar (as escolhas)', ConfirmarJuntarSemMarca);
