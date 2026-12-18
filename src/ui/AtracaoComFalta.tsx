import { useState, type ReactNode } from 'react';
import type { PastaDaArea } from '../modelo/atracoesDaConfiguracao';
import { pastaDaAtracao, type caminhosNoSistema } from '../modelo/caminhoDasPendencias';
import { fimDoCaminho } from '../modelo/caminhosDoCard';
import type { AtracaoDasPendencias, FaltaDaAtracao, GravarNaAtracao, ValoresDaAtracao } from '../modelo/faltasDasAtracoes';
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

/** Uma gravação desta janela: o que foi gravado, o passo dos Resolvidos que a desfaz e, no caminho, o de rede que o
    cadastro calculou (o que o cartão mostra). */
export type Gravado = GravarNaAtracao & { passo: string; gravado?: string };

/** O que o servidor respondeu à gravação: o passo (e o caminho de rede gravado), a conferência do "Usar mesmo assim",
    ou nada (recusado). */
export type RespostaDaAtracao = { passo: string; gravado?: string } | { conferir: string } | null;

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
 * "corrigir", que devolve o campo com o que tinha sido gravado). `caminhos`: os caminhos no sistema de quem vê (a troca
 * e o autocompletar). `ocupado`: um passo do cartão está indo; `recusa`, a resposta do servidor ao último.
 * `jaGravados`: o que o cartão começa mostrando como gravado (a Vitrine).
 */
export function AtracaoComFalta({ atracao: a, categorias, caminhos, ocupado = false, recusa, gravar, desfazer, jaGravados = [] }: { atracao: AtracaoDasPendencias; categorias: readonly string[]; caminhos: ReturnType<typeof caminhosNoSistema>; ocupado?: boolean; recusa?: string; jaGravados?: Gravado[]; gravar: (g: GravarNaAtracao, mesmoAssim: boolean) => Promise<RespostaDaAtracao>; desfazer: (passo: string) => Promise<boolean> }) {
  const [aberta, setAberta] = useState(false);
  const [gravados, setGravados] = useState<Gravado[]>(jaGravados);
  /** o que o "corrigir" devolve a cada campo */
  const [iniciais, setIniciais] = useState<Partial<ValoresDaAtracao>>({});
  const temContexto = a.keys.length > 0 || a.claquetes.length > 0 || a.ligaveis.length > 0;
  const faltam = a.faltas.map((f) => f.campo);
  const feitos = gravados.filter((g) => !faltam.includes(g.campo));

  const gravarNoCartao = async (g: GravarNaAtracao, mesmoAssim = false): Promise<RespostaDaAtracao> => {
    const r = await gravar(g, mesmoAssim);
    if (r && 'passo' in r) {
      setGravados((l) => [...l.filter((x) => x.campo !== g.campo), { ...g, passo: r.passo, gravado: r.gravado }]);
      setIniciais(({ [g.campo]: _, ...outros }) => outros);
    }
    return r;
  };
  const corrigir = async (g: Gravado) => {
    if (!(await desfazer(g.passo))) return;
    setGravados((l) => l.filter((x) => x.passo !== g.passo));
    setIniciais((i) => ({ ...i, [g.campo]: g.valor }));
  };

  /** O caminho que falta, no sistema de quem vê: a parte certa e, logo depois dela, a pasta com o nome da atração. */
  const faltaDoCaminho = (f: FaltaDaAtracao & { campo: PastaDaArea }) => {
    const palpite = f.palpite && { ...f.palpite, valor: caminhos.noSistema(f.palpite.valor) };
    const gravarCaminho = async (valor: string) => {
      const r = await gravarNoCartao({ campo: f.campo, valor });
      return !!r && 'passo' in r;
    };
    return <FaltaDoCaminho de={a.nome} campo={f.campo} palpite={palpite} primeira={palpite && pastaDaAtracao(palpite.valor, a.nome, caminhos.referencias)} referencias={caminhos.referencias} inicial={iniciais[f.campo]} ocupado={ocupado} gravar={gravarCaminho} />;
  };
  /** A falta de cada campo, no controle que a edita. */
  const falta = (f: FaltaDaAtracao): ReactNode => {
    switch (f.campo) {
      case 'keys':
        return <FaltaDasKeys de={a.nome} palpite={f.palpite} inicial={iniciais.keys} ocupado={ocupado} gravar={async (valor, mesmoAssim) => conferencia(await gravarNoCartao({ campo: 'keys', valor }, mesmoAssim))} />;
      case 'categoria':
        return <FaltaDaCategoria de={a.nome} palpite={f.palpite} categorias={categorias} ocupado={ocupado} gravar={(valor) => void gravarNoCartao({ campo: 'categoria', valor })} />;
      default:
        return faltaDoCaminho(f);
    }
  };
  /** O valor gravado de cada campo. */
  const valor = (g: Gravado): ReactNode => {
    switch (g.campo) {
      case 'keys':
        return <Keys keys={g.valor} />;
      case 'categoria':
        return <span className="pd-valor">{g.valor}</span>;
      default:
        return <CaminhoGravado caminho={caminhos.noSistema(g.gravado ?? g.valor)} />;
    }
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
                {valor(x.g)}
              </FaltaGravada>
            ) : (
              falta(x.f)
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

/** A resposta como as keys leem: a conferência do "Usar mesmo assim", ou nada. */
const conferencia = (r: RespostaDaAtracao): Gravou => (r && 'conferir' in r ? { conferir: r.conferir } : null);
