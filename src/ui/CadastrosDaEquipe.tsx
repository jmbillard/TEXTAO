import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  cadastrar,
  cadastrarDesigner,
  darKey,
  lerCadastros,
  lerMembrosDoTrello,
  mudarDesigner,
  mudarEmailDoCadastro,
  removerCadastro,
  removerDesigner,
  type Cadastros,
  type DesignerCadastro,
  type EditorCadastro,
  type KeyCadastro,
  type MembroDoTrello,
  type RedatorCadastro,
} from '../dados/armazenamento';
import { casaComOTermo } from '../modelo/correcaoDeGrafia';
import { useRelerComARede } from './aoVivo';
import { EscolhaNoBalao } from './BalaoDeEscolha';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { CaixinhaDoDesfazer, useDesfazerAdiado, type Desfazivel } from './desfazer';
import { Icone, type NomeIcone } from './icones';
import { AbaDaLista, BotaoDeIncluir, Interruptor, NadaNaBusca, Vazio } from './pecas';
import { SecaoDaConfiguracao } from './pecasDaConfiguracao';
import { ChipKey, NovaKey, Remover } from './pecasDosCadastros';
import { Vagas } from './vagas';
import { TextoDaBolinha } from './TextoDaBolinha';

/* A aba Cadastros da página Pessoas e papéis (#423, ADR 0013): os designers, os editores e os redatores vivem no
   cadastro do PROMeiro, sem depender do Teable (que, conectado, recebe a cópia). O seletor (a AbaDaLista) troca a
   lista; cada linha tem o nome, o e-mail do login (que liga a pessoa ao cadastro: é ele que deixa o designer pegar um
   card) e, nos editores e redatores, as keys (as mesmas peças das atrações: ChipKey e NovaKey). O designer tem o
   ativo (o Interruptor). Remover some na hora com a caixinha do desfazer; o resto vale na hora, com o desfazer do que
   havia antes. A lupa do topo busca na lista aberta. As atrações ficam na página Atrações.
   Com o Trello conectado (#432), a linha do designer escolhe o membro do quadro (a EscolhaNoBalao, como o designer dos
   Padeiros): é ele que o Pegar põe no card. Sem o Trello, a coluna não aparece. */

