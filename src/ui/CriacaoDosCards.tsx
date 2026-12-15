import { useEffect, useRef } from 'react';
import { imagemDaPagina } from '../dados/armazenamento';
import { CARD_NAO_CRIADO, type CardNaCriacao, type CriacaoDosCards as Criacao } from '../filmes/criacaoDosCards';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { CardDaTela } from './Producoes';
import { Vagas } from './vagas';
import './criacaoDosCards.css';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** O fecho do Criar cards: quantos foram criados e quantos deram erro. */
export const fechoDaCriacao = ({ criados, comErro }: Pick<Criacao, 'criados' | 'comErro'>) =>
  [criados || !comErro ? plural(criados, 'card criado', 'cards criados') : '', comErro ? `${comErro} com erro` : ''].filter(Boolean).join(' · ');

/** O card que ainda vai nascer, no desenho do card do quadro (o `CardDaTela` leve, só para ver). */
const comoCard = (previaId: string, c: CardNaCriacao): CardDaProducao => ({
  id: `criacao-${c.chave}`,
  claquete: c.titulo,
  atracao: c.linha,
  praca: '',
  etapa: 'entrada',
  marcador: '',
  designers: [],
  artes: { aProduzir: null, entregues: 0 },
  alta: false,
  prazo: null,
  semCard: false,
  entregaEm: null,
  ...(c.capa ? { poster: imagemDaPagina(previaId, c.capa.numero, c.capa.poster + 1) } : {}),
});

function CardQueNasce({ previaId, c }: { previaId: string; c: CardNaCriacao }) {
  const nota =
    c.estado === 'erro' ? (
      <span className="cdc-erro" title={c.erro}>
        {CARD_NAO_CRIADO}
      </span>
    ) : c.semCard ? (
      <span className="cdc-nota">nada a produzir: não precisou de card</span>
    ) : null;
  const card = <CardDaTela c={comoCard(previaId, c)} hoje="" acoes={null} abrir={() => {}} como="div" forma={{ forma: 'leve', soLeitura: true }} extra={nota} />;
  return (
    <div className="cdc-card" data-estado={c.estado}>
      {c.link ? (
        <a className="cdc-abrir" href={c.link} target="_blank" rel="noreferrer" title="Abrir o card">
          {card}
        </a>
      ) : (
        card
      )}
    </div>
  );
}

/**
 * A criação dos cards da prévia: depois do "Criar N cards", a tela limpa, só com os cards que vão nascer (o esmaecido
 * espera; o criado chega inteiro; o que deu erro diz no próprio card que não nasceu, com o motivo no title) e a conta "Criando cards · 12 de 36" no
 * topo. No fim, o fecho (quantos criados e com erro) e a volta para a prévia. No celular, uma coluna.
 */
export function CriacaoDosCards({ previaId, nome, criacao, voltar }: { previaId: string; nome: string; criacao: Criacao; voltar: () => void }) {
  const { cards, feitos, total, terminou } = criacao;
  const tela = useRef<HTMLElement>(null);
  // no fim, o foco vai ao "Voltar para a prévia" (o foco solto no corpo da página recomeçaria do topo)
  useEffect(() => {
    if (!terminou) return;
    const q = requestAnimationFrame(() => {
      const foco = document.activeElement;
      if (!foco || foco === document.body) tela.current?.querySelector<HTMLElement>('.cdc-voltar')?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(q);
  }, [terminou]);
  return (
    <main className="criacao-dos-cards" aria-busy={!terminou} ref={tela}>
      <header className="cdc-topo">
        <h1>{nome}</h1>
        <p className="cdc-conta" role="status" aria-live="polite">
          {terminou ? fechoDaCriacao(criacao) : `Criando cards · ${feitos} de ${total}`}
        </p>
        <Vagas eixo="x" itens={terminou ? ['voltar'] : []} chave={(k) => k}>
          {() => (
            <button type="button" className="botao primario cdc-voltar" onClick={voltar}>
              Voltar para a prévia
            </button>
          )}
        </Vagas>
      </header>
      <ul className="cdc-cards" aria-label="Os cards">
        {cards.map((c) => (
          <li key={c.chave}>
            <CardQueNasce previaId={previaId} c={c} />
          </li>
        ))}
      </ul>
    </main>
  );
}
