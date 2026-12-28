import { SecaoDasEtiquetasDaEdicao } from './EtiquetasDaConfiguracao';
import { useState } from 'react';
import { souAdministrador, type NomeNovoDaPauta } from '../dados/armazenamento';
import { Icone } from './icones';
import { Vagas } from './vagas';
import { DOS_TURNOS, oQueMudaNosTurnos, turnosArrumados, type QualTurno } from '../modelo/turnos';
import type { TurnoDaEscala } from '../modelo/escala';
import type { CodigoDeVersao } from '../modelo/codigosDeVersao';
import { ListaDosTurnos } from './TurnosDaConfiguracao';
import { SecaoDaEscalaDaArte } from './EscalaDaArteDaConfiguracao';
import { EstadoDoCartao, ListaDosHorarios } from './CartaoDoTeamsDaConfiguracao';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { FormDaIlha, ICONE_DAS_ILHAS, IlhasRepetidas, type EstadoDasIlhas } from './IlhasNosCadastros';
import { emOrdem, ilhasRepetidas, rotuloDaIlha } from '../modelo/ilhas';
import { BotaoDeIncluir, NadaNaBusca } from './pecas';
import { CabecaDaPagina, SecaoDaConfiguracao, casaComABusca, plural } from './pecasDaConfiguracao';
import type { ResumoDaPagina } from './ColunaDaConfiguracao';
import type { NomeIcone } from './icones';
import type { EstadoDaConfiguracao } from './estadoDaConfiguracao';
import { usePassada } from './passadaDasTelas';
import './configuracao.css';

/* As páginas Edição e Design da Configuração (#368, eram a Pauta e escala do #218; a Arte virou Design, pedido do
   usuário em 12/12/2026): na Edição, os turnos da edição, as ilhas, as etiquetas, o cartão do Teams e os códigos de
   versão (#442); no Design, os turnos do design e a escala do design. */

const AJUDA_DOS_TURNOS: Record<QualTurno, string> = {
  edicao:
    'Os turnos da edição: os da escala, do Montar a pauta e da Pauta, na ordem da grade, cada um com o horário padrão de uma posição nova (a posição pode ter o seu). Sem nada salvo, valem os de fábrica. Tirar um turno não apaga nada: os dias já montados continuam com as posições dele.',
  arte: 'Os turnos do design, que são outros: cada um com o seu horário. Sem nada salvo, valem os de fábrica (Manhã, das 7h às 16h, e Noite, das 16h às 0h30). São os da escala do design, logo abaixo.',
  plantao:
    'Os horários do plantão do design: no plantão, cada pessoa tem o seu no dia, escolhido daqui (ou escrito à mão, enquanto o padrão não fecha). Ainda estão em teste: quando o padrão fechar, basta ajustar a lista. Tirar um não muda os plantões já marcados.',
};

/** O id e o nome da seção de cada lista de turnos. */
const ID_DA_SECAO: Record<QualTurno, { id: string; secao: string; icone: NomeIcone }> = { edicao: { id: 'cfg-turnos', secao: 'turnos', icone: 'relogio' }, arte: { id: 'cfg-turnos-arte', secao: 'turnos-arte', icone: 'relogio' }, plantao: { id: 'cfg-turnos-plantao', secao: 'turnos-plantao', icone: 'sirene' } };

/** Quantas mudanças o rascunho de uma lista de turnos tem diante da salva (0: nenhuma). */
export function mudancasNosTurnos(rascunho: TurnoDaEscala[] | null, salvo: TurnoDaEscala[] | undefined) {
  if (!rascunho || !salvo) return 0;
  const arrumados = turnosArrumados(rascunho);
  if (JSON.stringify(arrumados) === JSON.stringify(salvo)) return 0;
  return Math.max(1, oQueMudaNosTurnos(arrumados, salvo).length);
}

/** Uma das seções de turnos (#124, #175, #384): o mesmo topo e a mesma lista, com o nome e a ajuda de cada uma. */
export function SecaoDosTurnos({ qual, secao, rascunho, podeMudar, mudar }: { qual: QualTurno; secao: { salvo: TurnoDaEscala[]; deFabrica: boolean }; rascunho: TurnoDaEscala[]; podeMudar: boolean; mudar: (t: TurnoDaEscala[]) => void }) {
  const { id, secao: nome, icone } = ID_DA_SECAO[qual];
  return (
    <SecaoDaConfiguracao id={id} secao={nome} icone={icone} titulo={DOS_TURNOS[qual].titulo} ajuda={AJUDA_DOS_TURNOS[qual]} conta={{ n: secao.salvo.length, rotulo: plural(secao.salvo.length, 'turno', 'turnos') }} resumo={secao.deFabrica ? 'os de fábrica' : ''} mudaNoComputador>
      <ListaDosTurnos qual={qual} turnos={rascunho} podeMudar={podeMudar} mudar={mudar} />
    </SecaoDaConfiguracao>
  );
}

