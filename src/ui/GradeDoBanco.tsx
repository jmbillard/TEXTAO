import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { CabecaQueRecolhe, Dobra } from './ArtesQueRecolhem';
import { Icone, type NomeIcone } from './icones';
import './gradeDoBanco.css';

/* O banco em grade (#420, #510): o cadastro inteiro numa grade compacta, um grupo por seção que recolhe (a
   CabecaQueRecolhe e a Dobra), cada item com a capa (a imagem, ou a capa reserva com o ícone e o nome), o nome em até
   duas linhas e a linha do dado secundário. A mesma peça no banco de filmes (as pastas do caminho gravado, os pôsteres)
   e no banco de atrações da Fila (as categorias, a capa reserva com o ícone da atração). */

/** Um grupo do banco: a chave, o nome na cabeça e os itens. */
export interface GrupoDoBanco<T> {
  chave: string;
  nome: string;
  itens: readonly T[];
}

/** As seções do banco, cada uma com a cabeça que recolhe (o mouse na cabeça toda, o teclado na seta) e a grade
    compacta. `dado` é o atributo do grupo no DOM (`data-pasta`, `data-categoria`); `contar` diz o número na cabeça
    ("3 filmes"). Os grupos recolhidos ficam enquanto a tela está montada. */
export function GradeDoBanco<T>({ grupos, idDoGrupo, chave, item, contar, dado = 'grupo', classe = '' }: { grupos: readonly GrupoDoBanco<T>[]; idDoGrupo: (chave: string) => string; chave: (x: T) => string; item: (x: T) => ReactNode; contar: (n: number) => string; dado?: string; classe?: string }) {
  const [recolhidos, setRecolhidos] = useState<ReadonlySet<string>>(() => new Set());
  const alternar = (k: string) =>
    setRecolhidos((r) => {
      const n = new Set(r);
      if (!n.delete(k)) n.add(k);
      return n;
    });
  return (
    <div className={`banco-em-grade ${classe}`}>
      {grupos.map((g) => {
        const id = idDoGrupo(g.chave);
        const recolhido = recolhidos.has(g.chave);
        return (
          <section key={g.chave} className="banco-pasta" {...{ [`data-${dado}`]: id }} aria-labelledby={`banco-pasta-${id}`}>
            <CabecaQueRecolhe id={`banco-pasta-${id}`} corpo={`banco-pasta-corpo-${id}`} titulo={g.nome} n={g.itens.length} rotuloDaConta={contar(g.itens.length)} recolhido={recolhido} alternar={() => alternar(g.chave)} />
            <Dobra dobrada={recolhido} id={`banco-pasta-corpo-${id}`}>
              <ul className="banco-grade">
                {g.itens.map((x) => (
                  <li key={chave(x)}>{item(x)}</li>
                ))}
              </ul>
            </Dobra>
          </section>
        );
      })}
    </div>
  );
}

/** Um item do banco: a capa é o botão que abre a ficha (o card aberto cresce dela); o clique no resto também abre.
    Embaixo, o nome (até duas linhas, inteiro no `title`) e a linha, sempre ocupando o lugar dela: todos da mesma
    altura. `classe` e `dados` levam o estado de quem usa (o "hoje" e o "passou" do pôster na agenda de filmes). */
export function ItemDoBanco({ capa, nome, linha, rotulo, abrir, classe = '', classeDaLinha = '', dados }: { capa: ReactNode; nome: string; linha?: string; rotulo: string; abrir: (origem: HTMLElement) => void; classe?: string; classeDaLinha?: string; dados?: Record<string, string | undefined> }) {
  const botao = useRef<HTMLButtonElement>(null);
  return (
    <div className={`poster-filme${classe ? ` ${classe}` : ''}`} {...dados} onClick={(e: MouseEvent) => !(e.target as HTMLElement).closest('button') && botao.current?.click()}>
      <button ref={botao} type="button" className="poster-filme-capa" aria-label={rotulo} title={rotulo} onClick={(e) => abrir(e.currentTarget)}>
        {capa}
      </button>
      <span className="poster-filme-titulo" title={nome}>
        {nome}
      </span>
      <span className={`poster-filme-linha${classeDaLinha ? ` ${classeDaLinha}` : ''}`}>{linha || ' '}</span>
    </div>
  );
}

/** A capa reserva: o ícone, o nome e o dado pequeno sobre o papel tingido, com a cara de capa (o filme sem pôster, a
    atração, que não tem imagem). Nunca a imagem quebrada. */
export function CapaReserva({ icone, nome, sub, grande = false }: { icone: NomeIcone; nome: string; sub?: string; grande?: boolean }) {
  return (
    <span className={`capa-sem-poster ${grande ? 'grande' : ''}`} aria-hidden="true">
      <Icone nome={icone} tam={grande ? 22 : 16} traco={1.6} />
      <span className="capa-sem-poster-titulo">{nome}</span>
      {sub && <span className="capa-sem-poster-ano">{sub}</span>}
    </span>
  );
}

