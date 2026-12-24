/* A lista única "Para escalar": as claquetes sem editor. A que já tem dia mostra o dia e abre o card; as do dia aberto
   vêm primeiro, depois as dos outros dias, depois as sem dia. É a `ClaquetesDasProducoes` da Pauta, com as mesmas peças e
   classes; na implementação, o dia, o designer e o clique viram opções dela. */
import { useContext, useState } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { motivoDaClaquete } from '../../../src/dados/armazenamento';
import { ROTULO_DA_ETAPA_NA_PAUTA, type ClaqueteParaEscolher, type LinhaDaPauta } from '../../../src/modelo/pauta';
import { semAcento } from '../../../src/modelo/vocabularios';
import type { ItemArrastado } from '../../../src/ui/arrastar';
import { BolinhasDaArte } from '../../../src/ui/BolinhasDaArte';
import { Alca, BuscaNoMontar, EscolherDestino, SoParaLer, type Destino } from '../../../src/ui/ColunaDaPauta';
import { BolinhaDeEstado, NadaNaBusca } from '../../../src/ui/pecas';
import { useFaixaDaSanfona } from '../../../src/ui/SanfonaDaSemana';
import { Vagas } from '../../../src/ui/vagas';
import './listaParaEscalar.css';

export type ClaqueteDaLista = ClaqueteParaEscolher & {
  /** a claquete como aparece, com o código das versões quando ele está ligado */
  naTela: string;
  designers: readonly string[];
  /** a linha sem editor da pauta, quando a claquete já tem dia, e o dia escrito ("SÁB 26") */
  linha?: LinhaDaPauta;
  dia?: string;
};
/** Quantas aparecem antes do "mostrar todas": a lista fecha em duas fileiras no computador. */
const FECHADA = { celular: 4, tablet: 6, computador: 10 };

export const ListaParaEscalar = pecaNova('Para escalar numa lista só', function ListaParaEscalar({ claquetes, erro, destinos, porEm, abrir, arraste: { iniciar, arrastado } }: {
  claquetes: readonly ClaqueteDaLista[];
  erro: string;
  /** os editores que podem receber a claquete: os do dia dela ou os do dia aberto */
  destinos: (c: ClaqueteDaLista) => readonly Destino[];
  porEm: (c: ClaqueteDaLista, valor: string) => void;
  abrir: (linha: LinhaDaPauta, origem: HTMLElement) => void;
  arraste: { iniciar: (item: ItemArrastado) => (e: React.PointerEvent<HTMLElement>) => void; arrastado: ItemArrastado | null };
}) {
  const termo = useContext(BuscaNoMontar);
  const [todas, setTodas] = useState(false);
  const cabem = FECHADA[useFaixaDaSanfona()];
  const batem = claquetes.filter((c) => !termo || semAcento(`${c.naTela} ${c.pracas.join(' ')} ${c.designers.join(' ')}`).includes(termo));
  const vistas = termo || todas ? batem : batem.slice(0, cabem);
  return (
    <section className="coluna-caixa coluna-producoes" aria-label="Para escalar">
      <h2 className="coluna-rotulo">
        Para escalar{' '}
        <span className="coluna-n">
          <span className="algarismos">{claquetes.length}</span>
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
            return (
              <div className={`coluna-claquete coluna-producao sem-mais${arrastado?.id === c.chave ? ' indo' : ''}${travada ? ' travada' : ''}`} data-chave={c.chave} onPointerDown={travada ? undefined : iniciar({ tipo: 'producao', id: c.chave })}>
                {!travada && <Alca />}
                {!travada && <EscolherDestino className="mover-menu" soIcone titulo={`Pôr ${c.naTela} em…`} destinos={destinos(c)} escolher={(v) => porEm(c, v)} />}
                <span className="coluna-claquete-corpo pr-para-escalar-corpo" {...doCard}>
                  <span className="mono">{c.naTela}</span>
                  <span className="coluna-leitura coluna-etapa">
                    <BolinhaDeEstado estado={c.etapa} />
                    <span>
                      {c.dia && <b className="pr-dia-marcado">{c.dia}</b>}
                      {c.dia && ' · '}
                      {[ROTULO_DA_ETAPA_NA_PAUTA[c.etapa], c.pracas.join(', '), c.noTrello && !c.dia && 'no Trello', c.dia && !c.designers.length && c.etapa !== 'entregue' && 'sem designer'].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  {travada && <SoParaLer motivo={travada} />}
                </span>
                {c.designers.length > 0 && <BolinhasDaArte arte={c.naTela} designers={c.designers} pessoaDe={(nome) => ({ nome, email: '', papel: 'Designer' })} />}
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
