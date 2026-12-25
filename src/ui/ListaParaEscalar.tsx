/* A lista única "Para escalar" da Pauta: as claquetes sem editor. O clique abre o card da edição. A que já tem dia mostra o dia; as do dia
   aberto vêm primeiro, depois as dos outros dias e, por fim, as sem dia. As peças de dentro (a alça, o cartão, as classes)
   são as da coluna do Montar a pauta. */
import { memo, useContext, useEffect, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { motivoDaClaquete } from '../dados/armazenamento';
import { useApelidos } from '../dados/apelidos';
import { ROTULO_DA_ETAPA_NA_PAUTA, resumoDaProducao, type ClaqueteParaEscolher, type LinhaDaPauta } from '../modelo/pauta';
import { rotuloDoDiaNaSanfona } from '../modelo/sanfona';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import type { ItemArrastado } from './arrastar';
import { claqueteParaBuscar, NomeDaClaquete, versoesDaClaqueteParaEscolher } from './Apelido';
import { EscolhaNoBalao } from './BalaoDeEscolha';
import { BolinhasQueAbrem } from './BolinhasDaArte';
import { Alca, BuscaNoMontar, SoParaLer, type Destino } from './ColunaDaPauta';
import { Icone } from './icones';
import { ContaDaColuna, linhaParaBuscar, nomeNaLinhaFina, type AbrirClaquete } from './pecasDaPauta';
import { BolinhaDeEstado, NadaNaBusca } from './pecas';
import { useFaixaDaSanfona } from './SanfonaDaSemana';
import { Vagas } from './vagas';
import './montarPauta.css';
import './diaDaPauta.css';

/** Uma claquete da lista: a que já tem dia (`linha`) ou a Produção sem dia. */
export type ClaqueteDaLista = { chave: string; linha: LinhaDaPauta } | { chave: string; linha?: undefined; semDia: ClaqueteParaEscolher };

/** Abre o card da claquete, com dia ou sem. */
type AbrirDaLista = (c: ClaqueteDaLista, origem: HTMLElement) => void;

/** O dia escrito como no cabeçalho da coluna: "SEX 25/12". */
export const diaCurto = (dia: string) => rotuloDoDiaNaSanfona(dia, '', false);

/** O que o cartão mostra, da linha ou da Produção sem dia. */
function daLista(c: ClaqueteDaLista) {
  if (!c.linha) return { ...c.semDia, designers: [] as string[] };
  const r = resumoDaProducao(c.linha.producoes);
  return { claquete: c.linha.semVersao, etapa: r?.etapa ?? ('entrada' as const), pracas: r?.pracas ?? [], designers: r?.designers ?? [] };
}

/** O que a claquete sem editor diz, igual na lista e no painel do dia. O dia só na lista (`comDia`). */
function MioloDaClaquete({ c, comDia = false, abrir, children }: { c: ClaqueteDaLista; comDia?: boolean; abrir: AbrirDaLista; children?: ReactNode }) {
  const { linha } = c;
  const { claquete, etapa, pracas, designers } = daLista(c);
  const doCard = {
    role: 'button',
    tabIndex: 0,
    'aria-haspopup': 'dialog' as const,
    onClick: (e: MouseEvent<HTMLElement>) => abrir(c, e.currentTarget),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      abrir(c, e.currentTarget);
    },
  };
  // o "sem designer" fica no lugar do "Entrada", que a bolinha cinza já diz: a linha cabe no cartão
  const semDesigner = !!linha && !designers.length && etapa !== 'entregue';
  const partes = [semDesigner && etapa === 'entrada' ? '' : ROTULO_DA_ETAPA_NA_PAUTA[etapa], semDesigner && 'sem designer', pracas.join(', ')].filter(Boolean).join(' · ');
  return (
    <>
      <span className="coluna-claquete-corpo pauta-para-escalar-corpo" {...doCard}>
        <span className="mono">{linha ? nomeNaLinhaFina(linha) : <NomeDaClaquete naPauta daProducao nome={claquete} versoes={versoesDaClaqueteParaEscolher(c.semDia)} />}</span>
        <span className="coluna-leitura coluna-etapa">
          <BolinhaDeEstado estado={etapa} />
          <span>
            {comDia && linha && (
              <>
                <b className="pauta-dia-marcado">{diaCurto(linha.dia)}</b>
                {partes && ' · '}
              </>
            )}
            {partes}
          </span>
        </span>
        {children}
      </span>
      <BolinhasQueAbrem designers={designers} />
    </>
  );
}

