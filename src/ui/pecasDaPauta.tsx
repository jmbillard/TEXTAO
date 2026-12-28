import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { type ProducaoAberta as ProducaoAbertaLida } from '../dados/armazenamento';
import { primeiroNome } from '../dados/cores';
import { adiantarNoCard, leituraRapida } from './adiantarProducao';
import { ProducaoAberta } from './ProducaoAberta';
import { BolinhasQueAbrem } from './BolinhasDaArte';
import { EtiquetaDaCampanha } from './EtiquetaDaCampanha';
import { DIAS_PARA_VOLTAR, ROTULO_DA_ETAPA_NA_PAUTA, claqueteComPraca, colunasDoDia, diaEmSaoPaulo, ehDaPessoa, letraDoPadrao, lerVersoesConhecidas, nomeSemAsVersoes, pracaDoCard, resumoDaProducao, type ClaqueteParaEscolher, type LeituraDaPauta, type LinhaDaPauta, type ReaparicaoNaPauta } from '../modelo/pauta';
import { semPracaNoFim } from '../modelo/pracas';
import type { FuncaoNoCard } from '../modelo/secoesDoCard';
import { apelidoDaLinhaDaPauta, estadoPelasVersoes, letrasDaClaquete, versoesNaPauta } from '../modelo/transformacoes';
import { estadoDaLinha } from '../modelo/producoesDaEdicao';
import { VersoesDaClaquete } from './VersoesDaClaquete';
import { montadasNaTela, useMudadasDasVersoes } from './versoesMontadas';
import { pode } from '../dados/armazenamento';
import { partesDaProducaoNaPauta } from '../modelo/pautaNaSanfona';
import { CardAberto, FecharOCardAberto } from './CardAberto';
import { MenuDeContexto, type ItemDoMenu } from './MenuDeContexto';
import { GrifoDaPrioridade } from './GrifoDaPrioridade';
import { LER_ANDAMENTO_MS } from './fila';
import { dataPorExtenso } from './util';
import { BalaoDeInfo } from './BalaoDeInfo';
import { BalaoAoPassar } from './BalaoAoPassar';
import { AteDoPeriodo, BolinhaDeEstado, tracoDe } from './pecas';
import { dataDaClaquete, semAcento } from '../modelo/vocabularios';
import { apelidoDaProducao, useApelidos, versoesAMaoDaProducao } from '../dados/apelidos';
import { armazenamento } from '../dados/armazenamento';
import { claqueteParaBuscar, SeloDaVersao } from './Apelido';
import { DE_ONDE, SufixoDasVersoes, NomeComVersoes } from './CodigoDasVersoes';
import { nomeESeloNaTela, nomeSemOCodigoSolto, versoesDaChamada, type FonteDasVersoes } from '../modelo/versoesDoRoteiro';
import type { EscalaNaPauta } from '../modelo/escalaNaPauta';
import { iniciais } from '../dados/cores';
import { TextoDaBolinha } from './TextoDaBolinha';
import { horaCurta } from '../modelo/prazo';
import { horarioNaTela } from '../modelo/escala';

/* As peças da Pauta: as datas escritas, as versões da chamada
   como o código no padrão (#95), a claquete com a produção da arte (#96), o item da pauta (claquete ou tarefa, com o
   comportamento dos cards da agenda, #162), a ficha da claquete no card aberto do centro (#160) e, do #99, o aviso da
   cópia de reserva, o resumo do administrador e a releitura. */

/**
 * O retrato do editor na Pauta (a bolinha das iniciais): a linha da Semana, a coluna do Dia, o fora no dia e o sem
 * escala do Montar. Com `noAr` (#287), o anel na cor de destaque em volta (no Retrô e no Cyber, quadrado como o retrato), no lugar
 * do antigo "no ar agora" escrito; o leitor de tela ouve "no ar agora".
 * @param nome o editor ('' é o que sobrou sem editor: o traço)
 */
export function RetratoDaPauta({ nome, noAr = false }: { nome: string; noAr?: boolean }) {
  const leitura = noAr ? { role: 'img', 'aria-label': 'no ar agora', title: 'no ar agora' } : { 'aria-hidden': true };
  return (
    <span className={`pauta-avatar${noAr ? ' no-ar' : ''}`} {...leitura}>
      <TextoDaBolinha texto={nome ? iniciais(nome) : '–'} />
    </span>
  );
}

