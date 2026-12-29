import { Children, isValidElement, useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Riscado } from './Riscado';
import { temConector, type ForaDoAr } from '../dados/armazenamento';
import { FLUXOS_DO_N8N, nomeComparavel, type ConferenciaDasPracas } from '../modelo/ligarPeloNome';
import { useFecharFora } from './BalaoDeEscolha';
import { useFocoNoDialogo, useQueSai } from './porCima';
import { Icone, type NomeIcone } from './icones';
import { CabecaQueRecolhe } from './ArtesQueRecolhem';
import { useTelaDeCelular } from './faixa';
import { ICONES_DA_PRACA, iconeDoSelo } from './SeloDaPraca';
import { BolinhaDeEstado } from './pecas';
import { Vagas } from './vagas';
import type { ResumoDaPagina } from './ColunaDaConfiguracao';
import { TituloDaPagina } from './TituloDaPagina';
import { TextoDaBolinha } from './TextoDaBolinha';
import { horaCurta } from '../modelo/prazo';
import './configuracao.css';

/* As peças que as páginas da Configuração dividem (#218): o topo de cada seção (o título, o "?", a linha de estado e
   o "ver tudo"), o cartão de exceção, a linha de fora do ar e a conferência antes de salvar. */

const doisDigitos = (n: number) => String(n).padStart(2, '0');
/** Quando foi, curto (o Histórico, a última leitura de quem está fora do ar): "hoje, 10h12", "ontem, 16h05", "21/11, 9h30" (de outro ano, "21/11/2025, 9h30"). */
export function quandoFoi(em: string, agora = new Date()): string {
  const d = new Date(em);
  if (Number.isNaN(d.getTime())) return '';
  const hora = horaCurta(`${d.getHours()}:${doisDigitos(d.getMinutes())}`);
  const dia = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dias = Math.round((dia(agora) - dia(d)) / 86_400_000);
  if (dias === 0) return `hoje, ${hora}`;
  if (dias === 1) return `ontem, ${hora}`;
  const data = `${doisDigitos(d.getDate())}/${doisDigitos(d.getMonth() + 1)}${d.getFullYear() === agora.getFullYear() ? '' : `/${d.getFullYear()}`}`;
  return `${data}, ${hora}`;
}

export { plural } from './util';

/** O e-mail que faz as vezes do nome passa para a linha de baixo depois do "@", sem partir o que cabe. */
export const quebraNoArroba = (nome: string) => {
  const depois = nome.indexOf('@') + 1;
  return depois ? (
    <>
      {nome.slice(0, depois)}
      <wbr />
      {nome.slice(depois)}
    </>
  ) : (
    nome
  );
};

export const comForaDoAr = (resumo: string, f: ForaDoAr | undefined) => (f ? `${resumo} · ${f.servico} fora do ar` : resumo);

/** A linha curta de quando o Trello ou o Teable está fora do ar (#79): desde quando, de quando são os nomes, e que
    mudar fica travado até ele voltar. */
export function LinhaForaDoAr({ f, travado = 'Mudar fica travado' }: { f: { servico: string; desde: string; lidoEm?: string }; travado?: string }) {
  const lido = f.lidoEm === undefined ? '' : f.lidoEm ? ` Vale a última leitura (${quandoFoi(f.lidoEm)}).` : ' Sem nenhuma leitura guardada.';
  return (
    <p className="cfg-fora" role="status" data-servico={f.servico}>
      <Icone nome="cadeado" tam={14} />
      <span>
        <b>O {f.servico} não responde</b> desde {quandoFoi(f.desde)}.{lido} {travado} até ele voltar.
      </span>
    </p>
  );
}

/** A linha de estado de um grupo (a bolinha e o texto); no celular, o grupo que se muda no computador diz isso nela. */
function EstadoDoGrupo({ cor, resumo, noComputador }: { cor: 'ok' | 'tem' | 'falta'; resumo: string; noComputador: boolean }) {
  if (!resumo && !noComputador) return null;
  return (
    <span className={`cfg-estado ${cor}`}>
      {/* o texto num só bloco, para quebrar como uma frase ao lado da bolinha */}
      <span>
        {resumo}
        {noComputador && <span className="cfg-no-computador">{resumo ? ' · ' : ''}mudar no computador</span>}
      </span>
    </span>
  );
}

