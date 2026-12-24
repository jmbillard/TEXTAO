import { Fragment, useState } from 'react';
import { mudarPapeis, type PapelDoPromeiro } from '../dados/armazenamento';
import { PERMISSOES, PERMISSOES_COM_PRACA, TEMAS_DAS_PERMISSOES, funcoesMisturadas, recusaDaHeranca, recusaDaMistura, textoDaMistura, travada, type Papel, type Permissao } from '../modelo/papeis';
import { BalaoDeEscolha } from './BalaoDeEscolha';
import { CaixinhaDoDesfazer, useDesfazerAdiado } from './desfazer';
import { Icone } from './icones';
import { AbaDaLista, BolinhaDeAviso, BotaoDeIncluir, Interruptor, NadaNaBusca } from './pecas';
import { SecaoDaConfiguracao, casaComABusca, plural } from './pecasDaConfiguracao';
import { Vagas } from './vagas';

/* Os papéis na Configuração (#203), em tabela (#219): os papéis nas colunas e as permissões nas linhas, agrupadas por
   tema (Roteiros, Filmes e produção, Pauta, Escala, Cadastros, Arquivo e manutenção, Configuração). Cada célula é o
   interruptor da Pauta (a mesma peça): aceso no laranja quando é do próprio papel; mais claro, travado e com o "do
   Editor" à mão quando vem do papel de base (#215: muda lá, ou troque a base); o Administrador e o Convidado, travados
   no que não muda; o que misturaria o Redator com o Editor ou o Designer (#326) fica travado, com o motivo, e o papel
   que já mistura (o conflito de antes) diz "junta Redator e Editor" na cabeça. No cabeçalho de cada papel: o nome (o lápis renomeia), quantas pessoas, a base (o balão da base,
   o mesmo do papel das Pessoas) e o apagar (com a caixinha do desfazer); "+ Novo papel" fica na ponta da cabeça do cartão.
   A cabeça é de três linhas da tabela (#303), para ficarem no mesmo nível em todas as colunas: o nome (que quebra,
   alinhado pelo pé), quantas pessoas e a base (ou a nota, que quebra dentro da coluna), com o apagar. A tabela rola
   para o lado num filho de dentro da caixa (o rolo), recuado do raio de baixo, com a coluna das permissões parada. No celular, só consulta, e um papel por vez: as abas (a `AbaDaLista`) escolhem qual. A lupa do topo filtra as
   permissões. Embaixo das permissões, as marcas "Bate ponto" (#383) e "Faz plantão" (#394), no mesmo interruptor: são
   do próprio papel (não vêm da base) e mudam a escala da arte de quem o tem (sem ponto, só os dias; sem plantão, a
   escala não oferece o plantão). */

const AJUDA_DOS_PAPEIS = 'O que cada papel pode. O papel com base tem tudo o que a base tem, e o que vem dela muda lá.';

/** As marcas do papel na escala da arte, nas linhas de baixo da tabela: "Bate ponto" (#383) e, ao lado, "Faz plantão"
    (#394). Não são permissões: dizem como a escala conta o dia e se oferece o plantão. Nascem ligadas. */
const TEMA_DAS_MARCAS = 'Ponto e plantão';
const MARCAS_DO_PAPEL = [
  { id: 'bate-ponto', acao: 'ponto', campo: 'batePonto', nome: 'Bate ponto', oque: 'o turno e o horário na escala do design; sem ponto, só os dias, e cada dia trabalhado conta uma diária inteira' },
  { id: 'faz-plantao', acao: 'plantao', campo: 'fazPlantao', nome: 'Faz plantão', oque: 'a escala do design oferece o plantão; sem ela, não oferece, e o servidor recusa' },
] as const;
type MarcaDoPapel = (typeof MARCAS_DO_PAPEL)[number];
const marcasNaBusca = (busca: string) => (casaComABusca(busca, TEMA_DAS_MARCAS) ? [...MARCAS_DO_PAPEL] : MARCAS_DO_PAPEL.filter((m) => casaComABusca(busca, m.nome, m.oque)));

