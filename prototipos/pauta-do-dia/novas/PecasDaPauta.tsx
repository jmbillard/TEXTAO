/* As peças que a Pauta e o Montar a pauta dividem: a coluna da equipe, o cartão com fios, a pessoa, o bloco da pessoa (com
   o horário na ponta) e o seletor em cima da semana. Só o desenho: quem usa dá os textos e o conteúdo. */
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { Icone, type NomeIcone } from '../../../src/ui/icones';
import { primeiroNome } from '../../../src/dados/cores';
import { BolinhaDeEstado, Conta } from '../../../src/ui/pecas';
import { BalaoDaPessoa, Bolinha } from '../../../src/ui/pecasDoCard';
import { SetasDoPeriodo, TopoDaAgenda, VoltarParaHoje } from '../../../src/ui/topoDaAgenda';
import './pecasDaPauta.css';

/** A coluna de uma equipe no dia aberto (Edição, Design): o título, a conta e, embaixo, os turnos dela. */
export const ColunaDaEquipe = pecaNova('coluna da equipe', function ColunaDaEquipe({ equipe, titulo, icone, n, rotulo, children }: { equipe: 'edicao' | 'design'; titulo: string; icone: NomeIcone; n: number; rotulo: string; children: ReactNode }) {
  return (
    <section className="pr-equipe" data-equipe={equipe} aria-label={titulo}>
      <h3 className="pr-equipe-titulo">
        <Icone nome={icone} tam={16} traco={1.8} />
        {titulo}
        {n > 0 && <Conta n={n} rotulo={rotulo} />}
      </h3>
      {children}
    </section>
  );
});

/** O cartão com fios (um turno, o que está sem editor): a cabeça e, embaixo, os `li` separados por um fio reto. */
export const CartaoComFios = pecaNova('cartão com fios', function CartaoComFios({ titulo, nota, n, rotulo, children }: { titulo: string; nota?: ReactNode; n?: number; rotulo: string; children: ReactNode }) {
  return (
    <section className="pr-cartao" aria-label={titulo}>
      <header className="pr-cartao-cabeca">
        <h4 className="pr-cartao-titulo">{titulo}</h4>
        {n !== undefined && <Conta n={n} rotulo={rotulo} />}
        {nota && <span className="pr-cartao-nota">{nota}</span>}
      </header>
      <ul className="pr-itens">{children}</ul>
    </section>
  );
});

/** O que o balão diz da pessoa, numa linha: "Editor · AVID 46 · 6h às 15h". */
const papelNoBalao = (papel: string, ...partes: (string | undefined)[]) => [papel, ...partes].filter(Boolean).join(' · ');

const NO_TURNO = 'no turno agora';
const SEM_HORARIO = 'sem horário';

/** O clique que fecha o balão chega depois ao botão que o abriu: por este tempo, ele não abre de novo. */
const ACABOU_DE_FECHAR_MS = 350;

/** Um botão que abre o balão da pessoa. */
function BotaoDaPessoa({ nome, papel, className, rotulo = nome, children }: { nome: string; papel: string; className: string; rotulo?: string; children: ReactNode }) {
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
      {aberto && botao.current && <BalaoDaPessoa p={{ nome, email: '', papel }} ancora={botao.current.getBoundingClientRect()} fechar={fechar} />}
    </>
  );
}

/** A pessoa na Pauta: a pílula da `PessoaNoCard`, com a bolinha `neutra`. `chamado`: como ela aparece quando outra pessoa
    do dia tem o mesmo primeiro nome; na implementação as duas viram opções da `PessoaNoCard`. */