/** Um grupo da Configuração: o cartão de grupo do Hoje (`cartao-do-grupo`) com a `CabecaQueRecolhe` (o ícone, o
    título, a `Conta`, o "?", o `extra` na ponta, a seta e a linha de estado) e o corpo que dobra. Sem corpo, sem seta:
    a cabeça fica só com o estado e o `extra` (o "Abrir" de uma página à parte). `mudaNoComputador`: no celular, a
    linha de estado diz que mudar é no computador. */
export function SecaoDaConfiguracao({ id, secao, grupo, titulo, icone, conta, ajuda, cor = 'ok', resumo = '', extra, mudaNoComputador = false, className, rotulo, children }: { id: string; secao?: string; /** o `data-grupo` (os grupos da Correção de grafia) */ grupo?: string; titulo: string; icone: NomeIcone; conta?: { n: number; rotulo: string }; ajuda: string; cor?: 'ok' | 'tem' | 'falta'; resumo?: string; extra?: ReactNode; mudaNoComputador?: boolean; className?: string; rotulo?: string; children?: ReactNode }) {
  const [recolhido, setRecolhido] = useState(false);
  const celular = useTelaDeCelular();
  const temCorpo = Children.toArray(children).some(Boolean);
  const corpo = `${id}-corpo`;
  return (
    <section className={`cfg-secao cartao-do-grupo${className ? ` ${className}` : ''}`} aria-labelledby={rotulo ? undefined : id} aria-label={rotulo} data-secao={secao ?? id.replace(/^cfg-/, '')} data-grupo={grupo} data-recolhido={(temCorpo && recolhido) || undefined}>
      <CabecaQueRecolhe
        id={id}
        corpo={corpo}
        titulo={titulo}
        icone={icone}
        n={conta?.n}
        rotuloDaConta={conta?.rotulo}
        ajuda={ajuda}
        extra={
          extra && (
            // a ação na ponta não recolhe o cartão
            <span className="cfg-cabeca-acao" onClick={(e) => e.stopPropagation()}>
              {extra}
            </span>
          )
        }
        estado={<EstadoDoGrupo cor={cor} resumo={resumo} noComputador={celular && mudaNoComputador} />}
        seta={temCorpo ? 'na-ponta' : 'nenhuma'}
        recolhido={temCorpo && recolhido}
        alternar={() => setRecolhido((r) => !r)}
      />
      {temCorpo && (
        <div className="cfg-secao-corpo" id={corpo} inert={recolhido || undefined}>
          {children}
        </div>
      )}
    </section>
  );
}

/** O "ver tudo" na ponta da cabeça de um grupo (null: sem o que mostrar). */
export function VerTudo({ aberto, alternar }: { aberto: boolean; alternar: () => void }) {
  return (
    <button type="button" className="cfg-ver-tudo" aria-expanded={aberto} onClick={alternar}>
      {aberto ? 'esconder' : 'ver tudo'} <Icone nome="baixo" tam={13} style={{ transform: aberto ? 'rotate(180deg)' : undefined }} />
    </button>
  );
}

/** A lista dos cartões de exceção (os `CartaoDeExcecao`, cada um com a sua `key`): o resolvido fecha a vaga e o que
    aparece abre (#261). */
export function ListaDeExcecoes({ children }: { children: ReactNode }) {
  const cartoes = Children.toArray(children).filter(isValidElement) as ReactElement[];
  return (
    <ul className="cfg-excecoes">
      <Vagas como="li" itens={cartoes} chave={(c) => String(c.key)}>
        {(c) => c}
      </Vagas>
    </ul>
  );
}

/** O aviso da Configuração (#330), a peça única de toda página dela: o "!" no círculo, o título e o detalhe, no fundo
    levemente tingido, sem faixa. A exceção das ligações é o problema (com "Escolher") ou o ligado à mão (com
    "desfazer"); sem as ações, só consulta (o aviso do topo do Sistema, #368). Opções:
    `children` vai entre o título e o detalhe (a lista das tabelas que faltam), `papel` dá o role (o alerta do topo) e
    `className` marca o lugar. */
