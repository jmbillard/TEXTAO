import { useRef, useState, type ReactNode } from 'react';
import type { ArteDoCard } from '../dados/armazenamento';
import { Riscado } from './Riscado';
import { textoDoUsoDeIa } from '../modelo/usoDeIa';
import { ITEM_ALTERACAO, ITEM_ARTE, semEspacoSobrando, type TipoDoItem } from '../modelo/alteracoes';
import { Fogo, FogoComTroca, IaComTroca, IconeDaIa, NumeroDoNivel } from './fogo';
import { Icone } from './icones';
import { BolinhaDeEstado } from './pecas';
import './producoes.css';

/* Uma arte da Produção, como a janela do After (#160, #174): a bolinha laranja numerada, a feita riscada (o risco se
   escreve na hora, `desde`), o fogo da complexidade e, para quem muda, apagar. A mesma peça no card aberto de Produções
   e na ficha da claquete da Pauta (o mock-up: as artes da claquete), lá só para ler: sem `marcar`, `subirFogo` e
   `apagar`, nada é clicável. Sem `fogo` (o card aberto universal para quem não é da arte, #233), sem o fogo. A alteração
   (#234): `alteracao` (a bolinha da falta), o `rotulo` sem o prefixo e o balão da nota no `extra`, na linha do texto,
   antes do fogo (#565: a alteração numa linha só, como a arte); o campo edita o `rotulo` (#605). Vai dentro
   da `ol.artes.so-lista.pa-artes`. Com `chip` (#269), a pílula dos blocos do Hoje: a bolinha numerada e o nome, lado a lado
   com as outras (sem o fogo nem o apagar, que ficam no card aberto). A IA (#301, #548) anda com o fogo: a estrelinha de cada
   arte sobe com `subirIa`, e cada ícone tem o número do nível ao lado. #487 (ADR 0014): a arte
   renomeada no card ou no Trello não leva mais marca nenhuma (nada volta ao roteiro). #339: fora da pílula, o
   número com a bolinha marca (`marcar`) e o clique no texto abre o campo ali mesmo (`renomear`: Enter ou sair guarda,
   Esc desiste), pelo mouse, pelo teclado e pelo leitor de tela; a pílula do Hoje marca inteira. #541: `pessoas`, as
   bolinhas dos designers da arte (a `BolinhasDaArte`), no fim da linha, antes do fogo. */

const NIVEL = { 1: 'BAIXA', 2: 'MÉDIA', 3: 'ALTA' } as const;

/** O campo do texto de um item do card (#605), o mesmo no "+ arte" e na edição no item: o tipo do item (o tamanho e a
    caixa, do modelo) e o nome do campo para o leitor de tela. */
export interface CampoDoItem extends TipoDoItem {
  rotulo: string;
}
export const CAMPO_DA_ARTE: CampoDoItem = { ...ITEM_ARTE, rotulo: 'O nome da arte nova' };
export const CAMPO_DA_ALTERACAO: CampoDoItem = { ...ITEM_ALTERACAO, rotulo: 'O texto da alteração nova' };

