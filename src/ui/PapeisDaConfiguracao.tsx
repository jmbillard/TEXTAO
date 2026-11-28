import { useState, type ReactNode } from 'react';
import { mudarPapeis, type AcaoNasPessoas, type PapelDoPromeiro, type PessoaComPapel, type PessoasDaConfiguracao } from '../dados/armazenamento';
import { PERMISSOES, PERMISSOES_COM_PRACA, recusaDaHeranca, travada, type Permissao } from '../modelo/papeis';
import { BalaoDeEscolha } from './BalaoDeEscolha';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { CaixinhaDoDesfazer, useDesfazerAdiado, type Desfazivel } from './desfazer';
import { Icone } from './icones';
import { AbaComRabisco, BolinhaDeAviso, Interruptor, NadaNaBusca, Vazio } from './pecas';
import { Vagas } from './vagas';

/* Os papéis e as pessoas na Configuração (#203). Os Papéis: uma aba por papel (a do rabisco, como nos Cadastros), com
   as permissões em interruptores (a mesma peça da Pauta), criar, renomear e apagar (com a caixinha do desfazer). O
   papel de base (#215) se escolhe no mesmo balão do papel das Pessoas: "Tudo do Editor, e mais:", com as que vêm dele
   ligadas e travadas ("vem do Editor") e só as a mais para ligar. As
   Pessoas: quem espera o seu OK e quem tem o OK sem função, cada um resolvido com um toque (dar o OK, escolher o papel
   ou ignorar, com desfazer); a lista de todos, com a lupa, o papel e as praças de cada um; e adicionar alguém antes de
   entrar. No celular, só consulta, como o resto da Configuração. */

