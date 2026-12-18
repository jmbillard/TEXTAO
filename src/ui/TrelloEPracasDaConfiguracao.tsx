import { useRef, useState, type ReactNode } from 'react';
import { temConector, type SecaoCard, type SecaoPracas } from '../dados/armazenamento';
import { CHAVE_DO_CAMPO, ONDE_DA_REGRA, PONTAS, CAMPO_PRACA, chaveDa, desfazerAMao, estadoDasPracas, pontasDa, type Ligacao, type LigacoesDasPracas, type Ponta, type QuadroLido } from '../modelo/ligarPeloNome';
import { ITENS_DO_CARD, NOME_DO_TIPO, type EstadoDoCard, type ItemDoCard, type LigacoesDoCard } from '../modelo/ligarOCard';
import { nomeDaPagina } from '../modelo/paginasDaConfiguracao';
import { ICONE_DA_PRACA, letrasDoTexto, palavraDaPraca, pracasNoFiltroDe, pracaSemOpcaoDoCard, problemaDasLetras, reconhecerPraca, soPeloCampo, type Praca, type PracasNoFiltro, type RegraDaPraca } from '../modelo/pracas';
import { Dobra } from './ArtesQueRecolhem';
import { EscolhaNoBalao, type OpcaoDaEscolha } from './BalaoDeEscolha';
import { OPCOES_DO_ICONE, SeloDaPraca, iconeDoSelo } from './SeloDaPraca';
import { BalaoDeEscolha, type OpcaoDoBalao } from './BalaoDeEscolha';
import { Icone } from './icones';
import { SeletorComIcones, type OpcaoDoSeletor } from './IconeDoSeletor';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { BotaoDeIncluir, NadaNaBusca } from './pecas';
import { Chips } from './pecasDosCadastros';
import { AvisoDoN8n, CabecaDaPagina, CartaoDeExcecao, ListaDeExcecoes, COMO_FOI, COR_DA_OPCAO, LinhaForaDoAr, TopoDaSecao, casaComABusca, comForaDoAr, plural } from './pecasDaConfiguracao';
import type { EstadoDaConfiguracao } from './estadoDaConfiguracao';
import './configuracao.css';
import { useDeslize } from './movimentoDasProducoes';

/* A página Trello e praças da Configuração (#218): as Praças (#72, #73) e os campos do Card (#74), ligados pelo
   nome no quadro do Trello. Sem o Trello nesta instância (#436, ADR 0013), é a página "Praças": só as praças e as regras
   delas, que são do PROMeiro; o Card (os campos do card no Trello) e tudo o que fala do quadro saem. */

const NOME_DA_PONTA: Record<Ponta, string> = { entrada: 'entrada', saida: 'saída', opcao: 'opção' };
/** A claquete de exemplo de cada praça: a palavra da regra na ponta certa; a padrão, sem palavra nenhuma. Na regra "tem
    a etiqueta" (#282), a claquete de sempre, com a etiqueta. */
function exemploDa(p: Praca): { claquete: string; etiqueta?: string } {
  const base = 'FESTA 3/11';
  if (p.regra?.palavras.length) return p.regra.onde === 'etiqueta' ? { claquete: base, etiqueta: p.regra.palavras[0] } : { claquete: p.regra.onde === 'fim' ? `${base} ${p.regra.palavras[0]}` : `${p.regra.palavras[0]} ${base}` };
  return { claquete: !p.padrao && p.tambem.length ? `${base} ${p.tambem[0]}` : base };
}
/** O exemplo como a linha mostra ("FESTA 3/11 + FILMES") e para onde o card dele vai: a praça sem opção no Trello que
    bate nele (#282) ou a praça da claquete. */
const textoDoExemplo = (ex: { claquete: string; etiqueta?: string }) => (ex.etiqueta ? `${ex.claquete} + ${ex.etiqueta}` : ex.claquete);
const destinoDoExemplo = (ex: { claquete: string; etiqueta?: string }, todas: readonly Praca[]) => {
  const sigla = pracaSemOpcaoDoCard({ claquete: ex.claquete, etiquetasDoTrello: ex.etiqueta ? [ex.etiqueta] : [] }, todas)?.sigla ?? reconhecerPraca(ex.claquete, todas);
  // #560: o exemplo diz as letras da praça, as do selo
  return todas.find((p) => p.sigla === sigla)?.letras ?? sigla;
};

/** A praça nova, como está sendo escrita: a regra vem das palavras (que seguem a sigla até serem mexidas). */
export interface Nova {
  sigla: string;
  nome: string;
  /** #560: as duas letras do selo, que acompanham a sigla enquanto ninguém mexeu nelas */
  letras: string;
  letrasSeguem: boolean;
  /** como o filtro das Produções mostra a praça: as letras ou o ícone */
  noFiltro: PracasNoFiltro;
  onde: RegraDaPraca['onde'];
  /** #560: cada palavra (ou expressão, "RIO VT") é um chip */
  palavras: string[];
  tambem: string[];
  /** as palavras acompanham a sigla enquanto ninguém mexeu nelas */
  palavrasSeguem: boolean;
  /** a praça sem opção no Trello (#282: só o bloco das Produções, com as listas que já existem) */
  semOpcao: boolean;
  /** o que foi escolhido à mão (as chaves à mão ficam no rascunho) */
  entrada: string;
  saida: string;
  opcao: string;
}
export const NOVA_VAZIA: Nova = { sigla: '', nome: '', letras: '', letrasSeguem: true, noFiltro: 'letras', onde: 'fim', palavras: [], tambem: [], palavrasSeguem: true, semOpcao: false, entrada: '', saida: '', opcao: '' };
const siglaDoTexto = (t: string) => t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
const pracaDaNova = (n: Nova): Praca => {
  const palavras = n.palavras;
  // "tem a etiqueta" é só da praça sem opção no Trello
  const onde = n.onde === 'etiqueta' && !n.semOpcao ? 'fim' : n.onde;
  return {
    sigla: n.sigla,
    nome: n.nome.trim() || n.sigla,
    letras: n.letras,
    icone: ICONE_DA_PRACA,
    noFiltro: n.noFiltro,
    padrao: false,
    regra: palavras.length ? { onde, palavras } : null,
    tambem: n.tambem,
    entrada: n.entrada,
    saida: n.saida,
    opcao: n.semOpcao ? '' : n.opcao,
    ...(n.semOpcao ? { semOpcao: true as const } : {}),
  };
};
/** O rascunho com a praça nova no fim: o que não foi ligado à mão, o PROMeiro liga pelo nome (um só) ou deixa vazio. */
export function comANova(r: LigacoesDasPracas, nova: Nova | null, quadro: QuadroLido | null): LigacoesDasPracas {
  if (!nova?.sigla) return r;
  const p = pracaDaNova(nova);
  const pelaMao = new Set(r.aMao);
  const comEla = { ...r, pracas: [...r.pracas, p] };
  return quadro ? desfazerAMao(comEla, quadro, pontasDa(p).map((ponta) => chaveDa(p.sigla, ponta)).filter((k) => !pelaMao.has(k))) : comEla;
}

