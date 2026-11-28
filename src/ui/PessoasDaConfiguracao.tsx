import { useState, type ReactNode } from 'react';
import { type AcaoNasPessoas, type NovidadeDoQuadro, type PessoasDaConfiguracao } from '../dados/armazenamento';
import { PessoasDoPromeiro, SecaoDosPapeis } from './PapeisDaConfiguracao';
import { Icone } from './icones';
import { Vagas } from './vagas';
import { CaixinhaDoDesfazer, useDesfazerAdiado } from './desfazer';
import { CabecaDaPagina, LinhaForaDoAr, TopoDaSecao, comForaDoAr, plural } from './pecasDaConfiguracao';
import type { ResumoDaPagina } from './ColunaDaConfiguracao';
import type { EstadoDaConfiguracao } from './estadoDaConfiguracao';
import './configuracao.css';

/* A página Pessoas e papéis da Configuração (#218): as Pessoas (#77, #203) e os Papéis (#203, #215), como eram; o
   desenho novo vem nos tickets seguintes. */

/* ---------- a seção Pessoas (#77) ---------- */

const AJUDA_DAS_PESSOAS =
  'Quem usa o PROMeiro e o papel de cada um (uma pessoa, um papel, e as praças em que ele vale). Quem entra pela primeira vez é Convidado e espera o seu OK (com o OK, vê tudo sem mexer) ou um papel. Dá para adicionar alguém pelo e-mail antes de entrar. Quem está no CADASTRO_ADMINS do Portainer é sempre administrador (chave-mestra), ninguém muda o próprio papel e sempre sobra um administrador. O PROMeiro também olha a produção da arte do Teable: quem aparece nela e não é designer, e o designer ativo sem produção há 60 dias, aparecem aqui.';
export const AJUDA_DOS_PAPEIS =
  'O que cada papel pode, numa lista fixa de permissões. O Administrador pode tudo e não perde a Configuração; o Produtor nasce no topo, tudo menos a Configuração; o Convidado não mexe em nada. As permissões de montar a pauta, mexer nas Produções e ligar campanhas valem só nas praças de cada pessoa. Vale na hora, para todo mundo, e entra no histórico.';
const quando = (iso: string) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '');

