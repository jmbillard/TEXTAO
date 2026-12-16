/* Protótipo da tela única de revisão. Rascunho com dados fictícios. Pergunta: "como filtrar e corrigir todos os
   problemas num lugar só, com o contexto para decidir?". Três direções, que discordam na estrutura:
   A, a Fila (o trilho dos tipos, a lista que se resolve na linha e o contexto ao lado);
   B, a Grade (uma aba por cadastro, uma coluna por propriedade e o lote);
   C, o Foco (um problema por vez, com o contexto, e o Enter que passa ao próximo).
   Tudo fora de `novas/` é peça do app. Montar: npm run prototipo -- revisao */
import { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { useMoldura } from '../base/moldura';
import { BuscaDaTela, LupaDoTopo, ProvedorDaBuscaDaTela, useBuscaDaTela } from '../../src/ui/BuscaDaTela';
import { CaixinhaDoDesfazer } from '../../src/ui/desfazer';
import { MarcaDoTopo } from '../../src/ui/pecas';
import { ITENS } from './dados';
import { useRevisao } from './estado';
import { FilaDeRevisao, FocoDeRevisao, GradeDeRevisao } from './novas/Revisao';

function Tela() {
  const { alt, cena } = useMoldura();
  const r = useRevisao();
  const [busca, setBusca] = useBuscaDaTela();
  // a cena "corrigir" começa com uma key já aceita, para a caixinha do desfazer estar à vista
  const preparada = useRef(false);
  useEffect(() => {
    if (cena !== 'corrigir' || preparada.current) return;
    preparada.current = true;
    const item = ITENS[0];
    r.preencher([{ item, campo: 'keys', valor: item.palpites.keys!.valor }], `${item.titulo}: keys ${item.palpites.keys!.valor}`);
  }, [cena, r]);
  const passo = r.passos.find((p) => p.n === r.naCaixinha);
  const Direcao = alt === 'B' ? GradeDeRevisao : alt === 'C' ? FocoDeRevisao : FilaDeRevisao;
  return (
    <div className="pagina">
      <header className="barra-topo">
        <MarcaDoTopo />
        <span className="espaco" />
        <LupaDoTopo />
      </header>
      <BuscaDaTela valor={busca} mudar={setBusca} ativa dica="Buscar na revisão" rotulo="Buscar na revisão" />
      <main className="comparar-corpo" data-corpo>
        <Direcao key={`${alt}${cena}`} r={r} busca={busca} cena={cena} />
      </main>
      <CaixinhaDoDesfazer caixinha={passo ? { id: passo.n, texto: passo.texto, desfazer: () => r.desfazer(passo.n), fechar: r.fecharCaixinha, prazo: passo.prazo } : null} />
    </div>
  );
}

createRoot(document.getElementById('raiz')!).render(
  <ProvedorDaBuscaDaTela>
    <Tela />
  </ProvedorDaBuscaDaTela>,
);
