import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import type { ResumoDaPagina } from './ColunaDaConfiguracao';
import { ListaDePadeiros, PainelDosPadeiros, usePadeiros } from './Padeiros';
import { CabecaDaPagina, plural } from './pecasDaConfiguracao';
import './configuracao.css';

/* A página Padeiros da Configuração (#603), de quem cuida dos cadastros: a lista dos Padeiros e o painel da chave, que
   moravam com as Duplicadas. A coluna mostra a bolinha dos pendentes mesmo com outra página aberta (o `usePadeiros` é
   lido em `Configuracao`). Ligar, trocar e revogar valem também no celular, como valiam. */

export type EstadoDosPadeiros = ReturnType<typeof usePadeiros>;

/** A linha de resumo e a bolinha da coluna: os pendentes pedem você; ligados e revogados só contam. */
export function resumoDosPadeiros(p: EstadoDosPadeiros): ResumoDaPagina {
  if (p.falha && !p.lista) return { n: 0, cor: 'falta', destaque: 'não consegui ler os Padeiros', partes: [] };
  if (!p.lista) return { n: 0, cor: 'ok', destaque: '', partes: ['lendo…'] };
  const n = (e: 'ligada' | 'revogada') => p.lista!.filter((x) => x.estado === e).length;
  return {
    n: p.pendentes,
    cor: p.pendentes ? 'tem' : 'ok',
    destaque: p.pendentes ? plural(p.pendentes, 'pedido pede', 'pedidos pedem') + ' você' : '',
    partes: [plural(n('ligada'), 'ligada', 'ligadas'), plural(n('revogada'), 'revogada', 'revogadas')],
  };
}

export function PaginaDosPadeiros({ p, resumo }: { p: EstadoDosPadeiros; resumo: ResumoDaPagina }) {
  const [busca, setBusca] = useBuscaDaTela();
  return (
    <>
      <CabecaDaPagina titulo="Padeiros" quem="quem cuida dos cadastros" resumo={resumo} celular={false} />
      <BuscaDaTela valor={busca} mudar={setBusca} ativa dica="Buscar usuário, sigla ou designer" rotulo="Buscar nos Padeiros" />
      <div className="cfg-grade cfg-padeiros">
        <section className="lista-cad" aria-label="Padeiros">
          <ListaDePadeiros {...p} busca={busca} />
        </section>
        <PainelDosPadeiros lista={p.lista} />
      </div>
    </>
  );
}
