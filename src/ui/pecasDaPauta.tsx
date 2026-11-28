import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { escolhaLembradaDaPauta, lembrarNaPauta, lerProducaoAberta, type ArteDoCard } from '../dados/armazenamento';
import { ArteDaProducao } from './ArteDaProducao';
import { EtiquetaDaCampanha } from './EtiquetaDaCampanha';
import { BasesDaEdicao, CaminhosDaArte } from './CaminhosDaArte';
import { DIAS_PARA_VOLTAR, ROTULO_DA_ETAPA_NA_PAUTA, artesNaClaquete, colunasDoDia, diaEmSaoPaulo, diaQueVaiAoAr, ehDaPessoa, lerVersoes, nomeSemAsVersoes, resumoDaProducao, type LeituraDaPauta, type LinhaDaPauta, type ProducaoNaPauta, type ReaparicaoNaPauta } from '../modelo/pauta';
import { CardAberto, FecharOCardAberto } from './CardAberto';
import { MenuDeContexto } from './MenuDeContexto';
import { LER_ANDAMENTO_MS } from './fila';
import { Icone } from './icones';
import { dataPorExtenso } from './util';
import { BalaoDeInfo } from './BalaoDeInfo';
import { BolinhaDeEstado, MarcaTexto, tracoDe } from './pecas';
import { NumeroQueConta, useEsmaeceAoMudar } from './topoDaAgenda';
import { apelidoDaClaquete, apelidoDaProducao, useApelidos, versoesAMaoDaClaquete, versoesAMaoDaProducao } from '../dados/apelidos';
import { armazenamento } from '../dados/armazenamento';
import { ApelidoDaClaquete, MarcaDaLetraEVersao } from './Apelido';
import { DE_ONDE, dicaDasVersoes, SufixoDasVersoes, useCodigoDasVersoes } from './CodigoDasVersoes';
import { sufixoDasVersoes, versoesDaChamada, type FonteDasVersoes } from '../modelo/versoesDoRoteiro';
import { naEscala, type EscalaNaPauta } from '../modelo/escalaNaPauta';
import { reconhecerPraca } from '../modelo/pracas';
import { acharPrograma } from '../modelo/vocabularios';

/* As peças da Pauta da edição que a Semana (#94) e o Dia (#97) usam igual: as datas escritas, as versões da chamada
   como o código no padrão (#95), a claquete com a produção da arte (#96), o item da pauta (claquete ou tarefa, com o
   comportamento dos cards da agenda, #162), a ficha da claquete no card aberto do centro (#160) e, do #99, o aviso da
   cópia de reserva, o resumo do administrador e a releitura. */

export const DIAS_DA_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const partes = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  return { dia: d.getUTCDate(), mes: d.getUTCMonth(), semana: d.getUTCDay() };
};

/** A linha da pauta como a tela mostra: com o apelido e a origem das versões que a claquete sabe (#120, #152). */
type LinhaNaTela = LinhaDaPauta & { original?: string; de?: FonteDasVersoes | null };

/** De onde vieram as versões da linha, para a dica: a grafia da claquete quando vêm dela. */
const deOndeNaLinha = (linha: LinhaNaTela) => {
  if (linha.de && linha.de !== 'claquete') return DE_ONDE[linha.de];
  const escrito = linha.texto.slice(nomeSemAsVersoes(linha.texto).length).trim();
  return escrito ? `da claquete ${escrito}` : DE_ONDE.claquete;
};

/** As versões da chamada como o sufixo colado no fim do nome (#152): o código no padrão, uma vez só; o que ele quer
    dizer e de onde veio ficam na dica. Com a opção desligada, nada. */
export function Versoes({ linha }: { linha: LinhaNaTela }) {
  return <SufixoDasVersoes versoes={linha.versoes} de={deOndeNaLinha(linha)} />;
}

/** As versões lidas do roteiro das Produções da linha (#152), a primeira que diz alguma; vazia sem roteiro. */
const lidasDaLinha = (l: LinhaDaPauta) => (l.producoes ?? []).map((p) => p.versoesLidas ?? []).find((v) => v.length) ?? [];

/**
 * A linha com o apelido da claquete (#120, #154) no lugar do texto e as versões que a claquete sabe (#152): as feitas à
 * mão no apelido, o código do nome (o do apelido ou o da claquete) ou as lidas do roteiro. O apelido é o da claquete da
 * pauta, com ou sem roteiro; sem ele, o das Produções achadas (pela tolerância da busca). Só para mostrar: a chave e as
 * Produções achadas por ela ficam as da claquete da pauta; a original fica em `original`.
 */
function comApelidoNaPauta(l: LinhaDaPauta): LinhaNaTela {
  if (l.tipo !== 'claquete') return l;
  const producoes = l.producoes ?? [];
  const apelido = apelidoDaClaquete(l.texto) || (producoes.map((p) => apelidoDaProducao(p.id)).find(Boolean) ?? '');
  const mao = versoesAMaoDaClaquete(l.texto) || (producoes.map((p) => versoesAMaoDaProducao(p.id)).find(Boolean) ?? '');
  const lidas = lidasDaLinha(l);
  const v = versoesDaChamada({ lidas, claquete: l.texto, apelido, mao, dia: l.dia });
  const texto = apelido || l.texto;
  return { ...l, texto, semVersao: lerVersoes(texto, l.dia).semVersao, versoes: v.lista, de: v.de, ...(apelido ? { original: l.texto } : {}) };
}