/** O que se escolhe à mão: a lista (entrada ou saída de uma praça), a opção da praça ou o campo Praça. */
export interface Escolha {
  chave: string;
  sigla: string;
  ponta: Ponta | 'campo';
  ancora: DOMRect;
}

/* ---------- a seção Praças ---------- */

export interface PropsDaSecao {
  secao: SecaoPracas;
  /** o rascunho inteiro, com a praça nova */
  rascunho: LigacoesDasPracas;
  /** as praças que já existem (sem a nova): as que se arrastam e se editam */
  salvas: Praca[];
  nova: Nova | null;
  novaPraca: () => void;
  mudarNova: (m: Partial<Nova>) => void;
  desistirDaNova: () => void;
  /** as siglas que o n8n ainda não conhece: a praça nova e as salvas agora */
  n8n: string[];
  estado: ReturnType<typeof estadoDasPracas> | null;
  quadro: QuadroLido | null;
  podeMudar: boolean;
  verTudo: boolean;
  alternarVerTudo: () => void;
  editando: string | null;
  editar: (sigla: string | null) => void;
  mudarPraca: (sigla: string, m: Partial<Praca>) => void;
  tornarPadrao: (sigla: string) => void;
  mover: (de: number, para: number) => void;
  escolher: (e: Escolha) => void;
  desfazer: (chaves: string[]) => void;
}

const AJUDA_DAS_PRACAS =
  'O PROMeiro liga pelo nome a entrada de cada praça (a sigla ou uma palavra da regra + ENTRADA), a saída (+ SAÍDA, ENTREGUE ou PRONTO) e a opção no campo Praça. Aqui só aparece o que precisa de você. A ordem decide quando duas regras batem; a padrão vale quando a claquete não diz a praça.';
/** Sem o Trello (#436): as praças são só as regras, do PROMeiro. */
const AJUDA_DAS_PRACAS_SEM_TRELLO = 'A regra de cada praça diz, pela claquete, de que praça é o roteiro. A ordem decide quando duas regras batem; a padrão vale quando a claquete não diz a praça.';

export function SecaoDasPracas(props: PropsDaSecao) {
  const { secao, rascunho, estado, podeMudar, verTudo, alternarVerTudo } = props;
  const temProblema = !!estado?.excecoes.length;
  // #436: sem o Trello nesta instância, a seção não cobra o quadro nem mostra o erro de quem não o tem
  const comTrello = temConector('trello');
  const erro = comTrello ? secao.erro : undefined;
  return (
    <section className="cfg-secao" aria-labelledby="cfg-pracas">
      <TopoDaSecao
        id="cfg-pracas"
        // sem o Trello, a página já se chama Praças: a seção não repete o nome
        titulo={comTrello ? 'Praças' : 'Regras das praças'}
        ajuda={comTrello ? AJUDA_DAS_PRACAS : AJUDA_DAS_PRACAS_SEM_TRELLO}
        cor={erro || secao.foraDoAr ? 'falta' : temProblema ? 'tem' : 'ok'}
        conta={{ n: rascunho.pracas.length, rotulo: plural(rascunho.pracas.length, 'praça', 'praças') }}
        resumo={comForaDoAr(estado?.resumo ?? (comTrello ? 'sem o quadro do Trello' : ''), secao.foraDoAr)}
        verTudo={estado ? verTudo : null}
        alternarVerTudo={alternarVerTudo}
      />
      <div className="cfg-secao-corpo">
        {secao.foraDoAr && <LinhaForaDoAr f={secao.foraDoAr} />}
        {erro && <p className="cfg-falha">{erro}</p>}
        {estado && estado.excecoes.length > 0 && <Excecoes {...props} estado={estado} />}
        <ListaDasPracas {...props} podeMudar={podeMudar} />
        {props.n8n.length > 0 && <AvisoDoN8n siglas={props.n8n} />}
        {podeMudar && !props.nova && (
          <div className="cfg-mais">
            <BotaoDeIncluir onClick={props.novaPraca}>
              + Nova praça
            </BotaoDeIncluir>
          </div>
        )}
        {verTudo && estado && <TudoDasPracas {...props} estado={estado} />}
      </div>
    </section>
  );
}

/** Como o filtro das Produções mostra a praça: as letras do selo ou o ícone dela (cada praça escolhe). */
function NoFiltroDaPraca({ nome, icone, valor, mudar }: { nome: string; icone: string; valor: PracasNoFiltro; mudar: (v: PracasNoFiltro) => void }) {
  const opcoes: readonly OpcaoDoSeletor<PracasNoFiltro>[] = [
    { id: 'letras', nome: 'Letras', icone: <span className="cfg-icone-letras">AB</span> },
    { id: 'icone', nome: 'Ícone', icone: <Icone nome={iconeDoSelo(icone)} tam={14} traco={2} /> },
  ];
  return (
    <div className="cfg-editor-campo">
      <span>no filtro das Produções</span>
      <SeletorComIcones rotulo={`${nome} no filtro das Produções`} dado="no-filtro" opcoes={opcoes} escolhida={valor} escolher={mudar} />
    </div>
  );
}

/* ---------- as exceções ---------- */

const nomeDaLigacao = (l: Ligacao) => (l.nome ? `"${l.nome}"` : '');
function tituloDaExcecao(sigla: string, ponta: Ponta | 'campo', l: Ligacao): { titulo: string; detalhe: string } {
  if (ponta === 'campo') {
    if (l.problema === 'dobro') return { titulo: 'Dois campos "Praça"', detalhe: 'Qual vale?' };
    if (l.problema === 'nenhum') return { titulo: 'Sem o campo Praça', detalhe: 'nenhum campo de lista "Praça" no quadro' };
    if (l.problema === 'tipo') return { titulo: 'O campo Praça não é de lista', detalhe: `${nomeDaLigacao(l)} é de outro tipo` };
    if (l.problema === 'sumiu') return { titulo: 'O campo Praça sumiu', detalhe: 'não está mais no quadro' };
    return { titulo: `Campo Praça: ${l.nome}`, detalhe: 'ligado à mão' };
  }
  const oQue = ponta === 'opcao' ? 'opção no campo Praça' : `lista de ${NOME_DA_PONTA[ponta]}`;
  if (l.problema === 'dobro') return { titulo: `${sigla}: ${ponta === 'opcao' ? 'duas opções' : `duas listas de ${NOME_DA_PONTA[ponta]}`}`, detalhe: 'Qual vale?' };
  if (l.problema === 'nenhum') return { titulo: `${sigla}: sem ${oQue}`, detalhe: 'não achei pelo nome' };
  if (l.problema === 'sumiu') return { titulo: `${sigla}: a ${oQue} sumiu`, detalhe: 'não está mais no quadro' };
  if (l.problema === 'arquivada') return { titulo: `${sigla}: a ${NOME_DA_PONTA[ponta]} está arquivada`, detalhe: `${nomeDaLigacao(l)} está arquivada no Trello` };
  return { titulo: `${sigla} usa ${nomeDaLigacao(l)} na ${NOME_DA_PONTA[ponta]}`, detalhe: ['ligada à mão', l.divididaCom && `dividida com ${l.divididaCom}`].filter(Boolean).join(' · ') };
}