export const PessoaDaPauta = pecaNova('pessoa da pauta', function PessoaDaPauta({ nome, papel, eu = false, chamado }: { nome: string; papel: string; eu?: boolean; chamado?: string }) {
  return (
    <span className="pr-pessoa">
      <span className="cu-pessoa-lugar">
        <BotaoDaPessoa nome={nome} papel={papel} className={`cu-pessoa${eu ? ' voce' : ''}`} rotulo={eu ? `${nome} (você)` : nome}>
          <Bolinha p={{ nome, email: '', papel }} neutra />
          <span className="cu-nome">{chamado ?? primeiroNome(nome.trim())}</span>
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

/** Se o nome e o horário não cabem na mesma linha. Mede o tamanho natural dos dois, que não muda quando o horário desce. */
function useHorarioDesce() {
  const bloco = useRef<HTMLDivElement>(null);
  const [desce, setDesce] = useState(false);
  useLayoutEffect(() => {
    const el = bloco.current;
    if (!el) return;
    const medir = () => {
      const [topo, pilula, nome, horario] = ['.pr-editor-topo', '.pr-pessoa [class~="cu-pessoa"]', '.pr-pessoa [class~="cu-nome"]', '.pr-horario'].map((s) => el.querySelector<HTMLElement>(s));
      if (!topo || !pilula || !nome || !horario) return setDesce(false);
      const emVolta = nome.getBoundingClientRect().left - topo.getBoundingClientRect().left + parseFloat(getComputedStyle(pilula).paddingRight);
      setDesce(emVolta + nome.scrollWidth + parseFloat(getComputedStyle(topo).columnGap) + horario.offsetWidth > topo.clientWidth);
    };
    medir();
    let vivo = true;
    // a letra que chega depois muda a largura do nome sem mudar a do bloco
    void document.fonts.ready.then(() => vivo && medir());
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => {
      vivo = false;
      o.disconnect();
    };
  });
  return { bloco, desce };
}

/** O bloco de uma pessoa no turno, num `li` do `CartaoComFios`, igual para o editor e para o designer: a pessoa e o
    horário na linha de cima; embaixo do nome, a ilha e as marcas (o ⚑ e o balão de info), que não empurram o nome nem o
    horário. `andamento`: quanto do turno já passou, de 0 a 1; `null` fora dele. No turno, a barra embaixo do horário fica
    cheia até a hora de agora. `semHorario`: o que aparece no lugar do horário que falta; vazio, nada. O nome que
    não cabe ao lado do horário aparece inteiro, e o horário desce para a linha da ilha, ainda na ponta. */
export const BlocoDaPessoa = pecaNova('bloco da pessoa', function BlocoDaPessoa({ nome, papel, eu = false, chamado, ilha = '', sub = [], marcas, horario, semHorario = SEM_HORARIO, andamento = null, recebe, solta, children }: { nome: string; papel: 'Editor' | 'Designer'; eu?: boolean; chamado?: string; ilha?: string; sub?: readonly string[]; marcas?: ReactNode; horario: string; semHorario?: string; andamento?: number | null; recebe?: 'indo' | 'sobre'; solta?: string; children: ReactNode }) {
  const noTurno = andamento !== null;
  const linhaDeBaixo = [ilha, ...sub].filter(Boolean).join(' · ');
  const { bloco, desce } = useHorarioDesce();
  const naPonta = (horario || semHorario) && <span className={`pr-horario${horario ? '' : ' pr-sem'}${noTurno ? ' pr-aceso' : ''}`} title={noTurno ? NO_TURNO : undefined}>
      {(horario || semHorario === SEM_HORARIO) && <Icone nome="relogio" tam={14} />}
      {horario || semHorario}
      {noTurno && <span className="pr-trilho" style={{ '--pr-andou': `${andamento * 100}%` } as CSSProperties} />}
      {noTurno && <span className="pauta-leitor">, {NO_TURNO}</span>}
    </span>;
  return (
    <div ref={bloco} className="pr-editor" data-pessoa={nome} data-solta={solta} data-recebe={recebe}>
      <div className="pr-editor-topo">
        <PessoaDaPauta nome={nome} eu={eu} chamado={chamado} papel={papelNoBalao(papel, ilha, horario || semHorario || 'sem turno', noTurno ? NO_TURNO : undefined)} />
        {!desce && naPonta}
      </div>
      {(linhaDeBaixo || marcas || desce) && (
        <div className="pr-editor-sub">
          {linhaDeBaixo && <span>{linhaDeBaixo}</span>}
          {marcas}
          {desce && naPonta}
        </div>
      )}
      <div className="pr-editor-corpo">{children}</div>
    </div>
  );
});

/** Uma claquete em linha fina, do lado do design: a bolinha e o nome; depois dele, a `nota` (quantas artes são da pessoa,
    quando a claquete é de mais de uma). O resto está do lado da edição. Clicar abre o card. */
export const ClaqueteFina = pecaNova('claquete em linha', function ClaqueteFina({ linha, estado, nome, nota, abrir }: { linha: string; estado: string; nome: ReactNode; nota?: string; abrir: (origem: HTMLElement) => void }) {
  return (
    <button type="button" className="pr-fina" data-linha={linha} aria-haspopup="dialog" onClick={(e) => abrir(e.currentTarget)}>
      <BolinhaDeEstado estado={estado} />
      <span className="pr-fina-nome">
        {nome}
        {nota && <small> · {nota}</small>}
      </span>
    </button>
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
