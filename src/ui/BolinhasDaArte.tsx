import { useRef, useState } from 'react';
import { bolinhasDosDesigners } from '../modelo/cardDasProducoes';
import { opcoesDaArte } from '../modelo/designerDaArte';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { BalaoDeEscolha } from './BalaoDeEscolha';
import { umEnterPorDecisao } from './ConfirmarApagar';
import { Icone } from './icones';
import { BalaoDaPessoa, Bolinha, type PessoaDoCard } from './pecasDoCard';
import { Vagas } from './vagas';
import { TextoDaBolinha } from './TextoDaBolinha';

/* As bolinhas dos designers da arte (#541, a alternativa A do protótipo #540): na linha da arte do card aberto, entre o
   nome e o fogo. As bolinhas do `GenteDoCard` (a mesma `Bolinha` e o limite do `bolinhasDosDesigners`), lado a lado,
   sem sobrepor; cada uma entra e sai abrindo e fechando a vaga dela. Para quem põe e tira (`escolha`), o clique abre o
   `BalaoDeEscolha` com as pessoas, e a arte sem ninguém mostra o ícone das pessoas (o do card aberto); para quem só vê, só as bolinhas.
   `BolinhasQueAbrem` (a claquete da Pauta): cada bolinha é um botão, e o clique e o toque abrem o balão da pessoa. */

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
          naTela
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

/** O clique que fecha o balão chega depois ao botão que o abriu: por este tempo, o do ponteiro não abre de novo (o do
    teclado, com `detail` 0, sempre abre). */
const ACABOU_DE_FECHAR_MS = 350;

function BolinhaQueAbre({ p }: { p: PessoaDoCard }) {
  const [aberto, setAberto] = useState(false);
  const fechouEm = useRef(-ACABOU_DE_FECHAR_MS);
  const botao = useRef<HTMLButtonElement>(null);
  const fechar = () => {
    fechouEm.current = performance.now();
    setAberto(false);
  };
  return (
    <>
      <button ref={botao} type="button" className="pa-bolinha-que-abre" aria-label={p.nome} aria-expanded={aberto} aria-haspopup="dialog" title={p.nome} onKeyDown={umEnterPorDecisao} onClick={(e) => (aberto ? fechar() : (!e.detail || performance.now() - fechouEm.current > ACABOU_DE_FECHAR_MS) && setAberto(true))}>
        <Bolinha p={p} neutra />
      </button>
      {aberto && botao.current && <BalaoDaPessoa p={p} ancora={botao.current.getBoundingClientRect()} fechar={fechar} />}
    </>
  );
}

/** Os designers de uma claquete da Pauta, só as bolinhas neutras, todas à vista. */
export function BolinhasQueAbrem({ designers }: { designers: readonly string[] }) {
  if (!designers.length) return null;
  return (
    <span className="pa-bolinhas-que-abrem">
      {designers.map((nome) => (
        <BolinhaQueAbre key={nome} p={{ nome, email: '', papel: 'Designer' }} />
      ))}
    </span>
  );
}
