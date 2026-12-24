/* A Pauta da edição proposta: a tela inteira, no lugar da de hoje. O que é da página (o título, o Montar, o
   interruptor, a busca, o Para escalar) fica em cima; o seletor da semana desce para cima dela, no desenho da Agenda da
   Fila; o que é do dia (o recado, a Minha pauta) mora no dia aberto. A leitura, a busca, a troca de semana e o arrastar são os da
   tela de hoje. `sinal`: como aparece quem está no turno agora. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { desfazerEscalarNaPauta, escalarNaPauta, lembrarCodigoDasVersoes, lerSemanaDaPauta, souCoordenacao } from '../../../src/dados/armazenamento';
import { buscarNaPauta, colunasDoDia, contaDoEditor, diaDaPautaAgora, diasDaSemana, ehDaPessoa, noArAgora, reaparicoesNaPauta, recadoDoDia, resumoDaProducao, segundaDaSemana, semanaVizinha, veOQueSobrou, type ClaqueteParaEscolher, type ColunaDoDia, type LeituraDaPauta, type LinhaDaPauta, type SemanaDaPauta } from '../../../src/modelo/pauta';
import { claquetesDoDia, comOsEscalados, designersDoDia, diaDoMontar, turnosDoDia, type TurnoNaSanfona } from '../../../src/modelo/pautaNaSanfona';
import { primeiroNome } from '../../../src/dados/cores';
import { horarioNoPadrao } from '../../../src/modelo/escala';
import { naEscala } from '../../../src/modelo/escalaNaPauta';
import { diaEscolhidoNaSanfona, rotuloDoDiaNaSanfona } from '../../../src/modelo/sanfona';
import { semAcento } from '../../../src/modelo/vocabularios';
import { lerLugar, soltaNoEditor, useArrastar } from '../../../src/ui/arrastar';
import { BalaoDeInfo } from '../../../src/ui/BalaoDeInfo';
import { BolinhasDaArte } from '../../../src/ui/BolinhasDaArte';
import { BuscaDaTela, useBuscaDaTela } from '../../../src/ui/BuscaDaTela';
import { SufixoDasVersoes, useCodigoDasVersoes } from '../../../src/ui/CodigoDasVersoes';
import { BuscaNoMontar, ClaquetesDasProducoes } from '../../../src/ui/ColunaDaPauta';
import { CaixinhaDoDesfazer, type Desfazivel } from '../../../src/ui/desfazer';
import { posicaoNaContagem } from '../../../src/ui/fila';
import { useGestoDaSemana } from '../../../src/ui/gestoDaSemana';
import { destinosDoDia, useParaEscalar } from '../../../src/ui/ParaEscalarNaPauta';
import { Avisos, ClaqueteAberta, EditorNaPauta, IlhaDividida, ReaparicoesDaPauta, SobreALeitura, comAEditadaPelasVersoes, diaEscrito, horaEscrita, partes, relativoA, turnoEscrito, useAgoraDoMinuto, versoesDaClaqueteNaPauta, type AbrirClaquete, type ClaqueteNaTela, type EnderecoDaPauta } from '../../../src/ui/pecasDaPauta';
import { BolinhaDeEstado, CartaoDeAviso, FalhaDaLeitura, Interruptor, NadaNaBusca, Vazio } from '../../../src/ui/pecas';
import { Bolinha } from '../../../src/ui/pecasDoCard';
import { useFaixaDaSanfona } from '../../../src/ui/SanfonaDaSemana';
import { TituloDaPagina } from '../../../src/ui/TituloDaPagina';
import { Periodo, useContagemDoPeriodo, useSentidoDaTroca } from '../../../src/ui/topoDaAgenda';
import { diaDoNumero, EIXO_DA_SEMANA, numeroDoDia, periodoDaPautaNaContagem, SemanaQueConta, useTrocaDaPauta } from '../../../src/ui/trocaDaPauta';
import { Vagas } from '../../../src/ui/vagas';
import { ClaqueteDaPauta } from './ClaqueteDaPauta';
import { BlocoDoDistribuido, BlocoDoEditor, CartaoComFios, ClaqueteFina, PessoaDaPauta, TopoDaSemana, type SinalDoTurno } from './PecasDaPauta';
import { ListaParaEscalar, type ClaqueteDaLista } from './ListaParaEscalar';
import { SanfonaComEspera } from './SanfonaComEspera';
import './pautaProposta.css';

type Semana = SemanaDaPauta & LeituraDaPauta;
const claquetes = (n: number) => `${n} ${n === 1 ? 'claquete' : 'claquetes'}`;
const soClaquetes = (c: ColunaDoDia) => c.itens.filter((l) => l.tipo === 'claquete' && !l.noRascunho);
const designer = (nome: string) => ({ nome, email: '', papel: 'Designer' });
/** Os primeiros nomes de mais de uma pessoa. */
const primeirosNomesRepetidos = (nomes: readonly string[]) => {
  const deQuem = new Map<string, Set<string>>();
  for (const n of nomes) deQuem.set(primeiroNome(n), (deQuem.get(primeiroNome(n)) ?? new Set()).add(n));
  return new Set([...deQuem].filter(([, quem]) => quem.size > 1).map(([primeiro]) => primeiro));
};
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
  sinal: SinalDoTurno;
  /** a lista única: no dia que vem, o que está sem editor fica só no Para escalar */
  listaUnica: boolean;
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
    <BlocoDoEditor
      nome={c.editor}
      eu={ehDaPessoa(c.editor, semana.voce.editor)}
      xara={p.xaras.has(primeiroNome(c.editor))}
      ilha={naIlha?.ilha}
      sub={minha ? [turno?.toLowerCase() ?? '', praca ?? ''] : []}
      horario={horarioNoPadrao(quando)}
      noTurno={noArAgora(dia, c.turno, p.agora)}
      sinal={p.sinal}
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
    </BlocoDoEditor>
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