function Excecoes({ estado, rascunho, podeMudar, escolher, desfazer, quadro }: PropsDaSecao & { estado: NonNullable<PropsDaSecao['estado']> }) {
  const cartoes: ReactNode[] = [];
  // #560: o cartão diz a praça pelas letras do selo ("G5 usa as listas do RJ")
  const letras = (sigla = '') => rascunho.pracas.find((p) => p.sigla === sigla)?.letras ?? sigla;
  const nomesDoDobro = (l: Ligacao, ponta: Ponta | 'campo') => {
    const nomes = l.candidatos.map((id) => (ponta === 'opcao' ? quadro?.campos.find((c) => c.id === rascunho.campoPraca)?.opcoes.find((o) => o.id === id)?.nome : ponta === 'campo' ? quadro?.campos.find((c) => c.id === id)?.nome : quadro?.listas.find((x) => x.id === id)?.nome) ?? id);
    return nomes.map((n) => `"${n}"`).join(' e ') + '. Qual vale?';
  };
  const cartao = (chave: string, sigla: string, ponta: Ponta | 'campo', l: Ligacao, mao: string[] | null, texto?: { titulo: string; detalhe: string }) => {
    const t = texto ?? tituloDaExcecao(letras(sigla), ponta, { ...l, divididaCom: l.divididaCom && letras(l.divididaCom) });
    const detalhe = l.problema === 'dobro' ? nomesDoDobro(l, ponta) : t.detalhe;
    cartoes.push(
      <CartaoDeExcecao
        key={chave}
        chave={chave}
        mao={!!mao}
        dobro={l.problema === 'dobro'}
        titulo={t.titulo}
        detalhe={detalhe}
        escolher={podeMudar ? (ancora) => escolher({ chave, sigla, ponta, ancora }) : undefined}
        desfazer={podeMudar && mao ? () => desfazer(mao) : undefined}
      />,
    );
  };
  const exc = new Set(estado.excecoes.map((l) => l.chave));
  if (exc.has(CHAVE_DO_CAMPO)) cartao(CHAVE_DO_CAMPO, '', 'campo', estado.campo, estado.campo.problema ? null : [CHAVE_DO_CAMPO]);
  for (const p of estado.pracas) {
    // a praça que usa as duas listas de outra, à mão: um cartão só ("G5 usa as listas do RJ")
    const { entrada: e, saida: s } = p;
    const juntas = exc.has(e.chave) && exc.has(s.chave) && !e.problema && !s.problema && e.como === 'mao' && s.como === 'mao' && e.divididaCom && e.divididaCom === s.divididaCom;
    if (juntas) cartao(`${p.sigla}.listas`, p.sigla, 'entrada', e, [e.chave, s.chave], { titulo: `${letras(p.sigla)} usa as listas do ${letras(e.divididaCom)}`, detalhe: `ligada à mão · dividida com ${letras(e.divididaCom)}` });
    for (const ponta of PONTAS) {
      const l = p[ponta];
      if (!exc.has(l.chave) || (juntas && ponta !== 'opcao')) continue;
      cartao(l.chave, p.sigla, ponta, l, l.problema ? null : [l.chave]);
    }
  }
  return <ListaDeExcecoes>{cartoes}</ListaDeExcecoes>;
}

/* ---------- as praças, com as regras sempre à mostra ---------- */

function ListaDasPracas({ rascunho, salvas, nova, mudarNova, desistirDaNova, estado, podeMudar, editando, editar, mudarPraca, tornarPadrao, mover }: PropsDaSecao) {
  const [arrastando, setArrastando] = useState<number | null>(null);
  const [sobre, setSobre] = useState<number | null>(null);
  const pracas = salvas;
  // a praça que muda de ordem (o arrasto, o mover) desliza até o lugar novo, e as outras abrem o espaço (#261)
  const listaDasPracas = useRef<HTMLOListElement>(null);
  useDeslize(listaDasPracas, '.cfg-praca', 'data-sigla', pracas.map((p) => p.sigla).join(','));
  // o exemplo de cada praça é reconhecido com todas, a nova junto
  const todas = rascunho.pracas;
  const dica =
    arrastando !== null && sobre !== null && sobre !== arrastando
      ? `soltando aqui, ${pracas[arrastando].sigla} passa a valer ${sobre < arrastando ? `antes de ${pracas[sobre].sigla}` : `depois de ${pracas[sobre].sigla}`}`
      : '';
  return (
    <>
      <ol className="cfg-pracas" aria-label="Praças, na ordem em que as regras valem" ref={listaDasPracas}>
        {pracas.map((p, i) => {
          const ex = exemploDa(p);
          const daLinha = estado?.pracas.find((x) => x.sigla === p.sigla);
          const aMao = daLinha && [daLinha.entrada, daLinha.saida, daLinha.opcao].some((l) => l.como === 'mao');
          const aberta = editando === p.sigla && podeMudar;
          return (
            <li
              key={p.sigla}
              className={`cfg-praca ${arrastando === i ? 'arrastando' : ''} ${sobre === i && arrastando !== null && arrastando !== i ? 'alvo' : ''} ${aberta ? 'aberta' : ''}`}
              data-sigla={p.sigla}
              draggable={podeMudar}
              onDragStart={(e) => {
                setArrastando(i);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', p.sigla);
              }}
              onDragOver={(e) => {
                if (arrastando === null) return;
                e.preventDefault();
                setSobre(i);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (arrastando !== null) mover(arrastando, i);
                setArrastando(null);
                setSobre(null);
              }}
              onDragEnd={() => {
                setArrastando(null);
                setSobre(null);
              }}
            >
              <div className={`cfg-praca-linha ${podeMudar ? '' : 'sem-alca'}`}>
                {podeMudar && (
                  <button
                    type="button"
                    className="cfg-alca"
                    title="Arraste para mudar a ordem (ou use as setas)"
                    aria-label={`Mover ${p.sigla} (setas para cima e para baixo)`}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                        e.preventDefault();
                        mover(i, i + (e.key === 'ArrowUp' ? -1 : 1));
                      }
                    }}
                  >
                    <Icone nome="alca" tam={14} traco={3} />
                  </button>
                )}
                <SeloDaPraca praca={p} forma="solta" className="cfg-sigla" tam={13} />
                <span className="cfg-regra">
                  {podeMudar ? (
                    <button type="button" className="cfg-nome-da-praca" onClick={() => editar(aberta ? null : p.sigla)} title="Editar a praça">
                      {p.nome}
                    </button>
                  ) : (
                    <span className="cfg-nome-da-praca">{p.nome}</span>
                  )}
                  {p.padrao && !p.regra ? (
                    <span className="cfg-regra-padrao">quando a claquete não diz</span>
                  ) : (
                    <Editavel podeMudar={podeMudar} abrir={() => editar(aberta ? null : p.sigla)} classe={p.regra?.onde === 'campo' ? 'regra do-campo' : 'regra'}>
                      <TextoDaRegra regra={p.regra} />
                    </Editavel>
                  )}
                  {/* #560: a praça do campo do card não sai da claquete: sem o "também" nem o exemplo */}
                  {p.tambem.length > 0 && p.regra?.onde !== 'campo' && (
                    <Editavel podeMudar={podeMudar} abrir={() => editar(aberta ? null : p.sigla)} classe="tambem">
                      também <code>{p.tambem.join(', ')}</code>
                    </Editavel>
                  )}
                  {p.regra?.onde !== 'campo' && (
                    <span className="cfg-exemplo">
                      {textoDoExemplo(ex)} → <b>{destinoDoExemplo(ex, todas)}</b>
                    </span>
                  )}
                </span>
                <span className="cfg-marcas">
                  {p.semOpcao && temConector('trello') && <span className="cfg-marca sem-opcao">sem opção no Trello</span>}
                  {p.padrao && (
                    <span className="cfg-marca padrao">
                      <Icone nome="estrela" tam={11} traco={2.2} /> padrão
                    </span>
                  )}
                  {aMao && <span className="cfg-marca mao">à mão</span>}
                  {podeMudar && p.padrao && !p.regra && (
                    <button type="button" className="botao-texto cfg-editar" onClick={() => editar(aberta ? null : p.sigla)}>
                      regra
                    </button>
                  )}
                </span>
              </div>
              {/* o editor abre e fecha na dobra; remontado a cada troca, começa com o que a praça tem agora */}
              {podeMudar && (
                <Dobra dobrada={!aberta} className="cfg-dobra-da-praca">
                  <EditorDaRegra key={aberta ? 'aberto' : 'fechado'} praca={p} todas={todas} mudar={(m) => mudarPraca(p.sigla, m)} tornarPadrao={() => tornarPadrao(p.sigla)} fechar={() => editar(null)} />
                </Dobra>
              )}
            </li>
          );
        })}
        {nova && podeMudar && <LinhaDaNova nova={nova} todas={todas} mudar={mudarNova} desistir={desistirDaNova} />}
      </ol>
      {dica && <p className="cfg-dica-ordem">{dica}</p>}
    </>
  );
}

