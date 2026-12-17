import { useState, type ReactNode } from 'react';
import { fimDoCaminho, pastaDaAtracao } from '../modelo/caminhoDasPendencias';
import { ehFaltaDoCaminho, type AtracaoDasPendencias, type CampoDoCaminho, type GravarNaAtracao } from '../modelo/faltasDasAtracoes';
import { Dobra } from './ArtesQueRecolhem';
import { FaltaDaCategoria, FaltaDasKeys, FaltaDoCaminho, FaltaGravada, type Gravou } from './Falta';
import { Icone } from './icones';
import { BolinhaDeEstado } from './pecas';
import { ChipKey } from './pecasDosCadastros';
import { SeloDaPraca } from './SeloDaPraca';
import { Vagas } from './vagas';
import './atracaoComFalta.css';

/* Uma atração com falta, na aba Atrações das Pendências (#600): o cartão com o nome e, ao lado, a categoria (a que não
   tem categoria mostra só o nome), as faltas (a `Falta`: as keys, o projeto e o output, #601, e a categoria) e o valor
   gravado agora com "corrigir". Os caminhos aparecem no sistema de quem vê (`caminhos`).
   A atração com mais de uma falta continua na lista depois de gravar uma, e só sai quando a última é resolvida. O nome
   abre o contexto, dentro do cartão: as keys de hoje, as claquetes que chegaram sem achar a atração e as Produções que a
   key liga; sem nada disso, o nome não abre. O cartão guarda o que gravou nesta janela (o "corrigir"); quem chama vai ao
   servidor (o passo das Pendências). */

/** Uma gravação desta janela: o que foi gravado e o passo dos Resolvidos que a desfaz. */
export type Gravado = GravarNaAtracao & { passo: string };

/** O que o servidor respondeu à gravação: o passo, a conferência do "Usar mesmo assim", ou nada (recusado). */
export type RespostaDaAtracao = { passo: string } | { conferir: string } | null;

/** Os caminhos no sistema de quem vê: a troca e o autocompletar (`caminhosNoSistema`). */
export interface CaminhosDeQuemVe {
  noSistema: (caminho: string) => string;
  referencias: readonly string[];
}
const SEM_CAMINHOS: CaminhosDeQuemVe = { noSistema: (c) => c, referencias: [] };

/** O caminho gravado: só o fim, com o caminho inteiro na dica. */
const CaminhoGravado = ({ caminho }: { caminho: string }) => (
  <span className="pd-valor falta-caminho-gravado" title={caminho}>
    {fimDoCaminho(caminho)}
  </span>
);

const Keys = ({ keys }: { keys: readonly string[] }) => (
  <span className="pd-keys">
    {keys.map((k) => (
      <ChipKey key={k} k={{ id: k, key: k }} recem={false} />
    ))}
  </span>
);

/** O contexto para escrever a key: as keys de hoje, as claquetes que chegaram sem achar a atração e as Produções que a
    key liga. */
