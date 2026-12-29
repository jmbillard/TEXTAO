import type { CargaDosCards } from "../modelo/visoesDasProducoes";
import type { TrabalhoNaEquipe } from "../modelo/hoje";
import { contaDasArtes } from "../modelo/alteracoes";
import { BolinhaDeEstado } from "./pecas";
import { plural } from "./util";

const PARTES = ["atrasadas", "produzindo", "entrada"] as const;
/** Em px: a trilha (a largura inteira), o comprimento mínimo da barrinha (três partes de 4 com vãos de 1), o vão entre as
    partes (até 1, quando não cabe) e o mínimo de uma parte com card. */
const TRILHA = 80;
const BARRINHA_MINIMA = 14;
const VAO = 5;
const VAO_MINIMO = 1;
const MINIMO = 4;

/** A largura de cada parte e o vão entre elas, em px. O comprimento, com os vãos, é a proporção da carga na `escala`, com um
    mínimo igual para todos, qualquer que seja a divisão: quem tem mais cards nunca tem a barrinha menor. Dentro dele, a
    parte com card nunca fica abaixo do mínimo: o que ela ganha sai do vão e das outras. */
export function medidasDaBarrinha(carga: CargaDosCards, escala: number): { larguras: number[]; vao: number } {
  const comCard = PARTES.filter((parte) => carga[parte] > 0);
  const comprimento = Math.max((TRILHA * carga.andamento) / escala, BARRINHA_MINIMA);
  const vaos = comCard.length - 1;
  const vao = Math.min(VAO, Math.max(VAO_MINIMO, (comprimento - comCard.length * MINIMO) / Math.max(1, vaos)));
  let espaco = comprimento - vaos * vao;
  let cards = carga.andamento;
  const larguras = new Map<string, number>();
  // da menor para a maior: a que não chega ao mínimo fica nele, e o resto se reparte entre as que faltam
  for (const parte of [...comCard].sort((a, b) => carga[a] - carga[b])) {
    const largura = Math.max(MINIMO, (espaco * carga[parte]) / cards);
    larguras.set(parte, largura);
    espaco -= largura;
    cards -= carga[parte];
  }
  return { larguras: PARTES.map((parte) => larguras.get(parte) ?? 0), vao };
}

/** A carga de cada designer (#223, #573), n'A equipe hoje do Hoje: a Entrada, a Produzindo, as atrasadas em vermelho, a
    conta das artes ("2 de 5 artes", a escrita do card) e, com a `carga`, a barrinha (as atrasadas, as de Produzindo e as
    da Entrada, nessa ordem); sem ela, o total da equipe. O comprimento da barrinha é a carga da pessoa na `escala`, a
    maior carga da equipe: dá para comparar as pessoas (#645); quem tem poucos cards ainda tem barra à vista. */
export function CargaNaBarra({ carga, escala = 0, trabalho }: { trabalho: TrabalhoNaEquipe } & ({ carga: CargaDosCards; escala: number } | { carga?: undefined; escala?: undefined })) {
  const { atrasadas } = trabalho;
  const { larguras, vao } = carga?.andamento ? medidasDaBarrinha(carga, escala) : { larguras: [], vao: 0 };
  const primeira = larguras.findIndex((l) => l > 0);
  return (
    <span className="prod-carga">
      <span data-parte="entrada">
        <b>{trabalho.entrada}</b> na Entrada
      </span>
      <span data-parte="produzindo">
        <b>{trabalho.produzindo}</b> produzindo
      </span>
      {atrasadas > 0 && (
        <span className="tarde">
          <BolinhaDeEstado estado="falta" />
          <b>{atrasadas}</b> {atrasadas === 1 ? "atrasada" : "atrasadas"}
        </span>
      )}
      {trabalho.artes.total > 0 && (
        <span data-parte="artes" title={plural(trabalho.artes.total - trabalho.artes.feitas, "arte por fazer", "artes por fazer")}>
          {contaDasArtes(trabalho.artes.feitas, trabalho.artes.total, null, { palavra: true }).texto}
        </span>
      )}
      {/* a barrinha da carga: as atrasadas, as de Produzindo e as da Entrada, nessa ordem */}
      {carga && carga.andamento > 0 && (
        <span
          className="prod-barra"
          style={{ width: TRILHA }}
          role="img"
          aria-label={`${plural(carga.atrasadas, "atrasada", "atrasadas")}, ${carga.produzindo} produzindo, ${carga.entrada} na Entrada`}
        >
          {PARTES.map((parte, i) => (
            <i key={parte} className={parte} style={{ width: larguras[i], marginLeft: larguras[i] && i !== primeira ? vao : 0 }} />
          ))}
        </span>
      )}
    </span>
  );
}