const AJUDA_DOS_CODIGOS =
  'Os códigos das versões da chamada que o PROMeiro aceita, cada um com o que quer dizer. A Pauta manda, mas só vale o código que está nesta lista: o que não está nela fica no nome da claquete e não é versão. As letras M, D, P, N, A e H combinam entre si (AH, PNAH); os outros códigos são inteiros. Só o admin muda; sem nada salvo, valem os de fábrica.';

/** Os códigos de versão (#442) na lista dos turnos (ListaDosTurnos com qual="versoes"): o código no lugar do nome, o
    que quer dizer no lugar do horário. */
const comoLinhas = (codigos: readonly CodigoDeVersao[]): TurnoDaEscala[] => codigos.map((c) => ({ id: c.id, nome: c.codigo, horario: c.significado }));
const deLinhas = (linhas: readonly TurnoDaEscala[]): CodigoDeVersao[] => linhas.map((l) => ({ id: l.id, codigo: l.nome, significado: l.horario }));

/** O universo dos códigos de versão (#442): todos da página leem; só o admin muda. */
function SecaoDosCodigos({ secao, rascunho, podeMudar, mudar }: { secao: { salvo: CodigoDeVersao[]; deFabrica: boolean }; rascunho: CodigoDeVersao[]; podeMudar: boolean; mudar: (c: CodigoDeVersao[]) => void }) {
  return (
    <SecaoDaConfiguracao id="cfg-versoes" icone="etapas" titulo="Códigos de versão" ajuda={AJUDA_DOS_CODIGOS} conta={{ n: secao.salvo.length, rotulo: plural(secao.salvo.length, 'código', 'códigos') }} resumo={secao.deFabrica ? 'os de fábrica' : ''} mudaNoComputador>
      <ListaDosTurnos qual="versoes" turnos={comoLinhas(rascunho)} podeMudar={podeMudar} mudar={(linhas) => mudar(deLinhas(linhas))} />
    </SecaoDaConfiguracao>
  );
}

const AJUDA_DO_TEAMS =
  'O PROMeiro manda ao Teams o cartão da pauta publicada nestes horários (no relógio de São Paulo): a pauta por turno, os avisos, o recado do dia e o link para a Pauta. Republicar um dia que já foi manda "pauta alterada", com o que mudou. O endereço do fluxo fica na Configuração › Teams; sem ele, nada é mandado. Sem nada salvo, valem os horários do n8n.';


/* ---------- as ilhas (#124), agrupadas pelo tipo ---------- */

/** O desenho do ícone das ilhas, o mesmo da aba dos Cadastros. */
const DesenhoDaIlha = () => (
  <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONE_DAS_ILHAS} />
  </svg>
);

/** As ilhas na Edição (#218, #368): uma linha por tipo, com os números em pílulas (a repetida, tingida) e o "+" do
    tipo. Clicar numa pílula abre a ilha no formulário dos Cadastros (o mesmo), com o Remover; o "+" abre a nova. As
    repetidas de antes da regra pedem para juntar no alto, como nos Cadastros. */
