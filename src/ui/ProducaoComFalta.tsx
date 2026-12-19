import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CAMPO_DA_PRODUCAO, CAMPOS_DA_PRODUCAO, type CampoDaProducao, type ProducaoDasPendencias } from '../modelo/pendencias';
import { hojeEmBrasilia, redatoresDoCadastro, semAcento } from '../modelo/vocabularios';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { BalaoDeEscolha, type OpcaoDoBalao } from './BalaoDeEscolha';
import { BolinhaDeEstado, BotaoDoTrello } from './pecas';
import { Bolinha } from './pecasDoCard';
import { SeletorDeAtracao, type OpcoesDoCadastro } from './pecasDosCadastros';
import { SeloDaPraca } from './SeloDaPraca';
import type { MarcaDoItem } from './marcar';
import { dataCurta } from './util';
import { SeletorDaFalta } from './ValorDoSeletor';

/* As Produções com falta das Pendências (#597, #598). Cada Produção é um cartão de uma linha no computador: a claquete,
   a praça, a entrega e o "Abrir no Trello" discreto, e um seletor por campo que falta, cada um na sua coluna fixa, na
   ordem de `CAMPOS_DA_PRODUCAO` (a atração sempre na primeira, o redator na segunda). Os dois abrem pelo botão do card
   aberto (`ValorDoSeletor`) e flutuam no balão dele (`SeletorFlutuante`); no celular, a folha no pé com a claquete no
   título. A atração usa o `SeletorDeAtracao` (a busca, as sugeridas pela claquete e o "Cadastrar «nome»"); o redator,
   o mesmo balão dos designers do card aberto (o `BalaoDeEscolha` com a `Bolinha` de cada pessoa, 19/12/2026), com a
   busca e o "usar «nome»" para quem não está na lista. O botão é o `SeletorDaFalta`, o mesmo da categoria nas
   Atrações. Escolher grava (pelas Pendências, que guardam o passo
   nos Resolvidos), sem confirmar. A tecla presa não escolhe de novo no seletor seguinte: um Enter, uma escolha.
   Com `abrir`, o clique no cartão (fora dos seletores e do Trello) abre o card aberto da Produção, o mesmo das
   Produções; a claquete vira o botão que abre, para o teclado. */

/** A entrega como a tela mostra: "entrega 18/12" (o dia de São Paulo); sem data, "sem prazo". */
const textoDaEntrega = (iso: string | null) => (iso ? `entrega ${dataCurta(hojeEmBrasilia(new Date(iso)))}` : 'sem prazo');

/** O cadastrar do seletor (o "Cadastrar «nome»"): cria e liga. */
export type CadastrarNaFalta = (nome: string, opcoes: OpcoesDoCadastro) => Promise<unknown>;

/** O que cada seletor oferece: as atrações do cadastro; os redatores, lidos quando a lista abre. */
export interface OpcoesDaFalta {
  atracao: string[];
  redator: () => string[];
}

/** O que o seletor de um campo recebe: o balão aberto ou fechado, e o escolher que já fecha. */
interface SeletorDoCampo<C extends CampoDaProducao> {
  de: string;
  sugestao?: string;
  opcoes: OpcoesDaFalta[C];
  escolher: (valor: string) => void;
  cadastrar?: CadastrarNaFalta;
  aberto: boolean;
  fechar: () => void;
}

/** O balão de cada campo, por cima do botão. */
const SELETORES: { [C in CampoDaProducao]: (s: SeletorDoCampo<C>) => ReactNode } = {
  atracao: ({ de, sugestao, opcoes, escolher, cadastrar, aberto, fechar }) => <SeletorDeAtracao aberto={aberto} atracoes={opcoes} ligar={escolher} cadastrar={cadastrar} fechar={fechar} claquete={sugestao} tituloNoPe={de} />,
  redator: ({ de, opcoes, escolher, aberto, fechar }) => <BalaoDoRedator aberto={aberto} de={de} opcoes={opcoes} escolher={escolher} fechar={fechar} />,
};

/** O redator que se escreve à mão (o "Usar «nome»" de antes): só quando a busca não acha ninguém da lista, para o Enter
    escolher o achado, e não o texto pela metade. */
const redatorLivre =
  (nomes: readonly string[]) =>
  (busca: string): OpcaoDoBalao | null => {
    const t = semAcento(busca.trim().toLowerCase());
    if (!t || nomes.some((n) => semAcento(n.toLowerCase()).includes(t))) return null;
    return { id: busca.trim(), nome: `usar “${busca.trim()}”`, nota: '', desligada: false };
  };

/** O balão do redator (19/12/2026: "deveria usar o mesmo seletor dos designers"): o `BalaoDeEscolha` dos designers do
    card aberto, preso embaixo do botão do `SeletorDaFalta`, com a bolinha das iniciais de cada redator na cor dele, a
    busca e, no celular, a folha no pé. Os redatores e o e-mail de cada um vêm da tabela de redatores do Teable (lidos
    quando o balão abre). */
