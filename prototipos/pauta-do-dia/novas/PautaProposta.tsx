/* A Pauta proposta: a tela inteira, no lugar da de hoje. O que é da página (o título, o Montar, o interruptor, a busca, o
   Para escalar) fica em cima; o seletor da semana desce para cima dela, no desenho da Agenda da Fila; o que é do dia (o
   recado, a Minha pauta) mora no dia aberto, com a Edição à esquerda e o Design à direita, cada equipe nos seus turnos. A
   leitura, a busca, a troca de semana e o arrastar são os da tela de hoje. Só a página rola. */
import { createPortal } from 'react-dom';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { desfazerEscalarNaPauta, escalarNaPauta, lembrarCodigoDasVersoes, lerEscalaDaArte, lerSemanaDaPauta, souAdministrador, souCoordenacao, type SemanaDaEscalaDaArte } from '../../../src/dados/armazenamento';
import { buscarNaPauta, colunasDoDia, agoraNaRegua, diaDaPautaAgora, diasDaSemana, ehDaPessoa, fimNaRegua, naRegua, reaparicoesNaPauta, recadoDoDia, resumoDaProducao, segundaDaSemana, semanaVizinha, veOQueSobrou, type ClaqueteParaEscolher, type ColunaDoDia, type LeituraDaPauta, type LinhaDaPauta, type SemanaDaPauta } from '../../../src/modelo/pauta';
import { claquetesDoDia, comOsEscalados, designersDoDia, diaDoMontar, turnosDoDia, type TurnoNaSanfona } from '../../../src/modelo/pautaNaSanfona';
import { primeiroNome } from '../../../src/dados/cores';
import { horarioNoPadrao } from '../../../src/modelo/escala';
import { nomeDaExcecao, turnoDaArteNoDia } from '../../../src/modelo/escalaDaArte';
import { nomeComparavel } from '../../../src/modelo/ligarPeloNome';
import { naEscala } from '../../../src/modelo/escalaNaPauta';
import { diaEscolhidoNaSanfona, rotuloDoDiaNaSanfona } from '../../../src/modelo/sanfona';
import { semAcento } from '../../../src/modelo/vocabularios';
import { lerLugar, soltaNoEditor, useArrastar } from '../../../src/ui/arrastar';
import { BalaoDeInfo } from '../../../src/ui/BalaoDeInfo';
import { BuscaDaTela, useBuscaDaTela } from '../../../src/ui/BuscaDaTela';
import { SufixoDasVersoes, useCodigoDasVersoes } from '../../../src/ui/CodigoDasVersoes';
import { BuscaNoMontar } from '../../../src/ui/ColunaDaPauta';
import { CaixinhaDoDesfazer, type Desfazivel } from '../../../src/ui/desfazer';
import { posicaoNaContagem } from '../../../src/ui/fila';
import { useGestoDaSemana } from '../../../src/ui/gestoDaSemana';
import { ContaDoDia } from '../../../src/ui/MesaDaPauta';
import { destinosDoDia, useParaEscalar } from '../../../src/ui/ParaEscalarNaPauta';
import { Avisos, ClaqueteAberta, EditorNaPauta, IlhaDividida, ReaparicoesDaPauta, RetratoDaPauta, SobreALeitura, comAEditadaPelasVersoes, horaEscrita, partes, relativoA, turnoEscrito, useAgoraDoMinuto, versoesDaClaqueteNaPauta, type AbrirClaquete, type ClaqueteNaTela, type EnderecoDaPauta } from '../../../src/ui/pecasDaPauta';
import { BolinhaDeEstado, CartaoDeAviso, FalhaDaLeitura, Interruptor, NadaNaBusca, Vazio } from '../../../src/ui/pecas';
import { Bolinha } from '../../../src/ui/pecasDoCard';
import { useFaixaDaSanfona } from '../../../src/ui/SanfonaDaSemana';
import { TituloDaPagina } from '../../../src/ui/TituloDaPagina';
import { Periodo, useContagemDoPeriodo, useSentidoDaTroca } from '../../../src/ui/topoDaAgenda';
import { diaDoNumero, EIXO_DA_SEMANA, numeroDoDia, periodoDaPautaNaContagem, SemanaQueConta, useTrocaDaPauta } from '../../../src/ui/trocaDaPauta';
import { semMovimento } from '../../../src/ui/util';
import { Vagas } from '../../../src/ui/vagas';
import { ClaqueteDaPauta } from './ClaqueteDaPauta';
import { BlocoDaPessoa, CartaoComFios, ClaqueteFina, ColunaDaEquipe, PessoaDaPauta, TopoDaSemana } from './PecasDaPauta';
import { ClaqueteParaEscalar, ListaParaEscalar, type ClaqueteDaLista } from './ListaParaEscalar';
import { useClaqueteDosDoisLados } from '../claqueteDosDoisLados';
import type { ProducaoDividida } from '../dados';
import { PainelDeApoio } from './PainelDeApoio';
import { SanfonaComEspera } from './SanfonaComEspera';
import './pautaProposta.css';

/** A semana da pauta com a escala da arte dela (`null`: a escala não veio). */
type Semana = SemanaDaPauta & LeituraDaPauta & { arte: SemanaDaEscalaDaArte | null };
const claquetes = (n: number) => `${n} ${n === 1 ? 'claquete' : 'claquetes'}`;
const soClaquetes = (c: ColunaDoDia) => c.itens.filter((l) => l.tipo === 'claquete' && !l.noRascunho);
/** Os primeiros nomes de mais de uma pessoa. */
const primeirosNomesRepetidos = (nomes: readonly string[]) => {
  const deQuem = new Map<string, Set<string>>();
  for (const n of nomes) deQuem.set(primeiroNome(n), (deQuem.get(primeiroNome(n)) ?? new Set()).add(n));
  return new Set([...deQuem].filter(([, quem]) => quem.size > 1).map(([primeiro]) => primeiro));
};
/** Quanto do turno já passou (0 a 1), ou `null` fora dele: a conta do `noArAgora`. */
function andamentoDoTurno(dia: string, turno: LinhaDaPauta['turno'], agora: number): number | null {
  const m = agoraNaRegua(dia, agora);
  if (!turno || m === null) return null;
  const [de, ate] = [naRegua(turno.inicio), fimNaRegua(turno)];
  return m >= de && m < ate ? (m - de) / (ate - de) : null;
}
const etapaDe = (l: LinhaDaPauta) => resumoDaProducao(l.producoes)?.etapa ?? 'sem-card';