/** O número no título de uma coluna do Montar ("Para distribuir", "Sem escala", "Ausentes") e do "Para escalar": a
    bolinha neutra. `rotulo`, o que o leitor de tela ouve no lugar do número. */
export function ContaDaColuna({ n, rotulo }: { n: number; rotulo?: string }) {
  return (
    <span className="coluna-n" aria-label={rotulo}>
      <TextoDaBolinha texto={n} />
    </span>
  );
}

/** O "agora" da Pauta, que anda a cada minuto (o anel de quem está no ar, #287). */
export function useAgoraDoMinuto(): number {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const relogio = setInterval(() => setAgora(Date.now()), 60_000);
    return () => clearInterval(relogio);
  }, []);
  return agora;
}

/** O instante que a Pauta espera a leitura da Produção antes de abrir o card (o mesmo das Produções). */
const ESPERA_PARA_ABRIR_MS = 350;

export const DIAS_DA_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const partes = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  return { dia: d.getUTCDate(), mes: d.getUTCMonth(), semana: d.getUTCDay() };
};

/** O apelido e as versões à mão da Claquete da Produção (ADR 0015), pelo id da Produção. */
const daProducao = (id: string) => ({ apelido: apelidoDaProducao(id), mao: versoesAMaoDaProducao(id) });

/** As versões que a claquete da Pauta sabe (#152), as mesmas do card dela: o título do card aberto as mostra. */
export const versoesDaClaqueteNaPauta = (l: LinhaDaPauta) => {
  const { apelido, mao } = apelidoDaLinhaDaPauta(l, daProducao);
  return versoesDaChamada({ lidas: lidasDaLinha(l), claquete: l.texto, planilha: l.texto, apelido, mao, dia: l.dia });
};

/**
 * As transformações da claquete na Pauta (#407, ADR 0012): a Produção da posição (a da praça, como o card aberto), as
 * versões a montar (as que valem e as lidas do roteiro, sem repetir), cada uma com a edição (montada, por Produção, com
 * as mudadas na tela por cima) e a arte daquela versão, e o estado da edição pelas versões (só editada com todas
 * montadas). null fora da claquete, sem Produção ou sem versão a montar.
 */
export function transformacoesDaLinha(l: LinhaDaPauta) {
  if (l.tipo !== 'claquete') return null;
  const p = l.producoes?.[0];
  if (!p) return null;
  const valem = versoesDaClaqueteNaPauta(l).lista;
  const lidas = lidasDaLinha(l);
  const letras = letrasDaClaquete(valem, lidas);
  if (!letras.length) return null;
  const versoes = versoesNaPauta(letras, montadasNaTela(p.id, p.montadas), p.artesPorVersao ?? {});
  const rotulos: Record<string, string> = {};
  for (const v of [...lidas, ...valem]) if (v.conhecida) rotulos[letraDoPadrao(v.codigo).toUpperCase()] = `${v.rotulo}${v.aConferir ? '?' : ''}`;
  return { producao: p, versoes, rotulos, ...estadoPelasVersoes(estadoDaLinha(l), versoes) };
}

/** A linha com a editada pelas versões (#407): só editada com todas montadas, editando enquanto falta alguma. Sem
    versões a montar, a linha como está. É o que a estimativa dos dias que passaram (#207) lê. */
export function comAEditadaPelasVersoes(l: LinhaDaPauta): LinhaDaPauta {
  const t = transformacoesDaLinha(l);
  if (!t) return l;
  const { editada: _e, editando: _ed, ...resto } = l;
  return t.estado === 'editada' ? { ...resto, editada: true } : t.estado === 'editando' ? { ...resto, editando: true } : resto;
}

/** O editor ligado à pessoa que olha a Pauta (#407): o editor da claquete marca as versões dela. */
export const EditorNaPauta = createContext<string | null>(null);

/** A linha da pauta como a tela mostra: com o apelido e a origem das versões que a claquete sabe (#120, #152). */
type LinhaNaTela = LinhaDaPauta & { original?: string; de?: FonteDasVersoes | null };

