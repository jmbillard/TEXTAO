/* Protótipo `passada-do-dia` (rascunho com dados inventados): sete mudanças de layout, cada uma com o antes (as telas de
   hoje) e o depois (as mesmas telas com a opção nova ligada). As telas são as do app, com o servidor de mentira do
   `servidor.ts`; a troca do antes e depois e das propostas fica na moldura (o manifesto).
   Montar: npm run prototipo -- passada-do-dia */
import { useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Conexao } from '../../src/dados/armazenamento';
import type { IdDoCaminho } from '../../src/modelo/hoje';
import { LupaDoTopo, ProvedorDaBuscaDaTela } from '../../src/ui/BuscaDaTela';
import { PaginaDaCampanha } from '../../src/ui/Campanhas';
import { Hoje, type PropostaDoHoje } from '../../src/ui/Hoje';
import { Perfil } from '../../src/ui/MenuDoPerfil';
import { MarcaDoTopo } from '../../src/ui/pecas';
import { MontarPauta } from '../../src/ui/MontarPauta';
import { Producoes } from '../../src/ui/Producoes';
import { CaminhosDoTopo } from '../../src/ui/SeletorDeArea';
import { useMoldura } from '../base/moldura';
import { PAPEIS, TELAS, responderPor } from './servidor';

const nada = () => {};
const ROTEIROS = { abrirEscrito: nada, comecarNovo: nada, abrirRoteiro: nada };
/** A mudança do Hoje de cada proposta. */
const NO_HOJE: Record<string, PropostaDoHoje> = { colunas: 'primeira-coluna', claquete: 'claquete-uma-vez', equipe: 'barra-na-coluna', botao: 'botao-ao-lado' };

/** Só quem cuida da pauta vai ao Montar. */
const noMontarDaPessoa = (tela: string) => (PAPEIS[TELAS[tela].quem].permissoes as string[]).includes('pauta');

function Topo({ tela, atual, identidade, irAoHoje }: { tela: string; atual: IdDoCaminho; identidade: Conexao['eu']; irAoHoje: () => void }) {
  const { area } = PAPEIS[TELAS[tela].quem];
  const arte = area === 'designer' ? { agenda: nada, campanhas: nada, filmes: nada } : {};
  return (
    <header className="barra-topo">
      <MarcaDoTopo hoje={irAoHoje} />
      <CaminhosDoTopo atual={atual} hoje={irAoHoje} producoes={area === 'redator' ? undefined : nada} roteiros={nada} pauta={nada} {...arte} />
      <span className="espaco" />
      <LupaDoTopo />
      <Perfil identidade={identidade} definirPerfil={nada} configuracao={nada} />
    </header>
  );
}

function Tela({ tela, depois, identidade }: { tela: string; depois: boolean; identidade: Conexao['eu'] }) {
  const proposta = tela.split('-')[0];
  // o Distribuir, o Montar e o Ver levam ao Montar a pauta; o Hoje do topo e o voltar trazem de volta
  const [montando, setMontando] = useState<string | null>(null);
  const irAoHoje = () => setMontando(null);
  const topo = (atual: IdDoCaminho): ReactNode => <Topo tela={tela} atual={atual} identidade={identidade} irAoHoje={irAoHoje} />;
  if (proposta === 'edicao') return <Producoes edicao edicaoNoQuadro={depois} topo={topo('producoes')} />;
  if (proposta === 'vencidos') return <Producoes vencidosNaFrente={depois} topo={topo('producoes')} />;
  if (proposta === 'campanha') return <PaginaDaCampanha id="verao" nomeEmCima={depois} topo={topo('campanhas')} voltar={nada} />;
  if (montando !== null) return <MontarPauta topo={topo('pauta')} dia={montando} irPara={setMontando} voltar={irAoHoje} pessoa={identidade ?? undefined} />;
  return <Hoje topo={topo('hoje')} propostas={depois ? [NO_HOJE[proposta]] : []} roteiros={ROTEIROS} montar={noMontarDaPessoa(tela) ? setMontando : undefined} irDoBlocoPendencias={nada} producoes={nada} />;
}

function Prototipo({ conectar }: { conectar: () => Promise<Conexao> }) {
  const { tela, alt } = useMoldura();
  // a tela aparece com a pessoa dela já conectada (as permissões e as praças mudam de uma para outra)
  const [pronta, setPronta] = useState<{ tela: string; identidade: Conexao['eu'] } | null>(null);
  useEffect(() => {
    if (!tela) return;
    let vivo = true;
    responderPor(tela);
    void conectar().then((c) => vivo && setPronta({ tela, identidade: c.eu }));
    return () => {
      vivo = false;
    };
  }, [tela, conectar]);
  if (!pronta) return null;
  return (
    <div data-corpo>
      <Tela key={pronta.tela} tela={pronta.tela} depois={alt === 'Depois'} identidade={pronta.identidade} />
    </div>
  );
}

export default function montar(conectar: () => Promise<Conexao>) {
  createRoot(document.getElementById('raiz')!).render(
    <ProvedorDaBuscaDaTela>
      <Prototipo conectar={conectar} />
    </ProvedorDaBuscaDaTela>,
  );
}