function ContextoDaAtracao({ atracao: a }: { atracao: AtracaoDasPendencias }) {
  return (
    <div className="pd-contexto">
      {a.keys.length > 0 && (
        <div className="pd-bloco">
          <h4>Keys de hoje</h4>
          <Keys keys={a.keys} />
        </div>
      )}
      {a.claquetes.length > 0 && (
        <div className="pd-bloco">
          <h4>Chegaram sem achar a atração</h4>
          <ul className="pd-lista-simples">
            {a.claquetes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}
      {a.ligaveis.length > 0 && (
        <div className="pd-bloco">
          <h4>{a.ligaveis.length === 1 ? 'A key liga a Produção que espera por ela' : `A key liga ${a.ligaveis.length} Produções que esperam por ela`}</h4>
          <ul className="pd-lista-simples">
            {a.ligaveis.map((p) => (
              <li key={p.id}>
                {p.claquete} <SeloDaPraca praca={p.praca} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/**
 * O cartão da atração com falta. `gravar` vai ao servidor (o passo das Pendências); `desfazer` desfaz um passo dele (o
 * "corrigir", que devolve o campo com o que tinha sido gravado). `ocupado`: um passo do cartão está indo; `recusa`, a
 * resposta do servidor ao último. `jaGravados`: o que o cartão começa mostrando como gravado (a Vitrine).
 */
export function AtracaoComFalta({ atracao: a, categorias, caminhos = SEM_CAMINHOS, ocupado = false, recusa, gravar, desfazer, jaGravados = [] }: { atracao: AtracaoDasPendencias; categorias: readonly string[]; caminhos?: CaminhosDeQuemVe; ocupado?: boolean; recusa?: string; jaGravados?: Gravado[]; gravar: (g: GravarNaAtracao, mesmoAssim: boolean) => Promise<RespostaDaAtracao>; desfazer: (passo: string) => Promise<boolean> }) {
  const [aberta, setAberta] = useState(false);
  const [gravados, setGravados] = useState<Gravado[]>(jaGravados);
  const [inicial, setInicial] = useState<readonly string[] | undefined>();
  /** o caminho que o "corrigir" devolve ao campo */
  const [caminhoInicial, setCaminhoInicial] = useState<Partial<Record<CampoDoCaminho, string>>>({});
  const temContexto = a.keys.length > 0 || a.claquetes.length > 0 || a.ligaveis.length > 0;
  const faltam = a.faltas.map((f) => f.campo);
  const feitos = gravados.filter((g) => !faltam.includes(g.campo));

  const gravarNoCartao = async (g: GravarNaAtracao, mesmoAssim = false): Promise<Gravou> => {
    const r = await gravar(g, mesmoAssim);
    if (r && 'conferir' in r) return { conferir: r.conferir };
    if (r) {
      setGravados((l) => [...l.filter((x) => x.campo !== g.campo), { ...g, passo: r.passo }]);
      if (g.campo === 'keys') setInicial(undefined);
      if (g.campo === 'projeto' || g.campo === 'output') setCaminhoInicial(({ [g.campo]: _, ...outros }) => outros);
    }
    return null;
  };
  const corrigir = async (g: Gravado) => {
    if (!(await desfazer(g.passo))) return;
    setGravados((l) => l.filter((x) => x.passo !== g.passo));
    if (g.campo === 'keys') setInicial(g.valor);
    if (g.campo === 'projeto' || g.campo === 'output') setCaminhoInicial((c) => ({ ...c, [g.campo]: g.valor }));
  };

  /** O caminho que falta, no sistema de quem vê: a parte certa e, logo depois dela, a pasta com o nome da atração. */
  const faltaDoCaminho = (campo: CampoDoCaminho, certo?: string) => {
    const certoAVista = certo && caminhos.noSistema(certo);
    return <FaltaDoCaminho de={a.nome} campo={campo} certo={certoAVista || undefined} primeira={certoAVista ? pastaDaAtracao(certoAVista, a.nome, caminhos.referencias) : undefined} referencias={caminhos.referencias} inicial={caminhoInicial[campo]} ocupado={ocupado} gravar={(valor) => void gravarNoCartao({ campo, valor })} />;
  };
  const nome = (
    <>
      <b>{a.nome}</b>
      {a.categoria && <span className="pd-categoria">{a.categoria}</span>}
    </>
  );
  return (
    <div className="pd-linha" data-linha={a.id}>
      {temContexto ? (
        <button type="button" className="pd-linha-nome" aria-expanded={aberta} onClick={() => setAberta((x) => !x)}>
          {nome}
          <Icone nome="baixo" tam={13} />
        </button>
      ) : (
        <span className="pd-linha-nome pd-so-nome">{nome}</span>
      )}
      <div className="pd-faltas">
        <Vagas itens={[...feitos.map((g) => ({ id: `gravado:${g.campo}`, g })), ...a.faltas.map((f) => ({ id: `falta:${f.campo}`, f }))]} chave={(x) => x.id}>
          {(x): ReactNode =>
            'g' in x ? (
              <FaltaGravada rotulo={x.g.campo} campo={x.g.campo} ocupado={ocupado} corrigir={() => void corrigir(x.g)}>
                {x.g.campo === 'keys' ? <Keys keys={x.g.valor} /> : x.g.campo === 'categoria' ? <span className="pd-valor">{x.g.valor}</span> : <CaminhoGravado caminho={caminhos.noSistema(x.g.valor)} />}
              </FaltaGravada>
            ) : x.f.campo === 'keys' ? (
              <FaltaDasKeys de={a.nome} palpite={x.f.palpite} inicial={inicial} ocupado={ocupado} gravar={(valor, mesmoAssim) => gravarNoCartao({ campo: 'keys', valor }, mesmoAssim)} />
            ) : ehFaltaDoCaminho(x.f) ? (
              faltaDoCaminho(x.f.campo, x.f.certo)
            ) : (
              <FaltaDaCategoria de={a.nome} palpite={x.f.palpite} categorias={categorias} ocupado={ocupado} gravar={(valor) => void gravarNoCartao({ campo: 'categoria', valor })} />
            )
          }
        </Vagas>
      </div>
      {temContexto && (
        <Dobra dobrada={!aberta} className="pd-dobra">
          {aberta && <ContextoDaAtracao atracao={a} />}
        </Dobra>
      )}
      {recusa && (
        <p className="pd-aviso" role="alert">
          <BolinhaDeEstado estado="falta" /> {recusa}
        </p>
      )}
    </div>
  );
}