export function SecaoDasPessoas({ pessoas, falha, podeMudar, mudar }: { pessoas: PessoasDaConfiguracao | null; falha: string; podeMudar: boolean; mudar: (a: AcaoNasPessoas, feito: string) => Promise<boolean> }) {
  const [verTudo, setVerTudo] = useState(false);
  // a novidade que pede o e-mail para tornar administrador (ninguém com o nome entrou no PROMeiro)
  const [pedindoEmail, setPedindoEmail] = useState<string | null>(null);
  const [emailDigitado, setEmailDigitado] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const fazer = async (a: AcaoNasPessoas, feito: string) => {
    setOcupado(true);
    const ok = await mudar(a, feito);
    setOcupado(false);
    return ok;
  };
  // #176: cadastrar, tornar admin e ignorar tiram a pessoa na hora (a vaga fecha) e a caixinha preta dos Cadastros
  // oferece desfazer; só depois vai para o servidor
  const { escondidos, desfazer, comDesfazer } = useDesfazerAdiado();
  const tirarComDesfazer = (x: NovidadeDoQuadro, a: AcaoNasPessoas, texto: ReactNode) =>
    comDesfazer(x.chave, texto, async () => {
      await mudar(a, '');
    });
  const visiveis = (pessoas?.novidades ?? []).filter((x) => !escondidos.includes(x.chave));
  const n = visiveis.length;
  // #79: com o Teable fora, cadastrar e marcar inativo (que leem e gravam nele) ficam travados
  const travadaPeloForaDoAr = !!pessoas?.foraDoAr;
  const esperam = (pessoas?.pessoas ?? []).filter((p) => p.grupo === 'esperando' || p.grupo === 'comOk').length;
  const resumo = pessoas ? `${plural((pessoas.pessoas ?? []).filter((p) => p.grupo === 'comPapel').length, 'pessoa', 'pessoas')}${esperam ? ` · ${esperam} esperando` : ''}${n ? ` · ${plural(n, 'novidade', 'novidades')}` : ''}` : falha ? 'não consegui ler' : 'lendo…';
  const titulo = (x: NovidadeDoQuadro) => (x.tipo === 'entrou' ? `${x.nome} apareceu na produção` : `${x.nome} sem produção há 60 dias`);
  const detalhe = (x: NovidadeDoQuadro) =>
    x.tipo === 'entrou' ? ['não é designer', x.administrador && 'já é administrador'].filter(Boolean).join(' · ') : ['designer ativo', x.email, x.administrador && 'administrador'].filter(Boolean).join(' · ');
  return (
    <section className="cfg-secao" aria-labelledby="cfg-pessoas" data-secao="pessoas">
      <TopoDaSecao id="cfg-pessoas" titulo="Pessoas" ajuda={AJUDA_DAS_PESSOAS} cor={falha || pessoas?.erro ? 'falta' : n || esperam ? 'tem' : 'ok'} resumo={comForaDoAr(resumo, pessoas?.foraDoAr ? { ...pessoas.foraDoAr, lidoEm: '' } : undefined)} verTudo={pessoas ? verTudo : null} alternarVerTudo={() => setVerTudo((v) => !v)} />
      <div className="cfg-secao-corpo">
        {falha && <p className="cfg-falha">{falha}</p>}
        {pessoas?.foraDoAr ? (
          <LinhaForaDoAr f={{ ...pessoas.foraDoAr, lidoEm: pessoas.verificadoEm }} travado="Cadastrar e marcar inativo ficam travados" />
        ) : (
          pessoas?.erro && <p className="cfg-falha">{pessoas.erro}{pessoas.verificadoEm ? ` Valem as novidades de ${quando(pessoas.verificadoEm)}.` : ''}</p>
        )}
        {pessoas && <PessoasDoPromeiro pessoas={pessoas} podeMudar={podeMudar} mudar={mudar} />}
        {pessoas && visiveis.length > 0 && <h3 className="cfg-grupo">na produção da arte <b>{visiveis.length}</b></h3>}
        {pessoas && (
          <ul className="cfg-excecoes cfg-novidades">
            <Vagas como="li" itens={visiveis} chave={(x) => x.chave}>
              {(x) => (
              <div className={`cfg-exc pessoa ${x.tipo}`} data-chave={x.chave}>
                <span className="cfg-exc-ico" aria-hidden>
                  <Icone nome="pessoa" tam={14} traco={2.2} />
                </span>
                <span className="cfg-exc-texto">
                  <strong>
                    {titulo(x)}
                    {(x.vezes ?? 0) > 1 && (
                      <small className="cfg-exc-vezes" title={`apareceu em ${x.vezes} produções`} aria-label={`em ${x.vezes} produções`}>
                        {x.vezes}
                      </small>
                    )}
                  </strong>
                  <span>{detalhe(x)}</span>
                </span>
                {podeMudar && (
                  <span className="cfg-exc-acoes">
                    {x.tipo === 'entrou' ? (
                      <>
                        <button type="button" className="botao" disabled={ocupado || travadaPeloForaDoAr} onClick={() => tirarComDesfazer(x, { acao: 'cadastrar', chave: x.chave }, <><b>{x.nome}</b> cadastrado como designer.</>)}>
                          Cadastrar como designer
                        </button>
                        {!x.administrador && (
                          <button
                            type="button"
                            className="botao"
                            disabled={ocupado}
                            onClick={() => {
                              if (x.emailSugerido) return tirarComDesfazer(x, { acao: 'administrador', email: x.emailSugerido, chave: x.chave }, <><b>{x.nome}</b> agora é administrador.</>);
                              setEmailDigitado('');
                              setPedindoEmail(x.chave);
                            }}
                          >
                            Tornar admin
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <button type="button" className="botao" disabled={ocupado || travadaPeloForaDoAr} onClick={() => tirarComDesfazer(x, { acao: 'inativar', chave: x.chave }, <><b>{x.nome}</b> marcado como inativo.</>)}>
                          Marcar inativo
                        </button>
                        {x.salvo && (
                          <button type="button" className="botao" disabled={ocupado} onClick={() => void fazer({ acao: 'tirar', email: x.emailSugerido }, `${x.nome} não é mais administrador.`)}>
                            Tirar de admin
                          </button>
                        )}
                      </>
                    )}
                    <button type="button" className="botao-texto" disabled={ocupado} onClick={() => tirarComDesfazer(x, { acao: 'ignorar', chave: x.chave }, <><b>{x.nome}</b> ignorado.</>)}>
                      ignorar
                    </button>
                  </span>
                )}
                {pedindoEmail === x.chave && (
                  <form
                    className="cfg-pessoa-email"
                    onSubmit={(e) => {
                      e.preventDefault();
                      setPedindoEmail(null);
                      tirarComDesfazer(x, { acao: 'administrador', email: emailDigitado, chave: x.chave }, <><b>{x.nome}</b> agora é administrador.</>);
                    }}
                  >
                    <label htmlFor={`email-${x.chave}`}>Qual é o e-mail de {x.nome}?</label>
                    <input id={`email-${x.chave}`} type="email" value={emailDigitado} onChange={(e) => setEmailDigitado(e.target.value)} placeholder="nome@empresa.com" autoFocus />
                    <button className="botao primario" disabled={!emailDigitado.trim() || ocupado}>Tornar admin</button>
                    <button type="button" className="botao-texto" onClick={() => setPedindoEmail(null)}>cancelar</button>
                  </form>
                )}
              </div>
              )}
            </Vagas>
          </ul>
        )}
        {verTudo && pessoas && (
          <div className="cfg-tudo cfg-pessoas" aria-label="Novidades ignoradas">
            {pessoas.ignoradas.length > 0 && (
              <div className="cfg-tudo-praca">
                <h3>IGNORADAS</h3>
                {pessoas.ignoradas.map((x) => (
                  <div className="cfg-tudo-l" key={x.chave} data-chave={x.chave}>
                    <span className="cfg-tudo-rotulo">{x.nome}</span>
                    <span className="cfg-tudo-valor">{x.tipo === 'entrou' ? 'apareceu na produção' : 'sem produção há 60 dias'}</span>
                    <span className="cfg-tudo-como">
                      ignorada{x.em ? ` em ${quando(x.em)}` : ''}
                      {podeMudar && (
                        <>
                          {' · '}
                          <button type="button" className="botao-texto" disabled={ocupado} onClick={() => void fazer({ acao: 'desfazer', chave: x.chave }, `${x.nome} voltou para as novidades.`)}>
                            desfazer
                          </button>
                        </>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {pessoas.verificadoEm && <p className="cfg-nota">Quadro olhado em {quando(pessoas.verificadoEm)}; o PROMeiro olha de novo uma vez por dia.</p>}
          </div>
        )}
      </div>
      <CaixinhaDoDesfazer caixinha={desfazer} />
    </section>
  );
}

/** A página Pessoas e papéis (#218), só do administrador: as Pessoas e os Papéis, como eram (o desenho novo, a tabela
    das pessoas e a dos papéis, vem nos tickets seguintes). A busca é a das Pessoas, na lupa do topo. */
export function PaginaDasPessoas({ e, resumo, celular, avisar }: { e: EstadoDaConfiguracao; resumo: ResumoDaPagina; celular: boolean; avisar: (t: string) => void }) {
  const { pessoas } = e;
  return (
    <>
      <CabecaDaPagina titulo="Pessoas e papéis" quem="só o admin" resumo={resumo} celular={celular} />
      <SecaoDasPessoas pessoas={pessoas} falha={e.falhaDasPessoas} podeMudar={!celular} mudar={e.mudarAsPessoas} />
      {pessoas?.papeis && (
        <SecaoDosPapeis
          topo={<TopoDaSecao id="cfg-papeis" titulo="Papéis" ajuda={AJUDA_DOS_PAPEIS} cor="ok" resumo={plural(pessoas.papeis.length, 'papel', 'papéis')} verTudo={null} alternarVerTudo={() => {}} />}
          papeis={pessoas.papeis}
          podeMudar={!celular}
          mudou={(papeis) => e.setPessoas((p) => (p ? { ...p, papeis } : p))}
          avisar={avisar}
        />
      )}
    </>
  );
}