type Tipo = 'designers' | 'editores' | 'redatores';
type Pessoa = { id: string; nome: string; email: string; keys?: KeyCadastro[]; ativo?: boolean; membro?: string };
const TIPOS: { id: Tipo; nome: string; icone: NomeIcone; um: string }[] = [
  { id: 'designers', nome: 'Designers', icone: 'arte', um: 'designer' },
  { id: 'editores', nome: 'Editores', icone: 'edicao', um: 'editor' },
  { id: 'redatores', nome: 'Redatores', icone: 'pena', um: 'redator' },
];
const AJUDA_DOS_CADASTROS = 'Os designers, os editores e os redatores. O e-mail do login liga a pessoa ao cadastro; as keys dos editores e dos redatores são as que o PROMeiro reconhece na claquete.';
const iniciaisDe = (nome: string) =>
  nome
    .split(/\s+/)
    .filter(Boolean)
    .map((x) => x[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

/** As pessoas do cadastro, de um tipo, como a lista mostra. */
function pessoasDo(dados: Cadastros, tipo: Tipo): Pessoa[] {
  if (tipo === 'designers') return (dados.designers ?? []).map((d: DesignerCadastro) => ({ id: d.registro, nome: d.nome, email: d.email, ativo: d.ativo, membro: d.idNoTrello }));
  return (dados[tipo] as (EditorCadastro | RedatorCadastro)[]).map((x) => ({ id: x.id, nome: x.nome, email: x.email, keys: x.keys }));
}

export function AbaDosCadastros({ podeMudar, busca, avisar, contou }: { podeMudar: boolean; busca: string; avisar: (t: string) => void; /** quantos há (o número da aba) */ contou?: (n: number) => void }) {
  const [dados, setDados] = useState<Cadastros | null>(null);
  const [falha, setFalha] = useState('');
  const [tipo, setTipo] = useState<Tipo>('designers');
  const [novo, setNovo] = useState<{ nome: string; email: string } | null>(null);
  const [editando, setEditando] = useState<{ id: string; email: string } | null>(null);
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  const { escondidos, desfazer: desfazerAdiado, comDesfazer } = useDesfazerAdiado();
  const reler = () =>
    lerCadastros(true).then(
      (d) => (setDados(d), setFalha(''), contou?.(TIPOS.reduce((n, t) => n + pessoasDo(d, t.id).length, 0))),
      (e: Error) => setFalha(e.message || 'Não consegui ler os cadastros.'),
    );
  useEffect(() => void reler(), []);
  useRelerComARede(!!falha, reler);
  // os membros do quadro (#432): só com o Trello conectado a coluna aparece
  const [membros, setMembros] = useState<MembroDoTrello[] | null>(null);
  useEffect(() => {
    lerMembrosDoTrello().then(
      (r) => setMembros(r.ligado ? r.membros : null),
      () => setMembros(null),
    );
  }, []);
  const comTrello = tipo === 'designers' && !!membros;
  /** As opções do membro: "sem membro", os do quadro e, se for o caso, o que ele tem e saiu do quadro. */
  const opcoesDoMembro = (p: Pessoa) => [
    { id: '', nome: 'sem membro' },
    ...(membros ?? []).map((m) => ({ id: m.id, nome: m.nome, nota: m.usuario ? `@${m.usuario}` : undefined })),
    ...(p.membro && !(membros ?? []).some((m) => m.id === p.membro) ? [{ id: p.membro, nome: 'fora do quadro' }] : []),
  ];
  const nomeDoMembro = (id: string) => (id ? (membros?.find((m) => m.id === id)?.nome ?? 'fora do quadro') : 'sem membro');

  const pode = podeMudar && !!dados;
  const podeApagar = !!dados?.podeApagar;
  const doTipo = TIPOS.find((t) => t.id === tipo)!;
  const todas = dados ? pessoasDo(dados, tipo).filter((p) => !escondidos.includes(p.id)) : [];
  const termo = nomeComparavel(busca.trim());
  const lista = termo ? todas.filter((p) => casaComOTermo(termo, p.nome, p.email, ...(p.keys ?? []).map((k) => k.key))) : todas;

  /** Faz já e oferece o desfazer (o que havia antes); devolve se deu certo. */
  const fazer = async (ida: () => Promise<unknown>, texto: ReactNode, volta?: () => Promise<unknown>) => {
    try {
      await ida();
      await reler();
      if (volta) setCaixinha({ id: Date.now(), texto, desfazer: () => void volta().then(reler, (e: Error) => avisar(e.message)).finally(() => setCaixinha(null)), fechar: () => setCaixinha(null) });
      return true;
    } catch (e) {
      avisar((e as Error).message || 'Não consegui gravar.');
      // sem resposta, pode ter gravado: a lista do servidor é que diz
      await reler();
      return false;
    }
  };
  const mudarEmail = (p: Pessoa, email: string) =>
    tipo === 'designers'
      ? fazer(() => mudarDesigner(p.id, { email }), <><b>{p.nome}</b>: {email || 'sem e-mail'}.</>, () => mudarDesigner(p.id, { email: p.email }))
      : fazer(() => mudarEmailDoCadastro(tipo, p.id, email), <><b>{p.nome}</b>: {email || 'sem e-mail'}.</>, () => mudarEmailDoCadastro(tipo, p.id, p.email));
  const remover = (p: Pessoa) =>
    comDesfazer(p.id, <><b>{p.nome}</b> saiu dos {doTipo.nome.toLowerCase()}.</>, async () => {
      try {
        if (tipo === 'designers') await removerDesigner(p.id);
        else await removerCadastro(tipo, p.id);
      } catch (e) {
        avisar((e as Error).message || 'Não consegui remover.');
      }
      await reler();
    });
  const incluir = async (e: FormEvent) => {
    e.preventDefault();
    if (!novo?.nome.trim()) return;
    const dadosNovos = { nome: novo.nome.trim(), ...(novo.email.trim() ? { email: novo.email.trim() } : {}) };
    const ok = await fazer(() => (tipo === 'designers' ? cadastrarDesigner(dadosNovos) : cadastrar(tipo, dadosNovos).then((r) => (novo.email.trim() ? mudarEmailDoCadastro(tipo, r.id, novo.email.trim()) : r))), null);
    if (ok) {
      avisar(`${dadosNovos.nome} entrou nos ${doTipo.nome.toLowerCase()}.`);
      setNovo(null);
    }
  };

  return (
    <SecaoDaConfiguracao
      id="cfg-cadastros"
      className="cfg-cadastros-aba"
      icone="lista"
      titulo="Cadastros"
      ajuda={AJUDA_DOS_CADASTROS}
      mudaNoComputador
      extra={
        pode && !novo && (
          <BotaoDeIncluir className="cfg-mais-pessoa" onClick={() => setNovo({ nome: '', email: '' })}>
            + {doTipo.um[0].toUpperCase() + doTipo.um.slice(1)}
          </BotaoDeIncluir>
        )
      }
    >
      {falha && <p className="cfg-falha">{falha}</p>}
      <div className="abas-cad cfg-cad-tipos" role="tablist" aria-label="Designers, editores e redatores">
        {TIPOS.map((t) => (
          <AbaDaLista key={t.id} nome={t.nome} icone={<Icone nome={t.icone} tam={16} />} aba={{ ativa: tipo === t.id, total: dados ? pessoasDo(dados, t.id).length : 0, abrir: () => (setTipo(t.id), setNovo(null), setEditando(null)) }} />
        ))}
      </div>
      {novo && (
        <form className="cfg-pessoa-email cfg-cad-novo" onSubmit={incluir}>
          <input type="text" aria-label="Nome" placeholder="Nome" value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} autoFocus />
          <input type="email" aria-label="E-mail do login" placeholder="e-mail do login (liga ao PROMeiro)" value={novo.email} onChange={(e) => setNovo({ ...novo, email: e.target.value })} />
          <button className="botao primario" disabled={!novo.nome.trim()}>
            Cadastrar
          </button>
          <button type="button" className="botao-texto" onClick={() => setNovo(null)}>
            cancelar
          </button>
        </form>
      )}
      <div className={`cfg-tabela-pessoas cfg-tabela-cadastro${comTrello ? ' com-trello' : ''}`} role="table" aria-label={doTipo.nome} aria-rowcount={lista.length + 1}>
        <div className="cfg-tp-cabeca" role="row">
          <span role="columnheader">{doTipo.um}</span>
          <span role="columnheader" className="c-email">
            E-mail do login
          </span>
          {comTrello && (
            <span role="columnheader" className="c-membro">
              Membro do Trello
            </span>
          )}
          <span role="columnheader">{tipo === 'designers' ? 'Ativo' : 'Keys'}</span>
          <span role="columnheader" aria-label="Remover" />
        </div>
        <div className="cfg-tp-corpo" role="rowgroup">
          <Vagas itens={lista} chave={(p) => p.id} vazio={termo ? <NadaNaBusca termo={busca} onde={`nos ${doTipo.nome.toLowerCase()}`} /> : <Vazio pequeno>{dados ? 'ninguém cadastrado' : 'lendo…'}</Vazio>}>
            {(p) => (
              <div className={`cfg-tp-linha${p.ativo === false ? ' inativa' : ''}`} role="row" data-card={p.id} data-cadastro={p.id}>
                <span role="cell" className="c-nome">
                  <span className="cfg-pessoa-av" aria-hidden>
                    <TextoDaBolinha texto={iniciaisDe(p.nome)} />
                  </span>
                  <b>{p.nome}</b>
                </span>
                <span role="cell" className="c-email">
                  {editando?.id === p.id ? (
                    <form
                      className="cfg-cad-email"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const email = editando.email.trim().toLowerCase();
                        setEditando(null);
                        if (email !== p.email) void mudarEmail(p, email);
                      }}
                    >
                      <input type="email" aria-label={`E-mail de ${p.nome}`} value={editando.email} onChange={(e) => setEditando({ id: p.id, email: e.target.value })} onKeyDown={(e) => e.key === 'Escape' && setEditando(null)} autoFocus />
                    </form>
                  ) : pode ? (
                    <button type="button" className="botao-texto cfg-cad-email-botao" onClick={() => setEditando({ id: p.id, email: p.email })}>
                      {p.email || <span className="cfg-cad-sem">sem e-mail</span>}
                    </button>
                  ) : (
                    p.email || <span className="cfg-cad-sem">sem e-mail</span>
                  )}
                </span>
                {comTrello && (
                  <span role="cell" className="c-membro">
                    <EscolhaNoBalao
                      className="cfg-cad-membro"
                      rotulo={`Membro do Trello de ${p.nome}`}
                      titulo="Membro do Trello"
                      vazio="sem membro"
                      valor={p.membro ?? ''}
                      opcoes={opcoesDoMembro(p)}
                      disabled={!pode}
                      escolher={(membro) =>
                        membro !== (p.membro ?? '') &&
                        void fazer(
                          () => mudarDesigner(p.id, { membro }),
                          <>
                            <b>{p.nome}</b>: {nomeDoMembro(membro)} no Trello.
                          </>,
                          () => mudarDesigner(p.id, { membro: p.membro ?? '' }),
                        )
                      }
                    />
                  </span>
                )}
                <span role="cell" className="c-keys">
                  {tipo === 'designers' ? (
                    <Interruptor ligado={p.ativo !== false} travado={pode ? null : 'Só no computador'} rotulo={`${p.nome} ativo`} mudar={(ativo) => void fazer(() => mudarDesigner(p.id, { ativo }), <><b>{p.nome}</b> {ativo ? 'ativo' : 'inativo'}.</>, () => mudarDesigner(p.id, { ativo: !ativo }))}>
                      {p.ativo === false ? 'inativo' : 'ativo'}
                    </Interruptor>
                  ) : (
                    <span className="keys-cad">
                      {(p.keys ?? []).map((k) => (
                        <ChipKey key={k.id} k={k} recem={false} remover={pode && podeApagar ? () => void fazer(() => removerCadastro(tipo, p.id, k.id), <>A key <b className="mono">{k.key}</b> saiu de {p.nome}.</>, () => darKey(tipo, p.id, k.key)) : undefined} />
                      ))}
                      {pode && <NovaKey salvar={(k) => fazer(() => darKey(tipo, p.id, k), null)} />}
                    </span>
                  )}
                </span>
                <span role="cell" className="c-remover">
                  {pode && <Remover pode={podeApagar} nome={p.nome} remover={() => remover(p)} />}
                </span>
              </div>
            )}
          </Vagas>
        </div>
      </div>
      <CaixinhaDoDesfazer caixinha={desfazerAdiado ?? caixinha} />
    </SecaoDaConfiguracao>
  );
}