export function CartaoDeExcecao({ chave, mao = false, dobro = false, titulo, detalhe, escolher, desfazer, papel, className, children }: { chave: string; mao?: boolean; dobro?: boolean; titulo: ReactNode; detalhe?: ReactNode; escolher?: (ancora: DOMRect) => void; desfazer?: () => void; papel?: 'alert' | 'note' | 'status'; className?: string; children?: ReactNode }) {
  return (
    <div className={`cfg-exc ${mao ? 'mao' : 'problema'}${className ? ` ${className}` : ''}`} data-chave={chave} role={papel}>
      <span className="cfg-exc-ico" aria-hidden>
        <Icone nome={mao ? 'mao' : dobro ? 'duplicar' : 'atencao'} tam={14} traco={2.2} />
      </span>
      <span className="cfg-exc-texto">
        <strong>{titulo}</strong>
        {children}
        {detalhe && <span>{detalhe}</span>}
      </span>
      {mao
        ? desfazer && (
            <button type="button" className="botao-texto" onClick={desfazer}>
              desfazer
            </button>
          )
        : escolher && (
            <button type="button" className="botao" onClick={(e) => escolher(e.currentTarget.getBoundingClientRect())}>
              Escolher
            </button>
          )}
    </div>
  );
}

/** A praça nova que os fluxos do n8n ainda não conhecem (eles têm as praças escritas dentro): o aviso da Configuração,
    na página Trello e praças e na conferência antes de salvar. */
export function AvisoDoN8n({ siglas }: { siglas: string[] }) {
  // #437: sem o n8n, não há fluxo para ajustar
  if (!temConector('n8n')) return null;
  return <CartaoDeExcecao chave="n8n" className="cfg-n8n" papel="note" titulo={`O n8n ainda não conhece ${siglas.join(' e ')}`} detalhe={`ajustar: ${FLUXOS_DO_N8N.join(' · ')}`} />;
}

/** O "?" de cada seção: a explicação fica aqui, não na tela. */
export function Ajuda({ nome, texto }: { /** o nome da seção, no nome do botão (#628) */ nome: string; texto: string }) {
  const [aberta, setAberta] = useState(false);
  const caixa = useRef<HTMLSpanElement>(null);
  const fechar = useCallback(() => setAberta(false), []);
  useFecharFora(caixa, aberta, fechar);
  const queSai = useQueSai<HTMLSpanElement>();
  return (
    <span className="cfg-ajuda" ref={caixa}>
      <button type="button" aria-label={`O que é ${nome}?`} aria-expanded={aberta} onClick={() => setAberta((v) => !v)}>
        <TextoDaBolinha texto="?" />
      </button>
      {aberta && (
        <span ref={queSai} className="cfg-ajuda-texto" role="note">
          {texto}
        </span>
      )}
    </span>
  );
}


export const COMO_FOI: Record<string, string> = { nenhum: 'não achado', dobro: 'em dobro', sumiu: 'sumiu', arquivada: 'arquivada', tipo: 'tipo errado' };
export const COR_DA_OPCAO: Record<string, string> = { green: 'verde', yellow: 'amarela', orange: 'laranja', red: 'vermelha', purple: 'roxa', blue: 'azul', sky: 'celeste', lime: 'lima', pink: 'rosa', black: 'preta' };

/* ---------- conferir e salvar ---------- */

/** O título da página da Configuração, pronto para receber o foco quando não há mais aonde voltar. */
export function tituloParaOFoco() {
  const titulo = document.querySelector<HTMLElement>('main.cfg .titulo-da-pagina');
  titulo?.setAttribute('tabindex', '-1');
  return titulo;
}

