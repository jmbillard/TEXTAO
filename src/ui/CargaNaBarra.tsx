import type { CargaDosCards } from "../modelo/visoesDasProducoes";
import type { TrabalhoNaEquipe } from "../modelo/hoje";
import { contaDasArtes } from "../modelo/alteracoes";
import { BolinhaDeEstado } from "./pecas";
import { plural } from "./util";

/** A carga de cada designer (#223, #573), n'A equipe hoje do Hoje: a Entrada, a Produzindo, as atrasadas em vermelho, a
    conta das artes ("2 de 5 artes", a escrita do card) e, com a `carga`, a barrinha (as atrasadas, as de Produzindo e as
    da Entrada, nessa ordem); sem ela, o total da equipe. */
export function CargaNaBarra({ carga, trabalho }: { carga?: CargaDosCards; trabalho: TrabalhoNaEquipe }) {
  const { atrasadas } = trabalho;
  const parte = (n: number) => `${(100 * n) / Math.max(1, carga?.andamento ?? 0)}%`;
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
          <i
            className="atrasadas"
            style={{ width: parte(carga.atrasadas) }}
          />
          <i
            className="produzindo"
            style={{ width: parte(carga.produzindo) }}
          />
          <i className="entrada" style={{ width: parte(carga.entrada) }} />
        </span>
      )}
    </span>
  );
}
