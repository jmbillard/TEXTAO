/* A lista única "Para escalar": as claquetes sem editor. A que já tem dia mostra o dia e abre o card; as do dia aberto
   vêm primeiro, depois as dos outros dias, depois as sem dia. É a `ClaquetesDasProducoes` da Pauta, com as mesmas peças e
   classes; na implementação, o dia, o designer e o clique viram opções dela. */
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { motivoDaClaquete } from '../../../src/dados/armazenamento';
import { ROTULO_DA_ETAPA_NA_PAUTA, type ClaqueteParaEscolher, type LinhaDaPauta } from '../../../src/modelo/pauta';
import { semAcento } from '../../../src/modelo/vocabularios';
import type { ItemArrastado } from '../../../src/ui/arrastar';
import { BalaoDeEscolha } from '../../../src/ui/BalaoDeEscolha';
import { Alca, BuscaNoMontar, EscolherDestino, SoParaLer, type Destino } from '../../../src/ui/ColunaDaPauta';
import { BolinhaDeEstado, NadaNaBusca } from '../../../src/ui/pecas';
import { useFaixaDaSanfona } from '../../../src/ui/SanfonaDaSemana';
import { Vagas } from '../../../src/ui/vagas';
import { Icone } from '../../../src/ui/icones';
import { BolinhasQueAbrem } from './PecasDaPauta';
import './listaParaEscalar.css';

export type ClaqueteDaLista = ClaqueteParaEscolher & {
  /** a claquete como aparece, com o código das versões quando ele está ligado */
  naTela: string;
  designers: readonly string[];
  /** a linha sem editor da pauta, quando a claquete já tem dia, e o dia escrito ("SÁB 26/12") */
  linha?: LinhaDaPauta;
  dia?: string;
};
type Abrir = (linha: LinhaDaPauta, origem: HTMLElement) => void;

/** O que a claquete sem editor diz, igual na lista e na lateral do dia. O dia só na lista (`comDia`). */
function MioloDaClaquete({ c, comDia = false, abrir, children }: { c: ClaqueteDaLista; comDia?: boolean; abrir: Abrir; children?: ReactNode }) {
  const { linha } = c;
  const doCard = linha && {
    role: 'button',
    tabIndex: 0,
    'aria-haspopup': 'dialog' as const,
    onClick: (e: React.MouseEvent<HTMLElement>) => abrir(linha, e.currentTarget),
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      abrir(linha, e.currentTarget);
    },
  };
  // o "sem designer" fica no lugar do "Entrada", que a bolinha cinza já diz: a linha cabe no cartão
  const semDesigner = !!c.dia && !c.designers.length && c.etapa !== 'entregue';
  return (
    <>
      <span className="coluna-claquete-corpo pr-para-escalar-corpo" {...doCard}>
        <span className="mono">{c.naTela}</span>
        <span className="coluna-leitura coluna-etapa">
          <BolinhaDeEstado estado={c.etapa} />
          <span>
            {comDia && c.dia && <b className="pr-dia-marcado">{c.dia}</b>}
            {comDia && c.dia && ' · '}
            {[semDesigner && c.etapa === 'entrada' ? '' : ROTULO_DA_ETAPA_NA_PAUTA[c.etapa], semDesigner && 'sem designer', c.pracas.join(', '), c.noTrello && !c.dia && 'no Trello'].filter(Boolean).join(' · ')}
          </span>
        </span>
        {children}
      </span>
      {c.designers.length > 0 && <BolinhasQueAbrem designers={c.designers} />}
    </>
  );
}

/** A claquete sem editor para quem não escala: o mesmo cartão da lista, sem a alça e sem o "Pôr em…". */
export const ClaqueteParaEscalar = pecaNova('claquete para escalar', function ClaqueteParaEscalar({ c, abrir }: { c: ClaqueteDaLista; abrir: Abrir }) {
  return (
    <div className="coluna-claquete coluna-producao travada pr-so-ver" data-linha={c.chave}>
      <MioloDaClaquete c={c} abrir={abrir} />
    </div>
  );
});

/** O "Pôr em…"; sem ninguém para receber, o balão diz o que falta. Na implementação, o texto vira opção do
    `EscolherDestino`. */