/** De onde vieram as versões da linha, para a dica: a grafia da planilha quando vêm dela (#334). */
const deOndeNaLinha = (linha: LinhaNaTela) => {
  if (linha.de && linha.de !== 'planilha') return DE_ONDE[linha.de];
  const planilha = linha.original ?? linha.texto;
  const escrito = planilha.slice(nomeSemAsVersoes(planilha).length).trim();
  return escrito ? `da planilha da edição ${escrito}` : DE_ONDE.planilha;
};

/** As versões da chamada como o sufixo colado no fim do nome (#152): o código no padrão, uma vez só; o que ele quer
    dizer e de onde veio ficam na dica. Com a opção desligada, nada. */
export function Versoes({ linha }: { linha: LinhaNaTela }) {
  return <SufixoDasVersoes versoes={linha.versoes} de={deOndeNaLinha(linha)} />;
}

/** As versões lidas do roteiro das Produções da linha (#152), a primeira que diz alguma; vazia sem roteiro. */
const lidasDaLinha = (l: LinhaDaPauta) => (l.producoes ?? []).map((p) => p.versoesLidas ?? []).find((v) => v.length) ?? [];

/**
 * A linha com o apelido (#120) no lugar do texto e as versões que a claquete sabe (#152): as feitas à mão no apelido
 * (ou o código do apelido), as da planilha (a claquete da linha, #334) ou as lidas do roteiro. O apelido é o da Claquete
 * da Produção casada (ADR 0015); a linha sem Produção fica com o nome da planilha. Só para mostrar: a chave e as
 * Produções achadas por ela ficam as da claquete da pauta; a original fica em `original`.
 */
function comApelidoNaPauta(l: LinhaDaPauta): LinhaNaTela {
  if (l.tipo !== 'claquete') return l;
  const { apelido, mao } = apelidoDaLinhaDaPauta(l, daProducao);
  const lidas = lidasDaLinha(l);
  const v = versoesDaChamada({ lidas, claquete: l.texto, planilha: l.texto, apelido, mao, dia: l.dia });
  // o apelido também diz a praça do card: o de SP termina em "SP"
  const texto = apelido ? claqueteComPraca(apelido, pracaDoCard(l.producoes![0])) : (l.nome ?? l.texto);
  // #439: o nome mostrado tira só o código que o PROMeiro conhece; o "(Making Maes)" é do título e fica nele
  return { ...l, texto, semVersao: nomeSemOCodigoSolto(lerVersoesConhecidas(texto, l.dia).semVersao, v.lista), versoes: v.lista, de: v.de, ...(apelido ? { original: l.texto } : {}) };
}

/** O que a busca lê da claquete da pauta: o nome como a linha o mostra, o da pauta e o do card, e os designers. */
export function linhaParaBuscar(l: LinhaDaPauta): string {
  if (l.tipo !== 'claquete') return '';
  const { texto, versoes, de } = comApelidoNaPauta(l);
  const doCard = (l.producoes ?? []).flatMap((p) => [p.claquete, ...p.designers]);
  return [claqueteParaBuscar(texto, { lista: versoes, de: de ?? null }), semAcento([l.nome ?? '', l.texto, ...doCard].join('\n'))].join('\n');
}

/** "2 artes", "1 arte"; sem a lista, nada. */
export const artesEscritas = (n: number | null) => (n === null ? '' : `${n} ${n === 1 ? 'arte' : 'artes'}`);

/** O que o PROMeiro sabe da produção da arte da claquete (#96), à esquerda, embaixo do nome: a etapa só quando falta
    fazer, as artes, a falta do designer (quem faz aparece nas bolinhas) e, com `comPraca`, a praça. */
export function ProducaoDaClaquete({ linha, comPraca }: { linha: LinhaDaPauta; comPraca: boolean }) {
  const r = resumoDaProducao(linha.producoes);
  const lida = partesDaProducaoNaPauta(linha.producoes);
  if (!r || !lida) return <span className="pauta-producao">sem card</span>;
  const pracas = r.pracas.join(' · ');
  const partes = lida.partes.filter((p) => p !== pracas && p !== r.designers.join(', '));
  if (r.etapa !== 'entregue' && !r.designers.length) partes.push('sem designer');
  if (comPraca && pracas) partes.push(pracas);
  const etapa = r.etapa === 'entregue' ? '' : ROTULO_DA_ETAPA_NA_PAUTA[r.etapa];
  return (
    <span className="pauta-producao" data-etapa={r.etapa}>
      {etapa && <span className="pauta-etapa">{etapa}</span>}
      {etapa && partes.length > 0 && ' · '}
      {partes.join(' · ')}
    </span>
  );
}