/** O arrastar do "Para escalar" até o bloco do editor. */
const Arraste = createContext<{ sobre: string; indo: boolean; escalados: boolean } | null>(null);

/** O nome da claquete com o código das versões, na lateral e nos achados. */
function NomeDaClaquete({ linha }: { linha: LinhaDaPauta }) {
  return (
    <>
      {linha.semVersao}
      <SufixoDasVersoes versoes={versoesDaClaqueteNaPauta(linha).lista} />
    </>
  );
}

/* ---------- o dia aberto ---------- */

interface DoDia {
  semana: Semana;
  dia: string;
  hoje: string;
  agora: number;
  abrir: AbrirClaquete;
  /** os primeiros nomes que se repetem no dia: a pessoa leva a inicial do último nome */
  xaras: ReadonlySet<string>;
}

function EditorDoTurno({ c, turno, praca, p, minha = false }: { c: ColunaDoDia; turno?: string; praca: string | null; p: DoDia; minha?: boolean }) {
  const { semana, dia } = p;
  const naIlha = naEscala(semana.escala, dia, c.editor);
  const arraste = useContext(Arraste);
  const solta = soltaNoEditor(dia, c.editor);
  const quando = turnoEscrito(c.turno);
  return (
    <BlocoDaPessoa
      nome={c.editor}
      papel="Editor"
      eu={ehDaPessoa(c.editor, semana.voce.editor)}
      xara={p.xaras.has(primeiroNome(c.editor))}
      ilha={naIlha?.ilha}
      sub={minha ? [turno?.toLowerCase() ?? '', praca ?? ''] : []}
      horario={horarioNoPadrao(quando)}
      andamento={andamentoDoTurno(dia, c.turno, p.agora)}
      solta={arraste ? solta : undefined}
      recebe={arraste?.sobre === solta ? 'sobre' : arraste?.indo ? 'indo' : undefined}
      marcas={
        (c.avisos.length > 0 || c.infos.length > 0) && (
          <>
            {c.avisos.length > 0 && <Avisos avisos={c.avisos} rotulo={c.editor} />}
            {c.infos.length > 0 && <BalaoDeInfo textos={c.infos} rotulo={c.editor} />}
          </>
        )
      }
    >
      <IlhaDividida escala={naIlha} />
      <ul className="pr-claquetes">
        <Vagas key={dia} como="li" itens={c.itens} chave={(l) => l.id} vazio={<Vazio className="pr-vazio">fila vazia</Vazio>}>
          {(l) => <ClaqueteDaPauta linha={l} abrir={p.abrir} comPraca={!praca} />}
        </Vagas>
      </ul>
    </BlocoDaPessoa>
  );
}

/** A praça de todas as claquetes, quando é uma só: vai uma vez na cabeça do cartão, e não em cada linha. */
function pracaDeTodas(cs: readonly ColunaDoDia[]): string | null {
  const pracas = new Set(cs.flatMap(soClaquetes).flatMap((l) => resumoDaProducao(l.producoes)?.pracas ?? []));
  return pracas.size === 1 ? [...pracas][0] : null;
}

function Turno({ t, p }: { t: TurnoNaSanfona; p: DoDia }) {
  const praca = pracaDeTodas(t.editores);
  return (
    <CartaoComFios titulo={t.nome || 'Sem horário'} nota={praca} n={t.n} rotulo={claquetes(t.n)}>
      {t.editores.map((c) => (
        <li key={c.editor}>
          <EditorDoTurno c={c} praca={praca} p={p} />
        </li>
      ))}
    </CartaoComFios>
  );
}

/** O que ainda não está com nenhum editor, para os editores (e para quem escala, nos dias que passaram): o nome e os
    cartões da lista "Para escalar". */
function SemEditor({ sobra, abrir }: { sobra: readonly LinhaDaPauta[]; abrir: AbrirClaquete }) {
  const comCodigo = useCodigoDasVersoes();
  if (!sobra.length) return null;
  return (
    <PainelDeApoio rotulo="Para escalar" n={sobra.length} conta={claquetes(sobra.length)}>
      {sobra.map((l) => (
        <ClaqueteParaEscalar key={l.id} c={daLinha(l, comCodigo)} abrir={abrir} />
      ))}
    </PainelDeApoio>
  );
}

/* ---------- o design nos turnos ---------- */

interface DesignerNoTurno {
  nome: string;
  turno: { inicio: string; fim: string } | null;
  itens: readonly LinhaDaPauta[];
  /** o que vai no lugar do horário no "Sem turno": "ausente" (ou o motivo) de quem falta, '' de quem só não está na
      escala; sem ele, a pessoa está num turno */
  semHorario?: string;
}
interface TurnoDoDesign {
  nome: string;
  designers: DesignerNoTurno[];
}
const SEM_TURNO = 'Sem turno';

/** O design do dia pela escala da arte: um turno por nome, na ordem do dia, com quem trabalha nele (você primeiro) e as
    claquetes de cada um. Quem não tem claquete só aparece com `comVazios` (para quem monta, como o editor escalado). Quem
    tem claquete e não trabalha no dia vai para o "Sem turno", no fim; os de folga ou férias sem claquete saem à parte. */
