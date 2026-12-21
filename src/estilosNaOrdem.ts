/* A ordem da cascata (#477). As telas carregam sob demanda, mas o CSS segue num arquivo só, baixado no início, e
   nesta ordem: a mesma de quando o app era um pacote só. Sem ela, o CSS de cada tela ia num arquivo próprio e a ordem
   mudava com a divisão (a regra de um arquivo passava a valer sobre a de outro, com a mesma força), e a tela mudava
   de cara. O `vite.config.ts` junta todo o CSS num pedaço só ("estilos"), na ordem em que é importado; este arquivo,
   importado pelo main.tsx logo depois do estilos.css e do estilosVisuais.css, fixa essa ordem.

   CSS novo de uma peça entra aqui, no ponto em que deve valer (o teste `tests/ordem-do-css.test.ts` confere que todo
   .css importado em src/ui está nesta lista). O do visor de .docx fica fora: desce com ele. */
// a claquete (#619, saiu do estilos.css): a primeira, logo depois do estilos.css e do estilosVisuais.css
import './ui/claquete.css';
import './ui/linkQuebrado.css';
import './ui/enfeites.css';
import './ui/configuracao.css';
import './ui/paginaDasPreferencias.css';
import './ui/padeiros.css';
import './ui/sequenciaDeFilmes.css';
import './ui/resumoDoEnvio.css';
import './ui/fichaDoFilmeNaPrevia.css';
import './ui/prazoDaProducao.css';
import './ui/cardAberto.css';
import './ui/areas.css';
import './ui/menuDoPerfil.css';
import './ui/comentarios.css';
import './ui/conversaDoCard.css';
import './ui/imagemEmTelaCheia.css';
import './ui/mensagemDeVoz.css';
import './ui/producoes.css';
import './ui/quadroDasProducoes.css';
import './ui/criacaoDosCards.css';
import './ui/seloDaPraca.css';
import './ui/dock.css';
import './ui/balaoAoPassar.css';
import './ui/dica.css';
import './ui/cardUniversal.css';
import './ui/listaDeAchados.css';
import './ui/campoDeCaminho.css';
import './ui/caminhosDaArte.css';
import './ui/enviar.css';
import './ui/textoDoCard.css';
import './ui/codigoDasVersoes.css';
import './ui/apelido.css';
import './ui/etiquetaDaCampanha.css';
import './ui/linhaDoTempo.css';
import './ui/caixaQueSobe.css';
import './ui/grifoDaPrioridade.css';
import './ui/etiquetas.css';
import './ui/versoesDaClaquete.css';
import './ui/balaoDeInfo.css';
import './ui/gradeDoBanco.css';
import './ui/agendaDeFilmes.css';
import './ui/bancoDeAtracoes.css';
import './ui/cartaoDoTeamsDaConfiguracao.css';
import './ui/turnosDaConfiguracao.css';
import './ui/semanaDaEscala.css';
import './ui/posteresDaPrevia.css';
import './ui/viradaDaConfiguracao.css';
import './ui/andamento.css';
import './ui/correcoes.css';
import './ui/montarPauta.css';
import './ui/sanfona.css';
import './ui/pauta.css';
import './ui/campoDaIlha.css';
import './ui/conferirPauta.css';
import './ui/ausenciasDaPauta.css';
import './ui/colarDaPlanilha.css';
import './ui/ladoALado.css';
import './ui/diaVazio.css';
import './ui/escolhaDaProducao.css';
import './ui/pedidoAvulso.css';
import './ui/ganttDaCampanha.css';
import './ui/campanhas.css';
import './ui/pessoasDaDemo.css';
import './ui/roteiroDaDemonstracao.css';
import './ui/telaDeEspera.css';
import './ui/hoje.css';
import './ui/agendaNaSanfona.css';
import './ui/cardResumido.css';
import './ui/cadeadoDoTexto.css';
import './ui/lateralDoRoteiro.css';
import './ui/folhasA4.css';
import './ui/minimapa.css';
import './ui/aprovacao.css';
import './ui/escrita.css';
import './ui/pontosDaFolha.css';
import './ui/reguaDoTempo.css';
import './ui/linhaDosPalpites.css';
import './ui/resumoDoMandar.css';
import './ui/materialDoRoteiro.css';
import './ui/etapaDaClaquete.css';
import './ui/decupagemNaLateral.css';
import './ui/vitrine/vitrine.css';
import './ui/semRolagemLateral.css';
import './ui/janelaDoDialogo.css';
import './ui/confirmarApagar.css';
import './ui/entreCards.css';
import './ui/comparacaoDosCards.css';
import './ui/cartaoDaManutencao.css';
import './ui/dialogoRecriar.css';
import './ui/marcar.css';
import './ui/pendencias.css';
import './ui/marcaDoPalpite.css';
import './ui/falta.css';
import './ui/atracaoComFalta.css';
// a Dock e as peças por cima da folha de escrita: por último, porque arrumam a folha e a lateral que já existem
import './ui/folha/dockDoEditor.css';