/** A linha da praça nova: a sigla, a regra (termina em / começa com e as palavras) e o exemplo; embaixo, o nome e o
    "também lida como". */
function LinhaDaNova({ nova, todas, mudar, desistir }: { nova: Nova; todas: Praca[]; mudar: (m: Partial<Nova>) => void; desistir: () => void }) {
  const p = pracaDaNova(nova);
  const ex = p.regra ? exemploDa(p) : { claquete: 'FESTA 3/11 …' };
  const avisoDasLetras = nova.sigla ? problemaDasLetras(p, todas) : '';
  return (
    <li className="cfg-praca nova aberta" data-sigla="nova">
      <div className="cfg-praca-linha">
        <span className="cfg-alca" aria-hidden>
          <Icone nome="alca" tam={14} traco={3} />
        </span>
        <input className="cfg-sigla-nova" autoFocus value={nova.sigla} placeholder="sigla" maxLength={8} aria-label="Sigla da praça nova" onChange={(e) => mudar({ sigla: siglaDoTexto(e.target.value) })} />
        <span className="cfg-regra">
          <EscolhaNoBalao
            className="cfg-escolha-da-regra"
            rotulo="Onde a praça aparece"
            titulo="Regra"
            valor={nova.onde === 'etiqueta' && !nova.semOpcao ? 'fim' : nova.onde}
            opcoes={(nova.semOpcao ? (['fim', 'comeco', 'etiqueta'] as const) : (['fim', 'comeco'] as const)).map((v) => ({ id: v, nome: ONDE_DA_REGRA[v] }))}
            escolher={(v) => mudar({ onde: v as RegraDaPraca['onde'] })}
            largura={200}
          />
          <ChipsDaPraca className="cfg-palavras-nova" itens={nova.palavras} mudar={(palavras) => mudar({ palavras })} placeholder={nova.onde === 'etiqueta' && nova.semOpcao ? 'etiquetas' : 'palavras'} rotulo={nova.onde === 'etiqueta' && nova.semOpcao ? 'Etiquetas da regra' : 'Palavras da regra'} />
          <span className="cfg-exemplo">
            {textoDoExemplo(ex)} → <b>{nova.sigla && p.regra ? destinoDoExemplo(ex, todas) : '?'}</b>
          </span>
        </span>
        <span className="cfg-marcas">
          <button type="button" className="botao-texto" onClick={desistir}>
            desistir
          </button>
        </span>
      </div>
      <div className="cfg-editor" role="group" aria-label="A praça nova">
        {/* #282: a praça do Trello (cria a opção no campo Praça) ou só o bloco das Produções, sem opção no Trello */}
        {/* #436: sem o Trello nesta instância, a escolha não existe */}
        {temConector('trello') && (
          <span className="cfg-editor-onde" role="radiogroup" aria-label="A opção da praça no Trello">
            {(
              [
                [false, 'com opção no Trello'],
                [true, 'sem opção no Trello'],
              ] as const
            ).map(([v, rotulo]) => (
              <button key={rotulo} type="button" role="radio" aria-checked={nova.semOpcao === v} onClick={() => mudar({ semOpcao: v, ...(!v && nova.onde === 'etiqueta' ? { onde: 'fim' as const } : {}) })}>
                {rotulo}
              </button>
            ))}
          </span>
        )}
        <label className="cfg-editor-campo">
          <span>nome</span>
          <input className="cfg-nome-nova" value={nova.nome} placeholder={nova.sigla || 'Minas Gerais'} onChange={(e) => mudar({ nome: e.target.value })} aria-label="Nome da praça nova" />
        </label>
        <label className="cfg-editor-campo cfg-letras">
          <span>letras no card</span>
          <input value={nova.letras} maxLength={2} placeholder="2 letras" aria-label="As duas letras da praça nova" aria-invalid={!!avisoDasLetras} onChange={(e) => mudar({ letras: letrasDoTexto(e.target.value) })} />
          {avisoDasLetras && (
            <span className="cfg-letras-aviso" role="status">
              {avisoDasLetras}
            </span>
          )}
        </label>
        <NoFiltroDaPraca nome={p.nome} icone={p.icone} valor={nova.noFiltro} mudar={(noFiltro) => mudar({ noFiltro })} />
        <div className="cfg-editor-campo">
          <span>também lida como</span>
          <ChipsDaPraca itens={nova.tambem} mudar={(tambem) => mudar({ tambem })} placeholder="nenhuma" rotulo="Também lida como (praça nova)" />
        </div>
      </div>
    </li>
  );
}

function Editavel({ podeMudar, abrir, classe, children }: { podeMudar: boolean; abrir: () => void; classe: string; children: ReactNode }) {
  return podeMudar ? (
    <button type="button" className={`cfg-ed ${classe}`} onClick={abrir}>
      {children}
    </button>
  ) : (
    <span className={`cfg-ed ${classe}`}>{children}</span>
  );
}