const nomeDoPapel = (papeis: readonly PapelDoPromeiro[], id: string) => papeis.find((p) => p.id === id)?.nome ?? id;
const DA_PERMISSAO = new Map(PERMISSOES.map((p) => [p.id as Permissao, p]));
const ADMIN = 'admin';
const CONVIDADO = 'convidado';
/** O que o Administrador e o Convidado dizem no lugar da base. */
const SEM_BASE: Record<string, string> = { [ADMIN]: 'pode tudo', [CONVIDADO]: 'só vê, com o OK' };

/** Os temas com as permissões que casam com a busca da lupa (o nome, o que é ou o tema). */
const temasDaBusca = (busca: string) =>
  TEMAS_DAS_PERMISSOES.map((t) => ({ nome: t.nome, permissoes: t.permissoes.filter((id) => casaComABusca(busca, t.nome, DA_PERMISSAO.get(id)?.nome, DA_PERMISSAO.get(id)?.oque)) })).filter((t) => t.permissoes.length > 0);

/** Os papéis como as regras leem (#326): as permissões a mais e a base. */
const crus = (papeis: readonly PapelDoPromeiro[]): Papel[] => papeis.map((p) => ({ id: p.id, nome: p.nome, herda: p.herda, permissoes: p.proprias }));
/** O papel misturado (o conflito de antes, #326): "Redator e Editor", ou ''. */
const misturaDo = (p: PapelDoPromeiro) => textoDaMistura(funcoesMisturadas(p.id, p.permissoes));

/** A célula de um papel numa permissão: o interruptor, a origem dela e por que está travada. Ligar o que misturaria o
    Redator com o Editor ou o Designer (#326), nele ou em quem herda dele, fica travado com o motivo; o servidor recusa. */
function origem(papel: PapelDoPromeiro, perm: Permissao, papeis: readonly PapelDoPromeiro[]) {
  const ligada = papel.permissoes.includes(perm);
  const herdada = papel.herdadas.includes(perm) && !!papel.herda;
  const base = herdada && papel.herda ? nomeDoPapel(papeis, papel.herda) : null;
  const antes = crus(papeis);
  const mistura = ligada ? null : recusaDaMistura(antes, antes.map((p) => (p.id === papel.id ? { ...p, permissoes: [...p.permissoes, perm] } : p)));
  return { ligada, herdada, base, trava: travada(papel.id, perm) ?? (base ? `vem do ${base}: muda lá, ou troque a base` : mistura) };
}

/** O papel que já mistura o Redator (o conflito de antes, #326): a bolinha e "junta Redator e Editor", até o
    administrador desligar uma. */
function MisturaDoPapel({ mistura }: { mistura: string }) {
  return (
    <span className="cfg-papel-mistura" title="O Redator não se mistura com o Editor nem com o Designer: desligue uma.">
      <BolinhaDeAviso />
      junta {mistura}
    </span>
  );
}

