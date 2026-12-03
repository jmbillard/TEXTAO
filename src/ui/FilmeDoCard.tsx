import { useEffect, useState } from 'react';
import { lerBancoDeFilmes, type FilmeDaProducao } from '../dados/armazenamento';
import type { FilmeDaAgenda } from '../modelo/agendaDeFilmes';
import { Icone } from './icones';
import { MenuLigar, SeletorFlutuante } from './pecasDosCadastros';

/* O Filme no card aberto (#441): na Produção de uma sessão de filme, embaixo do pôster (a linha começa na borda
   esquerda dele), numa linha só: o rótulo e o valor lado a lado. O valor é o botão da ficha (o mesmo da atração); o clique abre o seletor de sempre (o `MenuLigar` no `SeletorFlutuante`), com a busca no banco de
   filmes (#420) e o "+ Novo filme" para o título que ainda não está lá. Escolhido, o pôster e o título aparecem no card
   (o pôster só do filme do banco). Só no PROMeiro: nada vai ao Trello nem ao Teable. */

/** O nome do filme como o card escreve: o título e o ano, como o filme da grade ("SHREK (2001)"). */
export const nomeDoFilme = (f: Pick<FilmeDaAgenda, 'titulo' | 'ano'>) => (f.ano ? `${f.titulo} (${f.ano})` : f.titulo);

/** O banco de filmes, lido uma vez por página (o seletor abre na hora da segunda vez). */
let bancoLido: Promise<FilmeDaAgenda[]> | null = null;
const lerOBanco = () => (bancoLido ??= lerBancoDeFilmes().then((b) => b.filmes, (e) => ((bancoLido = null), Promise.reject(e))));

export function FilmeDoCard({ filme, pode, aberto, abrir, fechar, mudar }: { filme: FilmeDaProducao | null; pode: boolean; aberto: boolean; abrir: () => void; fechar: () => void; mudar: (filme: { id?: string; titulo: string } | null) => void }) {
  const [banco, setBanco] = useState<FilmeDaAgenda[] | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    if (!aberto || banco) return;
    let vivo = true;
    lerOBanco().then(
      (l) => vivo && setBanco(l),
      (e) => vivo && setErro(e instanceof Error ? e.message : 'Não li o banco de filmes.'),
    );
    return () => {
      vivo = false;
    };
  }, [aberto, banco]);
  if (!filme && !pode) return null;
  const nomes = [...new Set((banco ?? []).map(nomeDoFilme))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return (
    <div className="cu-filme">
      <span id="pa-rotulo-filme" className="cu-filme-rotulo">
        Filme
      </span>
      <span className="cu-pessoa-lugar">
        <button type="button" className={`cu-valor pa-valor cu-valor-filme${filme ? '' : ' vazio'}`} aria-labelledby="pa-rotulo-filme" aria-expanded={aberto} disabled={!pode} onClick={abrir}>
          <span>{filme ? <TituloComAno titulo={filme.titulo} /> : 'escolher o filme'}</span>
          {pode && <Icone nome="baixo" tam={12} traco={2} />}
        </button>
        <SeletorFlutuante aberto={aberto} className="pa-menu-filme">
          <MenuLigar
            atracoes={nomes}
            ligar={(nome) => {
              const f = (banco ?? []).find((x) => nomeDoFilme(x) === nome);
              fechar();
              mudar(f ? { id: f.id, titulo: nome } : { titulo: nome });
            }}
            nova={(titulo) => {
              fechar();
              if (titulo.trim()) mudar({ titulo: titulo.trim() });
            }}
            fechar={fechar}
            dica="Buscar filme"
            rotuloDaNova="+ Novo filme"
            pedirONome="Título do filme novo"
            pe={
              <>
                {!banco && <p className="cu-balao-nota">{erro || 'Lendo o banco de filmes…'}</p>}
                {filme && (
                  <button
                    type="button"
                    className="pa-desligar"
                    onClick={() => {
                      fechar();
                      mudar(null);
                    }}
                  >
                    Tirar o filme
                  </button>
                )}
              </>
            }
          />
        </SeletorFlutuante>
      </span>
    </div>
  );
}

/** O título do filme com o ano à parte ("O Farol (2019)"): o nome em itálico, o ano de pé e mais claro. */
function TituloComAno({ titulo }: { titulo: string }) {
  const m = /^(.*?)\s*(\(\d{4}\))$/.exec(titulo);
  if (!m) return <>{titulo}</>;
  return (
    <>
      {m[1]} <span className="cu-ano">{m[2]}</span>
    </>
  );
}
