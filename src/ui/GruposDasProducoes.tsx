import { useId, type ReactNode, type RefObject } from "react";
import {
  cargaDoGrupo,
  type CargaDosCards,
  type GrupoDasProducoes,
} from "../modelo/visoesDasProducoes";
import type { CardDaProducao } from "../modelo/producoesPorPraca";
import type { TrabalhoNaEquipe } from "../modelo/hoje";
import { nomeComparavel } from "../modelo/ligarPeloNome";
import { iniciais } from "../dados/cores";
import { Dobra, MaisQueAbre } from "./ArtesQueRecolhem";
import { Icone } from "./icones";
import { contaDasArtes } from "../modelo/alteracoes";
import { BolinhaDeEstado, Conta, Vazio, VoceAMao } from "./pecas";
import { Vagas } from "./vagas";
import { plural } from "./util";
import type { FormaDoCard } from "./Producoes";
import { TextoDaBolinha } from "./TextoDaBolinha";

/* A Lista das Produções (#223, #239): os grupos (por praça, por designer ou por atração) um embaixo do outro, cada um
   recolhível, com os cards em linhas densas (o Kanban é o dos blocos, em Producoes.tsx). A cabeça de cada grupo: o nome, a contagem, "N em andamento", "N atrasadas" e a barrinha da carga. Os entregues
   ficam recolhidos em "+ N entregues". O card é o da tela (CardDaTela), com a claquete primeiro e o status por último;
   os cards entram e saem pelas Vagas (os filtros, como na Fila) e o recolher é a mesma dobra do cartão que recolhe. Os
   grupos são puros (src/modelo/visoesDasProducoes.ts). */

interface Props {
  grupos: GrupoDasProducoes[];
  /** o designer da pessoa logada: o grupo dela leva o "você" à mão */
  voce: string | null;
  /** o instante das atrasadas (a releitura da tela) */
  agora: number;
  /** os cards que só mudaram de lugar: deslizam em vez de fechar e abrir a vaga (#217) */
  deslizam: ReadonlySet<string>;
  /** os grupos recolhidos (no empilhado) e os com os entregues abertos, pela chave */
  recolhidos: ReadonlySet<string>;
  alternar: (chave: string) => void;
  entreguesAbertos: ReadonlySet<string>;
  alternarEntregues: (chave: string) => void;
  /** o card da tela, na linha densa */
  card: (c: CardDaProducao, forma: FormaDoCard) => ReactNode;
  caixa: RefObject<HTMLDivElement | null>;
  /** o título da coluna das pessoas (#350): "designer · redator"; nas Produções da edição, "pessoas" */
  pessoas?: string;
  /** #363: na busca, os entregues são de qualquer tempo: "+ N entregues", sem o "nos últimos dias" */
  buscando?: boolean;
}

/** O que vai no retrato do grupo sem designer: o "?" do Sem designer e as duas letras da categoria e da
    praça sem opção no Trello ("VT", "Fi"; a praça, que já é a sigla, não tem retrato). */
function retrato(g: GrupoDasProducoes) {
  if (g.tipo === "sem-designer") return "?";
  return g.nome.slice(0, 2);
}

/** A cabeça do grupo: o retrato, o nome (com o "você" à mão no seu grupo e a nota), a contagem e a carga. */
function Cabeca({
  g,
  id,
  voce,
  agora,
}: {
  g: GrupoDasProducoes;
  id: string;
  voce: string | null;
  agora: number;
}) {
  const carga = cargaDoGrupo(g, agora);
  const seu =
    !!voce &&
    !!g.designer &&
    nomeComparavel(g.designer) === nomeComparavel(voce);
  return (
    <>
      {g.tipo !== "praca" && (
        <span className={`prod-grupo-retrato ${g.tipo}`} aria-hidden="true">
          <TextoDaBolinha texto={g.tipo === "designer" ? iniciais(g.nome) : retrato(g)} />
        </span>
      )}
      <h2 id={id} className="prod-grupo-nome">
        <span>{g.nome}</span>
        {seu && <VoceAMao />}
        {g.nota && <small>{g.nota}</small>}
      </h2>
      <Conta
        n={carga.total}
        rotulo={plural(carga.total, "produção", "produções")}
      />
      <CargaNaBarra carga={carga} />
    </>
  );
}