function designDoDia(comClaquete: ReturnType<typeof designersDoDia>, arte: SemanaDaEscalaDaArte | null, dia: string, { voce, comVazios, motivos }: { voce: string | null | undefined; comVazios: boolean; motivos: boolean }): { turnos: TurnoDoDesign[]; ausentes: { nome: string; motivo?: string }[] } {
  const itensDe = new Map(comClaquete.map((d) => [nomeComparavel(d.designer), d]));
  const grupos = new Map<string, { inicio: string; designers: DesignerNoTurno[] }>();
  const por = (nome: string, inicio: string, d: DesignerNoTurno) => {
    const g = grupos.get(nome) ?? { inicio, designers: [] };
    grupos.set(nome, { inicio: inicio < g.inicio ? inicio : g.inicio, designers: [...g.designers, d] });
  };
  const ausentes: { nome: string; motivo?: string }[] = [];
  const foraDoTurno = new Map<string, string>();
  for (const p of arte?.pessoas ?? []) {
    const r = turnoDaArteNoDia(p.email, dia, arte!, arte!.turnos);
    const chave = nomeComparavel(p.nome);
    if (!r.trabalhou) {
      // as férias pegam o domingo de quem não trabalha no domingo: aí não é falta
      const trabalharia = turnoDaArteNoDia(p.email, dia, { ...arte!, excecoes: [] }, arte!.turnos).trabalhou;
      if (!trabalharia || (r.motivo !== 'folga' && r.motivo !== 'ferias')) continue;
      const motivo = motivos ? nomeDaExcecao(r.motivo) : undefined;
      if (itensDe.has(chave)) foraDoTurno.set(chave, motivo ?? 'ausente');
      else ausentes.push({ nome: p.nome, motivo });
      continue;
    }
    if (!comVazios && !itensDe.has(chave)) continue;
    const turno = r.inicio && r.fim ? { inicio: r.inicio.slice(11), fim: r.fim.slice(11) } : null;
    por(r.turno?.nome ?? 'Sem horário', r.inicio ?? '~', { nome: p.nome, turno, itens: itensDe.get(chave)?.itens ?? [] });
    itensDe.delete(chave);
  }
  for (const [chave, d] of itensDe) por(SEM_TURNO, '~~', { nome: d.designer, turno: null, itens: d.itens, semHorario: foraDoTurno.get(chave) ?? '' });
  const inicioDe = (d: DesignerNoTurno) => (d.turno ? naRegua(d.turno.inicio) : Infinity);
  return {
    turnos: [...grupos]
      .sort(([, a], [, b]) => (a.inicio < b.inicio ? -1 : Number(a.inicio > b.inicio)))
      .map(([nome, g]) => ({ nome, designers: g.designers.sort((a, b) => Number(ehDaPessoa(b.nome, voce)) - Number(ehDaPessoa(a.nome, voce)) || (inicioDe(a) === inicioDe(b) ? a.nome.localeCompare(b.nome, 'pt-BR') : inicioDe(a) - inicioDe(b))) })),
    ausentes,
  };
}

/** Quantas artes da claquete são desta pessoa, só quando a claquete é de mais de uma: o total já está do lado da edição. */
function artesDoDesigner(l: LinhaDaPauta, designer: string): string | undefined {
  const n = (l.producoes as readonly ProducaoDividida[] | undefined)?.reduce((s, p) => s + (p.artesDe?.[designer] ?? 0), 0);
  return n ? `${n} ${n === 1 ? 'arte' : 'artes'}` : undefined;
}

function DesignerDoTurno({ d, p }: { d: DesignerNoTurno; p: DoDia }) {
  return (
    <BlocoDaPessoa
      nome={d.nome}
      papel="Designer"
      eu={ehDaPessoa(d.nome, p.semana.voce.designer)}
      xara={p.xaras.has(primeiroNome(d.nome))}
      horario={horarioNoPadrao(turnoEscrito(d.turno))}
      semHorario={d.semHorario}
      andamento={andamentoDoTurno(p.dia, d.turno, p.agora)}
    >
      <ul className="pr-finas">
        <Vagas key={p.dia} como="li" itens={d.itens} chave={(l) => l.id} vazio={<Vazio className="pr-vazio">fila vazia</Vazio>}>
          {(l) => <ClaqueteFina linha={l.id} estado={etapaDe(l)} nome={<NomeDaClaquete linha={l} />} nota={artesDoDesigner(l, d.nome)} abrir={(origem) => p.abrir(l, origem)} />}
        </Vagas>
      </ul>
    </BlocoDaPessoa>
  );
}

const distintas = (ds: readonly DesignerNoTurno[]) => new Set(ds.flatMap((d) => d.itens.map((l) => l.id))).size;

function TurnoDosDesigners({ t, p }: { t: TurnoDoDesign; p: DoDia }) {
  const n = distintas(t.designers);
  return (
    <CartaoComFios titulo={t.nome} n={n || undefined} rotulo={claquetes(n)}>
      {t.designers.map((d) => (
        <li key={d.nome}>
          <DesignerDoTurno d={d} p={p} />
        </li>
      ))}
    </CartaoComFios>
  );
}

/** Quem está ausente, na coluna da equipe dele. */
function Ausentes({ papel, ausentes, xaras }: { papel: 'Editor' | 'Designer'; ausentes: readonly { nome: string; motivo?: string }[]; xaras: ReadonlySet<string> }) {
  if (!ausentes.length) return null;
  return (
    <div className="pr-ausentes">
      <b>Ausentes</b>
      {ausentes.map((f) => (
        <span key={f.nome} className="pr-ausente">
          <PessoaDaPauta nome={f.nome} papel={`${papel} · ausente${f.motivo ? ` · ${f.motivo}` : ''}`} xara={xaras.has(primeiroNome(f.nome))} />
          {f.motivo}
        </span>
      ))}
    </div>
  );
}

function Recado({ linhas, dia, hoje }: { linhas: readonly LinhaDaPauta[]; dia: string; hoje: string }) {
  const recado = recadoDoDia(linhas, dia);
  if (!recado.length) return null;
  const d = partes(dia);
  return (
    <CartaoDeAviso rotuloAria="Recado do dia" rotulo={<>Recado do dia · {relativoA(hoje, dia) || `${d.dia}/${d.mes + 1}`}</>}>
      {recado.map((r) => (
        <p key={r.id}>{r.texto}</p>
      ))}
    </CartaoDeAviso>
  );
}

