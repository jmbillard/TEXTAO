/* Os trechos da Decupagem gravados pela edição que abre o roteiro pela Pauta (#621). Esse caminho não tem sala: cada
   mudança vai ao servidor, que a passa pelos trechos guardados de agora (os da sala, se alguém está nela). Um pedido por
   vez: as mudanças que chegam enquanto um vai e volta (a nota digitada) seguem juntas no próximo, na ordem. A tela mostra
   os guardados que o servidor devolveu com as mudanças que ainda não voltaram por cima; o pedido que falha sai da conta. */
import type { TrechoDaDecupagem } from '../modelo/tipos';
import { mudarOsTrechos, type MudancaNosTrechos } from '../modelo/trechosDaDecupagem';

interface Opcoes {
  /** os trechos guardados quando a folha abriu */
  guardados: readonly TrechoDaDecupagem[];
  /** grava as mudanças, na ordem; devolve os trechos guardados depois delas */
  gravar: (mudancas: readonly MudancaNosTrechos[]) => Promise<TrechoDaDecupagem[]>;
  /** os trechos que a tela mostra agora */
  mostrar: (trechos: TrechoDaDecupagem[]) => void;
  aoFalhar: (e: Error) => void;
}

export function gravacaoDosTrechos({ guardados, gravar, mostrar, aoFalhar }: Opcoes): (m: MudancaNosTrechos) => void {
  let confirmados: readonly TrechoDaDecupagem[] = guardados;
  let indo: MudancaNosTrechos[] = [];
  let esperando: MudancaNosTrechos[] = [];
  const naTela = () => [...indo, ...esperando].reduce<TrechoDaDecupagem[]>(mudarOsTrechos, [...confirmados]);
  const mandar = () => {
    if (indo.length || !esperando.length) return;
    indo = esperando;
    esperando = [];
    gravar(indo)
      .then(
        (ts) => void (confirmados = ts),
        (e: Error) => aoFalhar(e),
      )
      .finally(() => {
        indo = [];
        mostrar(naTela());
        mandar();
      });
  };
  return (m) => {
    esperando.push(m);
    mostrar(naTela());
    mandar();
  };
}
