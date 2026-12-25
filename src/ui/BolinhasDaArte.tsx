import { bolinhasDosDesigners } from '../modelo/cardDasProducoes';
import { opcoesDaArte } from '../modelo/designerDaArte';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { BalaoDeEscolha } from './BalaoDeEscolha';
import { Icone } from './icones';
import { Bolinha, type PessoaDoCard } from './pecasDoCard';
import { Vagas } from './vagas';
import { TextoDaBolinha } from './TextoDaBolinha';

/* As bolinhas dos designers da arte (#541, a alternativa A do protótipo #540): na linha da arte do card aberto, entre o
   nome e o fogo. As bolinhas do `GenteDoCard` (a mesma `Bolinha` e o limite do `bolinhasDosDesigners`), lado a lado,
   sem sobrepor; cada uma entra e sai abrindo e fechando a vaga dela. Para quem põe e tira (`escolha`), o clique abre o
   `BalaoDeEscolha` com as pessoas, e a arte sem ninguém mostra o ícone das pessoas (o do card aberto); para quem só vê, só as bolinhas. */

export interface EscolhaDaArte {
  /** os designers do card (primeiro no balão) e os designers ativos (os outros, que "entram no card") */
  doCard: readonly string[];
  ativos: readonly string[];
  aberto: boolean;
  ancora: DOMRect | null;
  alternar: (ancora: DOMRect) => void;
  fechar: () => void;
  mudar: (nome: string, entra: boolean) => void;
}

export function BolinhasDaArte({ arte, designers, pessoaDe, voce = null, escolha }: { arte: string; designers: readonly string[]; pessoaDe: (nome: string) => PessoaDoCard; voce?: string | null; escolha?: EscolhaDaArte }) {
  const { visiveis, resto } = bolinhasDosDesigners(designers);
  const nomes = designers.join(', ');
  const ehVoce = (nome: string) => !!voce && nomeComparavel(nome) === nomeComparavel(voce);
  const bolinhas = (
    <span className="pa-bolinhas">
      <Vagas eixo="x" itens={visiveis} chave={(d) => d} vazio={escolha ? <Icone nome="pessoas" tam={16} traco={1.8} /> : null}>
        {(d) => <Bolinha p={pessoaDe(d)} dica={escolha ? undefined : ehVoce(d) ? `${d} (você)` : d} />}
      </Vagas>
      <Vagas eixo="x" itens={resto.length ? [`+${resto.length}`] : []} chave={(x) => x}>
        {(x) => <span className="cu-bolinha pa-bolinha-resto"><TextoDaBolinha texto={x} /></span>}
      </Vagas>
    </span>
  );
  if (!escolha) return designers.length ? <span className="pa-bolinhas-da-arte">{bolinhas}</span> : null;
  return (
    <>
      <button
        type="button"
        className="pa-bolinhas-da-arte"
        aria-expanded={escolha.aberto}
        aria-label={designers.length ? `Designers de ${arte}: ${nomes}` : 'Pôr designer nesta arte'}
        title={designers.length ? nomes : 'Pôr designer nesta arte'}
        onClick={(e) => escolha.alternar(e.currentTarget.getBoundingClientRect())}
      >
        {bolinhas}
      </button>
      {escolha.aberto && escolha.ancora && (
        <BalaoDeEscolha
          className="pa-balao-da-arte"
          titulo="Designers da arte"
          subtitulo={arte}
          varios
          emOrdem
          busca={false}
          largura={300}
          ancora={escolha.ancora}
          opcoes={opcoesDaArte(escolha.doCard, escolha.ativos, voce)}
          candidatos={[]}
          atuais={[...designers]}
          pessoa={(nome) => <Bolinha p={pessoaDe(nome)} />}
          escolher={(nome) => escolha.mudar(nome, !designers.some((d) => nomeComparavel(d) === nomeComparavel(nome)))}
          fechar={escolha.fechar}
        />
      )}
    </>
  );
}
