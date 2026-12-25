import { memo, useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { gruposRecolhidosDoBanco, lembrarGruposRecolhidosDoBanco } from '../dados/armazenamento';
import type { BancoEmGrade } from '../modelo/gradeDoBanco';
import { CabecaQueRecolhe, Dobra } from './ArtesQueRecolhem';
import { Icone, type NomeIcone } from './icones';
import './gradeDoBanco.css';

/* O banco em grade (#420, #510): o cadastro inteiro numa grade compacta, um grupo por seção que recolhe (a
   CabecaQueRecolhe e a Dobra), cada item com a capa (a imagem, ou a capa reserva com o ícone), o nome em até
   duas linhas e a linha do dado secundário. A mesma peça no banco de filmes (as pastas do caminho gravado, os pôsteres)
   e no banco de atrações da Fila (as categorias, a imagem quadrada da atração ou a capa reserva com o ícone dela).
   #514: os grupos recolhidos ficam lembrados, por pessoa (`lembrar`), e a proporção das capas é uma opção
   (`proporcao`): a de pôster (2:3) para os filmes, a quadrada para as atrações. A imagem é cortada só na tela (o cover
   centralizado); a original fica guardada. */

/** A proporção das capas: a de pôster (2:3, os filmes) ou a quadrada (as atrações). */
export type ProporcaoDaCapa = 'poster' | 'quadrada';

/** Um grupo do banco: a chave, o nome na cabeça e os itens. */
export interface GrupoDoBanco<T> {
  chave: string;
  nome: string;
  itens: readonly T[];
}

/** As seções do banco, cada uma com a cabeça que recolhe (o mouse na cabeça toda, o teclado na seta) e a grade
    compacta. `dado` é o atributo do grupo no DOM (`data-pasta`, `data-categoria`); `contar` diz o número na cabeça
    ("3 filmes"). Com `lembrar` (#514), os grupos recolhidos (pelo id do grupo) ficam guardados por pessoa e voltam ao
    reabrir a tela; sem ele, só enquanto a tela está montada. `proporcao` é a das capas da grade. */
export function GradeDoBanco<T>({ grupos, idDoGrupo, chave, nomeDoItem, item, contar, dado = 'grupo', classe = '', lembrar, proporcao = 'poster' }: { grupos: readonly GrupoDoBanco<T>[]; idDoGrupo: (chave: string) => string; chave: (x: T) => string; nomeDoItem: (x: T) => string; item: (x: T) => ReactNode; contar: (n: number) => string; dado?: string; classe?: string; lembrar?: BancoEmGrade; proporcao?: ProporcaoDaCapa }) {
  const [recolhidos, setRecolhidos] = useState<ReadonlySet<string>>(() => new Set(lembrar ? gruposRecolhidosDoBanco(lembrar) : []));
  // a pessoa mexeu: guarda a lista inteira (os grupos que sumiram do banco continuam lembrados, para quando voltarem)
  const mexeu = useRef(false);
  useEffect(() => {
    if (lembrar && mexeu.current) void lembrarGruposRecolhidosDoBanco(lembrar, [...recolhidos]);
  }, [lembrar, recolhidos]);
  const alternar = useCallback((id: string) => {
    mexeu.current = true;
    setRecolhidos((r) => {
      const n = new Set(r);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  }, []);
  return (
    <div className={`banco-em-grade ${classe}`} data-proporcao={proporcao}>
      {grupos.map((g) => {
        const id = idDoGrupo(g.chave);
        return <GrupoDaGrade key={g.chave} id={id} dado={dado} nome={g.nome} itens={g.itens} chave={chave} nomeDoItem={nomeDoItem} item={item} contar={contar} recolhido={recolhidos.has(id)} alternar={alternar} />;
      })}
    </div>
  );
}

/** Um grupo da grade: recolher um não redesenha os itens dos outros. */
const GrupoDaGrade = memo(function GrupoDaGrade<T>({ id, dado, nome, itens, chave, nomeDoItem, item, contar, recolhido, alternar }: { id: string; dado: string; nome: string; itens: readonly T[]; chave: (x: T) => string; nomeDoItem: (x: T) => string; item: (x: T) => ReactNode; contar: (n: number) => string; recolhido: boolean; alternar: (id: string) => void }) {
  return (
    <section className="banco-pasta" data-bloco={id} {...{ [`data-${dado}`]: id }} aria-labelledby={`banco-pasta-${id}`}>
      <CabecaQueRecolhe id={`banco-pasta-${id}`} corpo={`banco-pasta-corpo-${id}`} titulo={nome} n={itens.length} rotuloDaConta={contar(itens.length)} recolhido={recolhido} alternar={() => alternar(id)} />
      <Dobra soAberta dobrada={recolhido} id={`banco-pasta-corpo-${id}`}>
        <ul className="banco-grade">
          {itens.map((x) => (
            // o nome no próprio item: o leitor de tela o lê mesmo longe da tela, onde a capa ainda não foi desenhada
            <li key={chave(x)} aria-label={nomeDoItem(x)}>
              {item(x)}
            </li>
          ))}
        </ul>
      </Dobra>
    </section>
  );
}) as <T>(p: { id: string; dado: string; nome: string; itens: readonly T[]; chave: (x: T) => string; nomeDoItem: (x: T) => string; item: (x: T) => ReactNode; contar: (n: number) => string; recolhido: boolean; alternar: (id: string) => void }) => ReactNode;

/** Um item do banco: a capa é o botão que abre a ficha (o card aberto cresce dela); o clique no resto também abre.
    Embaixo, o nome (até duas linhas, inteiro no `title`) e a linha, sempre ocupando o lugar dela: todos da mesma
    altura. `classe` e `dados` levam o estado de quem usa (o "hoje" e o "passou" do pôster na agenda de filmes); `marca`
    vai na frente da linha (a bolinha do estado do card, na agenda de filmes). */
export function ItemDoBanco({ capa, nome, linha, marca, rotulo, abrir, classe = '', classeDaLinha = '', dados }: { capa: ReactNode; nome: string; linha?: string; marca?: ReactNode; rotulo: string; abrir: (origem: HTMLElement) => void; classe?: string; classeDaLinha?: string; dados?: Record<string, string | undefined> }) {
  const botao = useRef<HTMLButtonElement>(null);
  return (
    <div className={`poster-filme${classe ? ` ${classe}` : ''}`} {...dados} onClick={(e: MouseEvent) => !(e.target as HTMLElement).closest('button') && botao.current?.click()}>
      <button ref={botao} type="button" className="poster-filme-capa" aria-label={rotulo} title={rotulo} onClick={(e) => abrir(e.currentTarget)}>
        {capa}
      </button>
      <span className="poster-filme-titulo" title={nome}>
        {nome}
      </span>
      <span className={`poster-filme-linha${classeDaLinha ? ` ${classeDaLinha}` : ''}`}>
        {marca}
        {linha || ' '}
      </span>
    </div>
  );
}

/** A capa de um item do banco (#514): a imagem (o cover centralizado: a original fica guardada, o corte é só na tela),
    ou, sem ela ou com ela quebrada, a `CapaReserva`. Dentro do `ItemDoBanco`, preenche a capa da grade; com
    `proporcao`, é uma caixa sozinha nessa proporção (a ficha da atração). */
export function CapaDoBanco({ imagem, icone, grande = false, proporcao }: { imagem?: string | null; icone: NomeIcone; grande?: boolean; proporcao?: ProporcaoDaCapa }) {
  // o endereço que carregou e o que quebrou: a imagem trocada (outro endereço) começa do zero, sem efeito que corra
  // depois do onLoad da que já estava no cache
  const [carregada, setCarregada] = useState<string | null>(null);
  const [quebrada, setQuebrada] = useState<string | null>(null);
  const capa = !imagem || quebrada === imagem ? <CapaReserva icone={icone} grande={grande} /> : <img key={imagem} className={carregada === imagem ? 'carregou' : ''} src={imagem} alt="" loading="lazy" decoding="async" onLoad={() => setCarregada(imagem)} onError={() => setQuebrada(imagem)} />;
  if (!proporcao) return capa;
  return (
    <span className="capa-do-banco" data-proporcao={proporcao}>
      {capa}
    </span>
  );
}

/** A capa reserva: só o ícone, no meio do papel tingido (o filme sem pôster, a atração sem imagem). Nunca a imagem
    quebrada. O nome fica fora dela, na legenda ou no título de quem a usa (#635). Preenche a caixa onde está: a
    proporção é a dela (a da grade, na `GradeDoBanco`, ou a da `CapaDoBanco` sozinha). */
export function CapaReserva({ icone, grande = false }: { icone: NomeIcone; grande?: boolean }) {
  return (
    <span className="capa-sem-poster" aria-hidden="true">
      <Icone nome={icone} tam={grande ? 22 : 16} traco={1.6} />
    </span>
  );
}
