/* Peça nova (#608): a confirmação do Juntar com as escolhas. É a `ConfirmarEntreCards` do #495 crescida: os dois cards
   lado a lado com a troca de quem fica, a tabela das partes que diferem (as iguais não viram escolha) e os botões da
   `ConfirmacaoNoLugar`. Vale no arrasto, no card aberto e nas Duplicadas. Na tabela, cada parte numa linha, com o ícone
   dela no card aberto, e um valor por card (e "os dois juntos" nas listas): clicar no valor escolhe o que fica. Cada
   valor aparece como o card aberto mostra: as artes e as alterações na `ListaDasArtes`, os anexos no `AnexosDoCard`, os
   designers na `PessoaNoCard`. A lista das artes dos dois juntos se edita ali mesmo (renomear e apagar).
   Rodada de 22/12: o campo vazio no card que fica e preenchido no que sai vem marcado no preenchido; a arte entregue que
   não fica no card aparece na coluna dela com o risco apagado (o `Riscado` do que saiu) e o "sai", e o botão diz quantas
   saem; o vazio dos anexos no mesmo tamanho e tom dos outros vazios; a dica curta (o padrão novo das confirmações).
   Rodada de 23/12: a arte entregue num dos cards fica entregue; as artes renomeadas e apagadas valem depois do inverter;
   as setas trocam a opção da linha; o par e os botões ficam presos, e só a tabela rola. */
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import type { AnexoDoCard } from '../../../src/dados/armazenamento';
import type { CardDaProducao } from '../../../src/modelo/producoesPorPraca';
import { AnexosDoCard } from '../../../src/ui/AnexosDoCard';
import { ArteDaProducao, ListaDasArtes } from '../../../src/ui/ArteDaProducao';
import { ConfirmacaoNoLugar } from '../../../src/ui/ConfirmarApagar';
import { Icone } from '../../../src/ui/icones';
import { BolinhaDeEstado } from '../../../src/ui/pecas';
import { PessoaNoCard } from '../../../src/ui/pecasDoCard';
import { semMovimento } from '../../../src/ui/util';
import { Vagas } from '../../../src/ui/vagas';
import { pecaNova } from '../../base/PecaNova';
import { designerDe, detalheDe } from '../dados';
import { artesQueFicam, avisoDasEntregues, cardQueResulta, comoArtes, entreguesQueSaem, escolhaDe, fraseDasEntregues, partesQueDiferem, valoresQueFicam, type ArteQueFica, type Escolha, type Escolhas, type MudancasNasArtes, type Parte } from '../escolhas';
import './juntar.css';