/** A regra como a linha mostra: as palavras na claquete ou, na regra pelo campo do card (#560), de onde a praça vem. */
function TextoDaRegra({ regra }: { regra: RegraDaPraca | null }) {
  // sem o Trello nesta instância (a demonstração, #436), o texto não cita o conector
  if (regra?.onde === 'campo')
    return temConector('trello') ? (
      <span className="cfg-do-campo">
        <Icone nome="trello" tam={13} /> a praça do campo Praça do card no Trello
      </span>
    ) : (
      <span className="cfg-do-campo">a praça do campo Praça do card</span>
    );
  if (!regra) return <>sem regra</>;
  return (
    <>
      {ONDE_DA_REGRA[regra.onde]}{' '}
      {regra.palavras.map((w, k) => (
        <span key={w}>
          {k > 0 && ' ou '}
          <code>{w}</code>
        </span>
      ))}
    </>
  );
}

/** O nome, o ícone e as duas letras da praça (#560), numa linha em cima da regra, com o selo como fica no card. */
function IdentidadeDaPraca({ praca, todas, mudar }: { praca: Praca; todas: readonly Praca[]; mudar: (m: Partial<Praca>) => void }) {
  const aviso = problemaDasLetras(praca, todas);
  return (
    <div className="cfg-identidade">
      <label className="cfg-editor-campo">
        <span>nome</span>
        <input className="cfg-nome-nova" value={praca.nome} onChange={(e) => mudar({ nome: e.target.value })} aria-label={`Nome da praça ${praca.sigla}`} />
      </label>
      <span className="cfg-editor-campo">
        <span>ícone</span>
        <EscolhaNoBalao grade rotulo={`Ícone de ${praca.nome}`} titulo="Ícone" subtitulo={praca.nome} valor={praca.icone} opcoes={OPCOES_DO_ICONE} escolher={(icone) => mudar({ icone })} largura={260} />
      </span>
      <label className="cfg-editor-campo cfg-letras">
        <span>letras no card</span>
        <input value={praca.letras} maxLength={2} placeholder="2 letras" aria-label={`As duas letras de ${praca.nome}`} aria-invalid={!!aviso} onChange={(e) => mudar({ letras: letrasDoTexto(e.target.value) })} />
        {aviso && (
          <span className="cfg-letras-aviso" role="status">
            {aviso}
          </span>
        )}
      </label>
      <NoFiltroDaPraca nome={praca.nome} icone={praca.icone} valor={pracasNoFiltroDe(praca.noFiltro)} mudar={(noFiltro) => mudar({ noFiltro })} />
      <span className="cfg-editor-campo">
        <span>no card</span>
        <span className="cfg-no-card">
          Festa no Parque 3/11 <SeloDaPraca praca={praca} />
        </span>
      </span>
    </div>
  );
}

type OndeNoEditor = RegraDaPraca['onde'] | 'nenhuma';

/** As palavras da regra e o "também lida como" (#560): cada palavra ou expressão é um chip ("VT", "RIO VT"). */
function ChipsDaPraca(props: { itens: string[]; mudar: (itens: string[]) => void; rotulo: string; placeholder: string; className?: string }) {
  return <Chips {...props} className={`cfg-chips ${props.className ?? ''}`.trim()} comoItem={palavraDaPraca} />;
}

/** A praça, editável: o nome, o ícone e as letras (#560); a regra (termina em / começa com / pelo campo do card / sem
    regra), as palavras, o "também lida como" e a padrão. */
function EditorDaRegra({ praca, todas, mudar, tornarPadrao, fechar }: { praca: Praca; todas: readonly Praca[]; mudar: (m: Partial<Praca>) => void; tornarPadrao: () => void; fechar: () => void }) {
  const [palavras, setPalavras] = useState<string[]>(praca.regra?.palavras ?? []);
  const [onde, setOnde] = useState<OndeNoEditor>(praca.regra?.onde ?? 'nenhuma');
  const aplicar = (o: OndeNoEditor, lista: string[]) => {
    if (o === 'campo') return mudar({ regra: { onde: 'campo', palavras: [] } });
    mudar({ regra: o === 'nenhuma' || !lista.length ? null : { onde: o, palavras: lista } });
  };
  const opcoes: OpcaoDaEscolha[] = [
    { id: 'fim', nome: ONDE_DA_REGRA.fim },
    { id: 'comeco', nome: ONDE_DA_REGRA.comeco },
    // "tem a etiqueta" só na praça sem opção no Trello (#282); "pelo campo do card", só na do Trello (#560), e nunca na
    // padrão (o card sem o campo cairia nela mesma)
    praca.semOpcao ? { id: 'etiqueta', nome: ONDE_DA_REGRA.etiqueta } : { id: 'campo', nome: ONDE_DA_REGRA.campo, ...(praca.padrao ? { desligada: true, nota: 'não na padrão' } : {}) },
    { id: 'nenhuma', nome: 'sem regra' },
  ];
  const escolher = (v: OndeNoEditor) => {
    const lista = palavras.length ? palavras : [praca.sigla];
    setOnde(v);
    aplicar(v, lista);
    if (v !== 'nenhuma' && v !== 'campo') setPalavras(lista);
  };
  return (
    <div className="cfg-editor" role="group" aria-label={`Editar ${praca.nome}`}>
      <IdentidadeDaPraca praca={praca} todas={todas} mudar={mudar} />
      {soPeloCampo(praca) ? (
        // #560: a IN só vem do campo do card; com uma opção só, a regra é texto fixo, sem seletor
        <p className="cfg-regra-fixa">{ONDE_DA_REGRA.campo}</p>
      ) : (
      <div className="cfg-editor-campo">
        <span>regra</span>
        <EscolhaNoBalao className="cfg-escolha-da-regra" rotulo="De onde vem a praça" titulo="Regra" subtitulo={praca.nome} valor={onde} opcoes={opcoes} escolher={(v) => escolher(v as OndeNoEditor)} largura={220} />
      </div>
      )}
      {onde === 'campo' && <p className="cfg-explica">A claquete não diz a praça. Vale a opção do campo Praça do card{temConector('trello') ? ' no Trello' : ''}; o card sem ela fica na padrão.</p>}
      {onde !== 'nenhuma' && onde !== 'campo' && (
        <div className="cfg-editor-campo">
          <span>{onde === 'etiqueta' ? 'etiquetas' : 'palavras'}</span>
          <ChipsDaPraca
            itens={palavras}
            placeholder={praca.sigla}
            mudar={(lista) => {
              setPalavras(lista);
              aplicar(onde, lista);
            }}
            rotulo="Palavras da regra"
          />
        </div>
      )}
      <div className="cfg-editor-campo">
        <span>também lida como</span>
        <ChipsDaPraca itens={praca.tambem} placeholder="nenhuma" mudar={(tambem) => mudar({ tambem })} rotulo="Também lida como" />
      </div>
      <span className="espaco" />
      {!praca.padrao && !praca.semOpcao && praca.regra?.onde !== 'campo' && (
        <button type="button" className="botao-texto" onClick={tornarPadrao}>
          tornar padrão
        </button>
      )}
      <button type="button" className="botao" onClick={fechar}>
        Pronto
      </button>
    </div>
  );
}

/* ---------- ver tudo ---------- */