/** O cartão do que ainda não está com nenhum editor; some quando não há nada. */
function SemEditor({ sobra, abrir }: { sobra: readonly LinhaDaPauta[]; abrir: AbrirClaquete }) {
  if (!sobra.length) return null;
  return (
    <CartaoComFios titulo="Sem editor" n={sobra.length} rotulo={claquetes(sobra.length)}>
      <li className="pr-solto">
        <ul className="pr-finas">
          {sobra.map((l) => {
            const r = resumoDaProducao(l.producoes);
            const designers = r?.designers ?? [];
            return (
              <li key={l.id}>
                <ClaqueteFina
                  estado={etapaDe(l)}
                  nome={<NomeDaClaquete linha={l} />}
                  nota={designers.length || r?.etapa === 'entregue' ? '' : 'sem designer'}
                  quem={<BolinhasDaArte arte={l.semVersao} designers={designers} pessoaDe={designer} />}
                  abrir={(origem) => abrir(l, origem)}
                />
              </li>
            );
          })}
        </ul>
      </li>
    </CartaoComFios>
  );
}

/** Os designers do dia, no mesmo cartão dos turnos: o topo e o conteúdo começam na altura dos deles. */
function Designers({ designers, p }: { designers: ReturnType<typeof designersDoDia>; p: DoDia }) {
  if (!designers.length) return null;
  return (
    <CartaoComFios titulo="Designers" n={designers.length} rotulo={designers.length === 1 ? '1 designer' : `${designers.length} designers`}>
      {designers.map((d) => (
        <li key={d.designer}>
          <BlocoDoDistribuido nome={d.designer} papel="Designer" eu={ehDaPessoa(d.designer, p.semana.voce.designer)} xara={p.xaras.has(primeiroNome(d.designer))} n={d.itens.length} rotulo={claquetes(d.itens.length)}>
            {d.itens.map((l) => (
              <li key={l.id}>
                <ClaqueteFina estado={etapaDe(l)} nome={<NomeDaClaquete linha={l} />} abrir={(origem) => p.abrir(l, origem)} />
              </li>
            ))}
          </BlocoDoDistribuido>
        </li>
      ))}
    </CartaoComFios>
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
  const n = coluna ? soClaquetes(coluna).length : 0;
  const conta = contaDoEditor(coluna?.itens ?? []);
  const nota = conta.feitas ? `arte entregue em ${conta.feitas} de ${conta.total}` : '';
  return (
    <CartaoComFios titulo="Minha pauta" nota={nota} n={n} rotulo={claquetes(n)}>
      <li>{coluna && !fora ? <EditorDoTurno c={coluna} turno={turno} praca={praca} p={p} minha /> : <Vazio className="pr-vazio-do-cartao">{fora ? 'você está ausente neste dia' : 'você não está na pauta deste dia'}</Vazio>}</li>
    </CartaoComFios>
  );
}

/** O dia fechado: a bolinha de cada editor (você primeiro) e a etapa das claquetes dele; a vaga para o que está sem editor. */
function DiaFechado({ linhas, dia, voce, comSobra }: { linhas: readonly LinhaDaPauta[]; dia: string; voce: string | null; comSobra: boolean }) {
  const colunas = colunasDoDia(linhas.filter((l) => l.dia === dia)).filter((c) => (c.editor || comSobra) && c.itens.some((l) => l.tipo === 'claquete'));
  const ordem = [...colunas].sort((a, b) => Number(!a.editor) - Number(!b.editor) || Number(ehDaPessoa(b.editor, voce)) - Number(ehDaPessoa(a.editor, voce)));
  if (!ordem.length) return null;
  return (
    <div className="pr-fechado">
      {ordem.map((c) => (
        <span key={c.editor || '(sem editor)'} className={`pr-fechado-editor${ehDaPessoa(c.editor, voce) ? ' pr-eu' : ''}`}>
          {c.editor ? <Bolinha p={{ nome: c.editor, email: '', papel: 'Editor' }} dica={ehDaPessoa(c.editor, voce) ? `${c.editor} (você)` : c.editor} /> : <span className="cu-bolinha vaga" role="img" aria-label="sem editor" title="sem editor" />}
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
  const comSobra = veOQueSobrou({ coordenacao: souCoordenacao(), editor: voce });
  const sobra = comSobra ? (colunas.find((c) => !c.editor)?.itens.filter((l) => l.tipo === 'claquete') ?? []) : [];
  const naLateral = resto.listaUnica && dia >= resto.hoje ? [] : sobra;
  const editores = useContext(Arraste)?.escalados ? comOsEscalados(comPauta, semana.escala, dia) : comPauta;
  const todos = turnosDoDia(editores, { dia, escala: semana.escala, turnos: semana.turnos, voce });
  // a sua pauta sai do turno: ela já está em cima, inteira
  const minha = editores.find((c) => ehDaPessoa(c.editor, voce));
  const turnos = todos.map((t) => ({ ...t, editores: t.editores.filter((c) => c !== minha), n: t.n - (minha && t.editores.includes(minha) ? soClaquetes(minha).length : 0) })).filter((t) => t.editores.length);
  const ausentes = (semana.fora ?? []).filter((f) => f.dia === dia);
  const daArte = [...editores.flatMap((c) => c.itens), ...sobra].filter((l) => l.tipo === 'claquete' && !l.noRascunho);
  const designers = designersDoDia(daArte).filter((d) => d.designer);
  const p: DoDia = { ...resto, xaras: primeirosNomesRepetidos([...editores.map((c) => c.editor), ...ausentes.map((f) => f.editor), ...designers.map((d) => d.designer)]) };
  const temPauta = todos.length > 0 || sobra.length > 0;
  return (
    <div className="pr-dia">
      <Recado linhas={semana.linhas} dia={dia} hoje={p.hoje} />
      <div className="pr-dia-colunas">
        <div className="pr-turnos">
          {!temPauta && !passou && <p className="pr-dia-vazio">Nada na pauta deste dia.</p>}
          {temPauta && <Minha coluna={minha} turno={todos.find((t) => minha && t.editores.includes(minha))?.nome ?? ''} p={p} />}
          {turnos.map((t) => (
            <Turno key={t.nome} t={t} p={p} />
          ))}
          {ausentes.length > 0 && (
            <div className="pr-ausentes">
              <b>Ausentes</b>
              {ausentes.map((f) => (
                <span key={f.editor} className="pr-ausente">
                  <PessoaDaPauta nome={f.editor} papel={`Editor · ausente${f.motivo ? ` · ${f.motivo}` : ''}`} xara={p.xaras.has(primeiroNome(f.editor))} />
                  {f.motivo}
                </span>
              ))}
            </div>
          )}
        </div>
        {(naLateral.length > 0 || designers.length > 0) && (
          <aside className="pr-lateral" aria-label={naLateral.length ? 'Sem editor e designers' : 'Designers'}>
            <SemEditor sobra={naLateral} abrir={p.abrir} />
            <Designers designers={designers} p={p} />
          </aside>
        )}
      </div>
    </div>
  );
}

/* ---------- o que fica em cima da semana ---------- */

/** O "Para escalar", com o código das versões no nome. Não é da semana: fica de pé enquanto ela é lida (`semana` só dá os
    editores do "Pôr em…"), para o seletor não mudar de lugar. */
function ParaEscalar({ dia, semana, lidas, hoje, listaUnica, falhou, abrir, busca, reler, children }: { dia: string; semana: Semana | undefined; lidas: readonly Semana[]; hoje: string; listaUnica: boolean; falhou: boolean; abrir: AbrirClaquete; busca: string; reler: () => void; children: ReactNode }) {
  const { vistas, claquetes: todas, erro, aviso, levar, porEm, caixinha } = useParaEscalar(reler);
  const comCodigo = useCodigoDasVersoes();
  const escalados = semana?.origem === 'promeiro';
  const editoresDe = useCallback((d: string) => {
    const s = lidas.find((x) => x.dias.includes(d));
    return s ? destinosDoDia(d, s.linhas, s.escala, escalados) : [];
  }, [lidas, escalados]);
  // as que já têm dia, de hoje em diante: as do dia aberto primeiro
  const comDia = useMemo(() => (listaUnica ? semEditorPorDia(lidas.flatMap((s) => s.linhas), hoje, dia) : []), [listaUnica, lidas, hoje, dia]);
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
  const daLista = (c: ClaqueteParaEscolher) => todas?.find((x) => x.chave === c.chave) ?? c;
  return (
    <>
      {/* a lista única espera a semana: aparecer com metade e crescer empurraria a semana duas vezes */}
      {(!listaUnica || !!semana || falhou) && (!!lista.length || !!erro || !!aviso) && (
        <BuscaNoMontar.Provider value={semAcento(busca.trim())}>
          <div className="pauta-para-escalar pr-para-escalar">
            {listaUnica ? (
              <ListaParaEscalar
                claquetes={lista}
                erro={erro}
                destinos={(c) => editoresDe(c.linha?.dia ?? dia)}
                porEm={(c, v) => {
                  const lugar = lerLugar(v);
                  if (lugar?.tipo === 'editor' && lugar.dia) soltar(c.chave, lugar.dia, lugar.id);
                }}
                abrir={abrir}
                arraste={{ iniciar, arrastado }}
              />
            ) : (
              <ClaquetesDasProducoes claquetes={vistas && semDia.map((c) => ({ ...c, claquete: c.naTela }))} erro={erro} destinos={editoresDe(dia)} porEm={(c, v) => porEm(daLista(c), v)} arraste={{ iniciar, arrastado, sobre }} rotulo="Para escalar" />
            )}
            {aviso && <p className="pauta-para-escalar-aviso" role="status">{aviso}</p>}
          </div>
        </BuscaNoMontar.Provider>
      )}
      <Arraste.Provider value={arraste}>{children}</Arraste.Provider>
      <CaixinhaDoDesfazer caixinha={mudanca.caixinha ?? caixinha} />
    </>
  );
}

/** As claquetes sem editor de hoje em diante, as do dia aberto primeiro. O dia que passou não é trabalho: fica nele. */
const semEditorPorDia = (linhas: readonly LinhaDaPauta[], hoje: string, aberto: string) =>
  linhas.filter((l) => l.tipo === 'claquete' && !l.editor && l.dia >= hoje).sort((a, b) => Number(b.dia === aberto) - Number(a.dia === aberto) || a.dia.localeCompare(b.dia));

const diaCurto = (dia: string) => rotuloDoDiaNaSanfona(dia, '', false).split('/')[0];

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

function Achados({ termo, linhas, hoje, abrir, irPara }: { termo: string; linhas: readonly LinhaDaPauta[]; hoje: string; abrir: AbrirClaquete; irPara: (e: EnderecoDaPauta) => void }) {
  const achados = useMemo(() => (termo ? buscarNaPauta(linhas, termo) : []), [linhas, termo]);
  if (!termo) return null;
  const dias = [...new Set(achados.map((l) => l.dia))].sort();
  return (
    <section className="pr-achados" aria-label="Achados da busca" aria-live="polite">
      <p className="pr-achados-topo">
        <b>{achados.length ? `${achados.length} ${achados.length === 1 ? 'achada' : 'achadas'}` : 'Nada'}</b> para “{termo}”, na semana à vista e nas vizinhas
      </p>
      {!dias.length && <NadaNaBusca termo={termo} onde="por aqui" />}
      <div className="pr-achados-dias">
        {dias.map((d) => {
          const doDia = achados.filter((l) => l.dia === d);
          return (
            <CartaoComFios key={d} titulo={diaEscrito(d)} nota={<button type="button" className="botao-texto" onClick={() => irPara({ dia: d })}>{relativoA(hoje, d) || 'abrir o dia'}</button>} n={doDia.length} rotulo={claquetes(doDia.length)}>
              {doDia.map((l) => (
                <li key={l.id} className="pr-claquete-no-cartao">
                  {l.editor ? <PessoaDaPauta nome={l.editor} papel="Editor" /> : <span className="pr-achado-sem">sem editor</span>}
                  <ClaqueteDaPauta linha={l} abrir={abrir} comPraca />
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
function Resumo({ r, listaUnica }: { r: LeituraDaPauta['resumo']; listaUnica: boolean }) {
  if (!r) return null;
  const faltas = [!listaUnica && r.semEditor && `${r.semEditor} sem editor`, r.semCard && `${r.semCard} sem card`].filter(Boolean);
  return (
    <span className="pr-resumo">
      {faltas.length > 0 && <b>{faltas.join(' · ')}</b>}
      {faltas.length > 0 && r.alteradoEm && ' · '}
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
    const guardar = (s: string) => lerSemanaDaPauta(s).then((d) => setSemanas((t) => ({ ...t, [s]: d })));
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

function InterruptorDoCodigo() {
  const ligado = useCodigoDasVersoes();
  return (
    <Interruptor ligado={ligado} mudar={(l) => void lembrarCodigoDasVersoes(l)}>
      Mostrar o código das versões
    </Interruptor>
  );
}

export const PautaProposta = pecaNova('a Pauta proposta', function PautaProposta({ semana, dia, irPara, topo, montar, sinal = 'bolinha', espera, umaLista = true }: EnderecoDaPauta & { irPara: (e: EnderecoDaPauta) => void; topo: ReactNode; montar?: (dia: string) => void; sinal?: SinalDoTurno; espera?: number; umaLista?: boolean }) {
  const hoje = diaDaPautaAgora();
  const agora = useAgoraDoMinuto();
  const segunda = segundaDaSemana(dia ?? semana ?? '', hoje);
  const desta = segundaDaSemana(hoje, hoje);
  const { semanas, falha, ler } = useSemanas(segunda, desta);
  const [busca, setBusca] = useBuscaDaTela();
  const [aberta, setAberta] = useState<ClaqueteNaTela | null>(null);
  const abrir: AbrirClaquete = useCallback((linha, origem, peloLapis = false) => setAberta({ linha, origem, peloLapis }), []);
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
  useGestoDaSemana(pagina, ir, { ligado: !aberta && !falha, sinal: '.desliza' });
  const corpo = useRef<HTMLDivElement>(null);
  const mostrada = diaDoNumero(useTrocaDaPauta(corpo, numeroDoDia(segunda)));
  const dados = semanas[mostrada];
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
  const celular = useFaixaDaSanfona() === 'celular';
  const comSobra = !!dados && veOQueSobrou({ coordenacao: souCoordenacao(), editor: dados.voce.editor });
  const listaUnica = umaLista && souCoordenacao();
  const doDia = dados && { semana: dados, hoje, agora, abrir, sinal, listaUnica };
  /** a conta do dia: na lista única, o que está sem editor de hoje em diante conta só no Para escalar */
  const contaNoDia = (d: string) => comSobra && !(listaUnica && d >= hoje);
  const daSemana = (
    <>
      <TopoDaSemana
        titulo="Semana"
        celular={celular}
        conta={dados && !falha ? <Resumo r={dados.resumo} listaUnica={listaUnica} /> : undefined}
        periodo={<Periodo {...periodoDaPautaNaContagem('semana', c.de, c.para, c.p)} largura="suave" />}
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
          <div className="desliza">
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
                const n = claquetesDoDia(dados.linhas, d, contaNoDia(d)).length;
                return { n, rotulo: claquetes(n) };
              }}
              alturaNaTela
              corpoAberto={(d, { passou }) => <DiaAberto {...doDia!} dia={d} passou={passou} />}
              corpoFechado={(d) => <DiaFechado linhas={dados.linhas} dia={d} voce={dados.voce.editor} comSobra={contaNoDia(d)} />}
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
                <TituloDaPagina>Pauta da edição</TituloDaPagina>
                <div className="pr-controles">
                  <InterruptorDoCodigo />
                  {montar && (
                    <button type="button" className="botao primario" onClick={() => montar(diaDoMontar(lidas, aberto, hoje))}>
                      Montar a pauta <span aria-hidden="true">→</span>
                    </button>
                  )}
                  <BuscaDaTela valor={busca} mudar={setBusca} ativa={!aberta} dica="Buscar claquete, atração ou editor" rotulo="Buscar na pauta" />
                </div>
              </div>
              <Achados termo={busca.trim()} linhas={lidas} hoje={hoje} abrir={abrir} irPara={irPara} />
              <div ref={corpo}>
                {souCoordenacao() ? (
                  <ParaEscalar dia={aberto} semana={dados} lidas={todasLidas} hoje={hoje} listaUnica={listaUnica} falhou={!!falha} abrir={abrir} busca={busca} reler={ler}>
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
