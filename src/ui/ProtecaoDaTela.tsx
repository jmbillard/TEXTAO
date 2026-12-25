import { Component, type ErrorInfo, type ReactNode } from 'react';
import { CartaoDeAviso } from './pecas';
import { renovarAsQueFalharam } from './telasSobDemanda';

/* A proteção de erro por tela (#266): um dado inesperado (no levantamento, o editor que chegou como {id, title}) derruba
   só a tela em que estava, e não o app inteiro em branco. A barra do topo fica (a pessoa segue para outra tela), com o
   cartão de aviso e o "Tentar de novo". Mudar de tela (`chave`) tenta de novo sozinho, sem remontar a tela que segue
   aberta (a Fila atrás do Comparar). */

interface Props {
  /** a tela em que a pessoa está: quando muda, a proteção tenta de novo */
  chave: string;
  /** a barra do topo da tela, que fica no lugar quando ela cai */
  topo: ReactNode;
  children: ReactNode;
}

export class ProtecaoDaTela extends Component<Props, { erro: Error | null }> {
  state = { erro: null as Error | null };

  static getDerivedStateFromError(erro: Error) {
    return { erro };
  }

  componentDidCatch(erro: Error, info: ErrorInfo) {
    console.error(`[tela ${this.props.chave}] não abriu:`, erro, info.componentStack);
    renovarAsQueFalharam();
  }

  componentDidUpdate(antes: Props) {
    if (this.state.erro && antes.chave !== this.props.chave) this.setState({ erro: null });
  }

  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <div className="pagina">
        {this.props.topo}
        <main className="protecao-da-tela" role="alert">
          <CartaoDeAviso rotulo="Esta tela não abriu">
            <p>Um dado chegou diferente do esperado. As outras telas seguem funcionando; tente de novo daqui a pouco ou avise a coordenação.</p>
            <button type="button" className="botao" onClick={() => this.setState({ erro: null })}>
              Tentar de novo
            </button>
          </CartaoDeAviso>
        </main>
      </div>
    );
  }
}
