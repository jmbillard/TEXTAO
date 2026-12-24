/* As peças que a Pauta da edição e o Montar a pauta dividem: o cartão com fios, a pessoa, o bloco do editor (com o horário na
   ponta), o bloco do que está distribuído e o seletor em cima da semana. Só o desenho: quem usa dá os textos e o
   conteúdo. */
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { Icone } from '../../../src/ui/icones';
import { primeiroNome } from '../../../src/dados/cores';
import { rubricaDoNome } from '../../../src/modelo/cardResumido';
import { BolinhaDeEstado, Conta } from '../../../src/ui/pecas';
import { BalaoDaPessoa, Bolinha } from '../../../src/ui/pecasDoCard';
import { SetasDoPeriodo, TopoDaAgenda, VoltarParaHoje } from '../../../src/ui/topoDaAgenda';
import './pecasDaPauta.css';

/** O cartão com fios (um turno, o que está sem editor): a cabeça e, embaixo, os `li` separados por um fio reto. */
export const CartaoComFios = pecaNova('cartão com fios', function CartaoComFios({ titulo, nota, n, rotulo, children }: { titulo: string; nota?: ReactNode; n?: number; rotulo: string; children: ReactNode }) {
  return (
    <section className="pr-cartao" aria-label={titulo}>
      <header className="pr-cartao-cabeca">
        <h3 className="pr-cartao-titulo">{titulo}</h3>
        {n !== undefined && <Conta n={n} rotulo={rotulo} />}
        {nota && <span className="pr-cartao-nota">{nota}</span>}
      </header>
      <ul className="pr-itens">{children}</ul>
    </section>
  );
});

/** O que o balão diz da pessoa, numa linha: "Editor · AVID 46 · 6h às 15h". */
const papelNoBalao = (papel: string, ...partes: (string | undefined)[]) => [papel, ...partes].filter(Boolean).join(' · ');

/** O sinal de quem está no turno agora, junto do horário: o relógio aceso, ou o trilho do turno, cheio até a hora de
    agora. Nenhum é a `BolinhaDeEstado`: a verde é a arte pronta. */
export type SinalDoTurno = 'relogio' | 'trilho';
const NO_TURNO = 'no turno agora';

/** O lugar de um balão: o canto de cima, a esquerda e quanta altura cabe. */
type Lugar = { ancora: DOMRect; altura: number };
const FOLGA = 12;

/**
 * Um balão do app preso ao botão que abriu: começa na esquerda dele (ou na `margem`, a caixa de onde não sai), abre para
 * baixo e, sem espaço, para cima; se não couber dos dois lados, rola por dentro. O `BalaoDeEscolha` só sabe abrir para
 * baixo e pela direita: na implementação, isto vira o jeito dele, e esta peça some.
 */
export const BalaoPreso = pecaNova('balão preso', function BalaoPreso({ botao, margem, largura = 300, children }: { botao: HTMLElement; margem?: string; largura?: number; children: (ancora: DOMRect) => ReactNode }) {
  const [lugar, setLugar] = useState<Lugar | null>(null);
  const b = botao.getBoundingClientRect();
  useLayoutEffect(() => {
    const balao = [...document.querySelectorAll<HTMLElement>('.cfg-escolher')].at(-1);
    if (!balao) return;
    const r = botao.getBoundingClientRect();
    const w = Math.min(largura, window.innerWidth - 2 * FOLGA);
    const caixa = margem ? botao.closest(margem)?.getBoundingClientRect() : null;
    const esquerda = Math.max(FOLGA, Math.min(caixa ? Math.max(caixa.left, r.right - w) : r.left, window.innerWidth - w - FOLGA));
    const embaixo = window.innerHeight - FOLGA - r.bottom - 6;
    const emCima = r.top - 6 - FOLGA;
    const h = balao.offsetHeight;
    const sobe = h > embaixo && emCima > embaixo;
    const altura = Math.min(h, sobe ? emCima : embaixo);
    // o balão se põe pela direita e pelo pé da âncora
    setLugar({ ancora: new DOMRect(esquerda, sobe ? r.top - 12 - altura : r.top, w, sobe ? 0 : r.height), altura: sobe ? emCima : embaixo });
  }, [botao, margem, largura]);
  useLayoutEffect(() => {
    const lista = [...document.querySelectorAll<HTMLElement>('.cfg-escolher')].at(-1);
    const ul = lista?.querySelector<HTMLElement>('ul:not([hidden])');
    if (!lugar || !lista || !ul) return;
    ul.style.maxHeight = `${Math.max(120, Math.min(320, lugar.altura - (lista.offsetHeight - ul.offsetHeight)))}px`;
  }, [lugar]);
  return <>{children(lugar?.ancora ?? b)}</>;
});

