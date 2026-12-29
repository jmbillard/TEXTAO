/* A tela da etapa da claquete (Jean, 19/12): o Novo roteiro começa por ela (#/roteiros/novo), e o roteiro que veio dela
   volta para ela com a claquete preenchida (#/roteiros/<id>/claquete). No Novo, o Seguir abre a folha na hora e o
   servidor cria o roteiro por trás (`dados/roteiroNascendo.ts`); no que já existe,
   o Seguir deixa a claquete para a folha gravar (`guardarDaEtapa`). A linha do Novo que ficou sem seguir volta como
   estava (o rascunho, neste navegador). A troca para a folha passa por um véu (rodada 8:
   "seguir para a decupagem faz tudo sambar na tela… deveria ser uma transição clara e suave"). */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { armazenamento } from '../dados/armazenamento';
import { comecarRoteiroNascendo, haRoteiroPorNascer, roteiroNascendo } from '../dados/roteiroNascendo';
import type { ClaqueteDaEtapa } from '../modelo/linhaDaClaquete';
import type { Pessoa } from '../modelo/tipos';
import { EtapaDaClaquete } from './EtapaDaClaquete';
import { claqueteDaMeta, claqueteLembrada, guardarDaEtapa, metaDoRoteiroNovo } from './claqueteDaEtapa';
import { BotaoDeVoltar } from './pecas';
import { abrirNaDecupagem } from './folha/workspaceGuardado';
import { largarOEnterSegurado } from './enterSegurado';

const RASCUNHO = 'promeiro.etapa.rascunho';
const lerRascunho = () => {
  try {
    return localStorage.getItem(RASCUNHO) ?? undefined;
  } catch {
    return undefined;
  }
};
const guardarRascunho = (linha: string) => {
  try {
    if (linha.trim()) localStorage.setItem(RASCUNHO, linha);
    else localStorage.removeItem(RASCUNHO);
  } catch {
    // sem armazenamento, a linha vale até sair da tela
  }
};

export function TelaDaEtapa({
  id,
  topo,
  pessoa,
  voltar,
  rotuloDoVoltar,
  seguiu,
  avisar,
}: {
  /** o roteiro que já existe; sem ele, o Novo */
  id?: string;
  topo: ReactNode;
  pessoa?: Pessoa;
  voltar: () => void;
  rotuloDoVoltar: string;
  /** a etapa terminou: a folha do roteiro abre na mesma vez da tecla, por baixo do véu do app (`VeuDaTroca`) */
  seguiu: (id: string) => void;
  avisar: (t: string) => void;
}) {
  // o roteiro que já existe: a claquete lembrada pela folha (a mais nova), ou a do servidor
  const [inicial, setInicial] = useState<ClaqueteDaEtapa | null | undefined>(() => (id ? claqueteLembrada(id) ?? undefined : null));
  useEffect(() => {
    if (!id || inicial !== undefined) return;
    let vivo = true;
    void armazenamento.ler(id).then((l) => {
      if (!vivo) return;
      if (l.estado === 'ok') setInicial(claqueteDaMeta(l.roteiro.meta));
      else {
        avisar('Não consegui abrir a claquete deste roteiro.');
        voltar();
      }
    });
    return () => {
      vivo = false;
    };
  }, [id, inicial, avisar, voltar]);
  // com um roteiro ainda por nascer, o rascunho é a linha dele: o Novo começa em branco
  const [rascunho] = useState(() => (id || haRoteiroPorNascer() ? undefined : lerRascunho()));
  const seguir = useCallback(
    (c: ClaqueteDaEtapa) => {
      largarOEnterSegurado();
      if (id) {
        guardarDaEtapa(id, c, inicial);
        // o roteiro que o servidor ainda não criou: o Seguir tenta de novo
        roteiroNascendo(id)?.tentarJa();
        return seguiu(id);
      }
      const linha = lerRascunho();
      const novo = comecarRoteiroNascendo(
        { titulo: c.titulo, redator: c.redator, deFora: metaDoRoteiroNovo(c) },
        {
          pessoa,
          aoNascer: () => lerRascunho() === linha && guardarRascunho(''),
          aoFalhar: (e) => avisar(e.message || 'Não consegui começar o roteiro.'),
        },
      );
      // o roteiro novo abre no workspace Decupagem da Dock (como no app de mesa), só ele (#610)
      abrirNaDecupagem(novo);
      seguiu(novo);
    },
    [id, inicial, pessoa, avisar, seguiu],
  );
  return (
    <div className="pagina">
      {topo}
      <main className="tela-da-etapa">
        <BotaoDeVoltar rotulo={rotuloDoVoltar} voltar={voltar} className="etapa-voltar" />
        {inicial !== undefined && (
          <EtapaDaClaquete
            key={id ?? 'novo'}
            inicial={inicial ?? undefined}
            rascunho={rascunho}
            mudouALinha={id ? undefined : guardarRascunho}
            redator={id ? '' : (pessoa?.nome ?? '')}
            seguir={seguir}
            rotuloDoSeguir={id ? 'Seguir para o roteiro' : 'Seguir para a decupagem'}
          />
        )}
      </main>
    </div>
  );
}
