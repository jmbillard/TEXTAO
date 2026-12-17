import { useRef, useState, type ReactNode } from 'react';
import { CAMPO_DA_PRODUCAO, CAMPOS_DA_PRODUCAO, type CampoDaProducao, type ProducaoDasPendencias } from '../modelo/pendencias';
import { hojeEmBrasilia } from '../modelo/vocabularios';
import { useFecharFora } from './BalaoDeEscolha';
import { umEnterPorDecisao } from './ConfirmarApagar';
import { BolinhaDeEstado, BotaoDoTrello, ListaDeNomes } from './pecas';
import { SeletorDeAtracao, SeletorFlutuante, type OpcoesDoCadastro } from './pecasDosCadastros';
import { SeloDaPraca } from './SeloDaPraca';
import { dataCurta } from './util';
import { ValorDoSeletor } from './ValorDoSeletor';

/* As Produções com falta das Pendências (#597, #598). Cada Produção é um cartão de uma linha no computador: a claquete,
   a praça, a entrega e o "Abrir no Trello" discreto, e um seletor por campo que falta, cada um na sua coluna fixa, na
   ordem de `CAMPOS_DA_PRODUCAO` (a atração sempre na primeira, o redator na segunda). Os dois abrem pelo botão do card
   aberto (`ValorDoSeletor`) e flutuam no balão dele (`SeletorFlutuante`); no celular, a folha no pé com a claquete no
   título. A atração usa o `SeletorDeAtracao` (a busca, as sugeridas pela claquete e o "Cadastrar «nome»"); o redator,
   a lista de nomes da revisão (`ListaDeNomes`), sem o palpite. Escolher grava (pelas Pendências, que guardam o passo
   nos Resolvidos), sem confirmar. A tecla presa não escolhe de novo no seletor seguinte: um Enter, uma escolha. */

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
  claquete: string;
  opcoes: OpcoesDaFalta[C];
  escolher: (valor: string) => void;
  cadastrar?: CadastrarNaFalta;
  aberto: boolean;
  fechar: () => void;
}

/** O balão de cada campo, por cima do botão. */
const SELETORES: { [C in CampoDaProducao]: (s: SeletorDoCampo<C>) => ReactNode } = {
  atracao: ({ claquete, opcoes, escolher, cadastrar, aberto, fechar }) => <SeletorDeAtracao aberto={aberto} atracoes={opcoes} ligar={escolher} cadastrar={cadastrar} fechar={fechar} claquete={claquete} tituloNoPe={claquete} />,
  redator: ({ claquete, opcoes, escolher, aberto, fechar }) => (
    <SeletorFlutuante aberto={aberto} tituloNoPe={claquete}>
      <ListaDeNomes rotulo="Redator" valor="" opcoes={opcoes} escolher={escolher} fechar={fechar} />
    </SeletorFlutuante>
  ),
};

function SeletorDaFalta<C extends CampoDaProducao>({ campo, claquete, opcoes, escolher, cadastrar }: { campo: C; claquete: string; opcoes: OpcoesDaFalta[C]; escolher: (valor: string) => void; cadastrar?: CadastrarNaFalta }) {
  const [aberto, setAberto] = useState(false);
  const fechar = () => setAberto(false);
  const caixa = useRef<HTMLDivElement>(null);
  useFecharFora(caixa, aberto, fechar);
  const { nome, convite } = CAMPO_DA_PRODUCAO[campo];
  const balao = SELETORES[campo] as (s: SeletorDoCampo<C>) => ReactNode;
  return (
    // o Enter preso no botão não abre o seletor seguinte
    <div className="cu-pessoa-lugar pd-seletor" data-campo={campo} ref={caixa} onKeyDown={umEnterPorDecisao}>
      <ValorDoSeletor valor="" convite={convite} aberto={aberto} alternar={() => setAberto((a) => !a)} contorno={false} rotulo={`${nome} de ${claquete}`} />
      {balao({ claquete, opcoes, escolher: (valor) => (fechar(), escolher(valor)), cadastrar, aberto, fechar })}
    </div>
  );
}

/**
 * Uma Produção com falta, no cartão dela. `repetida`: outra Produção da lista tem a mesma claquete (o código do card vai
 * ao lado). `opcoes`: o que cada seletor oferece. `recusa`: a resposta do servidor ao último passo.
 */
export function ProducaoComFalta({ producao: p, repetida = false, opcoes, escolher, cadastrar = {}, recusa }: { producao: ProducaoDasPendencias; repetida?: boolean; opcoes: OpcoesDaFalta; escolher: (campo: CampoDaProducao, valor: string) => void; cadastrar?: { [C in CampoDaProducao]?: CadastrarNaFalta }; recusa?: string }) {
  return (
    <div className="pd-linha pd-producao" data-linha={p.id}>
      <div className="pd-producao-quem">
        <span className="pd-producao-nome">
          <b>{p.claquete}</b>
          <SeloDaPraca praca={p.praca} />
          {repetida && p.codigo && <span className="pd-codigo">{p.codigo}</span>}
        </span>
        <span className="pd-producao-frase">
          {textoDaEntrega(p.entrega)}
          {p.url && <BotaoDoTrello href={p.url} pequeno />}
        </span>
      </div>
      <div className="pd-producao-seletores">
        {CAMPOS_DA_PRODUCAO.map((c) => (
          <div key={c.id} className="pd-producao-coluna">
            {p.faltas.includes(c.id) && <SeletorDaFalta campo={c.id} claquete={p.claquete} opcoes={opcoes[c.id]} escolher={(valor) => escolher(c.id, valor)} cadastrar={cadastrar[c.id]} />}
          </div>
        ))}
      </div>
      {recusa && (
        <p className="pd-aviso" role="alert">
          <BolinhaDeEstado estado="falta" /> {recusa}
        </p>
      )}
    </div>
  );
}