export function ArteDaProducao({ arte: a, n, desde, fogo = true, rotulo, extra, pessoas, aviso, corrigirAviso, alteracao = false, chip = false, marcar, renomear, subirFogo, subirIa, apagar }: { arte: ArteDoCard; n: number; desde?: number; fogo?: boolean; chip?: boolean; rotulo?: string; extra?: ReactNode; pessoas?: ReactNode; /** #343: o aviso embaixo do nome ("pontuação sobrando") */ aviso?: string; /** a correção do aviso, ao lado dele ("tirar a pontuação") */ corrigirAviso?: CorrecaoDoAviso; alteracao?: boolean; marcar?: () => void; /** #339: o clique no texto abre o campo ali mesmo (com o `rotulo`, quando há); o texto novo (já sem espaços sobrando) vem para cá */ renomear?: (nome: string) => void; subirFogo?: () => void; /** #548: sobe o uso de IA (do 4 volta a sem IA); sem ele, o nível sem clique */ subirIa?: () => void; apagar?: () => void }) {
  const nome = rotulo ?? a.nome;
  const item = alteracao ? 'alteração' : 'arte';
  const campo = alteracao ? CAMPO_DA_ALTERACAO : CAMPO_DA_ARTE;
  const ia = a.ia ?? 0;
  const [editando, setEditando] = useState<string | null>(null);
  /* #501: no toque (o celular e o tablet), tocar no item marca a arte; o lápis fica no lugar da lixeira e abre o campo, e a
     lixeira vai para dentro da edição */
  const [toque] = useState(() => typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches && !chip);
  const textoRef = useRef<HTMLButtonElement>(null);
  const guardar = (valor: string, voltarOFoco = false) => {
    setEditando(null);
    if (voltarOFoco) requestAnimationFrame(() => textoRef.current?.focus());
    const novo = semEspacoSobrando(valor);
    if (novo && novo !== semEspacoSobrando(nome)) renomear?.(novo);
  };
  const bolinha = (
    <>
      <span className="num">{n || ''}</span>
      <Icone nome="certo" tam={11} traco={2.8} />
    </>
  );
  const texto = (
    <b>
      {a.feita ? (
        <Riscado semente={n} desde={desde}>
          {nome}
        </Riscado>
      ) : (
        nome
      )}
    </b>
  );
  // o aviso fica embaixo do texto, fora do botão dele: a correção do aviso é outro botão
  const comAviso = (txt: ReactNode) =>
    aviso && !chip ? (
      <span className="txt-com-aviso">
        {txt}
        <AvisoNaArte texto={aviso} corrigir={corrigirAviso} />
      </span>
    ) : (
      txt
    );
  return (
    <li className={`pa-arte${toque ? ' toque' : ''}${a.feita ? ' marcada existe' : ''}${alteracao ? ' alteracao' : ''}${chip ? ' chip' : ''}${editando !== null ? ' editando' : ''}`} data-arte={a.nome}>
      {chip ? (
        // a pílula do Hoje (#269): a pílula inteira marca
        <button type="button" className="arte-linha" disabled={!marcar} aria-pressed={a.feita} onClick={marcar}>
          <span className="b" data-marca={a.feita ? 'existe' : 'produzir'}>
            {bolinha}
          </span>
          <span className="txt">{texto}</span>
        </button>
      ) : (
        // #339 (decidido pelo usuário): o número com a bolinha marca a arte como feita; o texto abre a edição ali mesmo
        <div className="arte-linha">
          {marcar ? (
            <button type="button" className="b" data-marca={a.feita ? 'existe' : 'produzir'} aria-pressed={a.feita} aria-label={`Arte ${n}, ${nome}: ${a.feita ? 'feita' : 'marcar como feita'}`} onClick={marcar}>
              {bolinha}
            </button>
          ) : (
            <span className="b" data-marca={a.feita ? 'existe' : 'produzir'}>
              {bolinha}
            </span>
          )}
          {comAviso(editando !== null ? (
            <span className="txt">
              <input
                autoFocus
                className="pa-arte-campo"
                value={editando}
                aria-label={`Texto da ${item} ${n}`}
                autoComplete="off"
                spellCheck={false}
                maxLength={campo.maximo}
                onChange={(e) => setEditando(campo.naCaixa(e.target.value))}
                onFocus={(e) => e.target.select()}
                onBlur={() => guardar(editando)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    guardar(editando, true);
                  }
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    setEditando(null);
                    requestAnimationFrame(() => textoRef.current?.focus());
                  }
                }}
              />
            </span>
          ) : toque && marcar ? (
            <button type="button" className="txt" tabIndex={-1} aria-hidden="true" onClick={marcar}>
              {texto}
            </button>
          ) : renomear && !toque ? (
            <button type="button" ref={textoRef} className="txt" aria-label={`Mudar o texto da ${item} ${n}: ${nome}`} onClick={() => setEditando(nome)}>
              {texto}
            </button>
          ) : (
            <span className="txt">{texto}</span>
          ))}
          {pessoas}
          {extra}
        </div>
      )}
      {fogo && !chip && (
      <button type="button" className="cx com-nivel" disabled={!subirFogo} aria-label={`complexidade: ${a.fogo} de 3`} title={`Complexidade: ${NIVEL[a.fogo]}`} onClick={subirFogo}>
        <span className="cx-pe">
          <FogoComTroca n={a.fogo} />
        </span>
        <NumeroDoNivel n={a.fogo} de="fogo" />
      </button>
      )}
      {/* #548: o uso de IA, de 0 (sem IA) a 4, com o número; quem não muda vê o nível, sem clique */}
      {fogo && !chip && (
        <button type="button" className="pa-ia" disabled={!subirIa} aria-label={`uso de IA: ${textoDoUsoDeIa(ia)}`} title={`Uso de IA: ${textoDoUsoDeIa(ia)}`} onClick={subirIa}>
          <span className="pa-ia-pe">
            <IaComTroca n={ia} />
          </span>
          <NumeroDoNivel n={ia} de="ia" />
        </button>
      )}
      {toque && editando !== null ? (
        apagar && (
          // a lixeira dentro da edição: o toque no campo não a solta (o blur guardaria antes)
          <button type="button" className="tirar-arte" aria-label={`Apagar ${nome}`} title="Apagar a arte" onPointerDown={(e) => e.preventDefault()} onClick={() => (setEditando(null), apagar())}>
            <Icone nome="lixo" tam={15} traco={1.7} />
          </button>
        )
      ) : toque && renomear ? (
        <button type="button" ref={textoRef} className="tirar-arte lapis-da-arte" aria-label={`Mudar o texto da ${item} ${n}: ${nome}`} title={`Mudar o texto da ${item}`} onClick={() => setEditando(nome)}>
          <Icone nome="lapis" tam={15} />
        </button>
      ) : (
        apagar &&
        !chip && (
          <button type="button" className="tirar-arte" aria-label={`Apagar ${nome}`} title="Apagar a arte" onClick={apagar}>
            <Icone nome="lixo" tam={15} traco={1.7} />
          </button>
        )
      )}
    </li>
  );
}