/** "2 artes", "1 arte"; sem a lista, nada. */
export const artesEscritas = (n: number | null) => (n === null ? '' : `${n} ${n === 1 ? 'arte' : 'artes'}`);

/** O que o PROMeiro sabe da produção da arte da claquete (#96): a etapa, as artes, os designers e a praça; ou "sem card". */
export function ProducaoDaClaquete({ linha }: { linha: LinhaDaPauta }) {
  const r = resumoDaProducao(linha.producoes);
  if (!r) return <span className="pauta-producao sem-card">sem card</span>;
  // as artes com as prontas (o mock-up), pelo checklist da Produção, como o card de Produções escreve
  const partes = [artesNaClaquete(r.artes, r.prontas), r.designers.join(', '), r.pracas.join(' · ')].filter(Boolean);
  return (
    <span className="pauta-producao" data-etapa={r.etapa}>
      <span className="pauta-etapa">{ROTULO_DA_ETAPA_NA_PAUTA[r.etapa]}</span>
      {partes.map((p, i) => (
        <span key={i}> · {p}</span>
      ))}
    </span>
  );
}

/** O texto da claquete, com o marca-texto da prioridade ALTA da produção da arte (como na agenda). */
export function TextoDaClaquete({ linha }: { linha: LinhaNaTela }) {
  const resumo = resumoDaProducao(linha.producoes);
  const alta = !!resumo?.alta;
  // com o apelido da claquete (#120, #154), a claquete da pauta aparece ao passar o mouse
  const texto = <span className="pauta-texto" title={linha.original ? `Claquete: ${linha.original}` : undefined}>{linha.semVersao}</span>;
  // o código das versões colado no fim do nome (#152), fora do marca-texto
  return (
    <span className="pauta-nome-com-versoes">
      {/* a etapa da produção da arte na bolinha da agenda (#172); sem card, a neutra */}
      <BolinhaDeEstado estado={resumo?.etapa ?? 'sem-card'} className="pauta-bolinha" />
      {alta ? <MarcaTexto traco={tracoDe(linha.chave ?? linha.id)}>{texto}</MarcaTexto> : texto}
      <Versoes linha={linha} />
      {/* a letra e a versão do roteiro da Produção (#166), só o que não é o início */}
      <MarcaDaLetraEVersao marca={resumo?.letraEVersao ?? ''} nome={linha.semVersao} />
    </span>
  );
}

/** As estimativas dos dias que passaram (#207, reaparicoesNaPauta), pelo id da linha: a Pauta calcula sobre a pauta
    lida e as peças (o card da Semana e do Dia, a ficha) leem daqui. */
export const ReaparicoesDaPauta = createContext<ReadonlyMap<string, ReaparicaoNaPauta>>(new Map());

/** "ter 1/12". */
const diaCurto = (iso: string) => `${DIAS_DA_SEMANA[partes(iso).semana]} ${partes(iso).dia}/${partes(iso).mes + 1}`;

/**
 * A estimativa da claquete de um dia que passou (#207), em texto que diz que é estimativa: "provavelmente editada" (não
 * voltou na pauta dos dias seguintes) ou "voltou na pauta de ter 1/12" (foi repassada), com a bolinha `falta`. Entra
 * esmaecendo (ela chega com a semana seguinte lida). Hoje, nos dias futuros e sem estimativa, nada.
 * @param naFicha a frase inteira, com o editor e o porquê, na ficha
 */
export function ReaparicaoDaClaquete({ linha, naFicha = false }: { linha: LinhaDaPauta; naFicha?: boolean }) {
  const r = useContext(ReaparicoesDaPauta).get(linha.id);
  if (!r) return null;
  const com = r.tipo === 'voltou' ? (r.editor ? `, com ${r.editor}` : ', sem editor') : '';
  const frase =
    r.tipo === 'editada'
      ? naFicha
        ? `Provavelmente editada neste dia: a claquete não voltou na pauta dos ${DIAS_PARA_VOLTAR} dias seguintes (uma estimativa).`
        : 'provavelmente editada'
      : naFicha
        ? `Voltou na pauta de ${diaCurto(r.dia)}${com}: provavelmente repassada (uma estimativa).`
        : `voltou na pauta de ${diaCurto(r.dia)}`;
  const dica = r.tipo === 'editada' ? `Estimativa: a claquete não voltou na pauta dos ${DIAS_PARA_VOLTAR} dias seguintes` : `Estimativa: a claquete voltou na pauta de ${diaEscrito(r.dia)}${com}; provavelmente foi repassada`;
  return (
    <span className={`pauta-reaparicao${naFicha ? ' na-ficha' : ''}`} data-reaparicao={r.tipo} title={naFicha ? undefined : dica}>
      {r.tipo === 'voltou' && <BolinhaDeEstado estado="falta" />}
      <span>{frase}</span>
    </span>
  );
}

/** Abre a claquete (#162): o card de onde ela veio (o painel cresce dele) e se veio pelo lápis do apelido. */
export type AbrirClaquete = (linha: LinhaDaPauta, origem: HTMLElement | null, peloLapis?: boolean) => void;

