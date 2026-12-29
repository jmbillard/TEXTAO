import type { CargaDosCards } from "../modelo/visoesDasProducoes";
import type { TrabalhoNaEquipe } from "../modelo/hoje";
import { contaDasArtes } from "../modelo/alteracoes";
import { BolinhaDeEstado } from "./pecas";
import { plural } from "./util";

const PARTES = ["atrasadas", "produzindo", "entrada"] as const;
type Parte = (typeof PARTES)[number];
/** O vão entre as partes da barrinha, em px. */
const VAO = 5;

/** A carga de cada designer (#223, #573), n'A equipe hoje do Hoje: a Entrada, a Produzindo, as atrasadas em vermelho, a
    conta das artes ("2 de 5 artes", a escrita do card) e, com a `carga`, a barrinha (as atrasadas, as de Produzindo e as
    da Entrada, nessa ordem); sem ela, o total da equipe. O comprimento da barrinha é a carga da pessoa na `escala`, a
    maior carga da equipe: dá para comparar as pessoas (#645). */
export function CargaNaBarra({ carga, escala = 0, trabalho }: { trabalho: TrabalhoNaEquipe } & ({ carga: CargaDosCards; escala: number } | { carga?: undefined; escala?: undefined })) {
  const { atrasadas } = trabalho;
  const partes = carga ? PARTES.filter((parte) => carga[parte] > 0) : [];
  // os vãos saem das partes: o comprimento inteiro é a carga, com uma parte ou com três
  const medida = (parte: Parte) => {
    if (!carga || !carga[parte]) return { width: 0 };
    const vaos = ((partes.length - 1) * VAO * carga[parte]) / carga.andamento;
    return { width: `calc(${(100 * carga[parte]) / escala}% - ${vaos}px)`, marginLeft: parte === partes[0] ? 0 : VAO };
  };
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
          role="img"
          aria-label={`${plural(carga.atrasadas, "atrasada", "atrasadas")}, ${carga.produzindo} produzindo, ${carga.entrada} na Entrada`}
        >
          {PARTES.map((parte) => (
            <i key={parte} className={parte} style={medida(parte)} />
          ))}
        </span>
      )}
    </span>
  );
}