/** O vão entre as partes da barrinha (o `gap` do producoes.css), em px. */
const VAO_DA_BARRA = 5;

/** A carga (#223): "N em andamento", as atrasadas em vermelho e a barrinha (as atrasadas, as de Produzindo e as da
    Entrada, nessa ordem), na cabeça do grupo das Produções. Com o `trabalho` (A equipe hoje do Hoje, #573), no lugar do
    "N em andamento", a Entrada à parte de Produzindo e a conta das artes ("2 de 5 artes", a escrita do card); sem a
    `carga`, sem a barrinha (o total da equipe). A barrinha cheia é a carga da própria pessoa; com a `escala` (a maior
    carga da equipe), o tamanho dela é a carga, e dá para comparar as pessoas. */
export function CargaNaBarra({ carga, trabalho, escala }: { carga?: CargaDosCards; trabalho?: TrabalhoNaEquipe; escala?: number }) {
  const atrasadas = trabalho?.atrasadas ?? carga?.atrasadas ?? 0;
  const partes = carga ? (['atrasadas', 'produzindo', 'entrada'] as const).map((parte) => ({ parte, n: carga[parte] })).filter((p) => !escala || p.n > 0) : [];
  const largura = (n: number) => {
    const cheia = (100 * n) / Math.max(1, escala ?? carga?.andamento ?? 0);
    // na escala comum, os vãos saem das partes: o comprimento inteiro é a carga, com uma parte ou com três
    return escala && carga ? `calc(${cheia}% - ${((partes.length - 1) * VAO_DA_BARRA * n) / carga.andamento}px)` : `${cheia}%`;
  };
  return (
    <span className="prod-carga">
      {trabalho ? (
        <>
          <span data-parte="entrada">
            <b>{trabalho.entrada}</b> na Entrada
          </span>
          <span data-parte="produzindo">
            <b>{trabalho.produzindo}</b> produzindo
          </span>
        </>
      ) : (
        <span>
          <b>{carga?.andamento ?? 0}</b> em andamento
        </span>
      )}
      {atrasadas > 0 && (
        <span className="tarde">
          <BolinhaDeEstado estado="falta" />
          <b>{atrasadas}</b> {atrasadas === 1 ? "atrasada" : "atrasadas"}
        </span>
      )}
      {trabalho && trabalho.artes.total > 0 && (
        <span data-parte="artes" title={plural(trabalho.artes.total - trabalho.artes.feitas, "arte por fazer", "artes por fazer")}>
          {contaDasArtes(trabalho.artes.feitas, trabalho.artes.total, null, { palavra: true }).texto}
        </span>
      )}
      {/* a barrinha da carga: as atrasadas, as de Produzindo e as da Entrada, nessa ordem */}
      {carga && carga.andamento > 0 && (
        <span
          className="prod-barra"
          role="img"
          aria-label={`${plural(carga.atrasadas, "atrasada", "atrasadas")}, ${carga.produzindo} produzindo, ${carga.entrada} na Entrada`}
        >
          {partes.map((p) => (
            <i key={p.parte} className={p.parte} style={{ width: largura(p.n) }} />
          ))}
        </span>
      )}
    </span>
  );
}

