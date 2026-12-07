import { useEffect, useRef, useState, type ReactNode } from 'react';
import { buscarNoBancoDeAtracoes, gruposDoBanco, linhaDaAtracao } from '../modelo/bancoDeAtracoes';
import { SEM_CATEGORIA } from '../modelo/atracoesDaConfiguracao';
import type { AtracaoCadastro } from '../dados/armazenamento';
import { FichaDaAtracaoNoCard, useAtracoes } from './AtracoesDaConfiguracao';
import { emCampo } from './BuscaNaLupa';
import { usePresenca } from './BuscaDasProducoes';
import { CaixinhaDoDesfazer, useDesfazerAdiado } from './desfazer';
import { CapaDoBanco, GradeDoBanco, ItemDoBanco } from './GradeDoBanco';
import { ListaDeAchados } from './ListaDeAchados';
import { Vazio } from './pecas';
import { plural } from './util';
import './bancoDeAtracoes.css';

/* O banco de atrações (#510), uma aba da Agenda da Fila, no modelo do banco de filmes (#420): o
   cadastro inteiro das atrações na grade compacta (a GradeDoBanco), um grupo por categoria que recolhe, com "sem
   categoria" no fim; cada atração com a capa quadrada (#514: a imagem dela, guardada no PROMeiro, ou a capa reserva
   com o ícone e o nome), o nome e as keys. Os grupos recolhidos ficam lembrados por pessoa (#514).
   A lupa do topo busca no banco inteiro (o nome, a categoria e as keys), numa lista no lugar da grade (a
   ListaDeAchados); o clique abre a ficha da atração, a mesma da Configuração › Atrações, com as mesmas permissões. */

/** O id do grupo no DOM: a categoria sem acento, em minúsculas e com hífens; "sem categoria" é "sem". */
const idDaCategoria = (c: string) =>
  c === SEM_CATEGORIA
    ? 'sem'
    : c
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'categoria';

export function BancoDeAtracoes({ busca, setBusca, avisar, celular, topo }: { busca: string; setBusca: (b: string) => void; avisar: (t: string) => void; celular: boolean; /** o topo de quem mostra o banco, com o total de atrações (null enquanto lê) */ topo: (total: number | null) => ReactNode }) {
  const a = useAtracoes(true);
  const { escondidos, desfazer, comDesfazer } = useDesfazerAdiado();
  const [aberta, setAberta] = useState<{ id: string; origem: HTMLElement | null } | null>(null);
  const atracoes = (a.dados?.atracoes ?? []).filter((x) => !escondidos.includes(x.id));
  const grupos = gruposDoBanco(atracoes, a.dados?.categorias ?? []);
  const abrir = (x: AtracaoCadastro, origem: HTMLElement | null) => setAberta({ id: x.id, origem });

  // a busca: com o termo, os achados ficam no lugar da grade (e saem animando); o Esc fora do campo também limpa
  const buscaAtiva = !!busca.trim();
  const presenca = usePresenca(buscaAtiva);
  const achados = buscarNoBancoDeAtracoes(atracoes, busca);
  const limpar = useRef(setBusca);
  limpar.current = setBusca;
  useEffect(() => {
    if (!buscaAtiva || aberta) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && !emCampo(e) && limpar.current('');
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [buscaAtiva, aberta]);

  return (
    <div className="banco-atracoes">
      {topo(a.dados ? atracoes.length : null)}
      {presenca.montado && (
        <ListaDeAchados
          classe="atracoes-busca"
          itens={achados}
          chave={(x) => x.id}
          saindo={presenca.saindo}
          titulo={
            achados.length ? (
              <>
                {plural(achados.length, 'atração', 'atrações')} com <q>{busca.trim()}</q>
              </>
            ) : (
              <>
                Nada com <q>{busca.trim()}</q>
              </>
            )
          }
          dica="no banco inteiro · Esc limpa"
          nada={achados.length ? null : 'nenhuma atração com isso no banco'}
          linha={(x) => <AchadoDaAtracao x={x} abrir={abrir} />}
        />
      )}
      <div className="banco-atracoes-corpo" hidden={presenca.montado}>
        {a.falha && !a.dados ? (
          <p className="banco-atracoes-falha">Não deu para ler o banco de atrações: {a.falha}</p>
        ) : !a.dados ? (
          <p className="banco-atracoes-lendo">Lendo as atrações…</p>
        ) : !atracoes.length ? (
          <Vazio className="nada">nenhuma atração no cadastro</Vazio>
        ) : (
          <GradeDoBanco
            classe="banco-de-atracoes"
            dado="categoria"
            grupos={grupos.map((g) => ({ chave: g.categoria, nome: g.categoria, itens: g.atracoes }))}
            idDoGrupo={idDaCategoria}
            chave={(x) => x.id}
            contar={(n) => plural(n, 'atração', 'atrações')}
            lembrar="atracoes"
            proporcao="quadrada"
            item={(x) => <ItemDoBanco capa={<CapaDoBanco imagem={x.imagem} icone="atracao" nome={x.nome} />} nome={x.nome} linha={linhaDaAtracao(x)} rotulo={x.nome} abrir={(origem) => abrir(x, origem)} />}
          />
        )}
      </div>
      {aberta && <FichaDaAtracaoNoCard a={a} id={aberta.id} origem={aberta.origem} celular={celular} avisar={avisar} fechar={() => setAberta(null)} comDesfazer={comDesfazer} />}
      <CaixinhaDoDesfazer caixinha={desfazer} />
    </div>
  );
}

/** Uma linha da busca: a capa da atração (#516: a imagem dela, a mesma `CapaDoBanco` da grade; sem imagem, o ícone), o nome, as keys e a categoria. O clique abre a ficha, que cresce do ícone. */
function AchadoDaAtracao({ x, abrir }: { x: AtracaoCadastro; abrir: (x: AtracaoCadastro, origem: HTMLElement | null) => void }) {
  const keys = linhaDaAtracao(x);
  return (
    <button type="button" className="prod-achado-abrir atracao-achado" aria-haspopup="dialog" onClick={(e) => abrir(x, e.currentTarget.querySelector<HTMLElement>('.atracao-achado-icone') ?? e.currentTarget)}>
      <span className="atracao-achado-icone" aria-hidden="true">
        <CapaDoBanco imagem={x.imagem} icone="atracao" nome={x.nome} />
      </span>
      <span className="atracao-achado-nome">{x.nome}</span>
      <span className="atracao-achado-keys">{keys}</span>
      <span className="atracao-achado-categoria">{x.categoria.trim() || SEM_CATEGORIA}</span>
    </button>
  );
}