/** A Minha pauta: o bloco de quem olha, no alto do dia. */
function Minha({ coluna, turno, p }: { coluna: ColunaDoDia | undefined; turno: string; p: DoDia }) {
  const voce = p.semana.voce.editor;
  if (!voce) return null;
  const fora = p.semana.fora?.some((f) => f.dia === p.dia && ehDaPessoa(f.editor, voce));
  const praca = coluna ? pracaDeTodas([coluna]) : null;
  return (
    <CartaoComFios titulo="Minha pauta" nota={coluna && !fora && <ContaDoDia itens={coluna.itens} sua />} rotulo="Minha pauta">
      <li>{coluna && !fora ? <EditorDoTurno c={coluna} turno={turno} praca={praca} p={p} minha /> : <Vazio className="pr-vazio-do-cartao">{fora ? 'você está ausente neste dia' : 'você não está na pauta deste dia'}</Vazio>}</li>
    </CartaoComFios>
  );
}

/** O dia fechado: a bolinha de cada editor (você primeiro) e a etapa das claquetes dele; a vaga para o que está para escalar. */
function DiaFechado({ linhas, dia, voce }: { linhas: readonly LinhaDaPauta[]; dia: string; voce: string | null }) {
  const colunas = colunasDoDia(linhas.filter((l) => l.dia === dia)).filter((c) => c.itens.some((l) => l.tipo === 'claquete'));
  const ordem = [...colunas].sort((a, b) => Number(!a.editor) - Number(!b.editor) || Number(ehDaPessoa(b.editor, voce)) - Number(ehDaPessoa(a.editor, voce)));
  if (!ordem.length) return null;
  return (
    <div className="pr-fechado">
      {ordem.map((c) => (
        <span key={c.editor || '(sem editor)'} className={`pr-fechado-editor${ehDaPessoa(c.editor, voce) ? ' pr-eu' : ''}`}>
          {c.editor ? <Bolinha p={{ nome: c.editor, email: '', papel: 'Editor' }} neutra dica={ehDaPessoa(c.editor, voce) ? `${c.editor} (você)` : c.editor} /> : <span className="pr-vaga" role="img" aria-label="para escalar" title="para escalar"><RetratoDaPauta nome="" /></span>}
          <span className="pr-fechado-etapas">
            {c.itens.filter((l) => l.tipo === 'claquete').map((l) => <BolinhaDeEstado key={l.id} estado={etapaDe(l)} />)}
          </span>
        </span>
      ))}
    </div>
  );
}

function DiaAberto({ passou, ...resto }: Omit<DoDia, 'xaras'> & { passou: boolean }) {
  const { semana, dia } = resto;
  const voce = semana.voce.editor;
  const colunas = colunasDoDia(semana.linhas.filter((l) => l.dia === dia));
  const comPauta = colunas.filter((c) => c.editor);
  const sobra = colunas.find((c) => !c.editor)?.itens.filter((l) => l.tipo === 'claquete') ?? [];
  // quem escala vê o que falta na lista de cima, de hoje em diante
  const naLateral = souCoordenacao() && dia >= resto.hoje ? [] : sobra;
  const escalados = !!useContext(Arraste)?.escalados;
  const editores = escalados ? comOsEscalados(comPauta, semana.escala, dia) : comPauta;
  const todos = turnosDoDia(editores, { dia, escala: semana.escala, turnos: semana.turnos, voce });
  // a sua pauta sai do turno: ela já está em cima, inteira
  const minha = editores.find((c) => ehDaPessoa(c.editor, voce));
  const turnos = todos.map((t) => ({ ...t, editores: t.editores.filter((c) => c !== minha), n: t.n - (minha && t.editores.includes(minha) ? soClaquetes(minha).length : 0) })).filter((t) => t.editores.length);
  const ausentes = (semana.fora ?? []).filter((f) => f.dia === dia).map((f) => ({ nome: f.editor, motivo: f.motivo }));
  const daArte = [...editores.flatMap((c) => c.itens), ...sobra].filter((l) => l.tipo === 'claquete' && !l.noRascunho);
  // o motivo da ausência é do administrador, como na edição
  const design = designDoDia(designersDoDia(daArte).filter((d) => d.designer), semana.arte, dia, { voce: semana.voce.designer, comVazios: escalados, motivos: souAdministrador() });
  const daDesign = design.turnos.flatMap((t) => t.designers);
  const p: DoDia = { ...resto, xaras: primeirosNomesRepetidos([...editores.map((c) => c.editor), ...[...ausentes, ...design.ausentes].map((f) => f.nome), ...daDesign.map((d) => d.nome)]) };
  const temPauta = todos.length > 0 || sobra.length > 0;
  const temEdicao = temPauta || ausentes.length > 0;
  const temDesign = daDesign.length > 0 || design.ausentes.length > 0;
  const nDaEdicao = editores.reduce((n, c) => n + soClaquetes(c).length, 0);
  const nDoDesign = distintas(daDesign);
  return (
    <div className="pr-dia">
      <Recado linhas={semana.linhas} dia={dia} hoje={p.hoje} />
      {!temEdicao && !temDesign ? (
        !passou && <p className="pr-dia-vazio">Nada na pauta deste dia.</p>
      ) : (
        <div className="pr-equipes">
          <ColunaDaEquipe equipe="edicao" titulo="Edição" icone="edicao" n={nDaEdicao} rotulo={claquetes(nDaEdicao)}>
            {!temEdicao && <Vazio className="pr-vazio-da-equipe">{escalados ? 'ninguém da edição neste dia' : 'nada para a edição neste dia'}</Vazio>}
            {temPauta && <Minha coluna={minha} turno={todos.find((t) => minha && t.editores.includes(minha))?.nome ?? ''} p={p} />}
            {turnos.map((t) => (
              <Turno key={t.nome} t={t} p={p} />
            ))}
            <SemEditor sobra={naLateral} abrir={p.abrir} />
            <Ausentes papel="Editor" ausentes={ausentes} xaras={p.xaras} />
          </ColunaDaEquipe>
          <ColunaDaEquipe equipe="design" titulo="Design" icone="arte" n={nDoDesign} rotulo={claquetes(nDoDesign)}>
            {!temDesign && <Vazio className="pr-vazio-da-equipe">{escalados ? 'ninguém do design neste dia' : 'nada para o design neste dia'}</Vazio>}
            {design.turnos.map((t) => (
              <TurnoDosDesigners key={t.nome} t={t} p={p} />
            ))}
            <Ausentes papel="Designer" ausentes={design.ausentes} xaras={p.xaras} />
          </ColunaDaEquipe>
        </div>
      )}
    </div>
  );
}

