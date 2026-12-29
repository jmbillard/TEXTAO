import { Icone } from './icones';
import { adiantarTela } from './telasSobDemanda';
import './areas.css';

const adiantarAEscrita = () => adiantarTela('escrita');

/** O Novo roteiro (#189): o roteiro começa pela etapa da claquete (Jean, 19/12: tudo começa preenchendo a claquete), e
    ela cria o roteiro quando a pessoa segue para a folha. A mesma peça na lista de "Roteiros" e no bloco Escrevendo do
    Hoje (#273). */
export function BotaoNovoRoteiro({ comecar, ocupado = false }: { comecar: () => void; ocupado?: boolean }) {
  return (
    <button type="button" className="botao primario novo-roteiro" onPointerEnter={adiantarAEscrita} onFocus={adiantarAEscrita} onClick={comecar} disabled={ocupado}>
      <Icone nome="mais" tam={14} traco={2.2} /> Novo roteiro
    </button>
  );
}
