import type { Variacao } from './pecasDaVitrine';

/** As variações de uma peça, lado a lado: o que a captura do catálogo recorta, e o que a checagem da captura velha monta. */
export function VariacoesDaPeca({ variacoes }: { variacoes: Variacao[] }) {
  return (
    <ul className="vitrine-variacoes">
      {variacoes.map((v) => (
        <li key={v.nome} className="vitrine-variacao" data-largo={v.largo || undefined}>
          <span className="vitrine-variacao-nome">{v.nome}</span>
          <div className="vitrine-palco" inert={v.inerte || undefined}>
            <v.Peca />
          </div>
        </li>
      ))}
    </ul>
  );
}