/**
 * O aviso de uma arte na lista (#343): a `BolinhaDeEstado` da falta e o que pede atenção ("pontuação sobrando"), embaixo
 * do nome, no texto (sem faixa). A mesma peça na lista da revisão e nas artes do card na revisão. Com `corrigir`, a
 * correção ao lado do texto, no `botao-texto` (o "tirar a pontuação"); fora de outro botão.
 */
export function AvisoNaArte({ texto, corrigir }: { texto: string; corrigir?: CorrecaoDoAviso }) {
  return (
    <span className="aviso-na-arte">
      <BolinhaDeEstado estado="falta" />
      {texto}
      {corrigir && (
        <button type="button" className="botao-texto corrigir-o-aviso" aria-label={corrigir.titulo} title={corrigir.titulo} onClick={corrigir.fazer}>
          {corrigir.rotulo}
        </button>
      )}
    </span>
  );
}

/** A correção que o aviso da arte traz (o "tirar a pontuação"): o botão de texto, como o "usar a do roteiro". */
export interface CorrecaoDoAviso {
  rotulo: string;
  /** o que o botão faz, para o leitor de tela e o title */
  titulo: string;
  fazer: () => void;
}

/**
 * A lista das artes (#301): a `ol` das artes e das alterações do card aberto, da revisão e do Pedido avulso, com a linha
 * dos títulos das colunas em cima ("arte", "complexidade" e "IA"), no estilo dos rótulos das seções. Os títulos só vêm
 * para quem tem as colunas (o fogo e a IA, quem é da arte) e com ao menos um item. Sem espaço (a coluna estreita), o
 * título das colunas vira só o ícone, com o nome no `title`.
 * @param n quantos itens a lista tem agora
 * @param apagar a lista tem o apagar em cada linha (a coluna dele fica vazia no título)
 * @param primeira o título da primeira coluna ("arte"; "alteração" nas alterações)
 */
export function ListaDasArtes({ n, fogo, apagar = false, primeira = 'arte', className = '', children }: { n: number; fogo: boolean; apagar?: boolean; primeira?: string; className?: string; children: ReactNode }) {
  const lista = <ol className={`artes so-lista pa-artes cu-artes${fogo ? '' : ' sem-fogo'}${className ? ` ${className}` : ''}`}>{children}</ol>;
  // #441: com os títulos, a grade: os títulos e as linhas nas mesmas colunas
  if (!fogo || n === 0) return lista;
  return (
    <div className="pa-artes-grade">
      <TitulosDasArtes apagar={apagar} primeira={primeira} />
      {lista}
    </div>
  );
}

function TitulosDasArtes({ apagar, primeira }: { apagar: boolean; primeira: string }) {
  return (
    <div className="pa-titulos" aria-hidden="true">
      <div className="pa-titulos-linha">
        <span className="pa-titulo pa-titulo-arte">{primeira}</span>
        <span className="pa-titulo pa-titulo-cx" title="complexidade">
          {/* #501: "CPX" (a complexidade inteira no title) */}
          <span className="pa-titulo-texto">cpx</span>
          <span className="pa-titulo-icone">
            <Fogo n={2} escala={0.6} />
          </span>
        </span>
        <span className="pa-titulo pa-titulo-ia" title="uso de IA">
          <span className="pa-titulo-texto">IA</span>
          <span className="pa-titulo-icone">
            <IconeDaIa n={2} tam={13} />
          </span>
        </span>
        {apagar && <span className="pa-titulo-vaga" aria-hidden="true" />}
      </div>
    </div>
  );
}