/* ---------- o que fica em cima da semana ---------- */

/** O "Para escalar", com o código das versões no nome. Não é da semana: fica de pé enquanto ela é lida (`semana` só dá os
    editores do "Pôr em…"), para o seletor não mudar de lugar. */
function ParaEscalar({ dia, semana, lidas, hoje, falhou, abrir, busca, reler, children }: { dia: string; semana: Semana | undefined; lidas: readonly Semana[]; hoje: string; falhou: boolean; abrir: AbrirClaquete; busca: string; reler: () => void; children: ReactNode }) {
  const { vistas, claquetes: todas, erro, aviso, levar, caixinha } = useParaEscalar(reler);
  const comCodigo = useCodigoDasVersoes();
  const escalados = semana?.origem === 'promeiro';
  const editoresDe = useCallback((d: string) => {
    const s = lidas.find((x) => x.dias.includes(d));
    return s ? destinosDoDia(d, s.linhas, s.escala, escalados).map((x) => ({ ...x, grupo: diaCurto(d) })) : [];
  }, [lidas, escalados]);
  // as que já têm dia, de hoje em diante: as do dia aberto primeiro
  const comDia = useMemo(() => semEditorPorDia(lidas.flatMap((s) => s.linhas), hoje, dia), [lidas, hoje, dia]);
  const mudanca = useMudancaDeDia(reler);
  const semDia = (vistas ?? []).map((c): ClaqueteDaLista => ({ ...c, naTela: (comCodigo && (c as ClaqueteParaEscolher & { codigo?: string }).codigo) || c.claquete, designers: [] }));
  const lista = [...comDia.map((l) => daLinha(l, comCodigo)), ...semDia];
  const soltar = (chave: string, alvo: string, editor: string) => {
    const linha = comDia.find((l) => l.id === chave);
    if (linha) return mudanca.levar(linha, alvo, editor);
    const c = todas?.find((x) => x.chave === chave);
    if (c) void levar(c, alvo, editor);
  };
  const { iniciar, arrastado, sobre } = useArrastar(
    (item, lugar) => item.tipo === 'producao' && lugar.tipo === 'editor',
    (item, lugar) => lugar.dia && soltar(item.id, lugar.dia, lugar.id),
  );
  const arraste = useMemo(() => ({ sobre, indo: arrastado?.tipo === 'producao', escalados }), [sobre, arrastado, escalados]);
  useLugarAoRolar(!!arrastado);
  const recusa = useSoltarOndeNaoDa(arrastado?.id, (d) => !editoresDe(d).length);
  return (
    <>
      {/* a lista única espera a semana: aparecer com metade e crescer empurraria a semana duas vezes */}
      {(!!semana || falhou) && (!!lista.length || !!erro || !!aviso) && (
        <BuscaNoMontar.Provider value={semAcento(busca.trim())}>
          <div className="pauta-para-escalar pr-para-escalar">
            <ListaParaEscalar
              claquetes={lista}
              erro={erro}
              destinos={(c) => editoresDe(c.linha?.dia ?? dia)}
              semDestino={dia < hoje ? 'O dia aberto já passou. Abra um dia de hoje em diante.' : 'Este dia ainda não tem editor na pauta.'}
              porEm={(c, v) => {
                const lugar = lerLugar(v);
                if (lugar?.tipo === 'editor' && lugar.dia) soltar(c.chave, lugar.dia, lugar.id);
              }}
              abrir={abrir}
              arraste={{ iniciar, arrastado }}
            />
            {aviso && <p className="pauta-para-escalar-aviso" role="status">{aviso}</p>}
          </div>
        </BuscaNoMontar.Provider>
      )}
      <Arraste.Provider value={arraste}>{children}</Arraste.Provider>
      {recusa && createPortal(<div className="avisos" role="status"><div className="aviso">{recusa}</div></div>, document.body)}
      <CaixinhaDoDesfazer caixinha={mudanca.caixinha ?? caixinha} />
    </>
  );
}

/** As claquetes sem editor de hoje em diante, as do dia aberto primeiro. O dia que passou não é trabalho: fica nele. */
const semEditorPorDia = (linhas: readonly LinhaDaPauta[], hoje: string, aberto: string) =>
  linhas.filter((l) => l.tipo === 'claquete' && !l.editor && l.dia >= hoje).sort((a, b) => Number(b.dia === aberto) - Number(a.dia === aberto) || a.dia.localeCompare(b.dia));

/** O dia escrito como no cabeçalho da coluna: "SEX 25/12". */
const diaCurto = (dia: string) => rotuloDoDiaNaSanfona(dia, '', false);

function daLinha(l: LinhaDaPauta, comCodigo: boolean): ClaqueteDaLista {
  const r = resumoDaProducao(l.producoes);
  return { chave: l.id, claquete: l.texto, naTela: comCodigo ? l.texto : l.semVersao, linha: l, dia: diaCurto(l.dia), designers: r?.designers ?? [], etapa: r?.etapa ?? 'entrada', pracas: r?.pracas ?? [], noTrello: false, entradaEm: null, producoes: (l.producoes ?? []).map((p) => p.id) };
}

