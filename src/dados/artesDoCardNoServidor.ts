import { adaptadorEmMemoria, registroDasArtes, type AdaptadorDasArtes } from './artesDoCard';
import { apontarArteEmDuvida, armazenamento, incluirAlteracao, lerArtesDaAberta, mudarArteDaProducao, mudarDesignerDaArte, mudarFogoDaProducao, mudarIaDaProducao, renomearArteDaProducao } from './armazenamento';

/* As Artes do card (#479) com o servidor: o adaptador HTTP (as funções do armazenamento) e a escolha do adaptador. Com
   o servidor, o HTTP; sem ele (o modo navegador), o em memória. A tela não pergunta "é servidor?" para as artes. */

/** O adaptador HTTP das Artes do card: cada pedido vai à rota do card aberto (#160). */
export const adaptadorHttp = (producao: string): AdaptadorDasArtes => ({
  reler: () => lerArtesDaAberta(producao),
  pedir(p) {
    switch (p.tipo) {
      case 'arte':
        return mudarArteDaProducao(producao, p.arte, p.acao);
      case 'alteracao':
        return incluirAlteracao(producao, p.texto);
      case 'renomear':
        return renomearArteDaProducao(producao, p.antes, p.depois, p.desfazendo);
      case 'apontar':
        return apontarArteEmDuvida(producao, p.duvida, p.arte, p.desfazendo);
      case 'fogo':
        return mudarFogoDaProducao(producao, p.arte, p.nivel);
      case 'ia':
        return mudarIaDaProducao(producao, p.arte, p.nivel);
      case 'designer':
        return mudarDesignerDaArte(producao, p.arte, p.designer, p.entra);
    }
  },
});

/** As Artes do card de cada card, uma instância por card (pelo id), dividida entre as telas do navegador. */
export const artesDosCards = registroDasArtes((producao) => (armazenamento.tipo === 'servidor' ? adaptadorHttp(producao) : adaptadorEmMemoria({}, { guardaALeitura: true })));