function SecaoDasIlhas({ estado, busca, podeMudar }: { estado: EstadoDasIlhas; busca: string; podeMudar: boolean }) {
  const { dados, falha, mudando, abrir, setForm } = estado;
  const [aberto, setAberto] = useState(false);
  const ilhas = emOrdem(dados?.ilhas ?? []).filter((i) => casaComABusca(busca, rotuloDaIlha(i), i.nome, i.tipo));
  const repetidas = new Set(ilhasRepetidas(dados?.ilhas ?? []).flat().map((i) => i.id));
  const tipos = [...new Set(ilhas.map((i) => i.tipo))];
  const pode = podeMudar && !!dados?.podeCadastrar;
  return (
    <SecaoDaConfiguracao
      id="cfg-ilhas"
      icone="tela"
      titulo="Ilhas"
      ajuda="As salas de edição, para escolher a ilha de cada posição da escala da edição (no Montar a pauta). AVID 46, ILHA 46 e só 46 são a mesma sala. Ficam no PROMeiro, não vão ao Teable nem ao Trello. Remover não tira a ilha das posições que já a tinham."
      conta={dados ? { n: dados.ilhas.length, rotulo: plural(dados.ilhas.length, 'sala', 'salas') } : undefined}
      cor={falha ? 'falta' : repetidas.size ? 'tem' : 'ok'}
      resumo={dados ? '' : falha ? 'não consegui ler' : 'lendo…'}
      mudaNoComputador
    >
        {falha && <p className="cfg-falha">{falha}</p>}
        {!busca && <IlhasRepetidas estado={estado} />}
        {dados && !dados.ilhas.length && <p className="cfg-nota">Nenhuma ilha cadastrada ainda.</p>}
        {tipos.map((t) => (
          <div key={t} className="cfg-ilhas-tipo" data-tipo={t}>
            <span className="cfg-ilhas-rotulo">{t}</span>
            <span className="cfg-ilhas-pilulas">
              {ilhas
                .filter((i) => i.tipo === t)
                .map((i) =>
                  pode ? (
                    <button key={i.id} type="button" className={`cfg-ilha ${repetidas.has(i.id) ? 'repetida' : ''}`} aria-pressed={mudando === i.id} title={`${rotuloDaIlha(i)}${i.nome ? ` · ${i.nome}` : ''}: mudar ou remover`} onClick={() => (abrir(i), setAberto(true))}>
                      {i.numero}
                    </button>
                  ) : (
                    <span key={i.id} className={`cfg-ilha ${repetidas.has(i.id) ? 'repetida' : ''}`} title={i.nome || undefined}>
                      {i.numero}
                    </span>
                  ),
                )}
              {pode && (
                <button type="button" className="cfg-ilha mais" aria-label={`Nova ilha ${t}`} title={`Nova ilha ${t}`} onClick={() => (abrir(null), setForm({ tipo: t, numero: '', nome: '' }), setAberto(true))}>
                  +
                </button>
              )}
            </span>
          </div>
        ))}
        {pode && !tipos.length && !busca && (
          <div className="cfg-mais">
            <BotaoDeIncluir onClick={() => (abrir(null), setAberto(true))}>
              + Nova ilha
            </BotaoDeIncluir>
          </div>
        )}
        {pode && aberto && <FormDaIlha estado={estado} desenho={<DesenhoDaIlha />} fechar={() => setAberto(false)} />}
    </SecaoDaConfiguracao>
  );
}

/** Os nomes que a pauta não reconhece (#220): os editores escritos na pauta que não estão no cadastro do Teable. As keys
    e os apelidos das pessoas ficam só no Teable: aqui só o aviso, com "Abrir no Teable" (a tabela dos editores) e, para
    quem cuida dos cadastros, o ignorar. As mesmas peças do "Precisa de você" das Pessoas. */