/** Dar editor a uma claquete que já tem dia, no dia dela ou noutro, com o desfazer. No servidor de hoje, no mesmo dia é o
    mover do Montar; de um dia para o outro são duas gravações (sai de um rascunho, entra no outro). */
function useMudancaDeDia(reler: () => void) {
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  const levar = async (linha: LinhaDaPauta, dia: string, editor: string) => {
    const r = await escalarNaPauta(linha.texto, dia, editor);
    reler();
    const fechar = () => setCaixinha((x) => (x?.id === r.demanda.id ? null : x));
    const desfazer = () => void desfazerEscalarNaPauta(dia, r.demanda.id).then(() => (fechar(), reler()));
    const mudou = dia !== linha.dia;
    setCaixinha({
      id: r.demanda.id,
      texto: (
        <>
          {mudou && `De ${diaCurto(linha.dia)} para ${diaCurto(dia)}. `}No rascunho · publique {mudou ? 'os dois dias ' : ''}no <a href={`#/pauta/montar/${dia}`}>Montar a pauta</a>
        </>
      ),
      desfazer,
      fechar,
    });
  };
  return { caixinha, levar };
}

const VOLTA_AO_LUGAR_MS = 280;
const AVISO_MS = 4000;
/** Solta num dia sem editor, a claquete volta do mouse para o lugar dela na lista, e o aviso diz por quê. O `useArrastar`
    só conhece os lugares que aceitam; na implementação, isto é dele. */
function useSoltarOndeNaoDa(chave: string | undefined, semEditor: (dia: string) => boolean) {
  const [aviso, setAviso] = useState('');
  useEffect(() => {
    if (!aviso) return;
    const fim = setTimeout(() => setAviso(''), AVISO_MS);
    return () => clearTimeout(fim);
  }, [aviso]);
  const daqui = useRef(semEditor);
  daqui.current = semEditor;
  useEffect(() => {
    if (!chave) return;
    setAviso('');
    const soltou = (e: PointerEvent) => {
      const dia = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-coluna-dia]')?.dataset.colunaDia;
      const naMao = document.querySelector('.arrasto-fantasma')?.getBoundingClientRect();
      if (!dia || !naMao || !daqui.current(dia)) return;
      setAviso(`${diaCurto(dia)} ainda não tem editor na pauta.`);
      const cartao = document.querySelector<HTMLElement>(`.pr-para-escalar [data-chave="${CSS.escape(chave)}"]`);
      if (!cartao || semMovimento()) return;
      const r = cartao.getBoundingClientRect();
      cartao.animate([{ transform: `translate(${naMao.left - r.left}px, ${naMao.top - r.top}px)`, zIndex: 60, position: 'relative' }, { transform: 'none', zIndex: 60, position: 'relative' }], { duration: VOLTA_AO_LUGAR_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    };
    window.addEventListener('pointerup', soltou, true);
    return () => window.removeEventListener('pointerup', soltou, true);
  }, [chave]);
  return aviso;
}

function Achados({ termo, linhas, hoje, abrir, irPara }: { termo: string; linhas: readonly LinhaDaPauta[]; hoje: string; abrir: AbrirClaquete; irPara: (e: EnderecoDaPauta) => void }) {
  const todos = useMemo(() => (termo ? buscarNaPauta(linhas, termo, (l) => (l.producoes ?? []).flatMap((p) => p.designers).join(' ')) : []), [linhas, termo]);
  // as que quem escala já acha na lista Para escalar, com o "Pôr em…", não saem de novo aqui
  const achados = souCoordenacao() ? todos.filter((l) => l.editor || l.dia < hoje) : todos;
  if (!termo) return null;
  const dias = [...new Set(achados.map((l) => l.dia))].sort();
  return (
    <section className="pr-achados" aria-label="Achados da busca" aria-live="polite">
      <p className="pr-achados-topo">
        <b>{todos.length ? `${todos.length} ${todos.length === 1 ? 'achada' : 'achadas'}` : 'Nada'}</b> para “{termo}”, na semana à vista e nas vizinhas
      </p>
      {!todos.length && <NadaNaBusca termo={termo} onde="por aqui" />}
      <div className="pr-achados-dias">
        {dias.map((d) => {
          const doDia = achados.filter((l) => l.dia === d);
          return (
            <CartaoComFios key={d} titulo={diaCurto(d)} nota={<button type="button" className="botao-texto" onClick={() => irPara({ dia: d })}>{relativoA(hoje, d) || 'abrir o dia'}</button>} n={doDia.length} rotulo={claquetes(doDia.length)}>
              {doDia.map((l) => (
                <li key={l.id} className="pr-editor">
                  <div className="pr-editor-topo">{l.editor ? <PessoaDaPauta nome={l.editor} papel="Editor" /> : <span className="pr-achado-sem"><span className="cu-bolinha vaga" aria-hidden="true" />para escalar</span>}</div>
                  <div className="pr-editor-corpo pr-achado"><ClaqueteDaPauta linha={l} abrir={abrir} comPraca /></div>
                </li>
              ))}
            </CartaoComFios>
          );
        })}
      </div>
    </section>
  );
}

/** A conta da semana, para o administrador, no lugar da conta da Agenda: só o que tem número. */
function Resumo({ r }: { r: LeituraDaPauta['resumo'] }) {
  if (!r) return null;
  const faltas = r.semCard ? `${r.semCard} sem card` : '';
  return (
    <span className="pr-resumo">
      {faltas && <b>{faltas}</b>}
      {faltas && r.alteradoEm && ' · '}
      {r.alteradoEm && <span>alterada às {horaEscrita(r.alteradoEm)}</span>}
    </span>
  );
}

/** As semanas lidas: a à vista e as vizinhas, para a busca e a troca sem espera, e desta em diante, para a lista única
    do Para escalar, que é a mesma em qualquer semana (senão o seletor andaria ao trocar). */
function useSemanas(segunda: string, desta: string) {
  const [semanas, setSemanas] = useState<Record<string, Semana>>({});
  const [falha, setFalha] = useState('');
  const ler = useCallback(() => {
    setFalha('');
    const guardar = (s: string) => Promise.all([lerSemanaDaPauta(s), lerEscalaDaArte(s).catch(() => null)]).then(([d, arte]) => setSemanas((t) => ({ ...t, [s]: { ...d, arte } })));
    void guardar(segunda).then(
      () => void Promise.allSettled([...new Set([semanaVizinha(segunda, -1), semanaVizinha(segunda, 1), desta, semanaVizinha(desta, 1), semanaVizinha(desta, 2)])].filter((s) => s !== segunda).map(guardar)),
      (e: unknown) => setFalha(e instanceof Error ? e.message : String(e)),
    );
  }, [segunda, desta]);
  useEffect(ler, [ler]);
  return { semanas, falha, ler };
}

/** O balão do app abre sempre embaixo de quem abriu e sai pelo pé da janela. Aqui ele abre em cima quando não cabe; na
    implementação isso é do `BalaoDeEscolha`. */
function useBalaoNaJanela() {
  useEffect(() => {
    const caber = (e: MouseEvent) => {
      const alvo = (e.target as HTMLElement).closest('button')?.getBoundingClientRect();
      requestAnimationFrame(() => {
        const balao = document.querySelector<HTMLElement>('.cfg-escolher');
        const r = balao?.getBoundingClientRect();
        if (balao && r && alvo && r.bottom > innerHeight - 8 && alvo.top - r.height > 14) balao.style.marginTop = `${alvo.top - 6 - r.bottom}px`;
      });
    };
    document.addEventListener('click', caber);
    return () => document.removeEventListener('click', caber);
  }, []);
}

/** O caminho do topo ainda diz "Pauta da edição" na dica e para o leitor de tela; na implementação, é o nome dele no
    `CaminhosDoTopo`. */
function useNomeDaPauta(pagina: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const caminho = pagina.current?.parentElement?.querySelector('[class~="topo-pauta"]');
    for (const a of ['aria-label', 'data-nome-do-caminho']) caminho?.setAttribute(a, 'Pauta');
  }, [pagina]);
}