export function TabelaDosPapeis({ papeis, podeMudar, celular, busca, mudou, avisar }: { papeis: PapelDoPromeiro[]; podeMudar: boolean; celular: boolean; busca: string; mudou: (p: PapelDoPromeiro[]) => void; avisar: (t: string) => void }) {
  const [criando, setCriando] = useState(false);
  const [nomeNovo, setNomeNovo] = useState('');
  const [renomeando, setRenomeando] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [escolhendoBase, setEscolhendoBase] = useState<{ id: string; ancora: DOMRect } | null>(null);
  // o papel novo entra com a coluna se abrindo
  const [novo, setNovo] = useState<string | null>(null);
  const [noCelular, setNoCelular] = useState(papeis.find((p) => p.id !== ADMIN)?.id ?? ADMIN);
  const { escondidos, desfazer, comDesfazer } = useDesfazerAdiado();
  const visiveis = papeis.filter((p) => !escondidos.includes(p.id));
  const temas = temasDaBusca(busca);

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
  const apagar = (p: PapelDoPromeiro) =>
    comDesfazer(p.id, <><b>{p.nome}</b> apagado{p.pessoas ? `: ${p.pessoas === 1 ? 'quem tinha fica Convidado' : `as ${p.pessoas} pessoas ficam Convidadas`}` : ''}.</>, async () => {
      await fazer({ acao: 'apagar', papel: p.id });
    });
  const mudarPermissao = (p: PapelDoPromeiro, perm: Permissao, liga: boolean) => void fazer({ acao: 'permissao', papel: p.id, permissao: perm, liga });
  const travaDoAparelho = !podeMudar ? 'No celular, só consulta.' : ocupado ? 'Salvando…' : null;
  const mudarMarca = (p: PapelDoPromeiro, m: MarcaDoPapel, liga: boolean) => void fazer({ acao: m.acao, papel: p.id, liga });
  const marca = (p: PapelDoPromeiro, m: MarcaDoPapel, comNome = false) => (
    <Interruptor className="cfg-cel" ligado={p[m.campo] !== false} travado={travaDoAparelho} mudar={(liga) => mudarMarca(p, m, liga)} rotulo={comNome ? undefined : `${p.nome}: ${m.nome}`}>
      {comNome && m.nome}
    </Interruptor>
  );
  const marcas = marcasNaBusca(busca);
  const comPonto = marcas.length > 0;
  const daBase = escolhendoBase ? visiveis.find((p) => p.id === escolhendoBase.id) : null;

  const nomeDaColuna = (p: PapelDoPromeiro) =>
    renomeando === p.id ? (
      <form
        className="cfg-papel-nome"
        onSubmit={(e) => {
          e.preventDefault();
          const nome = String(new FormData(e.currentTarget).get('nome') ?? '');
          void fazer({ acao: 'renomear', papel: p.id, nome }).then((r) => r && setRenomeando(null));
        }}
      >
        <input name="nome" autoFocus defaultValue={p.nome} aria-label={`Novo nome de ${p.nome}`} maxLength={40} onKeyDown={(e) => e.key === 'Escape' && setRenomeando(null)} />
        <button className="botao primario" disabled={ocupado}>Salvar</button>
      </form>
    ) : (
      <span className="cfg-papel-titulo">
        <span className="nome">{p.nome}</span>
        {podeMudar && (
          <button type="button" className="cfg-lapis" aria-label={`Renomear ${p.nome}`} title="Renomear" onClick={() => setRenomeando(p.id)}>
            <Icone nome="lapis" tam={13} />
          </button>
        )}
      </span>
    );

  const baseDaColuna = (p: PapelDoPromeiro) =>
    SEM_BASE[p.id] ? (
      <span className="cfg-papel-base-fixa">{SEM_BASE[p.id]}</span>
    ) : (
      <button
        type="button"
        className="cfg-papel-base-botao"
        aria-haspopup="dialog"
        aria-label={`O papel de base de ${p.nome}: ${p.herda ? nomeDoPapel(papeis, p.herda) : 'nenhum'}`}
        disabled={!podeMudar || ocupado}
        onClick={(e) => setEscolhendoBase({ id: p.id, ancora: e.currentTarget.getBoundingClientRect() })}
      >
        {p.herda ? `tudo do ${nomeDoPapel(papeis, p.herda)}` : 'sem base'}
        {podeMudar && <Icone nome="baixo" tam={11} />}
      </button>
    );

  const celula = (p: PapelDoPromeiro, perm: Permissao, comNome = false) => {
    const o = origem(p, perm, papeis);
    const nome = DA_PERMISSAO.get(perm)?.nome ?? perm;
    return (
      <Interruptor
        className={`cfg-cel${o.herdada ? ' herdada' : ''}${travada(p.id, perm) ? ' fixa' : ''}`}
        ligado={o.ligada}
        travado={o.trava ?? travaDoAparelho}
        mudar={(liga) => mudarPermissao(p, perm, liga)}
        rotulo={comNome ? undefined : `${p.nome}: ${nome}${o.base ? ` (do ${o.base})` : ''}`}
      >
        {comNome && nome}
        {o.base && <small className="cfg-do-papel">do {o.base}</small>}
      </Interruptor>
    );
  };

  const novoPapel = podeMudar &&
    (criando ? (
      <form
        className="cfg-papel-novo"
        onSubmit={(e) => {
          e.preventDefault();
          void fazer({ acao: 'criar', nome: nomeNovo, permissoes: ['ver'] }).then((p) => {
            if (!p) return;
            setCriando(false);
            setNomeNovo('');
            setNovo(p.id);
            avisar(`${p.nome} criado: marque o que ele pode.`);
          });
        }}
      >
        <input autoFocus value={nomeNovo} onChange={(e) => setNomeNovo(e.target.value)} placeholder="Designer 4" aria-label="Nome do papel novo" maxLength={40} onKeyDown={(e) => e.key === 'Escape' && setCriando(false)} />
        <span className="cfg-papel-novo-acoes">
          <button className="botao primario" disabled={!nomeNovo.trim() || ocupado}>Criar</button>
          <button type="button" className="botao-texto" onClick={() => setCriando(false)}>cancelar</button>
        </span>
      </form>
    ) : (
      <BotaoDeIncluir className="cfg-mais-papel" onClick={() => setCriando(true)}>
        + Novo papel
      </BotaoDeIncluir>
    ));

  // no celular: um papel por vez, escolhido nas abas
  const papelDoCelular = visiveis.find((p) => p.id === noCelular) ?? visiveis[0];
  return (
    <SecaoDaConfiguracao
      id="cfg-papeis"
      className="cfg-papeis"
      icone="cadeado"
      titulo="Papéis"
      conta={{ n: visiveis.length, rotulo: plural(visiveis.length, 'papel', 'papéis') }}
      ajuda={AJUDA_DOS_PAPEIS}
      mudaNoComputador
      extra={novoPapel}
    >
      {celular ? (
        <>
          <div className="abas-cad cfg-abas-papeis" role="tablist" aria-label="Papéis">
            <Vagas eixo="x" itens={visiveis} chave={(p) => p.id}>
              {(p) => <AbaDaLista nome={p.nome} mostrarNome aba={{ ativa: p.id === papelDoCelular?.id, total: p.pessoas, abrir: () => setNoCelular(p.id) }} />}
            </Vagas>
          </div>
          {papelDoCelular && (
            <div className="cfg-papel" key={papelDoCelular.id} data-papel={papelDoCelular.id}>
              <header className="cfg-papel-topo">
                <h3>{papelDoCelular.nome}</h3>
                <span className="cfg-papel-conta">{SEM_BASE[papelDoCelular.id] ?? (papelDoCelular.herda ? `tudo do ${nomeDoPapel(papeis, papelDoCelular.herda)}, e mais:` : 'sem base')}</span>
                {misturaDo(papelDoCelular) && <MisturaDoPapel mistura={misturaDo(papelDoCelular)} />}
              </header>
              {temas.map((t) => (
                <Fragment key={t.nome}>
                  <h4 className="cfg-grupo">{t.nome}</h4>
                  <ul className="cfg-permissoes" aria-label={`${t.nome}: o que ${papelDoCelular.nome} pode`}>
                    {t.permissoes.map((perm, i) => (
                      <li key={perm} data-permissao={perm} data-herdada={papelDoCelular.herdadas.includes(perm) || undefined} style={{ animationDelay: `${Math.min(i, 12) * 18}ms` }}>
                        {celula(papelDoCelular, perm, true)}
                      </li>
                    ))}
                  </ul>
                </Fragment>
              ))}
              {comPonto && (
                <>
                  <h4 className="cfg-grupo">{TEMA_DAS_MARCAS}</h4>
                  <ul className="cfg-permissoes" aria-label={`${TEMA_DAS_MARCAS}: ${papelDoCelular.nome}`}>
                    {marcas.map((m) => (
                      <li key={m.id} data-permissao={m.id}>
                        {marca(papelDoCelular, m, true)}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {!temas.length && !comPonto && <NadaNaBusca termo={busca} onde="nas permissões" />}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="cfg-matriz-caixa">
            <div className="cfg-matriz-rolo">
              <table className="cfg-matriz" aria-label="Os papéis e o que cada um pode">
                <thead>
                  <tr>
                    <th scope="col" rowSpan={3} className="cfg-matriz-perm">
                      <span className="cfg-grupo">permissão</span>
                    </th>
                    {visiveis.map((p) => (
                      <th key={p.id} scope="col" className={`cfg-matriz-papel${p.id === novo ? ' novo' : ''}`} data-papel={p.id}>
                        {nomeDaColuna(p)}
                      </th>
                    ))}
                  </tr>
                  <tr>
                    {visiveis.map((p) => (
                      <td key={p.id} className={`cfg-matriz-conta${p.id === novo ? ' novo' : ''}`} data-papel={p.id}>
                        <span className="cfg-papel-conta">{plural(p.pessoas, 'pessoa', 'pessoas')}</span>
                        {misturaDo(p) && <MisturaDoPapel mistura={misturaDo(p)} />}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    {visiveis.map((p) => (
                      <td key={p.id} className={`cfg-matriz-base${p.id === novo ? ' novo' : ''}`} data-papel={p.id}>
                        {baseDaColuna(p)}
                        {podeMudar && !p.fixo && (
                          <button type="button" className="botao-texto cfg-apagar-papel" disabled={ocupado} onClick={() => apagar(p)}>
                            apagar
                          </button>
                        )}
                      </td>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {temas.map((t) => (
                    <Fragment key={t.nome}>
                      <tr className="cfg-matriz-tema">
                        <th scope="colgroup" colSpan={visiveis.length + 1}>
                          {t.nome}
                        </th>
                      </tr>
                      {t.permissoes.map((perm) => {
                        const d = DA_PERMISSAO.get(perm);
                        return (
                          <tr key={perm} data-permissao={perm}>
                            <th scope="row" className="cfg-matriz-perm">
                              <b>{d?.nome}</b>
                              <small>
                                {d?.oque}
                                {PERMISSOES_COM_PRACA.includes(perm) && <span className="cfg-com-praca"> · na praça de cada pessoa</span>}
                              </small>
                            </th>
                            {visiveis.map((p) => (
                              <td key={p.id} data-papel={p.id} className={p.id === novo ? 'novo' : undefined} data-herdada={(p.herdadas.includes(perm) && !!p.herda) || undefined}>
                                {celula(p, perm)}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </Fragment>
                  ))}
                  {comPonto && (
                    <>
                      <tr className="cfg-matriz-tema">
                        <th scope="colgroup" colSpan={visiveis.length + 1}>
                          {TEMA_DAS_MARCAS}
                        </th>
                      </tr>
                      {marcas.map((m) => (
                        <tr key={m.id} data-permissao={m.id}>
                          <th scope="row" className="cfg-matriz-perm">
                            <b>{m.nome}</b>
                            <small>{m.oque}</small>
                          </th>
                          {visiveis.map((p) => (
                            <td key={p.id} data-papel={p.id} className={p.id === novo ? 'novo' : undefined}>
                              {marca(p, m)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </>
                  )}
                </tbody>
              </table>
            </div>
            {!temas.length && !comPonto && <NadaNaBusca termo={busca} onde="nas permissões" />}
          </div>
          <p className="cfg-legenda" aria-hidden="true">
            <span className="interruptor" role="presentation" aria-checked="true">
              <span className="interruptor-trilho" /> do próprio papel
            </span>
            <span className="interruptor cfg-cel herdada" role="presentation" aria-checked="true">
              <span className="interruptor-trilho" /> herdada: muda no papel de base
            </span>
            <span className="interruptor cfg-cel fixa" role="presentation">
              <span className="interruptor-trilho" /> travada (Administrador e Convidado)
            </span>
          </p>
        </>
      )}
      {escolhendoBase && daBase && (
        <BalaoDeEscolha
          titulo={`O papel de base de ${daBase.nome}`}
          ancora={escolhendoBase.ancora}
          opcoes={[
            { id: '', nome: 'sem base', nota: 'só as que ligar', desligada: false },
            ...visiveis
              .filter((p) => p.id !== daBase.id && p.id !== ADMIN && p.id !== CONVIDADO)
              .map((p) => {
                const recusa = recusaDaHeranca(daBase.id, p.id, papeis) ?? recusaDaMistura(crus(papeis), crus(papeis).map((x) => (x.id === daBase.id ? { ...x, herda: p.id } : x)));
                return { id: p.id, nome: p.nome, nota: recusa ?? `${p.permissoes.length} permissões, e as dele seguem junto`, desligada: !!recusa };
              }),
          ]}
          candidatos={[]}
          atuais={[daBase.herda ?? '']}
          emOrdem
          escolher={(id) => {
            setEscolhendoBase(null);
            if (id === (daBase.herda ?? '')) return;
            void fazer({ acao: 'base', papel: daBase.id, base: id || null }).then((p) => p && avisar(id ? `${p.nome}: tudo do ${nomeDoPapel(papeis, id)}, e mais o que estava ligado.` : `${p.nome} sem base: fica com tudo o que podia.`));
          }}
          fechar={() => setEscolhendoBase(null)}
        />
      )}
      <CaixinhaDoDesfazer caixinha={desfazer} />
    </SecaoDaConfiguracao>
  );
}