/** O nome do lápis e do item do menu: dar ou editar o apelido (o que a claquete já tem). */
const nomeDoLapis = (linha: LinhaDaPauta) => (apelidoDaClaquete(linha.texto) ? 'Editar o apelido' : 'Dar um apelido');

/**
 * Um item da pauta, como os cards da agenda (No Trello, #162): a claquete (com as versões e a produção da arte), que abre
 * a ficha num clique; o lápis do apelido aparece ao passar o mouse, e o clique direito tem "Dar um apelido". A tarefa
 * tem outro visual e não abre nada. Na grade da Semana, `compacta` (a produção só em hoje, `comProducao`).
 * @param i a posição do card na lista, para a entrada em cascata
 */
export function ItemDaPauta({ linha, abrir, compacta = false, comProducao = true, i = 0 }: { linha: LinhaDaPauta; abrir: AbrirClaquete; compacta?: boolean; comProducao?: boolean; i?: number }) {
  useApelidos();
  const l = comApelidoNaPauta(linha);
  const card = useRef<HTMLLIElement>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const fecharMenu = useCallback(() => setMenu(null), []);
  const claquete = l.tipo === 'claquete';
  const podeApelidar = claquete && armazenamento.tipo === 'servidor';
  const lapis = nomeDoLapis(linha);
  const resumo = claquete ? resumoDaProducao(l.producoes) : null;
  const etapa = claquete ? (resumo?.etapa ?? 'sem-card') : 'tarefa';
  return (
    <li
      ref={card}
      className={`pauta-item pauta-${l.tipo}${compacta ? ' compacta' : ''}`}
      data-linha={linha.id}
      data-tipo={l.tipo}
      data-etapa={etapa}
      style={{ '--i': Math.min(i, 8) } as CSSProperties}
      onContextMenu={
        podeApelidar
          ? (e) => {
              e.preventDefault();
              setMenu({ x: e.clientX, y: e.clientY });
            }
          : undefined
      }
    >
      {claquete ? (
        <button type="button" className="pauta-claquete-botao" aria-haspopup="dialog" onClick={() => abrir(linha, card.current)}>
          <TextoDaClaquete linha={l} />
          {comProducao && <ProducaoDaClaquete linha={l} />}
          {/* a estimativa dos dias que passaram (#207) */}
          <ReaparicaoDaClaquete linha={linha} />
        </button>
      ) : (
        <span className="pauta-tarefa-corpo">
          <span className="pauta-nome-com-versoes">
            <span className="pauta-texto">{l.semVersao}</span>
            <Versoes linha={l} />
          </span>
          {comProducao && <span className="pauta-producao sem-card">tarefa</span>}
        </span>
      )}
      {/* a etiqueta da campanha (#181), a mesma de Produções: a primeira e "+N"; fora do botão da claquete, porque abre a
          campanha. Sai do cruzamento com a Produção: a claquete não guarda nada */}
      {claquete && <EtiquetaDaCampanha campanhas={resumo?.campanhas} />}
      {/* a info da claquete (#172): o balão no canto do card; o texto abre embaixo dela */}
      {claquete && !!l.infos?.length && <BalaoDeInfo textos={l.infos} rotulo={l.semVersao} />}
      {/* com o mouse, o lápis do apelido aparece no canto do card, como na agenda */}
      {podeApelidar && (
        <button type="button" className="pauta-lapis" title={lapis} aria-label={`${lapis}: ${l.semVersao}`} onClick={() => abrir(linha, card.current, true)}>
          <Icone nome="lapis" tam={12} traco={1.9} />
        </button>
      )}
      {menu && <MenuDeContexto x={menu.x} y={menu.y} rotulo={`A claquete ${l.semVersao}`} itens={[{ nome: lapis, icone: 'lapis', fazer: () => abrir(linha, card.current, true) }]} fechar={fecharMenu} />}
    </li>
  );
}

/**
 * Dois editores na mesma ilha (a parte do Montar que quem lê a Pauta vê, como no mock-up): a bolinha da falta e "AVID 30
 * também com Gil Moura, das 7h às 16h". Pela regra do Montar (o mesmo turno, a mesma sala), lida da planilha. Sem
 * ninguém dividindo, nada.
 */
export function IlhaDividida({ escala }: { escala: EscalaNaPauta | null | undefined }) {
  if (!escala?.divide.length) return null;
  const com = escala.divide.map((d) => `${d.editor}${d.horario ? `, das ${d.horario}` : ''}`).join(' e ');
  return (
    <span className="pauta-ilha-dividida" role="note">
      <BolinhaDeEstado estado="falta" />
      <span>
        {escala.ilha} também com {com}
      </span>
    </span>
  );
}