/** O relógio do app cheio, com os ponteiros vazados. */
const RelogioAceso = () => (
  <svg className="pr-relogio-aceso" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
    <circle cx="12" cy="12" r="11" />
    <path d="M12 6.5V12l3.6 2.4" />
  </svg>
);

/** O clique que fecha o balão chega depois ao botão que o abriu: por este tempo, ele não abre de novo. */
const ACABOU_DE_FECHAR_MS = 350;

/** A troca da pessoa, no balão dela (o Montar a pauta). */
type Troca = { rotulo: string; fazer: () => void };

/** Um botão que abre o balão da pessoa. */
function BotaoDaPessoa({ nome, papel, className, rotulo = nome, trocar, children }: { nome: string; papel: string; className: string; rotulo?: string; trocar?: Troca; children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const fechouEm = useRef(-ACABOU_DE_FECHAR_MS);
  const botao = useRef<HTMLButtonElement>(null);
  const fechar = () => {
    fechouEm.current = performance.now();
    setAberto(false);
  };
  return (
    <>
      <button ref={botao} type="button" className={className} aria-label={rotulo} aria-expanded={aberto} aria-haspopup="dialog" title={rotulo} onClick={() => (aberto ? fechar() : performance.now() - fechouEm.current > ACABOU_DE_FECHAR_MS && setAberto(true))}>
        {children}
      </button>
      {aberto && botao.current && <BalaoPreso botao={botao.current}>{(ancora) => <BalaoDaPessoa p={{ nome, email: '', papel }} ancora={ancora} trocar={trocar} fechar={fechar} />}</BalaoPreso>}
    </>
  );
}

/** A pessoa na Pauta: a pílula da `PessoaNoCard`, com a bolinha `neutra`. Com `xara` (outra pessoa do dia tem o mesmo
    primeiro nome), o nome leva a inicial do último, a rubrica do app; na implementação as duas viram opções da
    `PessoaNoCard`. Sem nome, "sem editor" com a bolinha neutra. */
export const PessoaDaPauta = pecaNova('pessoa da pauta', function PessoaDaPauta({ nome, papel, eu = false, xara = false, trocar }: { nome: string; papel: string; eu?: boolean; xara?: boolean; trocar?: Troca }) {
  if (!nome.trim())
    return (
      <span className="pr-pessoa pr-ninguem">
        <span className="cu-bolinha neutra" aria-hidden="true">
          <Icone nome="pessoa" tam={13} />
        </span>
        sem editor
      </span>
    );
  return (
    <span className="pr-pessoa">
      <span className="cu-pessoa-lugar">
        <BotaoDaPessoa nome={nome} papel={papel} className={`cu-pessoa${eu ? ' voce' : ''}`} rotulo={eu ? `${nome} (você)` : nome} trocar={trocar}>
          <Bolinha p={{ nome, email: '', papel }} neutra />
          <span className="cu-nome">{xara ? rubricaDoNome(nome) : primeiroNome(nome.trim())}</span>
        </BotaoDaPessoa>
      </span>
    </span>
  );
});

/** Os designers de uma claquete, só as bolinhas: cada uma abre o balão da pessoa, no clique e no toque. Na implementação
    é uma opção da `BolinhasDaArte`. */
export const BolinhasQueAbrem = pecaNova('bolinhas que abrem o balão', function BolinhasQueAbrem({ designers }: { designers: readonly string[] }) {
  return (
    <span className="pr-bolinhas">
      {designers.map((nome) => (
        <BotaoDaPessoa key={nome} nome={nome} papel="Designer" className="pr-bolinha">
          <Bolinha p={{ nome, email: '', papel: 'Designer' }} neutra />
        </BotaoDaPessoa>
      ))}
    </span>
  );
});

/** O bloco do editor (`andamento`: quanto do turno já passou, de 0 a 1; `null` fora dele), num `li` do `CartaoComFios`: a pessoa e o horário na linha de cima; embaixo do nome, a ilha e as
    marcas (o ⚑ e o balão de info), que não empurram o nome nem o horário. */
export const BlocoDoEditor = pecaNova('bloco do editor', function BlocoDoEditor({ nome, eu = false, xara = false, ilha = '', sub = [], marcas, horario, andamento = null, sinal = 'relogio', recebe, solta, children }: { nome: string; eu?: boolean; xara?: boolean; ilha?: string; sub?: readonly string[]; marcas?: ReactNode; horario: string; andamento?: number | null; sinal?: SinalDoTurno; recebe?: 'indo' | 'sobre'; solta?: string; children: ReactNode }) {
  const noTurno = andamento !== null;
  const linhaDeBaixo = [ilha, ...sub].filter(Boolean).join(' · ');
  return (
    <div className="pr-editor" data-editor={nome} data-solta={solta} data-recebe={recebe}>
      <div className="pr-editor-topo">
        <PessoaDaPauta nome={nome} eu={eu} xara={xara} papel={papelNoBalao('Editor', ilha, horario, noTurno ? NO_TURNO : undefined)} />
        <span className={`pr-horario${horario ? '' : ' pr-sem'}${noTurno ? ' pr-aceso' : ''}`} data-sinal={noTurno ? sinal : undefined} title={noTurno ? NO_TURNO : undefined}>
          {noTurno && sinal === 'relogio' ? <RelogioAceso /> : <Icone nome="relogio" tam={14} />}
          {horario || 'sem horário'}
          {noTurno && sinal === 'trilho' && <span className="pr-trilho" style={{ '--pr-andou': `${andamento * 100}%` } as CSSProperties} />}
          {noTurno && <span className="pauta-leitor">, {NO_TURNO}</span>}
        </span>
      </div>
      {(linhaDeBaixo || marcas) && (
        <div className="pr-editor-sub">
          {linhaDeBaixo && <span>{linhaDeBaixo}</span>}
          {marcas}
        </div>
      )}
      <div className="pr-editor-corpo">{children}</div>
    </div>
  );
});

/** Uma claquete em linha fina: a bolinha e o nome; à direita, quem faz (`quem`); com `nota`, o que falta. Clicar abre o card. */
export const ClaqueteFina = pecaNova('claquete em linha', function ClaqueteFina({ linha, estado, nome, nota, quem, abrir }: { linha?: string; estado: string; nome: ReactNode; nota?: string; quem?: ReactNode; abrir: (origem: HTMLElement) => void }) {
  return (
    <div className="pr-fina" data-linha={linha}>
      <button type="button" className="pr-fina-botao" aria-haspopup="dialog" onClick={(e) => abrir(e.currentTarget)}>
        <BolinhaDeEstado estado={estado} />
        <span>
          {nome}
          {nota && <small>{nota}</small>}
        </span>
      </button>
      {quem}
    </div>
  );
});

/** O bloco de quem já tem claquetes (o designer), num `li` do `CartaoComFios`: a pessoa, a conta e as claquetes dela, com
    as mesmas medidas do bloco do editor. */
export const BlocoDoDistribuido = pecaNova('bloco do distribuído', function BlocoDoDistribuido({ nome, papel, eu = false, xara = false, n, rotulo, children }: { nome: string; papel: string; eu?: boolean; xara?: boolean; n: number; rotulo: string; children: ReactNode }) {
  return (
    <div className="pr-editor">
      <div className="pr-editor-topo">
        <PessoaDaPauta nome={nome} papel={papelNoBalao(papel, rotulo)} eu={eu} xara={xara} />
        <Conta n={n} rotulo={rotulo} />
      </div>
      <ul className="pr-editor-corpo pr-finas">{children}</ul>
    </div>
  );
});

/** O seletor em cima da semana: o topo da Agenda da Fila, com o título, a conta, o "voltar para hoje" e as setas. */
export const TopoDaSemana = pecaNova('seletor em cima da semana', function TopoDaSemana({ titulo, conta, periodo, foraDeHoje, sentido, hoje, anterior, proxima, celular }: { titulo: string; conta?: ReactNode; periodo: ReactNode; foraDeHoje: boolean; sentido: number; hoje: () => void; anterior: () => void; proxima: () => void; celular: boolean }) {
  const setas = <SetasDoPeriodo periodo={periodo} anterior={anterior} proxima={proxima} />;
  const voltar = <VoltarParaHoje ver={foraDeHoje} sentido={sentido} voltar={hoje} abreVaga={!celular} />;
  return (
    <div className="pr-semana">
      <TopoDaAgenda
        titulo={titulo}
        icone="calendario"
        celular={celular}
        conta={celular ? <>{conta}{voltar}</> : conta}
        nav={celular ? setas : <>{voltar}{setas}</>}
      />
    </div>
  );
});
