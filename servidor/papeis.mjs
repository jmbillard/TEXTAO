/* Os papéis e as pessoas do PROMeiro (#203, ADR 0009), no SQLite (e por isso no backup), independentes do Teable:
   - papeis: os papéis (o id, o nome, a ordem), com os iniciais na primeira partida (src/modelo/papeis.ts);
   - papeis_permissoes: o que cada papel pode, uma linha por permissão da lista fixa;
   - papeis_das_pessoas: quem entrou no PROMeiro ou foi semeado, com o papel (um só), o nome, quem deu o papel, o OK dado
     à mão e o ignorar. Quem entra pela primeira vez pelo Access é registrado aqui como Convidado.
   O Convidado tem dois estados: com o OK, vê tudo e não mexe em nada; sem ele, só a tela de espera. O OK vem sozinho de
   quem está, pelo e-mail, nas tabelas designers, editores ou redatores do Teable (o PROMeiro só lê, `okDoTeable`), ou
   o administrador dá à mão;
   - papeis_passos: os passos de uma vez só (a semeadura).
   A semeadura (uma vez): quem o PROMeiro reconhecia antes (os administradores salvos, a coordenação, os designers e os
   redatores e editores dos cadastros com e-mail) ganha o papel correspondente. Depois dela, o Teable não é mais lido
   para os papéis. O SQL é portável (vale também no Postgres): sem INSERT OR REPLACE, sem json_extract. */
import { ADMIN, CONVIDADO, PAPEIS_INICIAIS, ehFixo, permissoesDoConvidado, idDoPapel, nomeDoPapel, papelDeAntes, permissoesLimpas, recusaDaTroca, travada, ehPermissao } from '../src/modelo/papeis.ts';
import { chaveMestra } from '../src/modelo/pessoas.ts';

const EMAIL = /^[^\s@,;"]+@[^\s@,;"]+$/;

/** O papel de quem chega pela primeira vez: o Convidado. Os testes de antes do #203 (tests/setup.ts e o e2e) põem aqui
    o papel que todo mundo logado tinha antes, para continuarem a conferir o que conferiam. */
export const QUEM_CHEGA = { papel: CONVIDADO };
const minusculo = (e) => String(e ?? '').trim().toLowerCase();
const erro = (msg, status = 400) => Object.assign(new Error(msg), { status });

/**
 * @param db o SQLite do PROMeiro (as tabelas são criadas aqui)
 * @param o.env () => a configuração de agora (a chave-mestra CADASTRO_ADMINS)
 * @param o.relogio () => Date
 * @param o.okDoTeable (email) => { fonte, nome, dica } de quem está numa das tabelas de pessoas do Teable, ou null
 * @param o.doTeable () => as pessoas dessas tabelas com e-mail ([{ email, nome, fonte, dica }]), para a tela
 */