/** Um grupo: a cabeça e as partes (o título de cada parte só com card), e os entregues recolhidos. */
function Grupo({
  g,
  voce,
  agora,
  deslizam,
  recolhido,
  alternar,
  entreguesAberto,
  alternarEntregues,
  card,
  pessoas = "designer · redator",
  buscando = false,
}: Omit<
  Props,
  | "grupos"
  | "recolhidos"
  | "entreguesAbertos"
  | "caixa"
  | "alternar"
  | "alternarEntregues"
> & {
  g: GrupoDasProducoes;
  recolhido: boolean;
  alternar: () => void;
  entreguesAberto: boolean;
  alternarEntregues: () => void;
}) {
  const id = useId();
  const forma: FormaDoCard = {
    forma: "linha",
    status: true,
    designerDoGrupo: g.designer,
  };
  const lista = (cs: CardDaProducao[], vazio?: ReactNode) => (
    <ul className="prod-grupo-cards">
      <Vagas
        como="li"
        itens={cs}
        chave={(c) => c.id}
        deslizam={deslizam}
        vazio={vazio}
      >
        {(c) => card(c, forma)}
      </Vagas>
    </ul>
  );
  const nenhum = g.secoes.every((s) => !s.cards.length);
  const corpo = (
    <div className="prod-grupo-corpo">
      {/* #350: os títulos das colunas das linhas (no celular e no tablet, as linhas mudam de forma, e eles saem) */}
      {(!nenhum || g.entregues.length > 0) && (
        <div className="prod-lista-titulos" aria-hidden="true">
          <span className="pa-titulo">claquete · atração</span>
          <span className="pa-titulo">{pessoas}</span>
          <span className="pa-titulo direita">artes · prazo</span>
          <span />
          <span className="pa-titulo direita">etapa</span>
        </div>
      )}
      {g.secoes.map((s, i) => (
        <div key={s.chave} className="prod-grupo-parte" data-parte={s.chave}>
          {s.nome && s.cards.length > 0 && (
            <h3>
              {s.nome} <span>· {s.cards.length}</span>
            </h3>
          )}
          {/* o "nada aqui" fica na última parte, numa vaga, para o último card que sai fechar a dele */}
          {lista(
            s.cards,
            i === g.secoes.length - 1 && nenhum && !g.entregues.length ? (
              <Vazio pequeno className="prod-nada">
                nada aqui
              </Vazio>
            ) : null,
          )}
        </div>
      ))}
      {g.entregues.length > 0 && (
        <MaisQueAbre
          className="prod-grupo-entregues"
          aberto={entreguesAberto}
          alternar={alternarEntregues}
          rotulo={
            <>
              +{" "}
              {plural(g.entregues.length, "entregue", "entregues")}
              {!buscando && " nos últimos dias"}
            </>
          }
        >
          {lista(g.entregues)}
        </MaisQueAbre>
      )}
    </div>
  );
  return (
    <section
      className={`prod-grupo tom-${g.tipo}`}
      data-grupo={g.chave}
      data-tipo={g.tipo}
      data-recolhido={recolhido || undefined}
      aria-labelledby={id}
    >
      {/* a cabeça toda recolhe e mostra (como o bloco recolhido do Kanban); o botão da seta é o do teclado e do leitor */}
      <header
        className="prod-grupo-topo recolhe"
        onClick={alternar}
      >
        <button
          type="button"
          className="prod-grupo-chev"
          aria-expanded={!recolhido}
          aria-controls={`${id}-corpo`}
          aria-label={`${recolhido ? "Mostrar" : "Recolher"} o grupo ${g.nome}`}
        >
          <Icone nome="baixo" tam={16} traco={2.2} />
        </button>
        <Cabeca g={g} id={id} voce={voce} agora={agora} />
      </header>
      <Dobra id={`${id}-corpo`} dobrada={recolhido}>
        {corpo}
      </Dobra>
    </section>
  );
}

export function GruposDasProducoes({
  grupos,
  recolhidos,
  alternar,
  entreguesAbertos,
  alternarEntregues,
  caixa,
  ...resto
}: Props) {
  return (
    <div ref={caixa} className="prod-grupos">
      {grupos.map((g) => (
        <Grupo
          key={g.chave}
          g={g}
          recolhido={recolhidos.has(g.chave)}
          alternar={() => alternar(g.chave)}
          entreguesAberto={entreguesAbertos.has(g.chave)}
          alternarEntregues={() => alternarEntregues(g.chave)}
          {...resto}
        />
      ))}
    </div>
  );
}
