/* Protótipo da claquete da revisão (rascunho, dados fictícios). Pergunta: "a claquete da tela do roteiro (a revisão) com
   a cara da claquete aprovada no protótipo do editor (#460), mantendo o que só a revisão corrige, fica certa?".
   As alternativas não são direções: A é a proposta, B a claquete da revisão de hoje e C a da folha de escrita de hoje,
   para comparar. As cenas: aberta, recolhida e a key em conflito. Montar: npm run prototipo -- claquete-revisao */
import { createRoot } from 'react-dom/client';
import { useMoldura } from '../base/moldura';
import { Claquete, EscolhaDeNome, MarcaDoTopo } from '../../src/ui/pecas';
import { PessoasDaRevisao } from '../../src/ui/InformacoesDaRevisao';
import type { ProducaoDoRoteiro } from '../../src/ui/InformacoesDaRevisao';
import type { Meta } from '../../src/modelo/tipos';
import { ClaqueteDaRevisao } from './novas/ClaqueteDaRevisao';

const META = {
  claquete: 'VENTO(CENAS)17/12',
  titulo: 'VENTO(CENAS)17/12',
  programa: 'Novela do Vento',
  tipoPrograma: 'novela',
  dataExibicao: '2026-12-17',
  praca: 'SP',
  redator: 'Marina Teles',
  editor: 'Caio Prado',
  locutor: 'Locutor Fictício',
  selo: 'A12',
  duracaoAlvoSeg: 30,
  duracaoModo: 'fechar',
} as unknown as Meta;

const PRODUCAO = { lida: { card: { designers: ['Ana Souza'] }, naPauta: [{ editor: 'Caio Prado' }] }, setLida: () => {} } as unknown as ProducaoDoRoteiro;

const pessoas = <PessoasDaRevisao producao={PRODUCAO} editor="Caio Prado" redator={{ nome: 'Marina Teles', podeTrocar: true, campo: <EscolhaDeNome rotulo="Redator" valor="Marina Teles" opcoes={() => ['Marina Teles', 'Pedro Lins', 'Rita Gomes']} mudar={() => {}} semente="redator" /> }} />;

const TEXTO = ['NESTA SEMANA, O VENTO MUDA DE LADO.', 'Dona Rosa: eu avisei que ia ventar.', 'E NA SEXTA, A TEMPESTADE CHEGA À VILA.', 'NOVELA DO VENTO. DE SEGUNDA A SÁBADO, DEPOIS DO JORNAL.'];

function Lateral({ alt, cena }: { alt: string; cena: string }) {
  const recolhida = cena === 'recolhida';
  if (alt === 'B') return <Claquete dados={META} pessoas={pessoas} mudar={() => {}} estimadaSeg={13} comAtracao />;
  if (alt === 'C')
    return <Claquete dados={{ ...META, redator: 'Marina Teles' }} escrita={{ recolhida, alternar: () => {}, trocar: () => {}, duracaoPalpite: false, mudarDuracao: () => {}, escolherPraca: () => {}, mudarSelo: () => {} }} />;
  const conflito = cena === 'conflito';
  return (
    <ClaqueteDaRevisao
      key={cena}
      dados={conflito ? { ...META, claquete: 'DONA 17/12', programa: '' } : META}
      recolhidaDeComeco={recolhida}
      estimadaSeg={13}
      atracoes={['Novela do Vento', 'Dona da Casa', 'Dona do Morro', 'Cozinha de Exemplo']}
      conflito={conflito ? ['Dona da Casa', 'Dona do Morro'] : undefined}
      pessoas={pessoas}
    />
  );
}

function Prototipo() {
  const { alt, cena } = useMoldura();
  return (
    <div className="pagina editor">
      <header className="barra-topo">
        <MarcaDoTopo />
        <span className="espaco" />
      </header>
      <div className="mesa" data-corpo>
        <div className="area">
          <article className="folha">
            <div className="texto">
              {TEXTO.map((t) => (
                <p key={t}>{t}</p>
              ))}
            </div>
          </article>
          <aside className="lado" aria-label="Claquete e artes">
            <div className="lado-ficha">
              <Lateral alt={alt ?? 'A'} cena={cena ?? 'aberta'} />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

createRoot(document.getElementById('raiz')!).render(<Prototipo />);