const iniciaisDe = (nome: string) =>
  nome
    .split(/[\s@.]+/)
    .filter(Boolean)
    .map((x) => x[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const textoDasPracas = (p: string[] | null) => (p ? p.join(', ') : 'todas');
const nomeDoPapel = (papeis: readonly PapelDoPromeiro[], id: string) => papeis.find((p) => p.id === id)?.nome ?? id;

/* ---------- os papéis ---------- */

export function SecaoDosPapeis({ topo, papeis, podeMudar, mudou, avisar }: { topo: ReactNode; papeis: PapelDoPromeiro[]; podeMudar: boolean; mudou: (p: PapelDoPromeiro[]) => void; avisar: (t: string) => void }) {
  const [aberto, setAberto] = useState(papeis[0]?.id ?? 'admin');
  const [criando, setCriando] = useState(false);
  const [nomeNovo, setNomeNovo] = useState('');
  const [renomeando, setRenomeando] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [escolhendoBase, setEscolhendoBase] = useState<DOMRect | null>(null);
  const { escondidos, desfazer, comDesfazer } = useDesfazerAdiado();
  const visiveis = papeis.filter((p) => !escondidos.includes(p.id));
  const papel = visiveis.find((p) => p.id === aberto) ?? visiveis[0];
  const fazer = async (a: Parameters<typeof mudarPapeis>[0]) => {
    setOcupado(true);
    try {
      const r = await mudarPapeis(a);
      mudou(r.papeis);
      return r.papel ?? null;
    } catch (e) {
      avisar(e instanceof Error ? e.message : String(e));
      return null;
    } finally {
      setOcupado(false);
    }
  };
  const apagar = (p: PapelDoPromeiro) => {
    const outro = visiveis.find((x) => x.id !== p.id);
    if (outro) setAberto(outro.id);
    comDesfazer(p.id, <><b>{p.nome}</b> apagado{p.pessoas ? `: ${p.pessoas === 1 ? 'quem tinha fica Convidado' : `as ${p.pessoas} pessoas ficam Convidadas`}` : ''}.</>, async () => {
      await fazer({ acao: 'apagar', papel: p.id });
    });
  };
  return (
    <section className="cfg-secao cfg-papeis" aria-labelledby="cfg-papeis" data-secao="papeis">
      {topo}
      <div className="cfg-secao-corpo">
        <div className="abas-cad cfg-abas-papeis" role="tablist" aria-label="Papéis">
          <Vagas eixo="x" itens={visiveis} chave={(p) => p.id}>
            {(p) => <AbaComRabisco nome={p.nome} mostrarNome aba={{ ativa: p.id === papel?.id, total: p.pessoas, abrir: () => (setAberto(p.id), setRenomeando(null)) }} />}
          </Vagas>
          {podeMudar &&
            (criando ? (
              <form
                className="cfg-papel-novo"
                onSubmit={(e) => {
                  e.preventDefault();
                  void fazer({ acao: 'criar', nome: nomeNovo, permissoes: ['ver'] }).then((p) => {
                    if (!p) return;
                    setCriando(false);
                    setNomeNovo('');
                    setAberto(p.id);
                    avisar(`${p.nome} criado: marque o que ele pode.`);
                  });
                }}
              >
                <input autoFocus value={nomeNovo} onChange={(e) => setNomeNovo(e.target.value)} placeholder="Designer 4" aria-label="Nome do papel novo" maxLength={40} />
                <button className="botao primario" disabled={!nomeNovo.trim() || ocupado}>Criar</button>
                <button type="button" className="botao-texto" onClick={() => setCriando(false)}>cancelar</button>
              </form>
            ) : (
              <button type="button" className="botao-texto cfg-mais-papel" onClick={() => setCriando(true)}>
                + Novo papel
              </button>
            ))}
        </div>
        {papel && (
          <div className="cfg-papel" key={papel.id} data-papel={papel.id}>
            <header className="cfg-papel-topo">
              {renomeando === papel.id ? (
                <form
                  className="cfg-papel-nome"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const nome = String(new FormData(e.currentTarget).get('nome') ?? '');
                    void fazer({ acao: 'renomear', papel: papel.id, nome }).then((p) => p && setRenomeando(null));
                  }}
                >
                  <input name="nome" autoFocus defaultValue={papel.nome} aria-label={`Novo nome de ${papel.nome}`} maxLength={40} onKeyDown={(e) => e.key === 'Escape' && setRenomeando(null)} />
                  <button className="botao primario" disabled={ocupado}>Salvar</button>
                  <button type="button" className="botao-texto" onClick={() => setRenomeando(null)}>cancelar</button>
                </form>
              ) : (
                <h3>
                  {papel.nome}
                  {podeMudar && (
                    <button type="button" className="cfg-lapis" aria-label={`Renomear ${papel.nome}`} title="Renomear" onClick={() => setRenomeando(papel.id)}>
                      <Icone nome="lapis" tam={14} />
                    </button>
                  )}
                </h3>
              )}
              <span className="cfg-papel-conta">{papel.pessoas === 1 ? '1 pessoa' : `${papel.pessoas} pessoas`}</span>
              <span className="espaco" />
              {podeMudar && !papel.fixo && (
                <button type="button" className="botao-texto cfg-apagar-papel" disabled={ocupado} onClick={() => apagar(papel)}>
                  apagar o papel
                </button>
              )}
              {papel.fixo && <span className="cfg-papel-fixo" title="Este papel não se apaga">{papel.id === 'convidado' ? 'quem não tem outro' : papel.id === 'admin' ? 'protegido' : 'inicial'}</span>}
            </header>
            {papel.id === 'convidado' && <p className="cfg-nota">O Convidado não mexe em nada: com o OK, vê tudo; sem ele, espera na tela de espera. O OK de cada um se dá em Pessoas.</p>}
            {papel.id !== 'convidado' && papel.id !== 'admin' && (
              <p className="cfg-papel-base">
                {papel.herda ? 'Tudo do ' : 'Sem papel de base '}
                <button type="button" className="cfg-papel-da-pessoa" aria-haspopup="dialog" aria-label={`O papel de base de ${papel.nome}: ${papel.herda ? nomeDoPapel(papeis, papel.herda) : 'nenhum'}`} disabled={!podeMudar || ocupado} onClick={(e) => setEscolhendoBase(e.currentTarget.getBoundingClientRect())}>
                  {papel.herda ? nomeDoPapel(papeis, papel.herda) : 'escolher'}
                  {podeMudar && <Icone nome="baixo" tam={12} />}
                </button>
                {papel.herda && ', e mais:'}
              </p>
            )}
            <ul className="cfg-permissoes" aria-label={`O que ${papel.nome} pode`}>
              {PERMISSOES.map((p, i) => {
                const herdada = papel.herdadas.includes(p.id);
                const daBase = herdada && papel.herda ? `vem do ${nomeDoPapel(papeis, papel.herda)}` : null;
                const trava = travada(papel.id, p.id) ?? daBase;
                const ligada = papel.permissoes.includes(p.id);
                return (
                  <li key={p.id} style={{ animationDelay: `${Math.min(i, 12) * 18}ms` }} data-permissao={p.id} data-herdada={herdada || undefined}>
                    <Interruptor
                      ligado={ligada}
                      travado={trava ?? (!podeMudar ? 'No celular, só consulta.' : ocupado ? 'Salvando…' : null)}
                      mudar={(liga) => void fazer({ acao: 'permissao', papel: papel.id, permissao: p.id as Permissao, liga })}
                      descricao={
                        <>
                          {p.oque}
                          {PERMISSOES_COM_PRACA.includes(p.id) && <span className="cfg-com-praca"> · na praça de cada pessoa</span>}
                          {daBase && <span className="cfg-da-base"> · {daBase}</span>}
                        </>
                      }
                    >
                      {p.nome}
                    </Interruptor>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
      {escolhendoBase && papel && (
        <BalaoDeEscolha
          titulo={`O papel de base de ${papel.nome}`}
          ancora={escolhendoBase}
          opcoes={[
            { id: '', nome: 'sem base', nota: 'só as que ligar', desligada: false },
            ...visiveis
              .filter((p) => p.id !== papel.id && p.id !== 'admin' && p.id !== 'convidado')
              .map((p) => {
                const recusa = recusaDaHeranca(papel.id, p.id, papeis);
                return { id: p.id, nome: p.nome, nota: recusa ?? `${p.permissoes.length} permissões`, desligada: !!recusa };
              }),
          ]}
          candidatos={[]}
          atuais={[papel.herda ?? '']}
          emOrdem
          escolher={(id) => {
            setEscolhendoBase(null);
            if (id === (papel.herda ?? '')) return;
            void fazer({ acao: 'base', papel: papel.id, base: id || null }).then((p) => p && avisar(id ? `${p.nome}: tudo do ${nomeDoPapel(papeis, id)}, e mais o que estava ligado.` : `${p.nome} sem base: fica com tudo o que podia.`));
          }}
          fechar={() => setEscolhendoBase(null)}
        />
      )}
      <CaixinhaDoDesfazer caixinha={desfazer} />
    </section>
  );
}

/* ---------- as pessoas ---------- */

type Escolha = { email: string; o: 'papel' | 'pracas'; ancora: DOMRect } | null;

/**
 * Quem espera o administrador e a lista de todas as pessoas, com o papel e as praças de cada uma.
 * @param mudar a ação nas Pessoas (vale na hora), com a frase do aviso; devolve se deu certo
 */
export function PessoasDoPromeiro({ pessoas, podeMudar, mudar }: { pessoas: PessoasDaConfiguracao; podeMudar: boolean; mudar: (a: AcaoNasPessoas, feito: string) => Promise<boolean> }) {
  const [busca, setBusca] = useBuscaDaTela();
  const [escolha, setEscolha] = useState<Escolha>(null);
  const [adicionando, setAdicionando] = useState(false);
  const [nova, setNova] = useState({ email: '', nome: '', papel: 'convidado', ok: true });
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  const { escondidos, desfazer: desfazerAdiado, comDesfazer } = useDesfazerAdiado();
  const papeis = pessoas.papeis ?? [];
  const todas = (pessoas.pessoas ?? []).filter((p) => !escondidos.includes(p.email));
  const esperando = todas.filter((p) => p.grupo === 'esperando');
  const comOk = todas.filter((p) => p.grupo === 'comOk');
  const ignoradas = todas.filter((p) => p.grupo === 'ignorada');
  const termo = semAcento(busca.trim());
  const naLista = todas.filter((p) => p.grupo === 'comPapel' && (!termo || semAcento(`${p.nome} ${p.email} ${nomeDoPapel(papeis, p.papel)}`).includes(termo)));
  const nome = (p: PessoaComPapel) => p.nome || p.email;

  /** Resolver quem espera: some na hora, a caixinha oferece desfazer, e no fim do prazo vai ao servidor. */
  const resolver = (p: PessoaComPapel, a: AcaoNasPessoas, texto: ReactNode) => comDesfazer(p.email, texto, async () => void (await mudar(a, '')));
  /** O papel ou as praças de quem já tem papel: vale na hora, e o desfazer volta o de antes. */
  const trocar = async (a: AcaoNasPessoas, volta: AcaoNasPessoas, texto: ReactNode) => {
    if (!(await mudar(a, ''))) return;
    setCaixinha({ id: Date.now(), texto, desfazer: () => void mudar(volta, '').then(() => setCaixinha(null)), fechar: () => setCaixinha(null) });
  };
  const escolherPapel = (p: PessoaComPapel, id: string) => {
    setEscolha(null);
    if (id === p.papel) return;
    const texto = <><b>{nome(p)}</b> agora é {nomeDoPapel(papeis, id)}.</>;
    if (p.grupo === 'comPapel') void trocar({ acao: 'papel', email: p.email, papel: id }, { acao: 'papel', email: p.email, papel: p.papel }, texto);
    else resolver(p, { acao: 'papel', email: p.email, papel: id }, texto);
  };
  const escolherPraca = (p: PessoaComPapel, sigla: string) => {
    const atuais = p.pracas ?? [];
    const novas = sigla === 'todas' ? null : atuais.includes(sigla) ? atuais.filter((x) => x !== sigla) : [...atuais, sigla];
    const limpas = novas && novas.length ? novas : null;
    void trocar({ acao: 'pracas', email: p.email, pracas: limpas }, { acao: 'pracas', email: p.email, pracas: p.pracas }, <><b>{nome(p)}</b>: {textoDasPracas(limpas)}.</>);
    setEscolha(null);
  };
  const abrir = (email: string, o: 'papel' | 'pracas') => (e: React.MouseEvent<HTMLElement>) => setEscolha({ email, o, ancora: e.currentTarget.getBoundingClientRect() });
  const daEscolha = escolha ? (pessoas.pessoas ?? []).find((p) => p.email === escolha.email) : null;

  const linhaQueEspera = (p: PessoaComPapel) => (
    <div className={`cfg-exc pessoa aguarda ${p.grupo}`} data-email={p.email}>
      <span className="cfg-pessoa-av" aria-hidden>
        {iniciaisDe(nome(p))}
      </span>
      <span className="cfg-exc-texto">
        <strong>
          {nome(p)}
          {p.grupo === 'esperando' && <BolinhaDeAviso rotulo="esperando o seu OK" className="cfg-aviso-pessoa" />}
        </strong>
        <span>{[p.nome && p.email, p.dica ? `escolha o papel · ${p.dica}` : p.grupo === 'comOk' ? 'vê tudo, sem mexer' : p.entrouEm ? 'entrou no PROMeiro e espera' : 'ainda não entrou'].filter(Boolean).join(' · ')}</span>
      </span>
      {podeMudar && (
        <span className="cfg-exc-acoes">
          {p.grupo === 'esperando' && (
            <button type="button" className="botao" onClick={() => resolver(p, { acao: 'ok', email: p.email }, <><b>{nome(p)}</b> agora vê o PROMeiro.</>)}>
              Dar o OK
            </button>
          )}
          <button type="button" className="botao" aria-haspopup="dialog" onClick={abrir(p.email, 'papel')}>
            Escolher o papel <Icone nome="baixo" tam={12} />
          </button>
          <button type="button" className="botao-texto" onClick={() => resolver(p, { acao: 'ignorarPessoa', email: p.email }, <><b>{nome(p)}</b> ignorado.</>)}>
            ignorar
          </button>
        </span>
      )}
    </div>
  );

  return (
    <div className="cfg-pessoas-do-promeiro">
      {(esperando.length > 0 || comOk.length > 0) && (
        <>
          {esperando.length > 0 && (
            <h3 className="cfg-grupo">
              <BolinhaDeAviso /> esperando o seu OK <b>{esperando.length}</b>
            </h3>
          )}
          <ul className="cfg-excecoes cfg-novidades" aria-label="Esperando o seu OK">
            <Vagas como="li" itens={esperando} chave={(p) => p.email}>
              {linhaQueEspera}
            </Vagas>
          </ul>
          {comOk.length > 0 && (
            <h3 className="cfg-grupo">
              com OK, sem função <b>{comOk.length}</b>
            </h3>
          )}
          <ul className="cfg-excecoes cfg-novidades" aria-label="Com OK, sem função">
            <Vagas como="li" itens={comOk} chave={(p) => p.email}>
              {linhaQueEspera}
            </Vagas>
          </ul>
        </>
      )}

      <div className="cfg-lista-das-pessoas">
        <div className="cfg-lista-topo">
          <h3 className="cfg-grupo">
            as pessoas <b>{(pessoas.pessoas ?? []).filter((p) => p.grupo === 'comPapel').length}</b>
          </h3>
          {podeMudar && !adicionando && (
            <button type="button" className="botao-texto cfg-mais-pessoa" onClick={() => setAdicionando(true)}>
              + Adicionar pelo e-mail
            </button>
          )}
          <BuscaDaTela valor={busca} mudar={setBusca} ativa dica="Buscar pessoa, e-mail ou papel" rotulo="Buscar pessoas" />
        </div>
        {adicionando && (
          <form
            className="cfg-pessoa-email cfg-adicionar"
            onSubmit={(e) => {
              e.preventDefault();
              const a: AcaoNasPessoas = { acao: 'adicionar', email: nova.email, nome: nova.nome, ...(nova.papel !== 'convidado' ? { papel: nova.papel } : { ok: nova.ok }) };
              void mudar(a, `${nova.nome || nova.email.trim()} adicionado: quando entrar, já cai com isso.`).then((ok) => {
                if (!ok) return;
                setAdicionando(false);
                setNova({ email: '', nome: '', papel: 'convidado', ok: true });
              });
            }}
          >
            <label htmlFor="cfg-nova-pessoa">Quem ainda não entrou: o e-mail, o nome e o papel. Quando entrar, já cai com eles.</label>
            <input id="cfg-nova-pessoa" type="email" value={nova.email} onChange={(e) => setNova({ ...nova, email: e.target.value })} placeholder="nome@empresa.com" autoFocus />
            <input value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} placeholder="o nome (se quiser)" aria-label="O nome" maxLength={120} />
            <button type="button" className="botao" aria-haspopup="dialog" onClick={abrir('', 'papel')}>
              {nomeDoPapel(papeis, nova.papel)} <Icone nome="baixo" tam={12} />
            </button>
            {nova.papel === 'convidado' && (
              <Interruptor ligado={nova.ok} mudar={(ok) => setNova({ ...nova, ok })}>
                com o OK (vê tudo)
              </Interruptor>
            )}
            <button className="botao primario" disabled={!nova.email.trim()}>Adicionar</button>
            <button type="button" className="botao-texto" onClick={() => setAdicionando(false)}>cancelar</button>
          </form>
        )}
        <ul className="cfg-lista-pessoas" aria-label="As pessoas e os papéis">
          <Vagas como="li" itens={naLista} chave={(p) => p.email} vazio={termo ? <NadaNaBusca termo={busca} onde="nas pessoas" /> : <Vazio pequeno>ninguém</Vazio>}>
            {(p) => (
              <div className="cfg-pessoa" data-email={p.email}>
                <span className="cfg-pessoa-av" aria-hidden>
                  {iniciaisDe(nome(p))}
                </span>
                <span className="cfg-pessoa-n">
                  <b>{nome(p)}</b>
                  {p.nome && <small>{p.email}</small>}
                  {!p.entrouEm && <small className="cfg-ainda-nao">ainda não entrou</small>}
                </span>
                <span className="cfg-pessoa-selos">
                  {p.eu && <span className="cfg-selo-voce">você</span>}
                  {p.mestra && (
                    <span className="cfg-selo-mestra" title="no CADASTRO_ADMINS do Portainer: sempre administrador">
                      <Icone nome="chave" tam={12} /> chave-mestra
                    </span>
                  )}
                  <button type="button" className="cfg-papel-da-pessoa" aria-haspopup="dialog" disabled={!podeMudar || p.mestra || p.eu} title={p.eu ? 'Não dá para mudar o seu próprio papel.' : p.mestra ? 'Chave-mestra: sempre administrador.' : undefined} onClick={abrir(p.email, 'papel')}>
                    {nomeDoPapel(papeis, p.papel)}
                    {podeMudar && !p.mestra && !p.eu && <Icone nome="baixo" tam={12} />}
                  </button>
                  <button type="button" className={`cfg-pracas-da-pessoa${p.pracas ? ' limitada' : ''}`} aria-haspopup="dialog" disabled={!podeMudar || p.mestra} aria-label={`Praças de ${nome(p)}: ${textoDasPracas(p.pracas)}`} onClick={abrir(p.email, 'pracas')}>
                    {textoDasPracas(p.pracas)}
                  </button>
                </span>
              </div>
            )}
          </Vagas>
        </ul>
        {ignoradas.length > 0 && (
          <details className="cfg-ignoradas">
            <summary>ignoradas · {ignoradas.length}</summary>
            {ignoradas.map((p) => (
              <div className="cfg-tudo-l" key={p.email} data-email={p.email}>
                <span className="cfg-tudo-rotulo">{nome(p)}</span>
                <span className="cfg-tudo-valor">{p.email}</span>
                {podeMudar && (
                  <button type="button" className="botao-texto" onClick={() => void mudar({ acao: 'voltarPessoa', email: p.email }, `${nome(p)} voltou para a espera.`)}>
                    desfazer
                  </button>
                )}
              </div>
            ))}
          </details>
        )}
      </div>

      {escolha?.o === 'papel' && (
        <BalaoDeEscolha
          titulo={daEscolha ? `O papel de ${nome(daEscolha)}` : 'O papel de quem chega'}
          ancora={escolha.ancora}
          opcoes={papeis.map((p) => ({ id: p.id, nome: p.nome, nota: p.id === 'convidado' ? 'sem função' : `${p.permissoes.length} permissões`, desligada: false }))}
          candidatos={[]}
          atuais={[daEscolha?.papel ?? nova.papel]}
          emOrdem
          escolher={(id) => (daEscolha ? escolherPapel(daEscolha, id) : (setNova({ ...nova, papel: id }), setEscolha(null)))}
          fechar={() => setEscolha(null)}
        />
      )}
      {escolha?.o === 'pracas' && daEscolha && (
        <BalaoDeEscolha
          titulo={`As praças de ${nome(daEscolha)}`}
          ancora={escolha.ancora}
          opcoes={[{ id: 'todas', nome: 'todas', nota: 'sem limite', desligada: false }, ...(pessoas.pracas ?? []).map((s) => ({ id: s, nome: s, nota: '', desligada: false }))]}
          candidatos={[]}
          atuais={daEscolha.pracas ?? ['todas']}
          varios
          emOrdem
          escolher={(id) => escolherPraca(daEscolha, id)}
          fechar={() => setEscolha(null)}
        />
      )}
      <CaixinhaDoDesfazer caixinha={desfazerAdiado ?? caixinha} />
    </div>
  );
}
