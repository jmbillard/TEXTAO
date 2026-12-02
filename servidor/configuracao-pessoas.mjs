/* A seção Pessoas da Configuração (#77) e o cadastro dos designers. Desde o #423 (ADR 0013), os designers vivem no
   cadastro do PROMeiro (servidor/cadastro-do-promeiro.mjs, a tabela `designers`): cadastrar, mudar o e-mail, marcar
   inativo e remover são daqui, e o Teable conectado recebe a cópia (a carga inicial, da tabela designers de lá, é feita
   uma vez). As novidades (quem entrou, quem saiu) comparam os designers das Produções do PROMeiro com esse cadastro.
   As regras sem rede ficam em src/modelo/pessoas.ts. A última verificação fica guardada no SQLite (o pontinho do menu
   do perfil sai dela), e o que foi ignorado também, até alguém desfazer. Nada do Trello. */
import { nomeComparavel } from '../src/modelo/ligarPeloNome.ts';
import { DIAS_DAS_PESSOAS, novidadesDaProducao } from '../src/modelo/pessoas.ts';
import { opcaoDe } from './cadastros.mjs';
import { criarCadastroComCopia, criarCopiaNoTeable } from './cadastro-do-promeiro.mjs';

// (a chave guardada é a de antes, quando a fonte era o quadro: a última verificação continua valendo na subida)
const GUARDADA = 'pessoas-do-quadro';
const limpo = (v) => String(v ?? '').trim().replace(/^["'`]+|["'`]+$/g, '');

/**
 * @param db o SQLite do PROMeiro (a tabela `pessoas_ignoradas` é criada aqui)
 * @param copia { ler(chave), guardar(chave, dados) }: a última verificação
 * @param buscar fetch (o Teable de verdade ou um falso)
 * @param armazem o cadastro do PROMeiro (criarArmazemDosCadastros): a tabela designers
 * @param daProducao (desde: ISO) => [{ nome, ultima }]: os designers das Produções do PROMeiro desde a data
 */
export function criarPessoas({ db, copia, buscar = fetch, armazem, daProducao = () => [] }) {
  db.exec('CREATE TABLE IF NOT EXISTS pessoas_ignoradas (chave TEXT PRIMARY KEY, nome TEXT NOT NULL, por TEXT, em TEXT NOT NULL)');
  // o e-mail digitado ao tornar administrador quem entrou (pela chave da novidade): acha a pessoa de novo pelo nome.
  // Fica na pessoa (#203: quem é quem numa tabela só, a usuarios), na coluna `novidade`; a tabela de antes passa para lá
  if (!db.prepare('PRAGMA table_info(usuarios)').all().some((c) => c.name === 'novidade')) db.exec('ALTER TABLE usuarios ADD COLUMN novidade TEXT');
  if (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'pessoas_emails'").get()) {
    for (const l of db.prepare('SELECT membro, email FROM pessoas_emails').all()) {
      db.prepare("INSERT INTO usuarios (email, nome, visto_em) VALUES (?, '', '') ON CONFLICT (email) DO NOTHING").run(l.email);
      db.prepare('UPDATE usuarios SET novidade = ? WHERE email = ?').run(l.membro, l.email);
    }
    db.exec('DROP TABLE pessoas_emails');
  }
  const q = {
    ignoradas: db.prepare('SELECT chave, nome, por, em FROM pessoas_ignoradas'),
    ignorar: db.prepare('INSERT OR REPLACE INTO pessoas_ignoradas (chave, nome, por, em) VALUES (?, ?, ?, ?)'),
    desfazer: db.prepare('DELETE FROM pessoas_ignoradas WHERE chave = ?'),
    email: db.prepare('SELECT email FROM usuarios WHERE novidade = ? LIMIT 1'),
    garantir: db.prepare("INSERT INTO usuarios (email, nome, visto_em) VALUES (?, '', '') ON CONFLICT (email) DO NOTHING"),
    soltar: db.prepare('UPDATE usuarios SET novidade = NULL WHERE novidade = ?'),
    prender: db.prepare('UPDATE usuarios SET novidade = ? WHERE email = ?'),
    chaveDoEmail: db.prepare("SELECT novidade AS membro FROM usuarios WHERE email = ? AND novidade LIKE 'entrou:%' LIMIT 1"),
  };

  const doTeable = (env) => ({ url: limpo(env.TEABLE_URL).replace(/\/+$/, ''), token: limpo(env.TEABLE_TOKEN || env.TEABLE_TOKEN_ESCRITA), tabela: env.tabelas?.designers?.id ?? '' });
  /** O cadastro dos designers com a cópia no Teable (a tabela designers de lá, quando há). */
  const comCopia = (env) => {
    const { url, token, tabela } = doTeable(env);
    return criarCadastroComCopia({ armazem, copia: criarCopiaNoTeable({ url, token, buscar }), doTeable: { designers: url && token ? tabela : '' } });
  };

  /** Um registro da tabela designers (a do PROMeiro, com os campos como os do Teable) como a tela e as regras leem. */
  const comoDesigner = (x) => {
    const f = x.f ?? x.fields ?? {};
    const criadoEm = Date.parse(String(x.criadoEm ?? x.createdTime ?? '')) ? new Date(String(x.criadoEm ?? x.createdTime)).toISOString() : null;
    return { registro: String(x.id ?? ''), nome: String(f.designer ?? '').trim(), ativo: nomeComparavel(opcaoDe(f.status)) !== 'INATIVO', email: String(f.email ?? '').trim().toLowerCase(), idNoTrello: String(f.designer_ID ?? '').trim(), criadoEm };
  };
  /** Os designers do cadastro do PROMeiro: [{ registro, nome, ativo, email, idNoTrello, criadoEm }]. */
  const designers = () => armazem.registros('designers').map(comoDesigner).filter((d) => d.nome);

  /** A carga inicial da tabela designers do Teable (#423), uma vez: devolve o erro ('' quando deu ou não precisava). */
  async function carregar(env) {
    const c = comCopia(env);
    try {
      if (c.faltaCarga(['designers'])) await c.carregar(['designers']);
      // #432: o designer de antes da fila que nunca chegou ao Teable vai para lá, uma vez
      await c.varrer();
      return '';
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
  }

  const erro = (msg, status = 400) => Object.assign(new Error(msg), { status });
  const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  const nomeLimpo = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  /** Confere o nome e o e-mail (os dois sem repetir em outro designer); devolve os campos limpos. */
  function conferir({ nome, email }, id = null) {
    const lista = designers().filter((d) => d.registro !== id);
    const campos = {};
    if (nome !== undefined) {
      const n = nomeLimpo(nome);
      if (!n) throw erro('Escreva o nome do designer.');
      const outro = lista.find((d) => nomeComparavel(d.nome) === nomeComparavel(n));
      if (outro) throw erro(`${outro.nome} já está cadastrado.`, 409);
      campos.designer = n;
    }
    if (email !== undefined) {
      const e = String(email ?? '').trim().toLowerCase();
      if (e && !EMAIL.test(e)) throw erro('Escreva um e-mail.');
      const dono = e && lista.find((d) => d.email === e);
      if (dono) throw erro(`${e} já é de ${dono.nome}.`, 409);
      campos.email = e || null;
    }
    return campos;
  }

  const ignoradas = () => new Map(q.ignoradas.all().map((l) => [l.chave, l]));
  /** O e-mail de quem entrou: o que veio na novidade ou o digitado ao tornar administrador ('' sem nenhum). */
  const emailDe = (novidade) => novidade.email || (q.email.get(novidade.chave)?.email ?? (novidade.membro ? (q.email.get(novidade.membro)?.email ?? '') : ''));

  return {
    /**
     * Lê os designers da produção da arte e a tabela designers (os dois no Teable) e guarda o que mudou. Com o Teable
     * fora, guarda o erro e mantém as novidades da última verificação que deu certo; `falhou` diz que foi o Teable.
     * @returns { em, novidades, designers, falhou, erro?, motivo? }
     */
    async verificar(_trello, env) {
      const antes = copia.ler(GUARDADA)?.dados ?? null;
      // a carga inicial da tabela designers do Teable (#423), uma vez; com o Teable fora, tenta de novo na próxima
      const motivo = await carregar(env);
      const agora = Date.now();
      const desde = agora - DIAS_DAS_PESSOAS * 86_400_000;
      const lista = designers();
      const feita = { em: new Date(agora).toISOString(), novidades: novidadesDaProducao(daProducao(new Date(desde).toISOString()), lista, { desde }), designers: lista };
      copia.guardar(GUARDADA, { em: feita.em, novidades: feita.novidades });
      if (!motivo) return { ...feita, falhou: [] };
      // #79: o Teable não respondeu na carga inicial, para a tela dizer desde quando
      console.warn(`[pessoas] não consegui carregar os designers do Teable: ${motivo}`);
      return { ...(antes ?? {}), ...feita, erro: `Não consegui carregar a tabela designers do Teable: ${motivo}.`, falhou: ['teable'], motivo };
    },
    /** A última verificação guardada (sem ler o Teable). */
    guardada: () => {
      const guardada = copia.ler(GUARDADA)?.dados ?? null;
      const lista = designers();
      return guardada || lista.length ? { em: guardada?.em ?? '', novidades: guardada?.novidades ?? [], designers: lista } : null;
    },
    /** Os designers do cadastro do PROMeiro (os inativos também). */
    designers,
    /**
     * Designer novo no cadastro do PROMeiro (#423): o nome (sem repetir), o e-mail do login (que liga a pessoa ao
     * cadastro: é ele que deixa pegar um card) e o id do membro no Trello, quando há. O Teable conectado recebe a cópia.
     */
    async novoDesigner(env, { nome, email = '', membro = '' }) {
      const campos = conferir({ nome, email });
      const rec = await comCopia(env).criar('designers', { ...campos, status: 'ativo', ...(String(membro ?? '').trim() ? { designer_ID: String(membro).trim().slice(0, 64) } : {}) });
      return comoDesigner(rec);
    },
    /** Muda o nome, o e-mail, o membro do Trello ou o ativo (ativo: false é o "inativo" de antes). Devolve o de antes. */
    async mudarDesigner(env, id, { nome, email, membro, ativo } = {}) {
      const antes = designers().find((d) => d.registro === id);
      if (!antes) throw erro('Este designer não está mais no cadastro.', 404);
      const campos = conferir({ nome, email }, id);
      if (membro !== undefined) campos.designer_ID = String(membro ?? '').trim().slice(0, 64) || null;
      if (ativo !== undefined) campos.status = ativo ? 'ativo' : 'inativo';
      if (!Object.keys(campos).length) return { antes, depois: antes };
      const feito = await comCopia(env).mudar('designers', id, campos);
      return { antes, depois: comoDesigner(feito) };
    },
    /** Tira o designer do cadastro do PROMeiro; na cópia do Teable, ele só fica inativo, como era a regra antes (#432). */
    async removerDesigner(env, id) {
      const antes = designers().find((d) => d.registro === id);
      if (!antes) throw erro('Este designer não está mais no cadastro.', 404);
      await comCopia(env).apagar('designers', id, { naCopia: { status: 'inativo' } });
      return antes;
    },
    /** As novidades, separadas em pendentes e ignoradas. */
    separar(novidades) {
      const ign = ignoradas();
      return {
        pendentes: novidades.filter((n) => !ign.has(n.chave)),
        ignoradas: novidades.filter((n) => ign.has(n.chave)).map((n) => ({ ...n, por: ign.get(n.chave).por ?? '', em: ign.get(n.chave).em })),
      };
    },
    emailDe,
    /**
     * O designer de quem está logado (#110, a tela de produções): o designer ativo da tabela designers (a última
     * verificação guardada) com este e-mail ou, sem ele, o do e-mail digitado ao tornar administrador quem entrou (a
     * chave da novidade diz o nome). O membro é o id do Trello do cadastro ('' quando ele não tem).
     * @returns { nome, membro } ou null
     */
    designerDoEmail(email) {
      const e = String(email ?? '').trim().toLowerCase();
      const ativos = designers().filter((d) => d.ativo !== false && d.nome);
      const chave = e ? q.chaveDoEmail.get(e)?.membro : '';
      const d = (e && ativos.find((x) => x.email === e)) || (chave && ativos.find((x) => `entrou:${nomeComparavel(x.nome)}` === chave));
      return d ? { nome: d.nome, membro: d.idNoTrello || '' } : null;
    },
    /** Os designers ativos (a última verificação guardada), para atribuir no card aberto (#160): [{ nome, membro, email }]
        (o e-mail, para o balão da pessoa no card aberto universal, #233). */
    designersAtivos: () => designers().filter((d) => d.ativo !== false && d.nome).map((d) => ({ nome: d.nome, membro: d.idNoTrello || '', email: d.email || '' })),
    /** Lembra o e-mail digitado para quem entrou, pela chave da novidade. */
    lembrarEmail(chave, email) {
      if (!chave) return;
      const e = String(email).trim().toLowerCase();
      q.soltar.run(chave);
      q.garantir.run(e);
      q.prender.run(chave, e);
    },
    ignorar: (novidade, por) => q.ignorar.run(novidade.chave, novidade.nome, por, new Date().toISOString()),
    desfazer: (chave) => q.desfazer.run(chave),
  };
}
