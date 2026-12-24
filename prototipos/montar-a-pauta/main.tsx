/* Protótipo do Montar a pauta. Pergunta: "como a tela fica sem as abas de pasta, com o seletor de dias do resto do app
   em cima do que ele muda e na mesma família da Pauta nova?". A alternativa "Hoje" é o `MontarPauta` de src/ui; a
   "Proposta", a peça nova. As duas falam com o mesmo servidor de mentira: trocar de uma para a outra mantém o dia e o
   que foi mexido. Montar: npm run prototipo -- montar-a-pauta */
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useMoldura } from '../base/moldura';
import { EU, HOJE, ligarOServidor, mudarOModo, outraNoDia } from '../base/servidorDoMontar';
import { LupaDoTopo, ProvedorDaBuscaDaTela } from '../../src/ui/BuscaDaTela';
import { MontarPauta } from '../../src/ui/MontarPauta';
import { MarcaDoTopo } from '../../src/ui/pecas';
import { CaminhosDoTopo } from '../../src/ui/SeletorDeArea';
import { DADOS } from './dados';
import { MontarNovo } from './novas/MontarNovo';

const DIA_DA_TELA: Record<string, string> = { rascunho: '2026-12-25', vazio: '2026-12-26', publicado: HOJE, alterado: '2026-12-28', passado: '2026-12-22', muitos: '2026-12-31', comprida: '2026-12-29', duas: '2026-12-30', lendo: '2026-12-27', falha: '2026-12-27' };
const nada = () => {};

function Prototipo() {
  const { tela, alt } = useMoldura();
  const [dia, setDia] = useState(DIA_DA_TELA[tela] ?? DIA_DA_TELA.rascunho);
  const [cena, setCena] = useState(tela);
  if (cena !== tela) {
    setCena(tela);
    setDia(DIA_DA_TELA[tela] ?? DIA_DA_TELA.rascunho);
  }
  mudarOModo(tela === 'lendo' || tela === 'falha' ? tela : 'normal');
  useEffect(() => (tela === 'duas' ? outraNoDia(DIA_DA_TELA.duas, DADOS.outraPessoa, { posicao: '2026-12-30-p-1', campo: 'horario' }) : undefined), [tela]);
  const topo = (
    <header className="barra-topo">
      <MarcaDoTopo />
      <CaminhosDoTopo atual="pauta" dentro agenda={nada} producoes={nada} campanhas={nada} roteiros={nada} pauta={nada} />
      <span className="espaco" />
      <LupaDoTopo />
    </header>
  );
  const Tela = alt === 'A' ? MontarPauta : MontarNovo;
  return <Tela key={`${alt}-${tela}`} dia={dia} irPara={setDia} voltar={nada} pessoa={EU} topo={topo} />;
}

void ligarOServidor(DADOS).then(() =>
  createRoot(document.getElementById('raiz')!).render(
    <ProvedorDaBuscaDaTela>
      <Prototipo />
    </ProvedorDaBuscaDaTela>,
  ),
);