function TudoDasPracas(props: PropsDaSecao & { estado: NonNullable<PropsDaSecao['estado']> }) {
  const { estado, podeMudar, escolher } = props;
  const linha = (rotulo: string, l: Ligacao, sigla: string, ponta: Ponta | 'campo') => (
    <div className="cfg-tudo-l" key={l.chave} data-chave={l.chave}>
      <span className="cfg-tudo-rotulo">{rotulo}</span>
      <span className="cfg-tudo-valor">{l.nome || '—'}</span>
      <span className={`cfg-tudo-como ${l.problema ? 'problema' : l.como === 'mao' ? 'mao' : ''}`}>
        {l.problema
          ? { nenhum: 'não achado', dobro: 'em dobro', sumiu: 'sumiu', arquivada: 'arquivada', tipo: 'tipo errado' }[l.problema]
          : l.como === 'mao'
            ? 'ligado à mão'
            : l.como === 'criar'
              ? 'o PROMeiro cria ao salvar'
              : !l.id
                ? 'a da praça do card'
                : 'achado pelo nome'}
        {l.divididaCom && ` · dividida com ${l.divididaCom}`}
        {podeMudar && (
          <>
            {' · '}
            <button type="button" className="botao-texto" onClick={(e) => escolher({ chave: l.chave, sigla, ponta, ancora: e.currentTarget.getBoundingClientRect() })}>
              trocar
            </button>
          </>
        )}
      </span>
    </div>
  );
  return (
    <div className="cfg-tudo" aria-label="Tudo o que está ligado">
      {linha('Campo Praça', estado.campo, '', 'campo')}
      {estado.pracas.map((p) => (
        <div className="cfg-tudo-praca" key={p.sigla}>
          <h3>{p.sigla}</h3>
          {linha('Entrada', p.entrada, p.sigla, 'entrada')}
          {linha('Saída', p.saida, p.sigla, 'saida')}
          {estado.pracas.length && props.rascunho.pracas.find((x) => x.sigla === p.sigla)?.semOpcao ? (
            <div className="cfg-tudo-l" data-chave={p.opcao.chave}>
              <span className="cfg-tudo-rotulo">No campo Praça</span>
              <span className="cfg-tudo-valor">sem opção no Trello</span>
              <span className="cfg-tudo-como" />
            </div>
          ) : (
            linha('No campo Praça', p.opcao, p.sigla, 'opcao')
          )}
        </div>
      ))}
    </div>
  );
}

/* ---------- a seção Card (#74) ---------- */

/** O que se escolhe à mão no card: um item (campo, opção ou a lista do VT) ou os campos copiados do filme. */
export interface EscolhaNoCard {
  item: string | 'doFilme';
  ancora: DOMRect;
}
type LigacaoDoCard = EstadoDoCard['itens'][number];

interface PropsDoCard {
  secao: SecaoCard;
  rascunho: LigacoesDoCard;
  estado: EstadoDoCard | null;
  quadro: QuadroLido | null;
  podeMudar: boolean;
  verTudo: boolean;
  alternarVerTudo: () => void;
  escolher: (e: EscolhaNoCard) => void;
  desfazer: (chaves: string[]) => void;
}

const AJUDA_DO_CARD =
  'Os campos que o card leva no Trello: prioridade (ALTA e MÉDIA), complexidade (BAIXA, MÉDIA e ALTA), redator, editor, projeto, output, BOT e entrada, e a lista do VT. Ligados pelo nome e pelo tipo do campo. Trocar um campo pede de novo as opções dele.';
const ITEM_DO_CARD = new Map<string, ItemDoCard>(ITENS_DO_CARD.map((i) => [i.chave, i]));
/** O campo de que a opção depende ("Prioridade"), pelo rótulo do campo. */
const rotuloDoCampo = (i: ItemDoCard) => (i.o === 'opcao' ? (ITEM_DO_CARD.get(i.de)?.rotulo ?? '') : i.rotulo);

function textoDaExcecaoNoCard(i: ItemDoCard, l: LigacaoDoCard, quadro: QuadroLido | null, rascunho: LigacoesDoCard): { titulo: string; detalhe: string } {
  const nome = l.nome ? `"${l.nome}"` : '';
  if (i.o === 'opcao') {
    const campo = rotuloDoCampo(i);
    const doCampo = quadro?.campos.find((c) => c.id === rascunho.ids[i.de]);
    if (l.problema === 'dobro') return { titulo: `${campo}: duas opções "${i.nome}"`, detalhe: `o campo ${doCampo?.nome ?? campo} tem ${i.nome} ${l.candidatos.length === 2 ? 'duas' : l.candidatos.length} vezes. Qual vale?` };
    if (l.problema === 'nenhum') return { titulo: `${campo}: sem a opção ${i.nome}`, detalhe: `não achei pelo nome no campo ${doCampo?.nome ?? campo}` };
    if (l.problema === 'sumiu') return { titulo: `${campo}: a opção ${i.nome} sumiu`, detalhe: 'não está mais no campo' };
    return { titulo: `${i.rotulo}: ${nome}`, detalhe: 'ligada à mão' };
  }
  const oQue = i.o === 'lista' ? 'lista' : NOME_DO_TIPO[i.tipo];
  if (i.o === 'lista') {
    if (l.problema === 'dobro') return { titulo: `Duas listas "${i.nome}"`, detalhe: 'Qual vale?' };
    if (l.problema === 'nenhum') return { titulo: `Sem a lista ${i.nome}`, detalhe: 'não achei pelo nome: o VT segue a praça' };
    if (l.problema === 'sumiu') return { titulo: `A lista ${i.nome} sumiu`, detalhe: 'não está mais no quadro' };
    if (l.problema === 'arquivada') return { titulo: `A lista ${i.nome} está arquivada`, detalhe: `${nome} está arquivada no Trello` };
    return { titulo: `${i.rotulo}: ${nome}`, detalhe: 'ligada à mão' };
  }
  if (l.problema === 'dobro') return { titulo: `Dois campos "${i.nome}"`, detalhe: 'Qual vale?' };
  if (l.problema === 'nenhum') return { titulo: `Sem o campo ${i.rotulo}`, detalhe: `nenhum ${oQue} "${i.nome}" no quadro` };
  if (l.problema === 'tipo') return { titulo: `O campo ${i.rotulo} não é ${oQue}`, detalhe: `${nome} é de outro tipo` };
  if (l.problema === 'sumiu') return { titulo: `O campo ${i.rotulo} sumiu`, detalhe: 'não está mais no quadro' };
  return { titulo: `${i.rotulo}: ${nome}`, detalhe: 'ligado à mão' };
}