/** O texto da claquete, com a prioridade (#247): o grifo e o menu do clique direito das Produções da claquete, a peça
    única (como na agenda). Sem Produção, só o texto. `itens`: os outros itens do menu (o apelido). */
export function TextoDaClaquete({ linha, itens }: { linha: LinhaNaTela; itens?: ItemDoMenu[] }) {
  const resumo = resumoDaProducao(linha.producoes);
  const alta = !!resumo?.alta;
  const abertas = (linha.producoes ?? []).filter((p) => p.etapa !== 'arquivada');
  // com o apelido da claquete (#120, #154), a claquete da pauta aparece ao passar o mouse
  // #508: a letra e a versão do roteiro saem do texto do nome e vão só no selo da versão (a da Produção; sem ela, a do nome)
  const naTela = nomeESeloNaTela(linha.semVersao, resumo?.letraEVersao ?? '');
  const texto = <span className="pauta-texto" title={linha.original ? `Claquete: ${linha.original}` : undefined}>{naTela.nome}</span>;
  // o código das versões colado no fim do nome (#152), fora do marca-texto
  return (
    <span className="pauta-nome-com-versoes">
      {/* a etapa da produção da arte na bolinha da agenda (#172); sem card, a neutra */}
      <BolinhaDeEstado estado={resumo?.etapa ?? 'sem-card'} className="pauta-bolinha" />
      {abertas.length ? (
        <GrifoDaPrioridade alvo={{ producoes: abertas.map((p) => p.id) }} alta={alta} praca={resumo?.pracas.length === 1 ? resumo.pracas[0] : null} traco={tracoDe(linha.chave ?? linha.id)} nome={linha.semVersao} ehClaquete={!linha.original} itens={itens}>
          {texto}
        </GrifoDaPrioridade>
      ) : (
        texto
      )}
      <Versoes linha={linha} />
      {/* o selo da versão (#166, #508): a letra e a versão do roteiro, só o que não é o início */}
      <SeloDaVersao marca={naTela.selo} />
      {/* o fim do período da claquete, junto do dia dela (#346): "até 20/9" */}
      <AteDaLinha linha={linha} />
    </span>
  );
}

/** O "até 20/9" da claquete da pauta (#346): o dia da exibição é o da claquete, no ano mais perto do dia da linha. */
function AteDaLinha({ linha }: { linha: LinhaNaTela }) {
  const claquete = linha.original ?? linha.texto;
  return <AteDoPeriodo claquete={claquete} iso={dataDaClaquete(claquete, new Date(`${linha.dia}T12:00:00`))} className="pauta-ate" />;
}

/** O nome da claquete como a linha da pauta o mostra, sem o grifo nem o menu: o apelido, o código das versões e o selo. A
    data, a praça e o código descem juntos para a linha de baixo. */
