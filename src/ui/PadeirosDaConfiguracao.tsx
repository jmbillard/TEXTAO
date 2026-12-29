import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import type { ResumoDaPagina } from './ColunaDaConfiguracao';
import { ListaDePadeiros, ajudaDaChave, usePadeiros } from './Padeiros';

export { usePadeiros };
import { CabecaDaPagina, SecaoDaConfiguracao, plural } from './pecasDaConfiguracao';
import './configuracao.css';

/* A página Padeiros da Configuração (#603), de quem cuida dos cadastros: o cartão da chave, com a lista dos
   Padeiros, que morava com as Duplicadas. A coluna mostra a bolinha dos pendentes mesmo com outra página aberta (o `usePadeiros` é
   lido em `Configuracao`). Ligar, trocar e revogar valem também no celular, como valiam. */

export type EstadoDosPadeiros = ReturnType<typeof usePadeiros>;

/** A linha de resumo e a bolinha da coluna: os pendentes pedem você; ligados e revogados só contam. */
export function resumoDosPadeiros(p: EstadoDosPadeiros): ResumoDaPagina {
  if (p.falha && !p.lista) return { n: 0, cor: 'falta', destaque: 'não consegui ler os Padeiros', partes: [] };
  if (!p.lista) return { n: 0, cor: 'ok', destaque: '', partes: ['lendo…'] };
  const { pendente, ligada, revogada } = p.contagem;
  return {
    n: pendente,
    cor: pendente ? 'tem' : 'ok',
    destaque: pendente ? `${plural(pendente, 'pedido pede', 'pedidos pedem')} você` : '',
    partes: [plural(ligada, 'ligada', 'ligadas'), plural(revogada, 'revogada', 'revogadas')],
  };
}

export function PaginaDosPadeiros({ p, resumo }: { p: EstadoDosPadeiros; resumo: ResumoDaPagina }) {
  const [busca, setBusca] = useBuscaDaTela();
  return (
    <>
      <CabecaDaPagina titulo="Padeiros" quem="quem cuida dos cadastros" resumo={resumo} />
      <BuscaDaTela valor={busca} mudar={setBusca} ativa dica="Buscar usuário, sigla ou designer" rotulo="Buscar nos Padeiros" />
      <div className="cfg-grade cfg-padeiros">
        <SecaoDaConfiguracao id="cfg-padeiros" icone="chave" titulo="Chave do Padeiro" conta={p.lista ? { n: p.lista.length, rotulo: plural(p.lista.length, 'Padeiro', 'Padeiros') } : undefined} ajuda={ajudaDaChave()}>
          <div className="cfg-padeiros-lista" role="region" aria-label="Padeiros">
            <ListaDePadeiros {...p} busca={busca} />
          </div>
        </SecaoDaConfiguracao>
      </div>
    </>
  );
}