export function SecaoDoCard(props: PropsDoCard) {
  const { secao, estado, quadro, rascunho, podeMudar, verTudo, alternarVerTudo, escolher, desfazer } = props;
  const temProblema = !!estado?.excecoes.length;
  const sumiuDoFilme = estado?.doFilme.some((l) => l.problema) ?? false;
  const corpo = !!secao.erro || !!secao.foraDoAr || temProblema || sumiuDoFilme || (verTudo && !!estado);
  return (
    <section className="cfg-secao" aria-labelledby="cfg-card" data-secao="card">
      <TopoDaSecao
        id="cfg-card"
        titulo="Card"
        ajuda={AJUDA_DO_CARD}
        cor={secao.erro || secao.foraDoAr ? 'falta' : temProblema || sumiuDoFilme ? 'tem' : 'ok'}
        resumo={comForaDoAr(estado?.resumo ?? 'sem o quadro do Trello', secao.foraDoAr)}
        verTudo={estado ? verTudo : null}
        alternarVerTudo={alternarVerTudo}
      />
      {corpo && (
        <div className="cfg-secao-corpo">
          {secao.foraDoAr && <LinhaForaDoAr f={secao.foraDoAr} />}
          {secao.erro && !secao.estado && <p className="cfg-falha">{secao.erro}</p>}
          {estado && (temProblema || sumiuDoFilme) && (
            <ListaDeExcecoes>
              {estado.excecoes.map((l) => {
                const t = textoDaExcecaoNoCard(ITEM_DO_CARD.get(l.item)!, l, quadro, rascunho);
                return (
                  <CartaoDeExcecao
                    key={l.chave}
                    chave={l.chave}
                    mao={!l.problema}
                    dobro={l.problema === 'dobro'}
                    titulo={t.titulo}
                    detalhe={t.detalhe}
                    escolher={podeMudar ? (ancora) => escolher({ item: l.item, ancora }) : undefined}
                    desfazer={podeMudar ? () => desfazer([l.chave]) : undefined}
                  />
                );
              })}
              {sumiuDoFilme && (
                <CartaoDeExcecao
                  chave="card.doFilme"
                  mao={false}
                  dobro={false}
                  titulo="Copiados do filme: um campo sumiu"
                  detalhe="não está mais no quadro"
                  escolher={podeMudar ? (ancora) => escolher({ item: 'doFilme', ancora }) : undefined}
                />
              )}
            </ListaDeExcecoes>
          )}
          {verTudo && estado && <TudoDoCard {...props} estado={estado} />}
        </div>
      )}
    </section>
  );
}


function TudoDoCard({ estado, podeMudar, escolher }: PropsDoCard & { estado: EstadoDoCard }) {
  const porItem = new Map(estado.itens.map((l) => [l.item, l]));
  const trocar = (item: string) =>
    podeMudar && (
      <>
        {' · '}
        <button type="button" className="botao-texto" onClick={(e) => escolher({ item, ancora: e.currentTarget.getBoundingClientRect() })}>
          trocar
        </button>
      </>
    );
  const linha = (item: string, rotulo: string) => {
    const l = porItem.get(item)!;
    const i = ITEM_DO_CARD.get(item)!;
    // a opção de um campo que não está ligado espera o campo
    const esperando = i.o === 'opcao' && !!porItem.get(i.de)?.problema;
    return (
      <div className="cfg-tudo-l" key={l.chave} data-chave={l.chave}>
        <span className="cfg-tudo-rotulo">{rotulo}</span>
        <span className="cfg-tudo-valor">{l.nome || '—'}</span>
        <span className={`cfg-tudo-como ${l.problema && !esperando ? 'problema' : l.como === 'mao' ? 'mao' : ''}`}>
          {esperando ? 'espera o campo' : l.problema ? COMO_FOI[l.problema] : l.como === 'mao' ? (i.o === 'campo' ? 'ligado à mão' : 'ligada à mão') : 'achado pelo nome'}
          {!esperando && trocar(item)}
        </span>
      </div>
    );
  };
  const nomesDoFilme = estado.doFilme.map((l) => l.nome || '(sumiu)').join(', ');
  return (
    <div className="cfg-tudo" aria-label="Tudo o que o card leva">
      <div className="cfg-tudo-praca">
        <h3>PRIORIDADE</h3>
        {linha('prioridade', 'Campo')}
        {linha('prioridade.ALTA', 'ALTA')}
        {linha('prioridade.MEDIA', 'MÉDIA')}
      </div>
      <div className="cfg-tudo-praca">
        <h3>COMPLEXIDADE</h3>
        {linha('complexidade', 'Campo')}
        {linha('complexidade.BAIXA', 'BAIXA')}
        {linha('complexidade.MEDIA', 'MÉDIA')}
        {linha('complexidade.ALTA', 'ALTA')}
      </div>
      <div className="cfg-tudo-praca">
        <h3>CAMPOS E LISTA</h3>
        {['redator', 'editor', 'projeto', 'output', 'bot', 'entrada', 'vt'].map((k) => linha(k, ITEM_DO_CARD.get(k)!.rotulo))}
        <div className="cfg-tudo-l" data-chave="card.doFilme">
          <span className="cfg-tudo-rotulo">Copiados do filme</span>
          <span className="cfg-tudo-valor">{nomesDoFilme || '—'}</span>
          <span className={`cfg-tudo-como ${estado.doFilme.some((l) => l.problema) ? 'problema' : ''}`}>
            {estado.doFilme.some((l) => l.problema) ? 'um sumiu' : 'escolhidos'}
            {trocar('doFilme')}
          </span>
        </div>
      </div>
    </div>
  );
}


export function EscolherNoCard({ escolha, quadro, rascunho, estado, ligar, alternar, fechar }: { escolha: EscolhaNoCard; quadro: QuadroLido; rascunho: LigacoesDoCard; estado: EstadoDoCard | null; ligar: (id: string) => void; alternar: (id: string) => void; fechar: () => void }) {
  const tipoDe = (tipo: string) => NOME_DO_TIPO[tipo] ?? tipo;
  if (escolha.item === 'doFilme')
    return (
      <BalaoDeEscolha
        titulo="Campos copiados do card do filme"
        ancora={escolha.ancora}
        opcoes={quadro.campos.map((c) => ({ id: c.id, nome: c.nome, nota: tipoDe(c.tipo), desligada: false }))}
        candidatos={[]}
        atuais={rascunho.doFilme}
        escolher={alternar}
        fechar={fechar}
        varios
      />
    );
  const i = ITEM_DO_CARD.get(escolha.item)!;
  const ligacao = estado?.itens.find((l) => l.item === i.chave);
  // o campo que já é de outro item: "é o campo Redator"
  const usoDo = (id: string) => ITENS_DO_CARD.find((x) => x.o === 'campo' && x.chave !== i.chave && rascunho.ids[x.chave] === id)?.rotulo;
  let titulo: string = i.rotulo;
  let opcoes: OpcaoDoBalao[];
  if (i.o === 'campo') {
    titulo = `Campo ${i.rotulo}`;
    opcoes = quadro.campos.map((c) => {
      const uso = usoDo(c.id);
      return { id: c.id, nome: c.nome, nota: c.tipo !== i.tipo ? `é ${tipoDe(c.tipo)}` : uso ? `é o campo ${uso}` : tipoDe(c.tipo), desligada: c.tipo !== i.tipo };
    });
  } else if (i.o === 'lista') opcoes = quadro.listas.filter((l) => !l.arquivada).map((l) => ({ id: l.id, nome: l.nome, nota: '', desligada: false }));
  else {
    const campo = quadro.campos.find((c) => c.id === rascunho.ids[i.de]);
    titulo = `${i.nome} no campo ${campo?.nome ?? rotuloDoCampo(i)}`;
    opcoes = (campo?.opcoes ?? []).map((o, n) => ({ id: o.id, nome: o.nome, nota: [`${n + 1}ª do campo`, o.cor && COR_DA_OPCAO[o.cor]].filter(Boolean).join(' · '), desligada: false }));
  }
  return <BalaoDeEscolha titulo={titulo} ancora={escolha.ancora} opcoes={opcoes} candidatos={ligacao?.candidatos ?? []} atuais={ligacao?.id ? [ligacao.id] : []} escolher={ligar} fechar={fechar} emOrdem={i.o === 'opcao'} />;
}

