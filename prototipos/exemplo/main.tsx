/* O protótipo de exemplo (#446): o modelo de todo protótipo de UI. Pergunta: "um resumo da semana em cima das
   Produções ajuda?". Tudo o que aparece é peça real do app (`src/ui`), com os dados fictícios da Vitrine; o resumo, que
   o app ainda não tem, é a peça nova (`novas/ResumoDaSemana.tsx`) e aparece marcado. Montar:
   npm run prototipo -- exemplo */
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ir, useMoldura } from '../base/moldura';
import { AbaDaLista, BotaoDeVoltar, CartaoDeAviso, MarcaDoTopo, Vazio } from '../../src/ui/pecas';
import { Icone } from '../../src/ui/icones';
import { CardDaTela } from '../../src/ui/Producoes';
import { ANA, CLARA, HOJE, card } from '../../src/ui/vitrine/dadosFicticios';
import { ResumoDaSemana } from './novas/ResumoDaSemana';

const CARDS = [
  card({ id: 'c1', designers: [ANA.nome] }),
  card({ id: 'c2', etapa: 'entrada', designers: [], claquete: 'Festa na Praça 06/12 RJ', atracao: 'Festa na Praça', praca: 'RJ', artes: { aProduzir: 2, entregues: 0 } }),
  card({ id: 'c3', etapa: 'entregue', designers: [ANA.nome, CLARA.nome], claquete: 'Cozinha de Exemplo 03/12 SP', atracao: 'Cozinha de Exemplo', entregaEm: '2026-12-03T18:00:00-03:00', artes: { aProduzir: 3, entregues: 3 } }),
];
const CONTAS = [
  { estado: 'entrada', nome: 'na entrada', n: 1 },
  { estado: 'produzindo', nome: 'produzindo', n: 1 },
  { estado: 'entregue', nome: 'entregues', n: 1 },
];

function Topo() {
  return (
    <header className="barra-topo">
      <MarcaDoTopo hoje={() => ir('producoes')} />
      <span className="espaco" />
    </header>
  );
}

function AsProducoes({ comResumo }: { comResumo: boolean }) {
  // a aba é estado local: não troca de tela
  const [aba, setAba] = useState<'meus' | 'todos'>('todos');
  const lista = aba === 'meus' ? CARDS.filter((c) => c.designers.includes(ANA.nome)) : CARDS;
  return (
    <>
      <div className="prod-cabeca">
        <h1>Produções</h1>
        <div className="abas-cad" role="tablist" aria-label="Meus e todos">
          <AbaDaLista nome="Meus" icone={<Icone nome="pessoa" tam={16} />} aba={{ ativa: aba === 'meus', total: 2, abrir: () => setAba('meus') }} />
          <AbaDaLista nome="Todos" icone={<Icone nome="pessoas" tam={16} />} aba={{ ativa: aba === 'todos', total: CARDS.length, abrir: () => setAba('todos') }} />
        </div>
      </div>
      {comResumo && <ResumoDaSemana contas={CONTAS} />}
      <ul className="prod-cards">
        {lista.map((c) => (
          <CardDaTela key={c.id} c={c} hoje={HOJE} acoes={null} abrir={() => ir(`card/${c.id}`)} forma={{ forma: 'leve', sigla: true }} />
        ))}
      </ul>
    </>
  );
}

function CardAbertoDeMentira({ id }: { id: string }) {
  const c = CARDS.find((x) => x.id === id) ?? CARDS[0];
  return (
    <>
      <BotaoDeVoltar rotulo="Produções" voltar={() => ir('producoes')} />
      <div className="prod-cabeca">
        <h1>{c.claquete}</h1>
      </div>
      <CartaoDeAviso rotulo="Recado">A arte de domingo muda de horário.</CartaoDeAviso>
      <Vazio>Nenhuma conversa neste card ainda.</Vazio>
    </>
  );
}

function Prototipo() {
  const { tela, alt } = useMoldura();
  const [rota, id] = tela.split('/');
  return (
    <div className="pagina producoes">
      <Topo />
      <main className="prod-pagina" data-corpo>
        {rota === 'card' ? <CardAbertoDeMentira id={id ?? 'c1'} /> : <AsProducoes comResumo={alt !== 'B'} />}
      </main>
    </div>
  );
}

createRoot(document.getElementById('raiz')!).render(<Prototipo />);