export function nomeNaLinhaFina(linha: LinhaDaPauta) {
  const l = comApelidoNaPauta(linha);
  const { nome, selo } = nomeESeloNaTela(l.semVersao, resumoDaProducao(l.producoes)?.letraEVersao ?? '');
  const corte = semPracaNoFim(nome).lastIndexOf(' ') + 1;
  return (
    <>
      {nome.slice(0, corte)}
      <span className="pauta-data-e-codigo">
        {nome.slice(corte)}
        <Versoes linha={l} />
      </span>
      <SeloDaVersao marca={selo} />
    </>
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
 * esmaecendo (ela chega com a semana seguinte lida). Hoje, nos dias futuros e sem estimativa, nada. A claquete marcada
 * como editada no card (#233) diz "editada", sem o "provavelmente": a marca vale mais que a estimativa.
 * @param naFicha a frase inteira, com o editor e o porquê, na ficha
 */
export function ReaparicaoDaClaquete({ linha, naFicha = false }: { linha: LinhaDaPauta; naFicha?: boolean }) {
  const r = useContext(ReaparicoesDaPauta).get(linha.id);
  if (!r) return null;
  const com = r.tipo === 'voltou' ? (r.editor ? `, com ${r.editor}` : ', sem editor') : '';
  const frase =
    r.tipo === 'editada' && r.aMao
      ? naFicha
        ? 'Editada: marcada por quem editou.'
        : 'editada'
      : r.tipo === 'editada'
      ? naFicha
        ? `Provavelmente editada neste dia: a claquete não voltou na pauta dos ${DIAS_PARA_VOLTAR} dias seguintes (uma estimativa).`
        : 'provavelmente editada'
      : naFicha
        ? `Voltou na pauta de ${diaCurto(r.dia)}${com}: provavelmente repassada (uma estimativa).`
        : `voltou na pauta de ${diaCurto(r.dia)}`;
  const dica = r.tipo === 'editada' && r.aMao ? 'Marcada como editada por quem editou' : r.tipo === 'editada' ? `Estimativa: a claquete não voltou na pauta dos ${DIAS_PARA_VOLTAR} dias seguintes` : `Estimativa: a claquete voltou na pauta de ${diaEscrito(r.dia)}${com}; provavelmente foi repassada`;
  return (
    <span className={`pauta-reaparicao${naFicha ? ' na-ficha' : ''}`} data-reaparicao={r.tipo === 'editada' && r.aMao ? 'editada-a-mao' : r.tipo} title={naFicha ? undefined : dica}>
      {r.tipo === 'voltou' && <BolinhaDeEstado estado="falta" />}
      <span>{frase}</span>
    </span>
  );
}

/** Como a claquete abre: `peloLapis`, já no campo do apelido; `rosto`, o do card (sem ele, o da função de quem usa). */
export interface ComoAbrir {
  peloLapis?: boolean;
  rosto?: FuncaoNoCard;
}
/** Abre a claquete (#162), com o card de onde ela veio (o painel cresce dele). */
export type AbrirClaquete = (linha: LinhaDaPauta, origem: HTMLElement | null, como?: ComoAbrir) => void;

/** O nome do lápis e do item do menu: dar ou editar o apelido (o que a claquete já tem). */
const nomeDoLapis = (linha: LinhaDaPauta) => (apelidoDaLinhaDaPauta(linha, daProducao).apelido ? 'Editar o apelido' : 'Dar um apelido');

/** #497: a Produção da claquete (a que o card aberto lê) começa a ser lida no toque, antes de o clique terminar. */
export function useAdiantarAClaquete(linha: LinhaDaPauta) {
  const producao = linha.producoes?.[0]?.id ?? '';
  return useMemo(() => (producao ? adiantarNoCard(producao) : {}), [producao]);
}

/**
 * A claquete no bloco do editor, em duas linhas: o nome com o código das versões; embaixo, a produção à esquerda e, à
 * direita, quem faz a arte (as bolinhas, que abrem o balão da pessoa) e as versões a montar. O clique abre o card da
 * edição, seja quem for; o apelido fica no clique direito e no segurar.
 * @param comPraca a praça na linha da produção; sem ela, a praça já está na cabeça do turno
 */
export function ItemDaPauta({ linha, abrir, comPraca = true }: { linha: LinhaDaPauta; abrir: AbrirClaquete; comPraca?: boolean }) {
  useApelidos();
  const l = comApelidoNaPauta(linha);
  const card = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const fecharMenu = useCallback(() => setMenu(null), []);
  // ADR 0015: o apelido mora na Claquete da Produção casada; a linha sem Produção não tem apelido
  const podeApelidar = armazenamento.tipo === 'servidor' && !!linha.producoes?.length;
  const apelido: ItemDoMenu[] | undefined = podeApelidar ? [{ nome: nomeDoLapis(linha), icone: 'lapis', fazer: () => abrir(linha, card.current, { peloLapis: true, rosto: 'editor' }) }] : undefined;
  const resumo = resumoDaProducao(l.producoes);
  // as versões da claquete (#407): o editor dela (e quem monta a pauta, na praça) marca com um toque na letra
  useMudadasDasVersoes();
  const voce = useContext(EditorNaPauta);
  const transformacoes = transformacoesDaLinha(linha);
  const adiantar = useAdiantarAClaquete(linha);
  const podeMarcar = !!transformacoes && armazenamento.tipo === 'servidor' && ((ehDaPessoa(linha.editor, voce) && pode('editar')) || pode('pauta', transformacoes.producao.praca));
  return (
    <div
      ref={card}
      className={`pauta-item${linha.noRascunho ? ' no-rascunho' : ''}`}
      data-linha={linha.id}
      data-tipo={l.tipo}
      data-etapa={resumo?.etapa ?? 'sem-card'}
      // #502: no toque, segurar abre o menu do apelido (o clique direito do sistema), não a Dica
      data-segurar={apelido ? '' : undefined}
      onContextMenu={
        apelido
          ? (e) => {
              e.preventDefault();
              setMenu({ x: e.clientX, y: e.clientY });
            }
          : undefined
      }
    >
      {/* o botão cobre a claquete inteira (::after); o nome (com o menu da prioridade) e as versões ficam por cima */}
      <button type="button" className="pauta-claquete-botao" aria-haspopup="dialog" onClick={() => abrir(linha, card.current, { rosto: 'editor' })} {...adiantar}>
        <TextoDaClaquete linha={l} itens={apelido} />
      </button>
      <div className="pauta-item-baixo">
        <ProducaoDaClaquete linha={l} comPraca={comPraca} />
        <span className="pauta-item-direita">
          <BolinhasQueAbrem designers={resumo?.designers ?? []} />
          {transformacoes && (
            <VersoesDaClaquete
              versoes={transformacoes.versoes}
              rotulos={transformacoes.rotulos}
              estado={transformacoes.estado}
              faltam={transformacoes.faltam}
              producao={transformacoes.producao.id}
              dia={linha.dia}
              claquete={linha.texto}
              nome={l.semVersao}
              podeMarcar={podeMarcar}
            />
          )}
        </span>
      </div>
      {/* #424: o rascunho a pôs aqui (quem monta a pauta publica no Montar) */}
      {linha.noRascunho && <span className="pauta-no-rascunho">no rascunho</span>}
      {/* a estimativa dos dias que passaram (#207) */}
      <ReaparicaoDaClaquete linha={linha} />
      {/* a etiqueta da campanha (#181), a mesma de Produções: a primeira e "+N"; fora do botão da claquete, porque abre a
          campanha. Sai do cruzamento com a Produção: a claquete não guarda nada */}
      <EtiquetaDaCampanha campanhas={resumo?.campanhas} />
      {/* a info da claquete (#172): o balão no canto; o texto abre embaixo dela */}
      {!!l.infos?.length && <BalaoDeInfo textos={l.infos} rotulo={l.semVersao} />}
      {menu && apelido && <MenuDeContexto x={menu.x} y={menu.y} rotulo={`A claquete ${l.semVersao}`} itens={apelido} fechar={fecharMenu} />}
    </div>
  );
}

/**
 * Dois editores na mesma ilha (a parte do Montar que quem lê a Pauta vê, como no mock-up): a bolinha da falta e "AVID 30
 * também com Gil Moura, das 7h às 16h". Pela regra do Montar (o mesmo turno, a mesma sala), lida da planilha. Sem
 * ninguém dividindo, nada.
 */
export function IlhaDividida({ escala }: { escala: EscalaNaPauta | null | undefined }) {
  if (!escala?.divide.length) return null;
  const com = escala.divide.map((d) => `${d.editor}${d.horario ? `, ${horarioNaTela(d.horario)}` : ''}`).join(' e ');
  return (
    <span className="pauta-ilha-dividida" role="note">
      <BolinhaDeEstado estado="falta" />
      <span>
        {escala.ilha} também com {com}
      </span>
    </span>
  );
}

/** O ⚑ com o número de avisos daquele editor naquele dia; o texto abre ao passar o mouse ou ao tocar (o `BalaoAoPassar`). */
export function Avisos({ avisos, rotulo }: { avisos: LinhaDaPauta[]; rotulo: string }) {
  const n = avisos.length;
  return (
    <BalaoAoPassar
      className="pauta-avisos"
      classeDoBotao="pauta-aviso-botao"
      classeDoBalao="pauta-aviso-balao"
      rotulo={`${n} ${n === 1 ? 'aviso' : 'avisos'} para ${rotulo}`}
      botao={
        <>
          <span aria-hidden="true">⚑</span> {n}
        </>
      }
      balao={
        <>
          <span className="pauta-aviso-titulo">{n === 1 ? 'aviso' : 'avisos'}</span>
          {avisos.map((a) => (
            <span key={a.id} className="pauta-aviso-texto">
              {a.texto}
            </span>
          ))}
        </>
      }
    />
  );
}

/** "qua, 25/11". */
export function diaEscrito(iso: string) {
  const p = partes(iso);
  return `${DIAS_DA_SEMANA[p.semana]}, ${String(p.dia).padStart(2, '0')}/${String(p.mes + 1).padStart(2, '0')}`;
}
export const DIAS_POR_EXTENSO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const vizinho = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** "hoje", "ontem", "amanhã" ou ''. */
export const relativoA = (hoje: string, d: string) => (d === hoje ? 'hoje' : d === vizinho(hoje, -1) ? 'ontem' : d === vizinho(hoje, 1) ? 'amanhã' : '');
export const turnoEscrito = (t: LinhaDaPauta['turno']) => (t ? `${horaCurta(t.inicio)}${t.fim ? `–${horaCurta(t.fim)}` : ''}` : '');

/** A claquete aberta: a linha, o card de onde ela veio e como abre. */
export interface ClaqueteNaTela extends ComoAbrir {
  linha: LinhaDaPauta;
  origem: HTMLElement | null;
}

/** A Produção lida antes de o card abrir (até um instante), para o painel crescer já com a altura dela, como nas Produções;
    null enquanto espera. */
function useLeituraAntesDeAbrir(producao: string) {
  const [inicial, setInicial] = useState<{ lida: ProducaoAbertaLida | null } | null>(null);
  useEffect(() => {
    if (!producao || inicial) return;
    let vivo = true;
    let lida: ProducaoAbertaLida | null = null;
    // #497: a leitura que começou no toque do item da Pauta (a mesma promessa, sem ler de novo)
    const pedido = leituraRapida(producao).then((l) => (lida = l), () => null);
    void Promise.race([pedido, new Promise((ok) => setTimeout(ok, ESPERA_PARA_ABRIR_MS))]).then(() => vivo && setInicial({ lida }));
    return () => {
      vivo = false;
    };
  }, [producao, inicial]);
  return inicial;
}

/** A claquete do Para escalar que ainda não tem dia, aberta no card da edição: sem posição na pauta, fica sem o que
    depende dela (o editor, a edição, as etiquetas da edição, o "Abrir na Pauta"). */
export function ClaqueteSemDiaAberta({ claquete, origem, hoje, fechar }: { claquete: ClaqueteParaEscolher; origem: HTMLElement | null; hoje: string; fechar: () => void }) {
  const producao = claquete.comApelido ?? claquete.producoes[0];
  const inicial = useLeituraAntesDeAbrir(producao);
  if (!inicial) return null;
  // na volta da revisão, a lista chega depois do card: o cartão dela se procura aqui
  const cartao = origem ?? document.querySelector<HTMLElement>(`.pauta-para-escalar [data-chave="${CSS.escape(claquete.chave)}"] .coluna-claquete-corpo`);
  return <ProducaoAberta producao={producao} origem={cartao} inicial={inicial.lida} hoje={hoje} fechar={fechar} rosto="editor" />;
}

/**
 * Onde a claquete abre (#160, alternativa A, escolhida pelo usuário; #233, o card aberto universal): o mesmo card das
 * Produções, crescendo do card clicado e voltando para ele ao fechar (no celular, a tela toda), com a Produção da
 * linha (cada card tem a dele) e o que a Pauta sabe: as linhas
 * da mesma claquete (os dias, o editor, a versão e o turno), a estimativa dos dias que passaram e os avisos da posição
 * (#441: a ilha dividida fica só na Pauta: o card não é o lugar dela). O lápis do card da Pauta abre o título já no apelido.
 */
export function ClaqueteAberta({ aberta, linhas: todas, hoje, voce, fechar, reler }: { aberta: ClaqueteNaTela; linhas: readonly LinhaDaPauta[]; hoje: string; voce: string | null | undefined; fechar: () => void; reler?: () => void }) {
  // a linha como a pauta relida a tem agora (a marca de editada muda depois de abrir)
  const daPauta = todas.find((l) => l.id === aberta.linha.id) ?? aberta.linha;
  const linhas = todas.filter((l) => l.tipo === 'claquete' && (l.id === daPauta.id || (!!daPauta.chave && l.chave === daPauta.chave)));
  // o card não troca de Produção enquanto está aberto, mesmo que a pauta relida mude o cruzamento
  const [producao] = useState(() => daPauta.producoes?.[0]?.id ?? '');
  const inicial = useLeituraAntesDeAbrir(producao);
  const avisos = todas.filter((l) => l.tipo === 'aviso' && l.dia === daPauta.dia && l.editor === daPauta.editor);
  // a info da claquete (a observação do produtor): a claquete aberta pela busca vem sem as infos, que saem da posição
  const infos =
    daPauta.infos ??
    colunasDoDia(todas.filter((l) => l.dia === daPauta.dia))
      .flatMap((c) => c.itens)
      .find((l) => l.id === daPauta.id)?.infos ??
    [];
  if (!producao) {
    const versoes = versoesDaClaqueteNaPauta(daPauta).lista;
    return (
      <CardAberto origem={aberta.origem} titulo="pauta-ficha-titulo" fechar={fechar}>
        <div className="pauta-ficha">
          <div className="pauta-ficha-topo">
            <span className="rotulo">Claquete · {dataPorExtenso(daPauta.dia)}</span>
            <FecharOCardAberto rotulo="Fechar a ficha" />
          </div>
          <h2 id="pauta-ficha-titulo">
            <NomeComVersoes nome={nomeSemOCodigoSolto(daPauta.texto, versoes)} versoes={versoes} />
          </h2>
          <p className="pauta-nenhum">nenhuma Produção achada pela claquete</p>
        </div>
      </CardAberto>
    );
  }
  if (!inicial) return null;
  const transformacoes = transformacoesDaLinha(daPauta);
  const extra = (
    <>
      {/* a estimativa dos dias que passaram (#207): provavelmente editada ou voltou na pauta de outro dia */}
      <ReaparicaoDaClaquete linha={daPauta} naFicha />
      {(avisos.length > 0 || infos.length > 0) && (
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
      )}
    </>
  );
  return (
    <ProducaoAberta
      producao={producao}
      origem={aberta.origem}
      inicial={inicial.lida}
      hoje={hoje}
      fechar={fechar}
      alvoDoApelido={{ producao }}
      versoes={versoesDaClaqueteNaPauta(daPauta)}
      editarApelido={aberta.peloLapis}
      rosto={aberta.rosto}
      daPauta={{ linhas: (linhas.length ? linhas : [daPauta]).map((l) => ({ dia: l.dia, editor: l.editor ?? '', claquete: l.texto, turno: l.turno ?? null, ...(l.editada ? { edicao: 'editada' as const } : l.editando ? { edicao: 'editando' as const } : {}), ...(l.etiquetas ? { etiquetas: l.etiquetas } : {}) })), extra, voce: voce ?? null, posicao: { dia: daPauta.dia, claquete: daPauta.texto, versoes: transformacoes?.versoes.map((v) => v.letra) ?? [], entregas: transformacoes?.versoes ?? [], rotulos: transformacoes?.rotulos }, mudou: reler }}
    />
  );
}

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

/** Onde a entrada da pauta (no topo do PROMeiro) leva: a semana de hoje, com hoje aberto na sanfona (#378; a Semana e o
    Dia viraram a sanfona, e a visão lembrada do #98 não tem mais o que escolher). */
export const entradaDaPauta = (): EnderecoDaPauta => ({});

/* ---------- os filtros pessoais, a cópia de reserva, o resumo do administrador e a releitura (#99) ---------- */

/** "14h20" hoje; "14h20 de 26/11" em outro dia (em São Paulo). */
export function horaEscrita(iso: string) {
  const d = new Date(iso);
  const hora = horaCurta(d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  const dia = diaEmSaoPaulo(d);
  return dia === diaEmSaoPaulo() ? hora : `${hora} de ${Number(dia.slice(8))}/${dia.slice(5, 7)}`;
}

/** O aviso da cópia de reserva: o banco do Teable não respondeu. */
export function CopiaDeReserva({ leitura }: { leitura: Pick<LeituraDaPauta, 'origem' | 'copiaEm'> }) {
  if (leitura.origem !== 'copia' || !leitura.copiaEm) return null;
  return (
    <p className="pauta-copia" role="status">
      O banco do Teable não respondeu: esta é a cópia da pauta das {horaEscrita(leitura.copiaEm)}. A página tenta de novo a cada minuto.
    </p>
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

/** O aviso de quem escolheu uma claquete que outra pessoa já tinha posto no dia. */
export const jaEstaNoDia = (editor: string) => (editor ? `Já está no dia, com ${primeiroNome(editor)}.` : 'Já está no dia.');
