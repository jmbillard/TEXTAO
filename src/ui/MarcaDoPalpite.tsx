import { umEnterPorDecisao } from './ConfirmarApagar';
import { Icone } from './icones';
import './marcaDoPalpite.css';

/* A marca do palpite das Pendências (#600; glossário: Palpite firme · Palpite incerto), uma peça só para a `Falta` e o
   `CampoDeCaminho`. O incerto leva o "?" na cor de falta, com o porquê na dica, e nunca se aceita com um clique; o
   firme, o check (o ícone, na cor do texto) que aceita. O Enter preso não repete: aceitar este palpite não aceita o do
   item seguinte, que recebe o foco. */

/** `titulo`: a dica do check (sem ela, "Aceitar a sugestão"; o caminho completado pela pessoa, "Gravar o caminho"). */
export type MarcaDoPalpiteProps = { aviso: string } | { aceitar: () => void; rotulo: string; titulo?: string; ocupado?: boolean };

export function MarcaDoPalpite(p: MarcaDoPalpiteProps) {
  if ('aviso' in p)
    return (
      <span className="palpite-incerto" title={p.aviso} aria-label={`Palpite incerto: ${p.aviso}`} role="img">
        ?
      </span>
    );
  return (
    <button type="button" className="botao-icone palpite-aceitar" data-foco title={p.titulo ?? 'Aceitar a sugestão'} aria-label={p.rotulo} disabled={p.ocupado} onKeyDown={umEnterPorDecisao} onClick={p.aceitar}>
      <Icone nome="certo" tam={16} />
    </button>
  );
}