/** O ⚑ com o número de avisos daquele editor naquele dia; o texto abre ao passar o mouse ou ao tocar. */
export function Avisos({ avisos, rotulo }: { avisos: LinhaDaPauta[]; rotulo: string }) {
  const [aberto, setAberto] = useState(false);
  const [fixo, setFixo] = useState(false);
  const caixa = useRef<HTMLSpanElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  // o balão fica por cima da grade (que rola para o lado e cortaria o balão): preso à tela, embaixo do ⚑
  const [onde, setOnde] = useState<{ top: number; left: number } | null>(null);
  useLayoutEffect(() => {
    const r = botao.current?.getBoundingClientRect();
    setOnde(
      aberto && r
        ? {
            top: r.bottom + 6,
            left: Math.max(8, Math.min(r.left - 10, innerWidth - 268)),
          }
        : null,
    );
  }, [aberto]);
  useEffect(() => {
    if (!aberto) return;
    const fechar = () => (setAberto(false), setFixo(false));
    const fora = (e: PointerEvent) => {
      if (!caixa.current?.contains(e.target as Node)) fechar();
    };
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && fechar();
    document.addEventListener('pointerdown', fora);
    document.addEventListener('keydown', tecla);
    // rolou a página ou a grade: o balão sairia do lugar
    document.addEventListener('scroll', fechar, true);
    return () => {
      document.removeEventListener('pointerdown', fora);
      document.removeEventListener('keydown', tecla);
      document.removeEventListener('scroll', fechar, true);
    };
  }, [aberto]);
  const n = avisos.length;
  return (
    <span className="pauta-avisos" ref={caixa} onMouseEnter={() => setAberto(true)} onMouseLeave={() => fixo || setAberto(false)}>
      <button
        ref={botao}
        type="button"
        className="pauta-aviso-botao"
        aria-expanded={aberto}
        aria-label={`${n} ${n === 1 ? 'aviso' : 'avisos'} para ${rotulo}`}
        onClick={() => {
          // o toque fixa o balão (no celular não há o passar do mouse); o segundo toque fecha
          const abrir = !(aberto && fixo);
          setAberto(abrir);
          setFixo(abrir);
        }}
      >
        <span aria-hidden="true">⚑</span> {n}
      </button>
      {aberto && onde && (
        <span className="pauta-aviso-balao" role="tooltip" style={onde}>
          <span className="pauta-aviso-titulo">{n === 1 ? 'aviso' : 'avisos'}</span>
          {avisos.map((a) => (
            <span key={a.id} className="pauta-aviso-texto">
              {a.texto}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

/** "qua, 25/11". */
export function diaEscrito(iso: string) {
  const p = partes(iso);
  return `${DIAS_DA_SEMANA[p.semana]}, ${String(p.dia).padStart(2, '0')}/${String(p.mes + 1).padStart(2, '0')}`;
}
export const DIAS_POR_EXTENSO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
/** "24/11 21:46", no fuso de São Paulo. */
const instanteEscrito = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '');
const vizinho = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** "hoje", "ontem", "amanhã" ou ''. */
export const relativoA = (hoje: string, d: string) => (d === hoje ? 'hoje' : d === vizinho(hoje, -1) ? 'ontem' : d === vizinho(hoje, 1) ? 'amanhã' : '');
export const turnoEscrito = (t: LinhaDaPauta['turno']) => (t ? `${t.inicio}${t.fim ? `–${t.fim}` : ''}` : '');

/** A claquete aberta: a linha, o card de onde ela veio e o pedido do lápis (o campo do apelido já aberto). */
export interface ClaqueteNaTela {
  linha: LinhaDaPauta;
  origem: HTMLElement | null;
  peloLapis: boolean;
}

/**
 * Onde a claquete abre (#160, alternativa A, escolhida pelo usuário): o card aberto no centro (CardAberto), que cresce
 * do card clicado e volta para ele ao fechar; no celular, a tela toda. Dentro, a ficha da claquete.
 */
export function ClaqueteAberta({ aberta, linhas, hoje, voce, escala, fechar }: { aberta: ClaqueteNaTela; linhas: readonly LinhaDaPauta[]; hoje: string; voce: string | null | undefined; escala?: readonly EscalaNaPauta[]; fechar: () => void }) {
  return (
    <CardAberto origem={aberta.origem} titulo="pauta-ficha-titulo" fechar={fechar}>
      <FichaDaClaquete linha={aberta.linha} linhas={linhas} hoje={hoje} voce={voce} escala={escala} peloLapis={aberta.peloLapis} />
    </CardAberto>
  );
}

/**
 * A ficha da claquete (#96), no card aberto: onde ela está na pauta, a etapa, o apelido (pelo lápis ao lado do nome,
 * #156), as linhas da mesma atração com versões diferentes juntas (a mesma chave), os dias em que ela aparece na pauta
 * lida, a produção da arte de cada praça e os avisos da posição naquele dia.
 */
export function FichaDaClaquete({ linha: daPauta, linhas: todas, hoje, voce, escala, peloLapis = false }: { linha: LinhaDaPauta; linhas: readonly LinhaDaPauta[]; hoje: string; voce?: string | null; escala?: readonly EscalaNaPauta[]; peloLapis?: boolean }) {
  // a ilha do editor no dia (da planilha), como no mock-up: "Na pauta de X · AVID 22 · 14:00–22:53"
  const naIlha = naEscala(escala, daPauta.dia, daPauta.editor);
  useApelidos();
  const linha = comApelidoNaPauta(daPauta);
  const linhas = todas.filter((l) => l.tipo === 'claquete' && (l.id === linha.id || (!!linha.chave && l.chave === linha.chave))).map(comApelidoNaPauta);
  const producoes = [...new Map(linhas.flatMap((l) => l.producoes ?? []).map((p) => [p.id, p])).values()].sort((a, b) => a.praca.localeCompare(b.praca));
  const avisos = todas.filter((l) => l.tipo === 'aviso' && l.dia === daPauta.dia && l.editor === daPauta.editor);
  // a info da claquete (a observação do produtor do mock-up, que da planilha vem como info): no card fica no balão; aqui,
  // nos avisos. A claquete aberta pela busca vem sem as infos: elas saem da posição, como na coluna
  const infos =
    daPauta.infos ??
    colunasDoDia(todas.filter((l) => l.dia === daPauta.dia))
      .flatMap((c) => c.itens)
      .find((l) => l.id === daPauta.id)?.infos ??
    [];
  const ligado = useCodigoDasVersoes();
  const resumo = resumoDaProducao(producoes);
  const podeMudar = armazenamento.tipo === 'servidor';
  // o lápis (o do card ou o daqui) pede o campo do apelido aberto
  const [pedidoDoLapis, setPedidoDoLapis] = useState(peloLapis ? 1 : 0);
  const relativo = (d: string) => relativoA(hoje, d);
  const rel = relativo(daPauta.dia);
  // o código das versões no fim do nome, uma vez só (#152), se a pessoa liga
  const titulo = (
    <span>
      {linha.semVersao}
      <Versoes linha={linha} />
      <MarcaDaLetraEVersao marca={resumo?.letraEVersao ?? ''} nome={linha.semVersao} />
    </span>
  );
  const lapis = nomeDoLapis(daPauta);
  return (
    <div className="pauta-ficha">
      <div className="pauta-ficha-topo">
        <span className="rotulo">
          Claquete · {dataPorExtenso(daPauta.dia)}
          {rel && <span className="pauta-ficha-rel"> {rel}</span>}
        </span>
        <FecharOCardAberto rotulo="Fechar a ficha" />
      </div>
      <h2 id="pauta-ficha-titulo">
        {resumo?.alta ? <MarcaTexto traco={tracoDe(linha.chave ?? linha.id)}>{titulo}</MarcaTexto> : titulo}
        {podeMudar && (
          <button type="button" className="pauta-ficha-lapis" title={lapis} aria-label={lapis} onClick={() => setPedidoDoLapis((n) => n + 1)}>
            <Icone nome="lapis" tam={14} traco={1.9} />
          </button>
        )}
      </h2>
      <p className="pauta-ficha-onde">
        {!daPauta.editor ? (
          <>
            Sobrou, <b>sem editor</b>
          </>
        ) : ehDaPessoa(daPauta.editor, voce) ? (
          <b>Na sua pauta</b>
        ) : (
          <>
            Na pauta de <b>{daPauta.editor}</b>
          </>
        )}
        {naIlha?.ilha && <> · {naIlha.ilha}</>}
        {daPauta.turno && <> · {turnoEscrito(daPauta.turno)}</>}
      </p>
      <IlhaDividida escala={naIlha} />
      {/* a estimativa dos dias que passaram (#207): provavelmente editada ou voltou na pauta de outro dia */}
      <ReaparicaoDaClaquete linha={daPauta} naFicha />
      {/* o apelido da claquete (#154), com ou sem roteiro no PROMeiro; o lápis abre o campo (#156) */}
      <ApelidoDaClaquete alvo={{ claquete: daPauta.texto }} claquete={daPauta.texto} versoes={lidasDaLinha(daPauta)} dia={daPauta.dia} podeMudar={podeMudar} pedidoDoLapis={pedidoDoLapis} />

      {/* a atração (a da Produção) e quando vai ao ar (a data da claquete), como no mock-up */}
      <AtracaoDaClaquete producoes={producoes} claquete={daPauta.texto} dia={daPauta.dia} hoje={hoje} />

      <h3>Produção da arte</h3>
      <div className="pauta-ficha-producao" data-etapa={resumo?.etapa ?? 'sem-card'}>
        <BolinhaDeEstado estado={resumo?.etapa ?? 'sem-card'} tam="ficha" className="pauta-ficha-ponto" />
        <div>
          <div className="pauta-ficha-etapa">{resumo ? ROTULO_DA_ETAPA_NA_PAUTA[resumo.etapa] : 'Sem card'}{resumo?.alta && ' · prioridade alta'}</div>
          <div className="pauta-ficha-mais">{resumo ? [resumo.designers.join(', ') || 'sem designer', ...resumo.pracas].join(' · ') : 'nenhuma Produção achada pela claquete'}</div>
        </div>
        {/* as prontas do total (o mock-up: "2 artes prontas"), pelo checklist */}
        <div className="pauta-ficha-artes">
          {resumo?.artes == null ? '–' : resumo.prontas}
          <small>{resumo?.artes == null ? 'artes' : `de ${resumo.artes} ${resumo.prontas === 1 ? 'pronta' : 'prontas'}`}</small>
        </div>
      </div>
      {/* as campanhas das Produções da claquete (#181): todas, como no card aberto de Produções, sem o tirar (é lá que
          se liga e tira) */}
      {!!resumo?.campanhas.length && (
        <div className="pauta-ficha-campanhas" role="group" aria-label="Campanhas">
          <EtiquetaDaCampanha modo="todas" campanhas={resumo.campanhas} />
        </div>
      )}
      {producoes.length > 1 || producoes.some((p) => p.praca) ? (
        <table className="pauta-ficha-tabela">
          <thead>
            <tr>
              <th scope="col">Praça</th>
              <th scope="col">Etapa</th>
              <th scope="col">Artes</th>
              <th scope="col">Designer</th>
            </tr>
          </thead>
          <tbody>
            {producoes.map((p: ProducaoNaPauta) => (
              <tr key={p.id} data-praca={p.praca}>
                <td className="pauta-ficha-praca">{p.praca || '—'}</td>
                <td>
                  <span className="pauta-producao" data-etapa={p.etapa}>
                    <span className="pauta-etapa">{ROTULO_DA_ETAPA_NA_PAUTA[p.etapa]}</span>
                  </span>
                  {p.etapa === 'entregue' && p.entregaEm && <small className="pauta-ficha-quando">{instanteEscrito(p.entregaEm)}</small>}
                  {p.alta && <small className="pauta-ficha-quando">prioridade ALTA</small>}
                </td>
                <td>{p.artes === null ? '—' : p.prontas ? `${Math.min(p.prontas, p.artes)} de ${p.artes}` : p.artes}</td>
                <td>{p.designers.join(', ') || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {/* as artes de cada Produção (o mock-up), a mesma peça do card aberto de Produções, com o fogo (#174), só para ler */}
      <ArtesDaClaquete producoes={producoes} />
      {/* os caminhos da arte (#202): a pasta de saída e o projeto de cada Produção com projeto do Padeiro (a praça no
          título, com mais de uma); sem projeto, nada */}
      {producoes
        .filter((p) => p.caminhos)
        .map((p) => (
          <CaminhosDaArte key={p.id} caminhos={p.caminhos!} titulo={producoes.length > 1 ? p.praca || undefined : undefined} />
        ))}
      {/* as bases da edição (#220): EDIT RJ / CATEGORIA / ATRAÇÃO / CLAQUETE, pela praça da claquete; o PROMeiro não cria a pasta */}
      <BasesDaEdicao praca={reconhecerPraca(daPauta.texto)} atracao={producoes.map((p) => p.atracao).find(Boolean) ?? acharPrograma(daPauta.texto)?.nome ?? ''} claquete={daPauta.texto} />

      {/* o roteiro escrito no PROMeiro (#197), pela Produção: abre o último envio, em leitura e nas colunas */}
      <RoteiroDaClaquete producoes={producoes} />

      <h3>Na pauta</h3>
      <table className="pauta-ficha-tabela">
        <thead>
          <tr>
            <th scope="col">Dia</th>
            {ligado && <th scope="col">Versão</th>}
            <th scope="col">Turno</th>
            <th scope="col">Editor</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.id} className={l.dia === hoje ? 'hoje' : ''}>
              <td>
                {diaEscrito(l.dia)} {relativo(l.dia) && <span className="pauta-dia-rel">{relativo(l.dia)}</span>}
              </td>
              {/* as linhas da mesma atração com versões diferentes: o código de cada uma, só com a opção ligada */}
              {ligado && (
                <td className="pauta-ficha-versao" title={l.versoes.length ? dicaDasVersoes(l.versoes, deOndeNaLinha(l)) : undefined}>
                  {sufixoDasVersoes(l.versoes) || '—'}
                </td>
              )}
              <td className="pauta-turno">{turnoEscrito(l.turno) || '—'}</td>
              <td>{l.editor || <em>sem editor</em>}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>Avisos</h3>
      {avisos.length || infos.length ? (
        <ul className="pauta-ficha-avisos">
          {infos.map((t, i) => (
            <li key={`info-${i}`} className="pauta-ficha-info">
              <small>info da coordenação · sobre esta claquete</small>
              {t}
            </li>
          ))}
          {avisos.map((a) => (
            <li key={a.id}>
              <small>{a.editor ? 'para a posição' : 'recado do dia'}</small>
              {a.texto}
            </li>
          ))}
        </ul>
      ) : (
        <p className="pauta-nenhum">nenhum aviso</p>
      )}
    </div>
  );
}

/**
 * As artes da claquete (o mock-up): as de cada Produção, lidas como o card aberto de Produções as lê, na mesma peça
 * (ArteDaProducao: a bolinha numerada, a feita riscada e o fogo da complexidade, #174), só para ler. Com mais de uma
 * praça, uma lista por praça. Enquanto lê, ou sem artes, nada.
 */
function ArtesDaClaquete({ producoes }: { producoes: readonly ProducaoNaPauta[] }) {
  const chave = producoes.map((p) => p.id).join('|');
  const [lidas, setLidas] = useState<{ chave: string; artes: { praca: string; id: string; artes: ArteDoCard[] }[] } | null>(null);
  useEffect(() => {
    let vivo = true;
    void Promise.all(producoes.map((p) => lerProducaoAberta(p.id).then((l) => ({ praca: p.praca, id: p.id, artes: l.artesDoCard ?? [] }), () => ({ praca: p.praca, id: p.id, artes: [] })))).then((artes) => vivo && setLidas({ chave, artes }));
    return () => {
      vivo = false;
    };
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps
  const comArtes = lidas?.chave === chave ? lidas.artes.filter((p) => p.artes.length) : [];
  if (!comArtes.length) return null;
  const todas = comArtes.flatMap((p) => p.artes);
  const feitas = todas.filter((a) => a.feita).length;
  return (
    <section className="pauta-ficha-artes-lista" aria-label="Artes">
      <h3>
        Artes{' '}
        <small>
          {feitas} de {todas.length} {todas.length === 1 ? 'feita' : 'feitas'}
        </small>
      </h3>
      {comArtes.map((p) => (
        <div key={p.id}>
          {comArtes.length > 1 && p.praca && <p className="pauta-ficha-artes-praca">{p.praca}</p>}
          <ol className="artes so-lista pa-artes">
            {p.artes.map((a, i) => (
              <ArteDaProducao key={a.nome} arte={a} n={i + 1} />
            ))}
          </ol>
        </div>
      ))}
    </section>
  );
}

/** A atração da claquete e quando vai ao ar (o mock-up: "Avenida Brasil · vai ao ar sáb 5/12 (amanhã)"): a atração da
    Produção (a primeira que diz) e a data escrita na claquete. Sem as duas, nada. */
function AtracaoDaClaquete({ producoes, claquete, dia, hoje }: { producoes: readonly ProducaoNaPauta[]; claquete: string; dia: string; hoje: string }) {
  const atracao = producoes.map((p) => p.atracao).find(Boolean) ?? '';
  const ar = diaQueVaiAoAr(claquete, dia);
  if (!atracao && !ar) return null;
  const rel = ar ? relativoA(hoje, ar) : '';
  const quando = ar && (
    <>
      {`vai ao ar ${DIAS_DA_SEMANA[partes(ar).semana]} ${partes(ar).dia}/${partes(ar).mes + 1}`}
      {rel && ' '}
      {rel && <span className="pauta-dia-rel">{rel}</span>}
    </>
  );
  // sem a atração, só quando vai ao ar (sem um "sem atração" barulhento)
  return (
    <>
      <h3>{atracao ? 'Atração' : 'Vai ao ar'}</h3>
      {atracao ? (
        <p className="pauta-ficha-atracao">
          {atracao}
          <small>{quando || 'sem data na claquete'}</small>
        </p>
      ) : (
        <p className="pauta-ficha-ar">{quando}</p>
      )}
    </>
  );
}

/** O endereço do último envio de um Roteiro escrito no PROMeiro, em leitura e nas colunas (#197). */
export const hashDoEnvio = (escrito: string) => `#/roteiros/${encodeURIComponent(escrito)}/envio`;

/**
 * O roteiro da claquete escrito no PROMeiro (#197): a Produção liga a claquete à cópia do envio na fila, e a cópia ao
 * escrito. Um link por roteiro (as praças do mesmo roteiro juntas); sem roteiro escrito, nada. O link abre o último
 * envio, a versão que vale para a edição, já nas colunas, com os timecodes, os caminhos e o comentar.
 */
function RoteiroDaClaquete({ producoes }: { producoes: readonly ProducaoNaPauta[] }) {
  const porEscrito = new Map<string, string[]>();
  for (const p of producoes) if (p.escrito) porEscrito.set(p.escrito, [...(porEscrito.get(p.escrito) ?? []), p.praca].filter(Boolean));
  // o roteiro que chegou à fila sem ter sido escrito no PROMeiro (o .docx da redação, o mock-up: "anexado pela redação"):
  // o Roteiro aberto do Editor, o texto revisado com as artes, só para ler
  const porRoteiro = new Map<string, string[]>();
  for (const p of producoes) if (!p.escrito && p.roteiro) porRoteiro.set(p.roteiro, [...(porRoteiro.get(p.roteiro) ?? []), p.praca].filter(Boolean));
  if (!porEscrito.size && !porRoteiro.size) return null;
  const varios = porEscrito.size + porRoteiro.size > 1;
  return (
    <>
      <h3>Roteiro</h3>
      <div className="pauta-ficha-roteiros">
        {[...porEscrito].map(([escrito, pracas]) => (
          <div key={escrito} className="pauta-ficha-roteiro">
            <Icone nome="colunas" tam={18} traco={1.8} />
            <div>
              <div className="pauta-ficha-etapa">Escrito no PROMeiro{varios && pracas.length ? ` · ${pracas.join(' · ')}` : ''}</div>
              <div className="pauta-ficha-mais">o último envio, em colunas, com os timecodes e os arquivos</div>
            </div>
            <a className="botao primario pauta-ficha-abrir" href={hashDoEnvio(escrito)}>
              Abrir o roteiro
            </a>
          </div>
        ))}
        {[...porRoteiro].map(([roteiro, pracas]) => (
          <div key={roteiro} className="pauta-ficha-roteiro">
            <Icone nome="arquivo" tam={18} traco={1.8} />
            <div>
              <div className="pauta-ficha-etapa">Anexado pela redação{varios && pracas.length ? ` · ${pracas.join(' · ')}` : ''}</div>
              <div className="pauta-ficha-mais">o texto revisado, com as artes, só para ler</div>
            </div>
            <a className="botao pauta-ficha-abrir" href={hashDoRoteiroAnexado(roteiro)}>
              Ver o roteiro
            </a>
          </div>
        ))}
      </div>
    </>
  );
}

/** O endereço do roteiro anexado pela redação (o que chegou à fila), no Roteiro aberto do Editor: só para ler. */
export const hashDoRoteiroAnexado = (roteiro: string) => `#/editor/r/${encodeURIComponent(roteiro)}`;

/** O endereço da Pauta: a Semana (a segunda-feira; sem ela, a de hoje) ou, com `dia`, o Dia ('' é hoje). */
export interface EnderecoDaPauta {
  semana?: string;
  dia?: string;
}

/** O endereço da pauta no hash: #/pauta, #/pauta/semana/AAAA-MM-DD, #/pauta/dia e #/pauta/dia/AAAA-MM-DD; null fora dela. */
export function enderecoDaPauta(hash: string): EnderecoDaPauta | null {
  const d = /^#\/pauta\/dia(?:\/(\d{4}-\d{2}-\d{2}))?\/?$/.exec(hash);
  if (d) return { dia: d[1] ?? '' };
  const s = /^#\/pauta(?:\/semana\/(\d{4}-\d{2}-\d{2}))?\/?$/.exec(hash);
  return s ? { semana: s[1] } : null;
}
export const hashDaPauta = (e: EnderecoDaPauta) => (e.dia !== undefined ? `#/pauta/dia${e.dia ? `/${e.dia}` : ''}` : `#/pauta${e.semana ? `/semana/${e.semana}` : ''}`);

/** Onde a entrada da pauta (no topo do PROMeiro) leva: a visão que a pessoa escolheu por último (#98), hoje. O endereço
    continua valendo como está: #/pauta é sempre a Semana, para o link mandado a um colega abrir igual. */
export const entradaDaPauta = (): EnderecoDaPauta => (escolhaLembradaDaPauta().visao === 'dia' ? { dia: '' } : {});

/** A Semana e o Dia (#97): a troca da visão, no topo das duas. A troca é a escolha da pessoa: o PROMeiro lembra (#98). */
export function VisaoDaPauta({ visao, semana, dia }: { visao: 'semana' | 'dia'; semana: () => void; dia: () => void }) {
  const escolher = (v: 'semana' | 'dia', ir: () => void) => {
    void lembrarNaPauta('visao', v);
    ir();
  };
  return (
    <div className="segmento pauta-visao" role="radiogroup" aria-label="Visão da pauta">
      <button type="button" role="radio" aria-checked={visao === 'semana'} onClick={() => escolher('semana', semana)}>
        Semana
      </button>
      <button type="button" role="radio" aria-checked={visao === 'dia'} onClick={() => escolher('dia', dia)}>
        Dia
      </button>
    </div>
  );
}

/* ---------- os filtros pessoais, a cópia de reserva, o resumo do administrador e a releitura (#99) ---------- */

/** "14:20" hoje; "14:20 de 26/11" em outro dia (em São Paulo). */
export function horaEscrita(iso: string) {
  const d = new Date(iso);
  const hora = d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const dia = diaEmSaoPaulo(d);
  return dia === diaEmSaoPaulo() ? hora : `${hora} de ${Number(dia.slice(8))}/${dia.slice(5, 7)}`;
}

/** Um número do resumo do administrador, com o contador da agenda (#170): conta do valor antigo até o novo quando a
    semana na tela muda (ou a releitura traz outro), e a palavra acompanha o número à vista. Com o movimento reduzido, o
    número só troca e esmaece. */
function ContaDoResumo({ n, um, varios }: { n: number; um: string; varios: string }) {
  const el = useRef<HTMLSpanElement>(null);
  useEsmaeceAoMudar(el, n);
  return (
    <span ref={el} className={n ? 'pauta-resumo-conta falta' : 'pauta-resumo-conta'}>
      <NumeroQueConta valor={n} um={um} varios={varios} />
    </span>
  );
}

/** O aviso da cópia de reserva (o banco do Teable não respondeu) e, para o administrador, o resumo discreto. */
export function SobreALeitura({ leitura }: { leitura: (LeituraDaPauta & { alteradoEm: string | null }) | null }) {
  if (!leitura) return null;
  const r = leitura.resumo;
  return (
    <>
      {leitura.origem === 'copia' && leitura.copiaEm && (
        <p className="pauta-copia" role="status">
          O banco do Teable não respondeu: esta é a cópia da pauta das {horaEscrita(leitura.copiaEm)}. A página tenta de novo a cada minuto.
        </p>
      )}
      {r && (
        <p className="pauta-resumo" aria-label="Resumo do administrador">
          <ContaDoResumo n={r.semEditor} um="linha sem editor" varios="linhas sem editor" />
          {/* a claquete sem card fica fora da Pauta (#199): o resumo conta a pauta inteira, com ela */}
          <ContaDoResumo n={r.semCard} um="claquete sem card, fora da Pauta" varios="claquetes sem card, fora da Pauta" />
          <span>{r.alteradoEm ? `pauta alterada às ${horaEscrita(r.alteradoEm)}` : 'sem alteração registrada'}</span>
        </p>
      )}
    </>
  );
}

/** Relê a pauta a cada minuto com a aba à vista (a cadência da agenda), e de novo quando a aba volta à vista ou ganha
    o foco. */
export function useReleitura(reler: () => void) {
  useEffect(() => {
    const deNovo = () => {
      if (document.visibilityState === 'visible') reler();
    };
    const t = setInterval(deNovo, LER_ANDAMENTO_MS);
    document.addEventListener('visibilitychange', deNovo);
    window.addEventListener('focus', deNovo);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', deNovo);
      window.removeEventListener('focus', deNovo);
    };
  }, [reler]);
}
