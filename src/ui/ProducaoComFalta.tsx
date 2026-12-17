import { useState, type ReactNode } from 'react';
import { CAMPOS_DA_PRODUCAO, type CampoDaProducao, type ProducaoDasPendencias } from '../modelo/pendencias';
import { hojeEmBrasilia } from '../modelo/vocabularios';
import { BolinhaDeEstado, BotaoDoTrello, EscolhaDeNome } from './pecas';
import { SeletorDeAtracao, SeletorFlutuante, type OpcoesDoCadastro } from './pecasDosCadastros';
import { SeloDaPraca } from './SeloDaPraca';
import { dataCurta } from './util';
import { ValorDoSeletor } from './ValorDoSeletor';

/* As Produções com falta das Pendências (#597, #598). Cada Produção é um cartão de uma linha no computador: a claquete,
   a praça, a entrega e o "Abrir no Trello" discreto, e um seletor por campo que falta, cada um na sua coluna fixa, na
   ordem de `CAMPOS_DA_PRODUCAO` (a atração sempre na primeira, o redator na segunda). Os dois abrem pelo botão do card
   aberto (`ValorDoSeletor`) e flutuam no balão dele (`SeletorFlutuante`); no celular, a folha no pé com a claquete no
   título. A atração usa o `SeletorDeAtracao` (a busca, as sugeridas pela claquete e o "Cadastrar «nome»"); o redator,
   a `EscolhaDeNome` da revisão, sem o palpite. Escolher grava (pelas Pendências, que guardam o passo nos Resolvidos),
   sem confirmar. */

/** A entrega como a tela mostra: "entrega 18/12" (o dia de São Paulo); sem data, "sem prazo". */
const textoDaEntrega = (iso: string | null) => (iso ? `entrega ${dataCurta(hojeEmBrasilia(new Date(iso)))}` : 'sem prazo');

/** O cadastrar do seletor (o "Cadastrar «nome»"): cria e liga. */
export type CadastrarNaFalta = (nome: string, opcoes: OpcoesDoCadastro) => Promise<unknown>;

/** O que o seletor de um campo recebe. */
interface SeletorDoCampo {
  claquete: string;
  opcoes: string[];
  escolher: (valor: string) => void;
  cadastrar?: CadastrarNaFalta;
}

/** O botão do card aberto que abre o seletor. */
type BotaoDoSeletor = (aberto: boolean, alternar: () => void) => ReactNode;

/** O seletor de cada campo: o botão e o balão por cima, que fecha ao escolher. */
const SELETORES: { [C in CampoDaProducao]: (s: SeletorDoCampo & { botao: BotaoDoSeletor }) => ReactNode } = {
  atracao: (s) => <SeletorDaAtracao {...s} />,
  redator: ({ claquete, opcoes, escolher, botao }) => (
    <EscolhaDeNome
      rotulo="Redator"
      valor=""
      opcoes={() => opcoes}
      mudar={escolher}
      semente={`${claquete}redator`}
      botao={botao}
      envolver={(lista, aberta) => (
        <SeletorFlutuante aberto={aberta} tituloNoPe={claquete}>
          {lista}
        </SeletorFlutuante>
      )}
    />
  ),
};

function SeletorDaAtracao({ claquete, opcoes, escolher, cadastrar, botao }: SeletorDoCampo & { botao: BotaoDoSeletor }) {
  const [aberto, setAberto] = useState(false);
  const fechar = () => setAberto(false);
  return (
    <>
      {botao(aberto, () => setAberto((a) => !a))}
      <SeletorDeAtracao aberto={aberto} atracoes={opcoes} ligar={(nome) => (fechar(), escolher(nome))} cadastrar={cadastrar} fechar={fechar} claquete={claquete} tituloNoPe={claquete} />
    </>
  );
}

function SeletorDaFalta({ campo, nome, convite, ...s }: SeletorDoCampo & { campo: CampoDaProducao; nome: string; convite: string }) {
  const botao: BotaoDoSeletor = (aberto, alternar) => <ValorDoSeletor valor="" convite={convite} aberto={aberto} alternar={alternar} contorno={false} rotulo={`${nome} de ${s.claquete}`} />;
  return (
    <span className="cu-pessoa-lugar pd-seletor" data-campo={campo}>
      {SELETORES[campo]({ ...s, botao })}
    </span>
  );
}

/**
 * Uma Produção com falta, no cartão dela. `repetida`: outra Produção da lista tem a mesma claquete (o código do card vai
 * ao lado). `opcoes`: o que cada seletor oferece. `recusa`: a resposta do servidor ao último passo.
 */
export function ProducaoComFalta({ producao: p, repetida = false, opcoes, escolher, cadastrar = {}, recusa }: { producao: ProducaoDasPendencias; repetida?: boolean; opcoes: { [C in CampoDaProducao]: string[] }; escolher: (campo: CampoDaProducao, valor: string) => void; cadastrar?: { [C in CampoDaProducao]?: CadastrarNaFalta }; recusa?: string }) {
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
          <span key={c.id} className="pd-producao-coluna">
            {p.faltas.includes(c.id) && <SeletorDaFalta campo={c.id} nome={c.nome} convite={c.convite} claquete={p.claquete} opcoes={opcoes[c.id]} escolher={(valor) => escolher(c.id, valor)} cadastrar={cadastrar[c.id]} />}
          </span>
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