/** A claquete sem editor para quem não monta a pauta: o mesmo cartão da lista, sem a alça e sem o "Pôr em…". */
export function ClaqueteParaEscalar({ linha, abrir }: { linha: LinhaDaPauta; abrir: AbrirClaquete }) {
  useApelidos();
  return (
    <div className="coluna-claquete coluna-producao travada pauta-so-ver" data-linha={linha.id}>
      <MioloDaClaquete c={{ chave: linha.id, linha }} abrir={(_, origem) => abrir(linha, origem, { rosto: 'editor' })} />
    </div>
  );
}

/** Quantas aparecem antes do "mostrar todas": a lista fecha em duas fileiras no computador. */
const FECHADA = { celular: 4, tablet: 6, computador: 10 };

interface PropsDaLista {
  claquetes: readonly ClaqueteDaLista[];
  erro: string;
  /** os editores que podem receber a claquete: os do dia dela ou os do dia aberto */
  destinos: (c: ClaqueteDaLista) => readonly Destino[];
  /** o que o "Pôr em…" da claquete diz quando não há a quem dar */
  semDestino: (c: ClaqueteDaLista) => string;
  porEm: (c: ClaqueteDaLista, valor: string) => void;
  abrir: AbrirDaLista;
  /** quantas batem com a busca, para a conta dos achados */
  achou: (n: number) => void;
  iniciar: (item: ItemArrastado) => (e: PointerEvent<HTMLElement>) => void;
  arrastado: ItemArrastado | null;
}

export const ListaParaEscalar = memo(function ListaParaEscalar({ claquetes, erro, destinos, semDestino, porEm, abrir, achou, iniciar, arrastado }: PropsDaLista) {
  useApelidos();
  const termo = useContext(BuscaNoMontar);
  const palavras = nomeComparavel(termo).split(' ').filter(Boolean);
  const [todas, setTodas] = useState(false);
  const cabem = FECHADA[useFaixaDaSanfona()];
  const batem = claquetes.filter((c) => {
    if (!palavras.length) return true;
    const nome = c.linha ? linhaParaBuscar(c.linha) : claqueteParaBuscar(c.semDia.claquete, versoesDaClaqueteParaEscolher(c.semDia), true);
    const onde = nomeComparavel(`${nome} ${daLista(c).pracas.join(' ')}`);
    return palavras.every((p) => onde.includes(p));
  });
  const batidas = termo ? batem.length : 0;
  useEffect(() => (achou(batidas), () => achou(0)), [achou, batidas]);
  const vistas = termo || todas ? batem : batem.slice(0, cabem);
  return (
    <section className="coluna-caixa coluna-producoes" aria-label="Para escalar">
      <h2 className="coluna-rotulo">
        Para escalar{' '}
        <ContaDaColuna n={batem.length} />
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
            const { claquete, pracas } = daLista(c);
            // a claquete de outra praça (#212) aparece só para ler: sem arrastar e sem o "Pôr em…"
            const travada = motivoDaClaquete(pracas);
            return (
              <div className={`coluna-claquete coluna-producao sem-mais${arrastado?.id === c.chave ? ' indo' : ''}${travada ? ' travada' : ''}`} data-chave={c.chave} onPointerDown={travada ? undefined : iniciar({ tipo: 'producao', id: c.chave })}>
                {!travada && <Alca />}
                {!travada && (
                  <EscolhaNoBalao
                    className="coluna-destino mover-menu"
                    valor=""
                    fixo
                    icone={<Icone nome="mover" tam={17} traco={1.8} />}
                    rotulo={`Pôr ${claquete} em…`}
                    opcoes={destinos(c).map((d) => ({ id: d.valor, nome: d.rotulo, nota: d.grupo }))}
                    semOpcoes={semDestino(c)}
                    escolher={(v) => porEm(c, v)}
                    largura={300}
                  />
                )}
                <MioloDaClaquete c={c} comDia abrir={abrir}>
                  {travada && <SoParaLer motivo={travada} />}
                </MioloDaClaquete>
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