function BalaoDoRedator({ aberto, de, opcoes, escolher, fechar }: { aberto: boolean; de: string; opcoes: () => string[]; escolher: (valor: string) => void; fechar: () => void }) {
  const marco = useRef<HTMLSpanElement>(null);
  const [ancora, setAncora] = useState<DOMRect | null>(null);
  // lidos uma vez por abertura, como na lista de antes
  const [nomes, setNomes] = useState<string[]>([]);
  /* a cor de cada redator vem do e-mail dele na tabela de redatores do Teable (a mesma regra da bolinha dos designers);
     sem e-mail, do nome */
  const emailDe = (nome: string) => redatoresDoCadastro().find((r) => nomeComparavel(r.nome) === nomeComparavel(nome))?.email ?? '';
  useLayoutEffect(() => {
    if (aberto) setNomes(opcoes());
    if (!aberto) return setAncora(null);
    const botao = marco.current?.parentElement?.querySelector(':scope > button');
    setAncora(botao?.getBoundingClientRect() ?? null);
  }, [aberto]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <span ref={marco} hidden />
      {aberto && ancora && (
        <BalaoDeEscolha
          className="cu-balao-designer pd-balao-redator"
          titulo="Escolher o redator"
          subtitulo={de}
          largura={300}
          ancora={ancora}
          noPeNoCelular
          emOrdem
          opcoes={nomes.map((nome) => ({ id: nome, nome, nota: '', desligada: false }))}
          candidatos={[]}
          atuais={[]}
          livre={redatorLivre(nomes)}
          escolher={escolher}
          pessoa={(nome) => <Bolinha p={{ nome, email: emailDe(nome), papel: 'Redator' }} />}
          fechar={fechar}
        />
      )}
    </>
  );
}

/** O seletor de um campo que falta: o `SeletorDaFalta` com o balão do campo. `de`: de quem é a escolha (a claquete, ou
    "Produções marcadas" no bloco), no rótulo e no título da folha do celular; `sugestao`: a claquete que sugere a
    atração (o bloco, com várias claquetes, não sugere). */
export function CampoQueFalta<C extends CampoDaProducao>({ campo, de, sugestao, opcoes, escolher, cadastrar }: { campo: C; de: string; sugestao?: string; opcoes: OpcoesDaFalta[C]; escolher: (valor: string) => void; cadastrar?: CadastrarNaFalta }) {
  const { nome, convite } = CAMPO_DA_PRODUCAO[campo];
  const balao = SELETORES[campo] as (s: SeletorDoCampo<C>) => ReactNode;
  return (
    <SeletorDaFalta campo={campo} rotulo={`${nome} de ${de}`} convite={convite}>
      {(aberto, fechar) => balao({ de, sugestao, opcoes, escolher: (valor) => (fechar(), escolher(valor)), cadastrar, aberto, fechar })}
    </SeletorDaFalta>
  );
}

/** Os seletores do que falta, um por campo de `campos`, cada um na sua coluna fixa, na ordem de `CAMPOS_DA_PRODUCAO`:
    a coluna sem falta fica vazia, e os seletores ficam nas mesmas colunas em todos os cartões e no bloco das marcadas. */
export function ColunasDaFalta({ campos, seletor }: { campos: readonly CampoDaProducao[]; seletor: (campo: CampoDaProducao) => ReactNode }) {
  return (
    <div className="pd-producao-seletores">
      {CAMPOS_DA_PRODUCAO.map((c) => (
        <div key={c.id} className="pd-producao-coluna">
          {campos.includes(c.id) && seletor(c.id)}
        </div>
      ))}
    </div>
  );
}

/** A claquete, a praça e, na repetida, o código do card: o nome da Produção na lista e no bloco das marcadas. */
export const nomeDaProducao = (p: ProducaoDasPendencias, repetida: boolean) => (
  <span className="pd-producao-nome">
    <b>{p.claquete}</b>
    <SeloDaPraca praca={p.praca} />
    {repetida && p.codigo && <span className="pd-codigo">{p.codigo}</span>}
  </span>
);

/**
 * Uma Produção com falta, no cartão dela. `repetida`: outra Produção da lista tem a mesma claquete (o código do card vai
 * ao lado). `opcoes`: o que cada seletor oferece. `recusa`: a resposta do servidor ao último passo. `marca`: o que o
 * `useMarcar` dá ao item (o círculo, o foco e os gestos de marcar). `abrir`: abre o card da Produção, crescendo do
 * cartão (`origem`); com `marca`, o clique chega pelo `abrir` do `useMarcar`, que decide entre abrir e marcar.
 */
export function ProducaoComFalta({ producao: p, repetida = false, opcoes, escolher, cadastrar = {}, recusa, marca, abrir }: { producao: ProducaoDasPendencias; repetida?: boolean; opcoes: OpcoesDaFalta; escolher: (campo: CampoDaProducao, valor: string) => void; cadastrar?: { [C in CampoDaProducao]?: CadastrarNaFalta }; recusa?: string; marca?: MarcaDoItem; abrir?: (origem: HTMLElement) => void }) {
  return (
    <div className={`pd-linha pd-producao${marca ? ' marcavel' : ''}${abrir ? ' abre' : ''}`} data-linha={p.id} {...marca?.props}>
      {marca?.circulo}
      <div className="pd-producao-quem">
        {abrir ? (
          <button type="button" className="pd-producao-abrir" data-abre title="Abrir o card" onClick={marca ? undefined : (e) => abrir(e.currentTarget.closest<HTMLElement>('.pd-linha') ?? e.currentTarget)}>
            {nomeDaProducao(p, repetida)}
          </button>
        ) : (
          nomeDaProducao(p, repetida)
        )}
        <span className="pd-producao-frase">
          {textoDaEntrega(p.entrega)}
          {p.url && <BotaoDoTrello href={p.url} pequeno />}
        </span>
      </div>
      <ColunasDaFalta campos={p.faltas} seletor={(c) => <CampoQueFalta campo={c} de={p.claquete} sugestao={p.claquete} opcoes={opcoes[c]} escolher={(valor) => escolher(c, valor)} cadastrar={cadastrar[c]} />} />
      {recusa && (
        <p className="pd-aviso" role="alert">
          <BolinhaDeEstado estado="falta" /> {recusa}
        </p>
      )}
    </div>
  );
}