/** Outro dia aberto com a página rolada: ela volta ao alto da semana, para o dia novo aparecer do começo. */
function useDiaDoComeco(semana: RefObject<HTMLElement | null>, aberto: string) {
  const era = useRef(aberto);
  useEffect(() => {
    if (era.current === aberto) return;
    era.current = aberto;
    const topo = semana.current?.querySelector('[class~="sanfona"]')?.getBoundingClientRect().top ?? 0;
    if (topo < 0) window.scrollBy({ top: topo, behavior: semMovimento() ? 'instant' : 'smooth' });
  }, [semana, aberto]);
}

/** A página que rola sozinha com a claquete na mão muda o que está embaixo do mouse parado, e o `useArrastar` só olha
    quando ele anda: solta ali, ela iria para o lugar de antes. Na implementação, isto é dele. */
function useLugarAoRolar(naMao: boolean) {
  useEffect(() => {
    if (!naMao) return;
    let ultimo: PointerEvent | null = null;
    const andou = (e: PointerEvent) => e.isTrusted && (ultimo = e);
    const rolou = () => ultimo && window.dispatchEvent(new PointerEvent('pointermove', { pointerId: ultimo.pointerId, pointerType: ultimo.pointerType, clientX: ultimo.clientX, clientY: ultimo.clientY, buttons: ultimo.buttons, cancelable: true }));
    window.addEventListener('pointermove', andou, true);
    window.addEventListener('scroll', rolou, { passive: true });
    return () => {
      window.removeEventListener('pointermove', andou, true);
      window.removeEventListener('scroll', rolou);
    };
  }, [naMao]);
}

/** A semana como a pessoa a vê (#172): as claquetes sem editor são de quem monta e dos editores. Para o designer e quem
    só lê, elas ficam fora do dia, da conta e dos designers. */
function soOQueVe(s: Semana | undefined) {
  if (!s || veOQueSobrou({ coordenacao: souCoordenacao(), editor: s.voce.editor })) return s;
  return { ...s, linhas: s.linhas.filter((l) => l.editor || l.tipo !== 'claquete') };
}

function InterruptorDoCodigo() {
  const ligado = useCodigoDasVersoes();
  return (
    <Interruptor ligado={ligado} mudar={(l) => void lembrarCodigoDasVersoes(l)}>
      Mostrar o código das versões
    </Interruptor>
  );
}

