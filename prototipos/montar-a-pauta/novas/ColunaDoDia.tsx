/* A coluna do Montar a pauta: "Para distribuir", "Em produção", "Sem escala", "Ausentes" e "De fora", os cinco no mesmo
   cartão dos turnos (a mesma cabeça, o mesmo recuo e os itens separados por um fio). A claquete é uma peça só nas duas
   listas, e a pessoa é a pílula do app. A lógica de cada grupo é a de src/ui/ColunaDaPauta.tsx. */
import { useContext, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { lerAusencias, motivoDaClaquete } from '../../../src/dados/armazenamento';
import { primeiroNome } from '../../../src/dados/cores';
import { motivoDaAusencia, type Ausencia, type DemandaParaDistribuir } from '../../../src/modelo/ausencias';
import { lerDemanda, type TurnoDaEscala } from '../../../src/modelo/escala';
import { ROTULO_DA_ETAPA_NA_PAUTA, type ClaqueteParaEscolher, type DeForaDaPauta } from '../../../src/modelo/pauta';
import { semAcento } from '../../../src/modelo/vocabularios';
import type { ItemArrastado } from '../../../src/ui/arrastar';
import { AusenciasDoDia } from '../../../src/ui/AusenciasDaPauta';
import { Alca, BuscaNoMontar, EscolherDestino, SoParaLer, TravaDaClaquete, type Arraste, type Destino } from '../../../src/ui/ColunaDaPauta';
import { Icone } from '../../../src/ui/icones';
import { BolinhaDeEstado, Conta, NadaNaBusca } from '../../../src/ui/pecas';
import { Vagas } from '../../../src/ui/vagas';
import { PessoaDaPauta } from './PecasDaPauta';
import './colunaDoDia.css';

/** O que a Produção diz da claquete, na linha de baixo do nome. */
export type DaProducao = Pick<ClaqueteParaEscolher, 'etapa' | 'pracas' | 'noTrello'>;

function Grupo({ titulo, rotulo = titulo, n, acao, dica, recebe, solta, className = '', children }: { titulo: string; rotulo?: string; n: number | null; acao?: ReactNode; dica?: string; recebe?: 'indo' | 'sobre'; solta?: string; className?: string; children?: ReactNode }) {
  return (
    <section className={`pr-cartao pr-grupo ${className}`.trim()} aria-label={rotulo} data-solta={solta} data-recebe={recebe}>
      <header className="pr-cartao-cabeca" title={dica}>
        <h3 className="pr-cartao-titulo">{titulo}</h3>
        {n !== null && <Conta n={n} rotulo={`${n} em ${titulo}`} />}
        <span className="pr-cartao-acao">{acao}</span>
      </header>
      {children}
    </section>
  );
}

/**
 * Uma claquete da coluna: o nome com o código das versões e, embaixo, a etapa com a bolinha, a praça e o "no Trello". As
 * ações ficam no mesmo lugar nas duas listas: o "Mover para…" e, na ponta, o "+" ou o "×".
 */
function ClaqueteDaColuna({ id, tipo, nome, producao, deQuem, semData, travada, arraste, destinos, titulo, levar, acao }: { id: string; tipo: 'lista' | 'producao'; nome: string; producao?: DaProducao; deQuem?: string; semData?: boolean; travada: string | null; arraste: Arraste; destinos: readonly Destino[]; titulo: string; levar: (destino: string) => void; acao?: ReactNode }) {
  const termo = useContext(BuscaNoMontar);
  const fora = !!termo && !semAcento(nome).includes(termo) && tipo === 'lista';
  const indo = arraste.arrastado?.tipo === tipo && arraste.arrastado.id === id;
  return (
    <div className={`pr-linha pr-claquete-linha${travada ? ' pr-travada' : ''}${indo ? ' pr-indo' : ''}${fora ? ' fora-da-busca' : ''}`} data-id={id} onPointerDown={travada ? undefined : arraste.iniciar({ tipo, id })}>
      {!travada && <Alca />}
      <span className="pr-linha-corpo">
        <span className="pr-linha-nome">{nome}</span>
        <span className="pr-linha-nota">
          {producao && <BolinhaDeEstado estado={producao.etapa} />}
          <span>{[producao && ROTULO_DA_ETAPA_NA_PAUTA[producao.etapa], producao?.pracas.join(', '), producao?.noTrello && 'no Trello', deQuem && `era de ${primeiroNome(deQuem)}`].filter(Boolean).join(' · ')}</span>
          {semData && <span className="montar-alerta">sem data</span>}
        </span>
        {travada && <SoParaLer motivo={travada} />}
      </span>
      {!travada && (
        <span className="pr-linha-acoes">
          <EscolherDestino className="pr-mover" soIcone titulo={titulo} destinos={destinos} escolher={levar} />
          {acao}
        </span>
      )}
    </div>
  );
}

interface PropsDoParaDistribuir {
  dia: string;
  itens: readonly DemandaParaDistribuir[];
  producaoDe: (texto: string) => DaProducao | undefined;
  tirar: (id: string) => void;
  destinos: readonly Destino[];
  mover: (id: string, destino: string) => void;
  arraste: Arraste;
  distribuir: () => void;
  /** por que o Distribuir está desligado; '' quando dá */
  porQueNao: string;
}

export const ParaDistribuirNovo = pecaNova('para distribuir', function ParaDistribuirNovo({ dia, itens, producaoDe, tirar, destinos, mover, arraste, distribuir, porQueNao }: PropsDoParaDistribuir) {
  const trava = useContext(TravaDaClaquete);
  const { arrastado, sobre } = arraste;
  return (
    <Grupo
      titulo="Para distribuir"
      n={itens.length}
      solta="lista"
      recebe={sobre === 'lista' ? 'sobre' : arrastado?.tipo === 'demanda' || arrastado?.tipo === 'producao' ? 'indo' : undefined}
      acao={
        <button type="button" className="botao" disabled={!itens.length || !!porQueNao} title={itens.length ? porQueNao || 'Põe cada claquete num editor, pela continuidade, pela carga e pelo sorteio' : 'Nenhuma claquete para distribuir'} onClick={distribuir}>
          Distribuir
        </button>
      }
    >
      <ul className="pr-itens">
        <Vagas como="li" itens={itens} chave={(d) => d.id}>
          {(d) => {
            const l = lerDemanda(d.texto, dia);
            const nome = d.deQuem ? `Já distribuí ${d.texto}` : `Tirar ${d.texto} de Para distribuir`;
            return (
              <ClaqueteDaColuna
                id={d.id}
                tipo="lista"
                nome={d.texto}
                producao={producaoDe(d.texto)}
                deQuem={d.deQuem}
                semData={l.tipo === 'claquete' && !l.data}
                travada={trava(d.texto)}
                arraste={arraste}
                destinos={destinos}
                titulo={`Mover ${d.texto} para…`}
                levar={(v) => mover(d.id, v)}
                acao={
                  <button type="button" className="botao-icone pequeno" title={d.deQuem ? 'Já distribuí' : 'Tirar de Para distribuir'} aria-label={nome} onClick={() => tirar(d.id)}>
                    <Icone nome="fechar" tam={13} />
                  </button>
                }
              />
            );
          }}
        </Vagas>
      </ul>
    </Grupo>
  );
});

/** Quantas claquetes a lista mostra antes do "mostrar todas" (com a busca, todas as que batem). */
const NA_LISTA = 8;

export const EmProducao = pecaNova('em produção', function EmProducao({ claquetes, erro, escolher, destinos, porEm, arraste }: { claquetes: readonly ClaqueteParaEscolher[] | null; erro: string; escolher: (c: ClaqueteParaEscolher) => void; destinos: readonly Destino[]; porEm: (c: ClaqueteParaEscolher, destino: string) => void; arraste: Arraste }) {
  const termo = useContext(BuscaNoMontar);
  const [todas, setTodas] = useState(false);
  const batem = (claquetes ?? []).filter((c) => !termo || semAcento(`${c.claquete} ${c.pracas.join(' ')}`).includes(termo));
  const vistas = termo || todas ? batem : batem.slice(0, NA_LISTA);
  return (
    <Grupo titulo="Em produção" n={claquetes?.length ?? null} dica="As claquetes das Produções que entraram perto do dia">
      {erro && (
        <p className="pr-grupo-texto aus-erro" role="alert">
          {erro}
        </p>
      )}
      {!!termo && !!claquetes?.length && !batem.length && <NadaNaBusca termo={termo} className="pr-grupo-texto" />}
      <ul className="pr-itens">
        <Vagas como="li" itens={vistas} chave={(c) => c.chave}>
          {(c) => (
            <ClaqueteDaColuna
              id={c.chave}
              tipo="producao"
              nome={c.claquete}
              producao={c}
              travada={motivoDaClaquete(c.pracas)}
              arraste={arraste}
              destinos={destinos}
              titulo={`Pôr ${c.claquete} em…`}
              levar={(v) => porEm(c, v)}
              acao={
                <button type="button" className="botao-icone pequeno" title="Pôr em Para distribuir" aria-label={`Pôr ${c.claquete} em Para distribuir`} onClick={() => escolher(c)}>
                  <Icone nome="mais" tam={14} />
                </button>
              }
            />
          )}
        </Vagas>
      </ul>
      {!termo && batem.length > NA_LISTA && (
        <button type="button" className="botao-texto pr-grupo-texto" aria-expanded={todas} onClick={() => setTodas((x) => !x)}>
          {todas ? 'mostrar menos' : 'mostrar todas'}
        </button>
      )}
    </Grupo>
  );
});

/** O `useArrastar` não começa num botão, e a pílula é um: aqui ela conta como a linha, para a pessoa inteira arrastar. */
const pelaPilula = (iniciar: (e: PointerEvent<HTMLElement>) => void) => (e: PointerEvent<HTMLElement>) => {
  const naPilula = e.pointerType === 'mouse' && (e.target as HTMLElement).closest('.cu-pessoa');
  if (!naPilula) return iniciar(e);
  const { button, currentTarget, clientX, clientY, pointerId, pointerType } = e;
  iniciar({ button, currentTarget, target: currentTarget, clientX, clientY, pointerId, pointerType, preventDefault: () => e.preventDefault() } as unknown as PointerEvent<HTMLElement>);
};

export const SemEscalaNovo = pecaNova('sem escala', function SemEscalaNovo({ pessoas, xaras, destinos, escalar, arraste: { iniciar, arrastado } }: { pessoas: readonly string[] | null; xaras: ReadonlySet<string>; destinos: readonly Destino[]; escalar?: (editor: string, destino: string) => void; arraste: Arraste }) {
  return (
    <Grupo titulo="Sem escala" n={pessoas?.length ?? null}>
      <ul className="pr-pessoas">
        <Vagas como="li" itens={pessoas ?? []} chave={(nome) => nome}>
          {(nome) => (
            <div className={`pr-linha pr-pessoa-linha${arrastado?.tipo === 'pessoa' && arrastado.id === nome ? ' pr-indo' : ''}`} data-pessoa={nome} onPointerDown={escalar ? pelaPilula(iniciar({ tipo: 'pessoa', id: nome } satisfies ItemArrastado)) : undefined}>
              {escalar && <Alca />}
              <PessoaDaPauta nome={nome} papel="Editor · sem escala no dia" xara={xaras.has(primeiroNome(nome))} />
              {escalar && (
                <span className="pr-linha-acoes">
                  <EscolherDestino className="pr-mover" soIcone titulo={`Escalar ${nome} na…`} destinos={destinos} escolher={(v) => escalar(nome, v)} />
                </span>
              )}
            </div>
          )}
        </Vagas>
      </ul>
    </Grupo>
  );
});

/**
 * Quem está ausente no dia, com o motivo. O "+ marcar ausência", o diálogo, os avisos e a oferta de tirar do dia
 * publicado são os do `AusenciasDoDia`; dele, só a lista e o título não aparecem (na implementação, a lista daqui
 * entra no lugar da dele).
 */
export const AusentesNovo = pecaNova('ausentes', function AusentesNovo({ dia, turnos, editores, xaras, antes, mudou, foraNoDia, releitura, soLer }: { dia: string; turnos: readonly TurnoDaEscala[]; editores: readonly string[]; xaras: ReadonlySet<string>; antes: () => Promise<void>; mudou: () => void; foraNoDia: (dia: string, nomes: string[]) => void; releitura: number; soLer: boolean }) {
  const [fora, setFora] = useState<Ausencia[] | null>(null);
  const [vez, setVez] = useState(0);
  const avisar = useRef(foraNoDia);
  avisar.current = foraNoDia;
  const [chegou] = useState(() => (d: string, nomes: string[]) => {
    avisar.current(d, nomes);
    setVez((v) => v + 1);
  });
  useEffect(() => {
    let vivo = true;
    lerAusencias(dia).then((p) => vivo && setFora(p.fora), () => undefined);
    return () => {
      vivo = false;
    };
  }, [dia, releitura, vez]);
  return (
    <Grupo titulo="Ausentes" n={fora?.length ?? null} className="pr-ausentes">
      <ul className="pr-pessoas">
        <Vagas como="li" itens={fora ?? []} chave={(a) => a.id}>
          {(a) => (
            <div className="pr-linha pr-pessoa-linha">
              <PessoaDaPauta nome={a.editor} papel={['Editor', motivoDaAusencia(a), a.observacao].filter(Boolean).join(' · ')} xara={xaras.has(primeiroNome(a.editor))} />
              <span className="pr-ausente-motivo" title={a.observacao || undefined}>{motivoDaAusencia(a)}</span>
            </div>
          )}
        </Vagas>
      </ul>
      <AusenciasDoDia releitura={releitura} dia={dia} turnos={turnos} editores={editores} antes={antes} mudou={mudou} foraNoDia={chegou} soLer={soLer} />
    </Grupo>
  );
});

export const DeForaNovo = pecaNova('de fora', function DeForaNovo({ deFora, erro }: { deFora: readonly DeForaDaPauta[] | null | undefined; erro: string }) {
  const [aberta, setAberta] = useState(false);
  const itens = deFora ?? [];
  return (
    <Grupo
      titulo="De fora"
      rotulo="De fora da Pauta"
      n={deFora ? itens.length : null}
      dica="No Teable neste dia, fora da Pauta: as tarefas e as claquetes sem Produção. Publicar não apaga nada disso"
      acao={
        itens.length > 0 && (
          <button type="button" className="botao-texto" aria-expanded={aberta} onClick={() => setAberta((x) => !x)}>
            {aberta ? 'esconder' : 'ver'}
          </button>
        )
      }
    >
      {erro && <p className="pr-grupo-texto aus-erro">Não li o Teable deste dia: {erro}</p>}
      <ul className="pr-itens">
        <Vagas como="li" itens={aberta ? itens : []} chave={(d) => d.id}>
          {(d) => (
            <div className="pr-linha pr-claquete-linha">
              <span className="pr-linha-corpo">
                <span className="pr-linha-nome">{d.texto}</span>
                <span className="pr-linha-nota">{[d.tipo === 'tarefa' ? 'tarefa' : 'sem Produção', ...(d.editor ? [] : ['sem editor']), ...d.infos].join(' · ')}</span>
              </span>
              {d.editor && <PessoaDaPauta nome={d.editor} papel="Editor · no Teable" />}
            </div>
          )}
        </Vagas>
      </ul>
    </Grupo>
  );
});