export function NomesQueAPautaNaoReconhece({ nomes, teable, ignorar }: { nomes: NomeNovoDaPauta[]; teable: string; ignorar?: (nome: string) => void }) {
  const diaCurto = (dia: string) => `${Number(dia.slice(8, 10))}/${Number(dia.slice(5, 7))}`;
  return (
    <Vagas itens={nomes.length ? ['nomes'] : []} chave={(k) => k}>
      {() => (
        <div className="cfg-precisa cfg-nomes-novos" role="region" aria-label="Nomes que a pauta não reconhece">
          <div className="cfg-precisa-topo">
            <h2>Nomes que a pauta não reconhece</h2>
            <span>os editores e as keys ficam no Teable</span>
          </div>
          <ul className="cfg-precisa-lista">
            <Vagas como="li" itens={nomes} chave={(n) => n.nome}>
              {(n) => (
                <div className="cfg-precisa-l" data-nome={n.nome}>
                  <span className="cfg-precisa-t">
                    <strong>{n.nome}</strong>
                    <span>{[`na escala de ${n.dias.slice(0, 4).map((d) => diaCurto(d.dia)).join(', ')}${n.dias.length > 4 ? '…' : ''}`, n.sugestao && `parece ${n.sugestao.nome}`].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="cfg-exc-acoes">
                    {teable ? (
                      <a className="botao cfg-no-teable" href={teable} target="_blank" rel="noreferrer">
                        Abrir no Teable <Icone nome="seta" tam={12} />
                      </a>
                    ) : (
                      <span className="cfg-no-teable-sem" title={souAdministrador() ? 'Sem o endereço do Teable (TEABLE_LINK)' : 'Sem o endereço do Teable'}>
                        na tabela dos editores do Teable
                      </span>
                    )}
                    {ignorar && (
                      <button type="button" className="botao-texto" onClick={() => ignorar(n.nome)}>
                        ignorar
                      </button>
                    )}
                  </span>
                </div>
              )}
            </Vagas>
          </ul>
        </div>
      )}
    </Vagas>
  );
}

/** A página Edição (#368, era a Pauta e escala do #218), de quem monta a pauta: os turnos da edição, as ilhas (de quem
    cuida delas), as etiquetas da edição, o cartão do Teams e a Correção de grafia ao lado. A busca da lupa acha o
    turno, a ilha, a etiqueta ou o horário. */
export function PaginaDaEdicao({ e, ilhas, resumo, celular, nomesNovos, avisar = () => {}, grafia }: { e: EstadoDaConfiguracao; resumo: ResumoDaPagina; ilhas: EstadoDasIlhas; celular: boolean; nomesNovos?: { nomes: NomeNovoDaPauta[]; teable: string; ignorar?: (nome: string) => void }; avisar?: (texto: string) => void; grafia?: () => void }) {
  const [busca, setBusca] = useBuscaDaTela();
  const p = e.daPauta;
  // os turnos da edição, da Escala da edição (os outros os leem, #380); o cartão do Teams, da pauta (#373)
  const turnos = e.veSecao.turnos || e.veSecao.teams;
  const veEdicao = e.veSecao.turnos && veOsTurnos(busca, e.rascunhoTurnos, 'turnos da edição');
  const veIlhas = !ilhas.dados || ilhas.dados.ilhas.some((i) => casaComABusca(busca, rotuloDaIlha(i), i.nome, i.tipo)) || casaComABusca(busca, 'ilhas');
  const veTeams = e.veSecao.teams && !!e.rascunhoTeams && (casaComABusca(busca, 'cartão do teams') || e.rascunhoTeams.some((h) => casaComABusca(busca, h.hora)));
  const veGrafia = !!grafia && casaComABusca(busca, 'correção de grafia claquete versão atrações parecidas');
  const veCodigos = !!p && !!e.rascunhoVersoes && (casaComABusca(busca, 'códigos de versão') || e.rascunhoVersoes.some((c) => casaComABusca(busca, c.codigo, c.significado)));
  return (
    <>
      <CabecaDaPagina titulo="Edição" quem="quem tem pauta ou escala" resumo={resumo} />
      <BuscaDaTela valor={busca} mudar={setBusca} ativa dica="Buscar turno, ilha, etiqueta, horário ou código" rotulo="Buscar na Edição" />
      {nomesNovos && !busca && <NomesQueAPautaNaoReconhece nomes={nomesNovos.nomes} teable={nomesNovos.teable} ignorar={celular ? undefined : nomesNovos.ignorar} />}
      {turnos && !p ? (
        <p className="cfg-lendo">Lendo…</p>
      ) : (
        <div className="cfg-grade">
          {veEdicao && p && e.rascunhoTurnos && <SecaoDosTurnos qual="edicao" secao={p.turnos} rascunho={e.rascunhoTurnos} podeMudar={e.podeMudarSecao.turnos} mudar={e.setRascunhoTurnos} />}
          {veIlhas && <SecaoDasIlhas estado={ilhas} busca={busca} podeMudar={!celular} />}
          {/* as etiquetas da edição (#237): quem monta a pauta edita a lista */}
          <SecaoDasEtiquetasDaEdicao busca={busca} avisar={avisar} />
          {veTeams && p && e.rascunhoTeams && (
            <SecaoDaConfiguracao
              id="cfg-teams"
              icone="fala"
              titulo="Cartão do Teams"
              ajuda={AJUDA_DO_TEAMS}
              conta={{ n: p.teams.horarios.length, rotulo: plural(p.teams.horarios.length, 'horário', 'horários') }}
              cor={p.teams.falta.length || (p.teams.ultimo && !p.teams.ultimo.ok) ? 'falta' : 'ok'}
              resumo={p.teams.deFabrica ? 'os do n8n' : ''}
              mudaNoComputador
            >
              <EstadoDoCartao teams={p.teams} />
              <ListaDosHorarios horarios={e.rascunhoTeams} podeMudar={e.podeMudarSecao.teams} mudar={e.setRascunhoTeams} />
            </SecaoDaConfiguracao>
          )}
          {veCodigos && p && e.rascunhoVersoes && <SecaoDosCodigos secao={p.versoes} rascunho={e.rascunhoVersoes} podeMudar={e.podeMudarSecao.versoes} mudar={e.setRascunhoVersoes} />}
          {/* a Correção de grafia (#267): a página ao lado, de quem tem a manutenção */}
          {veGrafia && (
            <SecaoDaConfiguracao
              id="cfg-grafia"
              icone="borracha"
              titulo="Correção de grafia"
              ajuda="As claquetes da Pauta com o código de versão fora do padrão, de → para, e as atrações que parecem ser a mesma. Marque, aplique e desfaça."
              resumo="o padrão das versões"
              extra={
                <button type="button" className="botao-texto cfg-abrir" onClick={grafia}>
                  Abrir
                </button>
              }
            />
          )}
          {busca && !veEdicao && !veIlhas && !veTeams && !veCodigos && !veGrafia && <NadaNaBusca termo={busca} onde="na Edição" />}
        </div>
      )}
    </>
  );
}

/** A página Design (#368, era parte da Pauta e escala; chamava Arte até 12/12/2026): os turnos do design (de quem tem a
    escala do design, #373) e a escala do design (#224: todos veem, quem tem a escala do design muda), com a folga, as
    férias, a troca e o plantão. A busca da lupa acha o turno, o horário ou a pessoa do design. */
export function PaginaDoDesign({ e, resumo, celular, avisar = () => {} }: { e: EstadoDaConfiguracao; resumo: ResumoDaPagina; celular: boolean; avisar?: (texto: string) => void }) {
  const [busca, setBusca] = useBuscaDaTela();
  const [achouNaArte, setAchouNaArte] = useState(true);
  const p = e.daPauta;
  // os turnos da arte são da escala da arte (#373); quem tem a pauta ou a Escala da edição os lê (#380)
  const turnos = e.veSecao.turnosDaArte;
  const veArte = turnos && veOsTurnos(busca, e.rascunhoDaArte, 'turnos do design');
  // os turnos de plantão (#384): da escala da arte, como os turnos da arte
  // a passada das telas: a escala antes dos turnos, menos na equipe sem nenhum turno, que começa por eles; decide ao
  // abrir a página, e o primeiro turno que entra não muda nada de lugar
  const proposta = usePassada('design');
  const nTurnos = p?.turnosDaArte.salvo.length;
  const [semTurnosAoAbrir, setSemTurnosAoAbrir] = useState<boolean | null>(null);
  if (semTurnosAoAbrir === null && nTurnos !== undefined) setSemTurnosAoAbrir(nTurnos === 0);
  const escalaPrimeiro = proposta && !semTurnosAoAbrir;
  const escala = <SecaoDaEscalaDaArte key="escala" busca={busca} celular={celular} avisar={avisar} aoAchar={setAchouNaArte} />;
  const vePlantao = e.veSecao.turnosDePlantao && veOsTurnos(busca, e.rascunhoDePlantao, 'turnos de plantão');
  return (
    <>
      <CabecaDaPagina titulo="Design" quem="quem tem pauta ou escala" resumo={resumo} />
      <BuscaDaTela valor={busca} mudar={setBusca} ativa dica="Buscar turno, horário ou designer" rotulo="Buscar no Design" />
      {turnos && !p ? (
        <p className="cfg-lendo">Lendo…</p>
      ) : (
        <div className="cfg-grade">
          {escalaPrimeiro && escala}
          {veArte && p && e.rascunhoDaArte && <SecaoDosTurnos qual="arte" secao={p.turnosDaArte} rascunho={e.rascunhoDaArte} podeMudar={e.podeMudarSecao.turnosDaArte} mudar={e.setRascunhoDaArte} />}
          {vePlantao && p && e.rascunhoDePlantao && <SecaoDosTurnos qual="plantao" secao={p.turnosDePlantao} rascunho={e.rascunhoDePlantao} podeMudar={e.podeMudarSecao.turnosDePlantao} mudar={e.setRascunhoDePlantao} />}
          {!escalaPrimeiro && escala}
          {busca && !achouNaArte && !veArte && !vePlantao && <NadaNaBusca termo={busca} onde="no Design" />}
        </div>
      )}
    </>
  );
}

/** A busca acha a seção de turnos pelo nome dela, ou por um turno (o nome ou o horário). */
const veOsTurnos = (busca: string, lista: TurnoDaEscala[] | null, titulo: string) => !!lista && (casaComABusca(busca, titulo) || lista.some((t) => casaComABusca(busca, t.nome, t.horario)));