export const PautaProposta = pecaNova('a Pauta proposta', function PautaProposta({ semana, dia, irPara, topo, montar, espera }: EnderecoDaPauta & { irPara: (e: EnderecoDaPauta) => void; topo: ReactNode; montar?: (dia: string) => void; espera?: number }) {
  const hoje = diaDaPautaAgora();
  const agora = useAgoraDoMinuto();
  const segunda = segundaDaSemana(dia ?? semana ?? '', hoje);
  const desta = segundaDaSemana(hoje, hoje);
  const { semanas, falha, ler } = useSemanas(segunda, desta);
  const [busca, setBusca] = useBuscaDaTela();
  const [aberta, setAberta] = useState<ClaqueteNaTela | null>(null);
  const abrir: AbrirClaquete = useCallback((linha, origem, peloLapis = false) => setAberta({ linha, origem, peloLapis }), []);
  // no dia espiado, abrir a claquete abre também o dia dela, embaixo do card: é para lá que o card volta ao fechar
  const abrirNoEspiado = useCallback((d: string): AbrirClaquete => (linha, origem, peloLapis = false) => {
    const equipe = origem?.closest<HTMLElement>('[data-equipe]')?.dataset.equipe;
    irPara({ dia: d });
    requestAnimationFrame(() => setAberta({ linha, origem: document.querySelector<HTMLElement>(`[data-dia="${d}"].aberto [data-equipe="${equipe}"] [data-linha="${CSS.escape(linha.id)}"]`), peloLapis }));
  }, [irPara]);
  const ir = useCallback((n: -1 | 1) => {
    const s = semanaVizinha(segunda, n);
    irPara({ semana: s === desta ? undefined : s });
  }, [segunda, desta, irPara]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (aberta || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement | null)?.closest('input, textarea, select, [role="dialog"], [role="menu"]')) return;
      if (e.key === 'ArrowLeft') ir(-1);
      if (e.key === 'ArrowRight') ir(1);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [ir, aberta]);
  useBalaoNaJanela();
  const pagina = useRef<HTMLElement>(null);
  useClaqueteDosDoisLados(pagina, !!aberta);
  useNomeDaPauta(pagina);
  useGestoDaSemana(pagina, ir, { ligado: !aberta && !falha, sinal: '.desliza' });
  const corpo = useRef<HTMLDivElement>(null);
  const mostrada = diaDoNumero(useTrocaDaPauta(corpo, numeroDoDia(segunda)));
  const dados = useMemo(() => soOQueVe(semanas[mostrada]), [semanas, mostrada]);
  const c = useContagemDoPeriodo(EIXO_DA_SEMANA, numeroDoDia(mostrada));
  const contagem = useMemo(() => ({ contagem: { de: c.de, para: c.para, p: c.p }, inicio: posicaoNaContagem(EIXO_DA_SEMANA, c.de, c.para, c.p), contando: c.p < 1 }), [c.de, c.para, c.p]);
  const lidas = useMemo(() => [-1, 0, 1].flatMap((n) => semanas[semanaVizinha(segunda, n)]?.linhas ?? []), [semanas, segunda]);
  const todasLidas = useMemo(() => Object.values(semanas), [semanas]);
  const reaparicoes = useMemo(() => {
    const todas = Object.values(semanas);
    return reaparicoesNaPauta(todas.flatMap((s) => s.linhas).map(comAEditadaPelasVersoes), { hoje, diasLidos: new Set(todas.flatMap((s) => s.dias)) });
  }, [semanas, hoje]);
  const dias = diasDaSemana(mostrada);
  const aberto = diaEscolhidoNaSanfona(dias, dia, hoje);
  const sentido = useSentidoDaTroca(aberto);
  useDiaDoComeco(corpo, aberto);
  const celular = useFaixaDaSanfona() === 'celular';
  const doDia = dados && { semana: dados, hoje, agora, abrir };
  const daSemana = (
    <>
      <TopoDaSemana
        titulo="Semana"
        celular={celular}
        conta={dados && !falha ? <Resumo r={dados.resumo} /> : undefined}
        periodo={<Periodo {...periodoDaPautaNaContagem('semana', c.de, c.para, c.p)} />}
        foraDeHoje={segunda !== desta || aberto !== hoje}
        sentido={sentido}
        hoje={() => irPara({})}
        anterior={() => ir(-1)}
        proxima={() => ir(1)}
      />
      {falha ? (
        <FalhaDaLeitura tentar={ler}>{falha}</FalhaDaLeitura>
      ) : !dados ? (
        <p className="pr-lendo">Lendo a pauta…</p>
      ) : (
        <>
          <div className="pr-sobre-a-leitura">
            <SobreALeitura leitura={{ ...dados, resumo: undefined }} />
          </div>
          <div className="desliza pr-seletor-preso">
            <SanfonaComEspera
              espera={espera}
              dias={dias}
              aberto={aberto}
              hoje={hoje}
              peso={4.8}
              rotulo="Dias da pauta"
              className="pauta-sanfona"
              escolher={(d) => irPara({ dia: d })}
              conta={(d) => {
                const n = claquetesDoDia(dados.linhas, d, true).length;
                return { n, rotulo: claquetes(n) };
              }}
              espiavel={(d, comClaquete) => (comClaquete ? destinosDoDia(d, dados.linhas, dados.escala, dados.origem === 'promeiro') : claquetesDoDia(dados.linhas, d, true)).length > 0}
              corpoAberto={(d, { passou }) => <DiaAberto {...doDia!} dia={d} passou={passou} abrir={d === aberto ? abrir : abrirNoEspiado(d)} />}
              corpoFechado={(d) => <DiaFechado linhas={dados.linhas} dia={d} voce={dados.voce.editor} />}
            />
          </div>
        </>
      )}
    </>
  );
  return (
    <ReaparicoesDaPauta.Provider value={reaparicoes}>
      <EditorNaPauta.Provider value={dados?.voce.editor ?? null}>
        <SemanaQueConta.Provider value={contagem}>
          <div className="pagina pauta">
            {topo}
            <main className="pauta-pagina" ref={pagina}>
              <div className="pr-cabeca">
                <TituloDaPagina>Pauta</TituloDaPagina>
                <div className="pr-controles">
                  <InterruptorDoCodigo />
                  {montar && (
                    <button type="button" className="botao primario" onClick={() => montar(diaDoMontar(lidas, aberto, hoje))}>
                      Montar a pauta <span aria-hidden="true">→</span>
                    </button>
                  )}
                  <BuscaDaTela valor={busca} mudar={setBusca} ativa={!aberta} dica="Buscar claquete, editor ou designer" rotulo="Buscar na pauta" />
                </div>
              </div>
              <Achados termo={busca.trim()} linhas={lidas} hoje={hoje} abrir={abrir} irPara={irPara} />
              <div ref={corpo}>
                {souCoordenacao() ? (
                  <ParaEscalar dia={aberto} semana={dados} lidas={todasLidas} hoje={hoje} falhou={!!falha} abrir={abrir} busca={busca} reler={ler}>
                    {daSemana}
                  </ParaEscalar>
                ) : (
                  daSemana
                )}
              </div>
            </main>
            {aberta && <ClaqueteAberta aberta={aberta} linhas={lidas.length ? lidas : [aberta.linha]} hoje={hoje} voce={dados?.voce.editor} fechar={() => setAberta(null)} reler={ler} />}
          </div>
        </SemanaQueConta.Provider>
      </EditorNaPauta.Provider>
    </ReaparicoesDaPauta.Provider>
  );
});
