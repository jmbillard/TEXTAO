import { Icone } from './icones';
import { NomeDaClaquete } from './Apelido';
import './escrita.css';

/* A folha vazia diz por onde começar (#460): "COMECE" com três saídas, em branco (escrevendo ali mesmo), de um
   arquivo ou do texto colado, e a partir do último roteiro da mesma atração e do mesmo complemento, que vale depois de
   escrevê-los no título. */

export function ConviteDaFolha({ abrir, ultimo, usarOUltimo, usando = false }: { abrir: () => void; /** a claquete do último, quando há */ ultimo: string | null; usarOUltimo: () => void; usando?: boolean }) {
  return (
    <span className="convite-da-folha">
      <span className="convite-da-folha-titulo">Comece</span>
      <span className="convite-da-folha-saida">
        <Icone nome="lapis" tam={14} traco={2} /> em branco, escrevendo aqui
      </span>
      <button type="button" className="botao-texto convite-da-folha-saida comecar-abrir" onMouseDown={(e) => e.preventDefault()} onClick={abrir}>
        <Icone nome="importar" tam={14} traco={2} /> de um arquivo ou do texto colado
      </button>
      {ultimo ? (
        <button type="button" className="botao-texto convite-da-folha-saida a-partir-do-ultimo" disabled={usando} onMouseDown={(e) => e.preventDefault()} onClick={usarOUltimo}>
          <Icone nome="duplicar" tam={14} traco={2} />
          <span>
            a partir do último,{' '}
            <b className="convite-da-folha-claquete">
              <NomeDaClaquete nome={ultimo} />
            </b>
          </span>
        </button>
      ) : (
        <span className="convite-da-folha-saida espera">
          <Icone nome="duplicar" tam={14} traco={2} /> a partir do último: escolha a atração e o complemento no título
        </span>
      )}
    </span>
  );
}
