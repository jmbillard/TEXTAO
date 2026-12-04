/* Peça nova (#446, exemplo): o resumo da semana em cima das Produções, uma conta por etapa. Ainda não existe no app;
   por dentro, reaproveita a peça real (`BolinhaDeEstado`). */
import { BolinhaDeEstado } from '../../../src/ui/pecas';
import { pecaNova } from '../../base/PecaNova';
import './ResumoDaSemana.css';

interface Conta {
  estado: string;
  nome: string;
  n: number;
}

export const ResumoDaSemana = pecaNova('ResumoDaSemana', function ResumoDaSemana({ contas }: { contas: Conta[] }) {
  return (
    <section className="pr-resumo" aria-label="Resumo da semana">
      <span className="pr-resumo-titulo">Esta semana</span>
      {contas.map((c) => (
        <span key={c.estado} className="pr-resumo-item">
          <BolinhaDeEstado estado={c.estado} />
          <b>{c.n}</b> {c.nome}
        </span>
      ))}
    </section>
  );
});