/* ---------- escolher à mão ---------- */

export function Escolher({ escolha, quadro, rascunho, estado, ligar, fechar }: { escolha: Escolha; quadro: QuadroLido; rascunho: LigacoesDasPracas; estado: PropsDaSecao['estado']; ligar: (id: string) => void; fechar: () => void }) {
  const ligacao = [estado?.campo, ...(estado?.pracas.flatMap((p) => [p.entrada, p.saida, p.opcao]) ?? [])].find((l) => l?.chave === escolha.chave);
  // o que cada lista já é: "é a entrada de SP"
  const usoDa = (id: string) =>
    rascunho.pracas.flatMap((p) => (['entrada', 'saida'] as const).filter((x) => p[x] === id && !(p.sigla === escolha.sigla && x === escolha.ponta)).map((x) => `é a ${NOME_DA_PONTA[x]} de ${p.sigla}`))[0] ?? '';
  const titulo = escolha.ponta === 'campo' ? 'Campo Praça' : escolha.ponta === 'opcao' ? `Opção de ${escolha.sigla} no campo Praça` : `${escolha.ponta === 'entrada' ? 'Entrada' : 'Saída'} de ${escolha.sigla}`;
  const opcoes =
    escolha.ponta === 'campo'
      ? quadro.campos.map((c) => ({ id: c.id, nome: c.nome, nota: c.tipo === CAMPO_PRACA.tipo ? 'campo de lista' : 'não é de lista', desligada: c.tipo !== CAMPO_PRACA.tipo }))
      : escolha.ponta === 'opcao'
        ? (quadro.campos.find((c) => c.id === rascunho.campoPraca)?.opcoes ?? []).map((o) => ({ id: o.id, nome: o.nome, nota: '', desligada: false }))
        : quadro.listas.filter((l) => !l.arquivada).map((l) => ({ id: l.id, nome: l.nome, nota: usoDa(l.id), desligada: false }));
  return <BalaoDeEscolha titulo={titulo} ancora={escolha.ancora} opcoes={opcoes} candidatos={ligacao?.candidatos ?? []} atuais={ligacao?.id ? [ligacao.id] : []} escolher={ligar} fechar={fechar} />;
}


/** O balão de escolher à mão, na altura do botão que abriu: a busca, os que o nome achou primeiro, o resto pelo nome.
    Com `varios`, cada clique marca ou desmarca e o balão fica aberto. */


/** A página Trello e praças (#218): as Praças, na ordem em que as regras valem, e os campos do Card. A busca da lupa
    mostra só a seção que tem o que se busca (a sigla, o nome ou a palavra de uma praça; o campo do card, com tudo à
    vista). A lista das praças fica inteira: a ordem é a delas. */
export function PaginaDoTrello({ e, celular }: { e: EstadoDaConfiguracao; celular: boolean }) {
  const [verTudo, setVerTudo] = useState(false);
  const [verTudoCard, setVerTudoCard] = useState(false);
  const [busca, setBusca] = useBuscaDaTela();
  const { secao, secoes, rascunho, completo, rascunhoCard } = e;
  const pronto = secao && secoes && rascunho && completo && rascunhoCard;
  const vePracas = !!completo && completo.pracas.some((p) => casaComABusca(busca, p.sigla, p.nome, p.letras, ...(p.regra?.palavras ?? []), ...p.tambem));
  // #436: sem o Trello nesta instância, a página é só "Praças": o Card (os campos do card no Trello) não existe
  const comTrello = temConector('trello');
  const veCard = comTrello && !!e.estadoCard && casaComABusca(busca, 'card', ...e.estadoCard.itens.map((l) => l.nome), ...ITENS_DO_CARD.map((i) => i.rotulo));
  const titulo = nomeDaPagina({ id: 'trello', nome: 'Trello e praças' }, { trello: comTrello });
  return (
    <>
      <CabecaDaPagina titulo={titulo} quem="só o admin" celular={celular} />
      <BuscaDaTela valor={busca} mudar={setBusca} ativa={!e.escolha && !e.escolhaCard} dica={comTrello ? 'Buscar praça ou campo do card' : 'Buscar praça'} rotulo={comTrello ? 'Buscar no Trello e praças' : 'Buscar nas Praças'} />
      {!pronto ? (
        <p className="cfg-lendo">{comTrello ? 'Lendo o quadro do Trello…' : 'Lendo…'}</p>
      ) : (
        <>
          {(vePracas || !busca) && (
            <SecaoDasPracas
              secao={secao}
              rascunho={completo}
              salvas={rascunho.pracas}
              nova={e.nova}
              novaPraca={() => e.setNova(NOVA_VAZIA)}
              mudarNova={e.mudarNova}
              desistirDaNova={e.desistirDaNova}
              n8n={e.n8n}
              estado={e.estado}
              quadro={e.quadro}
              podeMudar={e.podeMudar}
              verTudo={verTudo}
              alternarVerTudo={() => setVerTudo((v) => !v)}
              editando={e.editando}
              editar={e.setEditando}
              mudarPraca={e.mudarPraca}
              tornarPadrao={e.tornarPadrao}
              mover={e.mover}
              escolher={e.setEscolha}
              desfazer={e.desfazer}
            />
          )}
          {comTrello && (veCard || !busca) && (
            <SecaoDoCard
              secao={secoes.card}
              rascunho={rascunhoCard}
              estado={e.estadoCard}
              quadro={e.quadro}
              podeMudar={e.podeMudar}
              verTudo={verTudoCard || !!busca}
              alternarVerTudo={() => setVerTudoCard((v) => !v)}
              escolher={e.setEscolhaCard}
              desfazer={e.desfazerNoCard}
            />
          )}
          {busca && !vePracas && !veCard && <NadaNaBusca termo={busca} onde={comTrello ? 'no Trello e praças' : 'nas Praças'} />}
        </>
      )}
      {e.escolha && e.quadro && completo && <Escolher escolha={e.escolha} quadro={e.quadro} rascunho={completo} estado={e.estado} ligar={(id) => e.ligar(e.escolha!, id)} fechar={e.fecharEscolha} />}
      {e.escolhaCard && e.quadro && rascunhoCard && (
        <EscolherNoCard escolha={e.escolhaCard} quadro={e.quadro} rascunho={rascunhoCard} estado={e.estadoCard} ligar={(id) => e.ligarNoCard(e.escolhaCard!.item, id)} alternar={e.alternarDoFilme} fechar={e.fecharEscolhaCard} />
      )}
    </>
  );
}