interface Props {
  /** o card arrastado (sai) e o de baixo (fica), antes da troca */
  arrastado: CardDaProducao;
  deBaixo: CardDaProducao;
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
        <BolinhaDeEstado estado={card.etapa} /> {fraseDasEntregues(card)}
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

const Vazio = ({ p }: { p: Parte }) => <span className="pr-valor-vazio">{p.vazio}</span>;

/** A lista das artes (ou das alterações) como o card aberto mostra; com `mexer`, renomear e apagar cada item. */
function Artes({ lista, alteracao = false, saem, mexer }: { lista: ArteQueFica[]; alteracao?: boolean; /** as entregues que saem do card ao juntar */ saem?: Set<string>; mexer?: (id: string, novo: string | null) => void }) {
  return (
    <ListaDasArtes n={lista.length} fogo={false}>
      <Vagas itens={lista} chave={(a) => a.id}>
        {({ id, arte }) => (
          <ArteDaProducao
            arte={arte}
            n={lista.findIndex((x) => x.id === id) + 1}
            fogo={false}
            alteracao={alteracao}
            extra={saem?.has(id) ? <span className="pr-arte-sai">sai</span> : undefined}
            renomear={mexer && ((novo) => mexer(id, novo))}
            apagar={mexer && (() => mexer(id, null))}
          />
        )}
      </Vagas>
    </ListaDasArtes>
  );
}

/** O balão da pessoa abre embaixo do nome; sem espaço ali (os designers são a última linha), sobe para cima dele. */
function subirOBalao(e: MouseEvent<HTMLElement>) {
  const nome = (e.target as HTMLElement).closest('button')?.getBoundingClientRect();
  requestAnimationFrame(() => {
    const balao = document.querySelector<HTMLElement>('.cu-balao-pessoa');
    if (!nome || !balao || nome.bottom + 6 + balao.offsetHeight <= innerHeight - 8) return;
    balao.style.translate = `0 ${-(balao.offsetHeight + nome.height + 12)}px`;
  });
}

/** O valor de uma parte num card (ou nos dois juntos), como o card aberto mostra aquela parte. */
function Valor({ p, valores, anexos, artes, saem, mexerNasArtes }: { p: Parte; valores: string[]; anexos: AnexoDoCard[]; artes?: ArteQueFica[]; saem?: Set<string>; mexerNasArtes?: (id: string, novo: string | null) => void }) {
  // sem anexo, o vazio da tabela (o "nenhum anexo" da `AnexosDoCard` é o do card aberto, maior)
  if (p.id === 'anexos' && valores.length) return <AnexosDoCard lista anexos={valores.map((n) => anexos.find((a) => a.nome === n)!)} subindo={[]} />;
  if (!valores.length && !artes?.length) return <Vazio p={p} />;
  if (p.id === 'artes') return artes?.length ? <Artes lista={artes} saem={saem} mexer={mexerNasArtes} /> : <Vazio p={p} />;
  if (p.id === 'alteracoes') return <Artes lista={comoArtes(valores).map((arte) => ({ id: arte.nome, arte }))} alteracao />;
  if (p.id === 'designers')
    return (
      <span className="cu-pessoas" onClick={subirOBalao}>
        {valores.map((n) => (
          <PessoaNoCard key={n} p={designerDe(n)} />
        ))}
      </span>
    );
  return <>{valores[0]}</>;
}

function ConfirmarJuntarSemMarca({ arrastado, deBaixo, inicio, confirmar, cancelar }: Props) {
  const [invertido, setInvertido] = useState(!!inicio?.invertido);
  const [escolhas, setEscolhas] = useState<Escolhas>(inicio?.escolhas ?? {});
  const [mudancas, setMudancas] = useState<MudancasNasArtes>({});
  const [sai, fica] = invertido ? [deBaixo, arrastado] : [arrastado, deBaixo];
  const partes = partesQueDiferem(fica, sai);
  const escolha = (p: Parte) => escolhaDe(p, escolhas, fica, sai);
  const mexer = (p: Parte, e: Escolha) => setEscolhas((x) => ({ ...x, [p.id]: e }));
  const mexerNasArtes = (id: string, novo: string | null) => {
    if (novo !== null && artesQueFicam('juntar', fica, sai, mudancas).some((a) => a.id !== id && a.arte.nome === novo)) return;
    setMudancas((m) => ({ ...m, [id]: novo }));
  };
  const anexos = [...detalheDe(fica.id).anexos, ...detalheDe(sai.id).anexos];
  const saem = entreguesQueSaem(fica, sai, escolhas, mudancas);

  /** As setas trocam a opção da linha, como em todo grupo de opções; o Espaço e o Enter escolhem a que está no foco. */
  const tecla = (ev: KeyboardEvent<HTMLElement>, escolher: () => void) => {
    if (ev.target !== ev.currentTarget || ev.shiftKey) return;
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    if (!passo && ev.key !== ' ' && ev.key !== 'Enter') return;
    ev.preventDefault();
    if (!passo) return escolher();
    const opcoes = [...ev.currentTarget.parentElement!.querySelectorAll<HTMLElement>('[role="radio"]')];
    const outra = opcoes[(opcoes.indexOf(ev.currentTarget) + passo + opcoes.length) % opcoes.length];
    outra.focus();
    outra.click();
  };
  const celula = (p: Parte, e: Escolha): ReactNode => {
    const escolher = () => mexer(p, e);
    const juntos = e === 'juntar';
    const escolhida = escolha(p) === e;
    const valores = valoresQueFicam(p, e, fica, sai);
    // a escolhida mostra as artes como vão ficar; a outra, como estão no card dela
    const artes = p.id !== 'artes' ? undefined : juntos || escolhida ? artesQueFicam(e, fica, sai, mudancas) : comoArtes(valores).map((arte) => ({ id: arte.nome, arte }));
    return (
      <div role="radio" tabIndex={escolhida ? 0 : -1} className="pr-valor" data-pr-coluna={juntos ? 'os dois juntos' : e === fica.id ? 'do que fica' : 'do que sai'} aria-checked={escolhida} onClick={escolher} onKeyDown={(ev) => tecla(ev, escolher)}>
        <Valor p={p} valores={valores} anexos={anexos} artes={artes} saem={juntos ? undefined : saem} mexerNasArtes={juntos ? mexerNasArtes : undefined} />
      </div>
    );
  };

  return (
    <ConfirmacaoNoLugar rotulo={`Juntar ${sai.claquete} a ${fica.claquete}`} acao={saem.size ? <>Juntar<span className="pr-acao-aviso">{avisoDasEntregues(saem.size)}</span></> : 'Juntar'} noTeclado="junta" dicaCurta confirmar={() => confirmar(sai, fica, cardQueResulta(fica, sai, escolhas, mudancas))} cancelar={cancelar} className="entre-confirma">
      <ParQueTroca sai={sai} fica={fica} inverter={() => setInvertido((v) => !v)} />
      <div className="pr-rolo">
        <div className="pr-tabela">
          <span className="pr-tabela-cabeca" />
          <span className="pr-tabela-cabeca">do que fica</span>
          <span className="pr-tabela-cabeca">do que sai</span>
          <span className="pr-tabela-cabeca">os dois juntos</span>
          {partes.map((p) => (
            <div key={p.id} className="pr-tabela-linha" role="radiogroup" aria-label={p.nome}>
              <span className="pr-tabela-fio" />
              <span className="pr-tabela-parte">
                <Icone nome={p.icone} tam={15} traco={1.8} />
                {p.nome}
              </span>
              {celula(p, fica.id)}
              {celula(p, sai.id)}
              {p.lista ? celula(p, 'juntar') : <span className="pr-tabela-sem" />}
            </div>
          ))}
        </div>
      </div>
    </ConfirmacaoNoLugar>
  );
}

export const ConfirmarJuntar = pecaNova('ConfirmarJuntar (as escolhas)', ConfirmarJuntarSemMarca);