export function criarPapeis(db, { env = () => ({}), relogio = () => new Date(), okDoTeable = () => null } = {}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS papeis (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      ordem INTEGER NOT NULL,
      criado_por TEXT,
      criado_em TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS papeis_permissoes (
      papel TEXT NOT NULL,
      permissao TEXT NOT NULL,
      PRIMARY KEY (papel, permissao)
    );
    CREATE TABLE IF NOT EXISTS papeis_das_pessoas (
      email TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      papel TEXT NOT NULL,
      por TEXT,
      em TEXT NOT NULL,
      entrou_em TEXT,
      ok_por TEXT,
      ok_em TEXT,
      ignorada_por TEXT,
      ignorada_em TEXT
    );
    CREATE TABLE IF NOT EXISTS papeis_passos (
      passo TEXT PRIMARY KEY,
      em TEXT NOT NULL,
      detalhe TEXT
    );
  `);
  const q = {
    papeis: db.prepare('SELECT id, nome, ordem FROM papeis ORDER BY ordem, nome'),
    papel: db.prepare('SELECT id, nome, ordem FROM papeis WHERE id = ?'),
    permissoes: db.prepare('SELECT papel, permissao FROM papeis_permissoes'),
    permissoesDe: db.prepare('SELECT permissao FROM papeis_permissoes WHERE papel = ?'),
    criarPapel: db.prepare('INSERT INTO papeis (id, nome, ordem, criado_por, criado_em) VALUES (?, ?, ?, ?, ?)'),
    renomear: db.prepare('UPDATE papeis SET nome = ? WHERE id = ?'),
    apagarPapel: db.prepare('DELETE FROM papeis WHERE id = ?'),
    limparPermissoes: db.prepare('DELETE FROM papeis_permissoes WHERE papel = ?'),
    darPermissao: db.prepare('INSERT INTO papeis_permissoes (papel, permissao) VALUES (?, ?) ON CONFLICT (papel, permissao) DO NOTHING'),
    tirarPermissao: db.prepare('DELETE FROM papeis_permissoes WHERE papel = ? AND permissao = ?'),
    maiorOrdem: db.prepare('SELECT MAX(ordem) AS m FROM papeis'),
    pessoa: db.prepare('SELECT email, nome, papel, por, em, entrou_em, ok_por, ok_em, ignorada_por, ignorada_em FROM papeis_das_pessoas WHERE email = ?'),
    pessoas: db.prepare('SELECT email, nome, papel, por, em, entrou_em, ok_por, ok_em, ignorada_por, ignorada_em FROM papeis_das_pessoas ORDER BY nome, email'),
    darOk: db.prepare('UPDATE papeis_das_pessoas SET ok_por = ?, ok_em = ? WHERE email = ?'),
    ignorar: db.prepare('UPDATE papeis_das_pessoas SET ignorada_por = ?, ignorada_em = ? WHERE email = ?'),
    doPapel: db.prepare('SELECT email FROM papeis_das_pessoas WHERE papel = ?'),
    registrar: db.prepare('INSERT INTO papeis_das_pessoas (email, nome, papel, por, em, entrou_em) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (email) DO NOTHING'),
    entrou: db.prepare("UPDATE papeis_das_pessoas SET entrou_em = ?, nome = CASE WHEN nome = '' THEN ? ELSE nome END WHERE email = ? AND entrou_em IS NULL"),
    atribuir: db.prepare('UPDATE papeis_das_pessoas SET papel = ?, por = ?, em = ? WHERE email = ?'),
    devolver: db.prepare('UPDATE papeis_das_pessoas SET papel = ?, por = NULL, em = ? WHERE papel = ?'),
    passo: db.prepare('SELECT passo, em, detalhe FROM papeis_passos WHERE passo = ?'),
    anotarPasso: db.prepare('INSERT INTO papeis_passos (passo, em, detalhe) VALUES (?, ?, ?) ON CONFLICT (passo) DO NOTHING'),
  };
  const agora = () => relogio().toISOString();
  const emTransacao = (f) => {
    db.exec('BEGIN');
    try {
      const r = f();
      db.exec('COMMIT');
      return r;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  };

  // os papéis iniciais, na primeira partida (os que já existem não mudam: o administrador pode tê-los mexido)
  if (!q.passo.get('papeis-iniciais'))
    emTransacao(() => {
      PAPEIS_INICIAIS.forEach((p, i) => {
        if (q.papel.get(p.id)) return;
        q.criarPapel.run(p.id, p.nome, i, null, agora());
        for (const perm of p.permissoes) q.darPermissao.run(p.id, perm);
      });
      q.anotarPasso.run('papeis-iniciais', agora(), null);
    });

  const mestra = () => chaveMestra(env());
  /** Os papéis com as permissões e quantas pessoas têm cada um. */
  function papeis() {
    const perms = new Map();
    for (const l of q.permissoes.all()) (perms.get(l.papel) ?? perms.set(l.papel, []).get(l.papel)).push(l.permissao);
    const contagem = new Map();
    for (const p of q.pessoas.all()) contagem.set(p.papel, (contagem.get(p.papel) ?? 0) + 1);
    for (const e of mestra()) if (!q.pessoa.get(e)) contagem.set(ADMIN, (contagem.get(ADMIN) ?? 0) + 1);
    return q.papeis.all().map((p) => ({ id: p.id, nome: p.nome, fixo: ehFixo(p.id), permissoes: permissoesLimpas(p.id, perms.get(p.id) ?? []), pessoas: contagem.get(p.id) ?? 0 }));
  }
  const umPapel = (id) => papeis().find((p) => p.id === id) ?? null;

  /** O OK da pessoa (#203): o dado à mão ou o das tabelas do Teable. Só conta para o Convidado. */
  const okDe = (email, linha = q.pessoa.get(email)) => (linha?.ok_por ? { por: linha.ok_por, em: linha.ok_em ?? '' } : okDoTeable(email) ? { por: 'teable', em: '' } : null);

  /** O papel da pessoa: a chave-mestra é sempre administradora; quem está nas pessoas, o dela (o papel que sumiu vira
      Convidado); quem não está, Convidado. O Convidado com o OK vê (só "ver"); sem ele, nada. */
  function daPessoa(email) {
    const e = minusculo(email);
    const linha = q.pessoa.get(e);
    const id = mestra().includes(e) ? ADMIN : linha?.papel ?? CONVIDADO;
    const p = q.papel.get(id) ?? q.papel.get(CONVIDADO);
    if (p.id === CONVIDADO) {
      const ok = !!okDe(e, linha);
      return { papel: { id: p.id, nome: p.nome }, permissoes: permissoesDoConvidado(ok), ok };
    }
    return { papel: { id: p.id, nome: p.nome }, permissoes: permissoesLimpas(p.id, q.permissoesDe.all(p.id).map((l) => l.permissao)), ok: true };
  }

  /** Os e-mails com o papel de administrador (os das pessoas e a chave-mestra). */
  const admins = () => [...new Set([...q.doPapel.all(ADMIN).map((l) => l.email), ...mestra()])];

  return {
    papeis,
    umPapel,
    daPessoa,
    admins,
    /** Os e-mails de quem tem este papel (sem a chave-mestra). */
    comOPapel: (id) => q.doPapel.all(id).map((l) => l.email),

    /** Quem entra pelo Access: registrado como Convidado na primeira vez, esperando um papel (`por` vazio). Devolve se
        é a primeira vez. */
    entrou(email, nome) {
      const e = minusculo(email);
      if (!EMAIL.test(e)) return false;
      const ja = q.pessoa.get(e);
      if (ja) {
        if (!ja.entrou_em) q.entrou.run(agora(), String(nome ?? ''), e);
        return false;
      }
      const papel = mestra().includes(e) ? ADMIN : q.papel.get(QUEM_CHEGA.papel) ? QUEM_CHEGA.papel : CONVIDADO;
      q.registrar.run(e, String(nome ?? '').slice(0, 120), papel, mestra().includes(e) ? 'CADASTRO_ADMINS' : null, agora(), agora());
      return true;
    },

    /**
     * As pessoas do PROMeiro, com o papel; a chave-mestra que ainda não entrou e quem está nas tabelas de pessoas do
     * Teable com e-mail (como se já tivesse entrado, com a dica de onde veio) também aparecem. O grupo de cada uma:
     * "esperando" (o Convidado sem OK), "comOk" (o Convidado com OK, sem função), "comPapel" e "ignorada".
     * @param doTeable [{ email, nome, fonte, dica }] as pessoas das tabelas designers, editores e redatores
     */
    pessoas(doTeable = []) {
      const m = mestra();
      const daTabela = new Map(doTeable.filter((x) => x?.email).map((x) => [minusculo(x.email), x]));
      const comoATelaVe = (p) => {
        const papel = m.includes(p.email) ? ADMIN : q.papel.get(p.papel) ? p.papel : CONVIDADO;
        const t = daTabela.get(p.email);
        const ok = papel === CONVIDADO ? (p.ok_por ? { por: p.ok_por, em: p.ok_em ?? '' } : t || okDoTeable(p.email) ? { por: 'teable', em: '' } : null) : null;
        const grupo = p.ignorada_em && papel === CONVIDADO ? 'ignorada' : papel !== CONVIDADO ? 'comPapel' : ok ? 'comOk' : 'esperando';
        return { email: p.email, nome: p.nome || t?.nome || '', papel, por: p.por ?? '', em: p.em ?? '', entrouEm: p.entrou_em ?? '', mestra: m.includes(p.email), ok: papel !== CONVIDADO || !!ok, okPor: ok?.por ?? '', dica: t?.dica ?? '', grupo, esperando: grupo === 'esperando' };
      };
      const lista = q.pessoas.all().map(comoATelaVe);
      for (const [email, t] of daTabela) if (!lista.some((p) => p.email === email)) lista.push(comoATelaVe({ email, nome: t.nome ?? '', papel: CONVIDADO }));
      for (const e of m) if (!lista.some((p) => p.email === e)) lista.push(comoATelaVe({ email: e, nome: '', papel: ADMIN, por: 'CADASTRO_ADMINS' }));
      return lista;
    },
    /** Quantos esperam o administrador: os Convidados sem OK e os com OK sem função, fora os ignorados (o pontinho do
        menu do perfil). */
    esperando(doTeable = []) {
      return this.pessoas(doTeable).filter((p) => p.grupo === 'esperando' || p.grupo === 'comOk').length;
    },
    /** Dá o OK à mão ao Convidado: ele passa a ver tudo, sem mexer em nada. Quem não está nas pessoas entra assim. */
    darOk(email, eu, nome = '') {
      const e = minusculo(email);
      if (!EMAIL.test(e)) throw erro('Escreva um e-mail.');
      if (!q.pessoa.get(e)) q.registrar.run(e, String(nome ?? '').slice(0, 120), CONVIDADO, null, agora(), null);
      q.darOk.run(minusculo(eu), agora(), e);
      q.ignorar.run(null, null, e);
      return { email: e };
    },
    /** Ignorar quem espera (sai dos dois grupos, até desfazer); `desfazer` o traz de volta. */
    ignorar(email, eu, desfazer = false) {
      const e = minusculo(email);
      if (!EMAIL.test(e)) throw erro('Escreva um e-mail.');
      if (!q.pessoa.get(e)) q.registrar.run(e, '', CONVIDADO, null, agora(), null);
      q.ignorar.run(desfazer ? null : minusculo(eu), desfazer ? null : agora(), e);
      return { email: e };
    },

    /**
     * Dá o papel a alguém (uma pessoa, um papel). Recusa (422) mudar o próprio papel, a chave-mestra e o que deixaria o
     * PROMeiro sem administrador. Quem ainda não está nas pessoas (um e-mail digitado) entra com o papel.
     */
    atribuir(email, papel, eu, nome = '') {
      const e = minusculo(email);
      if (!EMAIL.test(e)) throw erro('Escreva um e-mail.');
      if (!q.papel.get(papel)) throw erro('Esse papel não existe mais.', 404);
      const recusa = recusaDaTroca({ email: e, papel, eu: minusculo(eu), admins: admins(), mestra: mestra() });
      if (recusa) throw erro(recusa, 422);
      const antes = q.pessoa.get(e);
      if (antes) q.atribuir.run(papel, minusculo(eu), agora(), e);
      else q.registrar.run(e, String(nome ?? '').slice(0, 120), papel, minusculo(eu), agora(), null);
      return { email: e, antes: antes?.papel ?? null, depois: papel };
    },

    /** Um papel novo, com as permissões dadas (só as da lista). */
    criar({ nome, permissoes = [] }, por) {
      const r = nomeDoPapel(nome, papeis());
      if ('erro' in r) throw erro(r.erro);
      const id = idDoPapel(r.nome, papeis().map((p) => p.id));
      emTransacao(() => {
        q.criarPapel.run(id, r.nome, (q.maiorOrdem.get()?.m ?? 0) + 1, minusculo(por), agora());
        for (const p of permissoesLimpas(id, Array.isArray(permissoes) ? permissoes : [])) q.darPermissao.run(id, p);
      });
      return umPapel(id);
    },
    renomear(id, nome) {
      const atual = q.papel.get(id);
      if (!atual) throw erro('Esse papel não existe mais.', 404);
      const r = nomeDoPapel(nome, papeis(), id);
      if ('erro' in r) throw erro(r.erro);
      q.renomear.run(r.nome, id);
      return { papel: umPapel(id), antes: atual.nome };
    },
    /** Liga ou desliga uma permissão do papel; a travada (a Configuração do administrador, o Convidado) recusa. */
    mudarPermissao(id, permissao, liga) {
      if (!q.papel.get(id)) throw erro('Esse papel não existe mais.', 404);
      if (!ehPermissao(permissao)) throw erro('Permissão desconhecida.');
      const trava = travada(id, permissao);
      if (trava) throw erro(trava, 422);
      if (liga) q.darPermissao.run(id, permissao);
      else q.tirarPermissao.run(id, permissao);
      return umPapel(id);
    },
    /** Apaga o papel (os fixos não saem); quem tinha volta a Convidado, esperando de novo. Devolve quantas pessoas. */
    apagar(id) {
      if (!q.papel.get(id)) throw erro('Esse papel não existe mais.', 404);
      if (ehFixo(id)) throw erro('Esse papel não se apaga.', 422);
      return emTransacao(() => {
        const n = q.doPapel.all(id).length;
        q.devolver.run(CONVIDADO, agora(), id);
        q.limparPermissoes.run(id);
        q.apagarPapel.run(id);
        return n;
      });
    },

    /** Se a semeadura já foi feita. */
    semeado: () => !!q.passo.get('semeadura'),
    /**
     * A semeadura (#203), uma vez só: cada pessoa que o PROMeiro reconhecia antes ganha o papel de antes (papelDeAntes),
     * pelo e-mail. Quem já tem papel dado por alguém não muda; o Convidado que só entrou ganha o de antes.
     * @param fontes { admins, coordenacao, designers, redatores, editores, usuarios }: listas de { email, nome? }
     */
    semear(fontes) {
      if (q.passo.get('semeadura')) return null;
      const porEmail = new Map();
      const juntar = (lista, chave) => {
        for (const x of lista ?? []) {
          const e = minusculo(typeof x === 'string' ? x : x?.email);
          if (!EMAIL.test(e)) continue;
          const p = porEmail.get(e) ?? { nome: '', antes: {} };
          if (chave) p.antes[chave] = true;
          if (!p.nome && typeof x === 'object' && x?.nome) p.nome = String(x.nome);
          porEmail.set(e, p);
        }
      };
      juntar(fontes.admins, 'admin');
      juntar(fontes.coordenacao, 'coordenacao');
      juntar(fontes.designers, 'designer');
      juntar(fontes.redatores, 'redator');
      juntar(fontes.editores, 'editor');
      juntar(fontes.usuarios, null);
      const contagem = {};
      emTransacao(() => {
        for (const [email, p] of porEmail) {
          const papel = papelDeAntes(p.antes);
          contagem[papel] = (contagem[papel] ?? 0) + 1;
          const ja = q.pessoa.get(email);
          if (!ja) q.registrar.run(email, p.nome.slice(0, 120), papel, papel === CONVIDADO ? null : 'semeadura', agora(), null);
          else if (ja.papel === CONVIDADO && !ja.por && papel !== CONVIDADO) q.atribuir.run(papel, 'semeadura', agora(), email);
        }
        q.anotarPasso.run('semeadura', agora(), JSON.stringify(contagem));
      });
      return contagem;
    },
  };
}
