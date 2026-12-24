/* A Pauta da edição inteira: a tela de hoje (a de `src/ui`, sem mudar nada) e a proposta, no mesmo lugar, com os mesmos
   dados. A barra da moldura troca entre as duas; as telas são os papéis de quem olha. Montar:
   npm run prototipo -- pauta-do-dia */
import { Fragment, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ir, useMoldura } from '../base/moldura';
import { LupaDoTopo, ProvedorDaBuscaDaTela } from '../../src/ui/BuscaDaTela';
import { Perfil } from '../../src/ui/MenuDoPerfil';
import { Pauta } from '../../src/ui/Pauta';
import type { EnderecoDaPauta } from '../../src/ui/pecasDaPauta';
import { MarcaDoTopo } from '../../src/ui/pecas';
import { CaminhosDoTopo } from '../../src/ui/SeletorDeArea';
import { AgendaDaFila } from './AgendaDaFila';
import { DADOS } from './dados';
import { PautaProposta } from './novas/PautaProposta';
import { Servidor, type Estado } from './novas/Servidor';

const PAPEL: Record<string, string> = { admin: 'admin', monta: 'produtor-edicao', editor: 'editor', designer: 'designer', le: 'convidado', agenda: 'designer' };
const ESTADO: Record<string, Estado> = { lendo: 'lendo', falha: 'falha', copia: 'copia', 'sem-para-escalar': 'sem-para-escalar' };
const DIA: Record<string, string> = { cheio: '2026-12-25', 'cheio-editor': '2026-12-25', vazio: '2026-12-27' };
const VER_COMO = [['admin', 'administrador'], ['monta', 'quem monta'], ['editor', 'editor'], ['designer', 'designer'], ['le', 'quem só lê']];
const nada = () => {};

/** Só no protótipo: troca o papel de quem olha (some nas capturas). */
function VerComo({ tela }: { tela: string }) {
  if (location.hash.includes('captura=1')) return null;
  return (
    <p className="dica">
      protótipo, ver como
      {VER_COMO.map(([id, nome]) => (
        <Fragment key={id}>
          {' · '}
          <button type="button" className="botao-texto" aria-pressed={id === tela} disabled={id === tela} onClick={() => ir(id)}>
            {nome}
          </button>
        </Fragment>
      ))}
    </p>
  );
}

function Topo({ atual }: { atual: 'pauta' | 'agenda' }) {
  return (
    <header className="barra-topo">
      <MarcaDoTopo hoje={nada} />
      <CaminhosDoTopo atual={atual} dentro={false} hoje={nada} agenda={() => ir('agenda')} producoes={nada} campanhas={nada} roteiros={nada} pauta={() => ir('admin')} />
      <span className="espaco" />
      <LupaDoTopo />
      <Perfil identidade={{ email: 'pessoa.exemplo@exemplo.com', nome: 'Pessoa Exemplo', origem: 'acesso' }} definirPerfil={nada} configuracao={nada} />
    </header>
  );
}

function APauta({ papel, alt, inicio }: { papel: string; alt: string | null; inicio: EnderecoDaPauta }) {
  const [onde, setOnde] = useState<EnderecoDaPauta>(inicio);
  const montar = papel === 'admin' || papel === 'monta' ? nada : undefined;
  const topo = <Topo atual="pauta" />;
  if (alt === 'hoje' || !alt) return <Pauta {...onde} irPara={setOnde} voltar={nada} topo={topo} montar={montar} />;
  return <PautaProposta {...onde} irPara={setOnde} topo={topo} montar={montar} sinal={alt === 'relogio' ? 'relogio' : 'bolinha'} />;
}

function Prototipo() {
  const { tela, alt, cena } = useMoldura();
  if (!tela) return null;
  if (tela === 'agenda')
    return (
      <Servidor com={DADOS} como="designer" estado="normal">
        <AgendaDaFila topo={<Topo atual="agenda" />} />
      </Servidor>
    );
  return (
    <Servidor com={DADOS} como={PAPEL[tela]} estado={ESTADO[cena ?? ''] ?? 'normal'}>
      <VerComo tela={tela} />
      <APauta key={tela} papel={tela} alt={alt} inicio={{ dia: DIA[cena ?? ''] }} />
    </Servidor>
  );
}

createRoot(document.getElementById('raiz')!).render(
  <ProvedorDaBuscaDaTela>
    <Prototipo />
  </ProvedorDaBuscaDaTela>,
);