export function DialogoDeConferir({
  conferencia,
  novas,
  voltar,
  salvar,
  volta,
}: {
  conferencia: { estado: 'conferindo' } | { estado: 'pronta'; r: ConferenciaDasPracas; salvando?: boolean };
  novas: string[];
  voltar: () => void;
  salvar: () => void;
  /** acha quem recebe o foco ao fechar: a barra do "Conferir e salvar" sai com o diálogo aberto e volta outra */
  volta?: () => HTMLElement | null;
}) {
  const janela = useRef<HTMLDivElement>(null);
  useFocoNoDialogo(janela, volta);
  useEffect(() => {
    const salvando = conferencia.estado === 'pronta' && conferencia.salvando;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && !salvando && voltar();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [voltar, conferencia]);
  const r = conferencia.estado === 'pronta' ? conferencia.r : null;
  return (
    <div className="cfg-veu">
      <div ref={janela} tabIndex={-1} className="cfg-modal" role="dialog" aria-modal="true" aria-labelledby="cfg-conferir-titulo">
        <div className="cfg-modal-corpo">
          <span className="cfg-modal-rotulo">Conferir</span>
          <h2 id="cfg-conferir-titulo">{!r ? 'Conferindo…' : r.ok ? 'Tudo confere' : 'Não dá para salvar'}</h2>
          {r && (
            <ul className="cfg-checks">
              {r.itens.map((i, k) => (
                  <li key={k} className={i.tipo}>
                    <span className="ico" aria-hidden>
                      {i.tipo === 'ok' ? <BolinhaDeEstado estado="ok" tam="ficha" /> : <Icone nome={i.tipo === 'erro' ? 'fechar' : 'atencao'} tam={12} traco={2.6} />}
                    </span>
                    <span>
                      <strong>{i.titulo}</strong>
                      <small>{i.detalhe}</small>
                    </span>
                  </li>
                ))}
            </ul>
          )}
          {r && r.claquetes && r.claquetes.mudam.length > 0 && (
            <>
              <h3 className="cfg-modal-rotulo">Claquetes que mudam de praça</h3>
              <ul className="cfg-claquetes">
                {r.claquetes.mudam.slice(0, 5).map((c) => (
                  <li key={c.claquete}>
                    <code>{c.claquete}</code>
                    <span>
                      {c.antes} → <b>{c.depois}</b>
                    </span>
                  </li>
                ))}
                {r.claquetes.mudam.length > 5 && <li className="mais">e mais {r.claquetes.mudam.length - 5}</li>}
              </ul>
            </>
          )}
          {r && r.ok && r.muda.length > 0 && (
            <>
              <h3 className="cfg-modal-rotulo">O que muda</h3>
              <table className="cfg-muda">
                <tbody>
                  {r.muda.map((m, k) => (
                    <tr key={k}>
                      <th scope="row">{m.oque}</th>
                      <td className="antes">{m.icone ? <IconeQueMuda id={m.antes} /> : <ValorDeAntes valor={m.antes} />}</td>
                      <td className="seta" aria-hidden>
                        <Icone nome="seta" tam={14} />
                      </td>
                      <td className="depois">{m.icone ? <IconeQueMuda id={m.depois} /> : m.depois}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {r && r.ok && novas.length > 0 && (
            <AvisoDoN8n siglas={novas} />
          )}
        </div>
        <footer>
          <span className="espaco" />
          <button type="button" className="botao" onClick={voltar}>
            Voltar
          </button>
          <button type="button" className="botao primario" disabled={!r?.ok || (conferencia.estado === 'pronta' && conferencia.salvando)} onClick={salvar}>
            {conferencia.estado === 'pronta' && conferencia.salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </footer>
      </div>
    </div>
  );
}


/** O topo de cada página (#218): o título, quem a vê e a linha do resumo: o que pede atenção (em negrito) e o resto
    ("12 pessoas · 10 papéis"). Vazia, a linha não aparece. */
export function CabecaDaPagina({ titulo, quem, resumo, children }: { titulo: string; quem: string; resumo?: ResumoDaPagina; children?: ReactNode }) {
  return (
    <>
      <div className="cfg-cabeca">
        <TituloDaPagina>{titulo}</TituloDaPagina>
        <span className="cfg-so-admin">
          <Icone nome="cadeado" tam={13} /> {quem}
        </span>
        <span className="espaco" />
        {children}
      </div>
      {resumo && (resumo.destaque || resumo.partes.length > 0) && (
        <p className={`cfg-resumo ${resumo.cor}`} role="status">
          {resumo.destaque && <b>{resumo.destaque}</b>}
          {resumo.destaque && resumo.partes.length > 0 && ' · '}
          {resumo.partes.join(' · ')}
        </p>
      )}
    </>
  );
}

/** A busca da página na lupa do topo (#209): o texto casa com algum destes? Vazio casa com tudo. */
export const casaComABusca = (busca: string, ...textos: (string | null | undefined)[]) => {
  const q = nomeComparavel(busca.trim());
  return !q || textos.some((t) => !!t && nomeComparavel(t).includes(q));
};

/** O valor de antes de uma mudança, riscado; sem valor (vazio ou "—", o que não existia), só o "—" apagado, sem o risco
    solto no meio da linha. O mesmo no "o que muda" e no Histórico. */
export function ValorDeAntes({ valor }: { valor: string }) {
  const t = valor.trim();
  return t && t !== '—' ? <Riscado className="apagado">{t}</Riscado> : <span className="apagado sem-antes">—</span>;
}

/** #560: o ícone da praça no "o que muda": o desenho, com o nome na dica e no leitor de tela. */
function IconeQueMuda({ id }: { id: string }) {
  const nome = ICONES_DA_PRACA.find(([i]) => i === id)?.[1] ?? id;
  return (
    <span className="cfg-muda-icone" role="img" title={nome} aria-label={nome}>
      <Icone nome={iconeDoSelo(id)} tam={16} />
    </span>
  );
}