function PorEm({ c, destinos, semDestino, porEm }: { c: ClaqueteDaLista; destinos: readonly Destino[]; semDestino: string; porEm: (c: ClaqueteDaLista, valor: string) => void }) {
  const [ancora, setAncora] = useState<DOMRect | null>(null);
  const fechouEm = useRef(-350);
  const titulo = `Pôr ${c.naTela} em…`;
  if (destinos.length) return <EscolherDestino className="mover-menu" soIcone titulo={titulo} destinos={destinos} escolher={(v) => porEm(c, v)} />;
  const fechar = () => {
    fechouEm.current = performance.now();
    setAncora(null);
  };
  return (
    <span className="escolha-no-balao-caixa coluna-destino mover-menu" onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" className="escolha-no-balao vazia so-icone" aria-label={titulo} title={titulo} aria-haspopup="dialog" aria-expanded={!!ancora} onClick={(e) => performance.now() - fechouEm.current > 350 && setAncora(e.currentTarget.getBoundingClientRect())}>
        <Icone nome="mover" tam={17} traco={1.8} />
      </button>
      {ancora && <BalaoDeEscolha titulo={titulo} semLista busca={false} largura={300} ancora={ancora} opcoes={[]} candidatos={[]} atuais={[]} escolher={() => {}} fechar={fechar} antes={<p className="pr-sem-destino">{semDestino}</p>} />}
    </span>
  );
}

/** Quantas aparecem antes do "mostrar todas": a lista fecha em duas fileiras no computador. */
const FECHADA = { celular: 4, tablet: 6, computador: 10 };

export const ListaParaEscalar = pecaNova('Para escalar numa lista só', function ListaParaEscalar({ claquetes, erro, destinos, semDestino, porEm, abrir, achou, arraste: { iniciar, arrastado } }: {
  claquetes: readonly ClaqueteDaLista[];
  erro: string;
  /** os editores que podem receber a claquete: os do dia dela ou os do dia aberto */
  destinos: (c: ClaqueteDaLista) => readonly Destino[];
  /** o que falta quando não há a quem dar */
  semDestino: string;
  porEm: (c: ClaqueteDaLista, valor: string) => void;
  abrir: Abrir;
  /** quantas batem com a busca, para a conta dos achados */
  achou: (n: number) => void;
  arraste: { iniciar: (item: ItemArrastado) => (e: React.PointerEvent<HTMLElement>) => void; arrastado: ItemArrastado | null };
}) {
  const termo = useContext(BuscaNoMontar);
  const [todas, setTodas] = useState(false);
  const cabem = FECHADA[useFaixaDaSanfona()];
  const batem = claquetes.filter((c) => !termo || semAcento(`${c.naTela} ${c.pracas.join(' ')} ${c.designers.join(' ')}`).includes(termo));
  const batidas = termo ? batem.length : 0;
  useEffect(() => (achou(batidas), () => achou(0)), [achou, batidas]);
  const vistas = termo || todas ? batem : batem.slice(0, cabem);
  return (
    <section className="coluna-caixa coluna-producoes" aria-label="Para escalar">
      <h2 className="coluna-rotulo">
        Para escalar{' '}
        <span className="coluna-n">
          <span className="algarismos">{batem.length}</span>
        </span>
      </h2>
      {erro && (
        <p className="aus-erro" role="alert">
          {erro}
        </p>
      )}
      {termo && !batem.length && <NadaNaBusca termo={termo} onde="no Para escalar" className="coluna-ninguem" />}
      <ul className="coluna-itens">
        <Vagas como="li" itens={vistas} chave={(c) => c.chave}>
          {(c) => {
            const travada = motivoDaClaquete(c.pracas);
            return (
              <div className={`coluna-claquete coluna-producao sem-mais${arrastado?.id === c.chave ? ' indo' : ''}${travada ? ' travada' : ''}`} data-chave={c.chave} onPointerDown={travada ? undefined : iniciar({ tipo: 'producao', id: c.chave })}>
                {!travada && <Alca />}
                {!travada && <PorEm c={c} destinos={destinos(c)} semDestino={semDestino} porEm={porEm} />}
                <MioloDaClaquete c={c} comDia abrir={abrir}>{travada && <SoParaLer motivo={travada} />}</MioloDaClaquete>
              </div>
            );
          }}
        </Vagas>
      </ul>
      {!termo && batem.length > cabem && (
        <button type="button" className="botao-texto coluna-todas" aria-expanded={todas} onClick={() => setTodas((x) => !x)}>
          {todas ? 'mostrar menos' : `mostrar todas (${batem.length})`}
        </button>
      )}
    </section>
  );
});
