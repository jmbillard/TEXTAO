/* Protótipo das Pendências, a tela única de revisão. Rascunho com dados fictícios. Pergunta: "como corrigir todos os
   problemas dos dados num lugar só, com o contexto para decidir?". Uma opção só, que saiu de três testes de uso das
   direções anteriores (a Fila, a Grade e o Foco): a fila como esqueleto, a grade onde é preciso comparar, e do foco o
   andamento, o motivo do palpite à vista e o fim de lista que leva à próxima.
   As "alternativas" da moldura aqui trocam a pessoa: a administradora vê tudo; a coordenadora de SP, só o que resolve.
   Tudo fora de `novas/` é peça do app. Montar: npm run prototipo -- revisao */
import { createRoot } from 'react-dom/client';
import { useMoldura } from '../base/moldura';
import { BuscaDaTela, LupaDoTopo, ProvedorDaBuscaDaTela, useBuscaDaTela } from '../../src/ui/BuscaDaTela';
import { MarcaDoTopo } from '../../src/ui/pecas';
import { Pendencias } from './novas/Revisao';

function Tela() {
  const { alt, cena } = useMoldura();
  const [busca, setBusca] = useBuscaDaTela();
  const pessoa = alt === 'B' ? 'B' : 'A';
  return (
    <div className="pagina">
      <header className="barra-topo">
        <MarcaDoTopo />
        <span className="espaco" />
        <LupaDoTopo />
      </header>
      <BuscaDaTela valor={busca} mudar={setBusca} ativa dica="Buscar nas pendências" rotulo="Buscar nas pendências" />
      <main data-corpo>
        <Pendencias key={`${pessoa}${cena}`} pessoa={pessoa} busca={busca} cena={cena} />
      </main>
    </div>
  );
}

createRoot(document.getElementById('raiz')!).render(
  <ProvedorDaBuscaDaTela>
    <Tela />
  </ProvedorDaBuscaDaTela>,
);
