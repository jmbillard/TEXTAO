/* Os papéis e as pessoas do PROMeiro (#203, ADR 0009), no SQLite (e por isso no backup), independentes do Teable. O
   banco fica enxuto: uma tabela de pessoas e uma de papéis.
   - usuarios: as pessoas, pelo e-mail (a tabela de quem entrou, de antes), agora com o papel (um só), quem o deu, o OK
     do Convidado e o ignorar. Quem o administrador adiciona antes de entrar tem `visto_em` vazio; ao entrar, cai com o
     papel e o OK que já tinha. Quem entra pela primeira vez é Convidado sem OK;
   - papeis: os papéis, cada um com as permissões (a lista, em JSON), com os iniciais na primeira partida
     (src/modelo/papeis.ts). A linha do administrador guarda quando foi a semeadura.
   A praça fica na pessoa (usuarios.pracas, em JSON; vazio é "todas"): o papel diz o que ela pode, a praça diz onde, e
   só nas permissões que mudam as coisas (PERMISSOES_COM_PRACA).
   O Convidado tem dois estados: com o OK, vê tudo e não mexe em nada; sem ele, só a tela de espera.
   A semeadura (uma vez, ADR 0009): quem o PROMeiro reconhecia antes (os administradores salvos na tela, a coordenação,
   e quem está numa só das tabelas designers, editores e redatores do Teable) ganha o papel correspondente; quem está em
   duas ou mais ganha só o OK, com a dica das tabelas, para o administrador escolher o papel. Depois dela, o Teable nunca
   mais é lido para pessoas ou papéis. O SQL é portável (vale também no Postgres): sem INSERT OR REPLACE, sem
   json_extract. */
import { ADMIN, CONVIDADO, PAPEIS_INICIAIS, ehFixo, ehPermissao, idDoPapel, nomeDoPapel, papelDaSemeadura, permissoesDoConvidado, permissoesLimpas, pracasLimpas, recusaDaTroca, travada } from '../src/modelo/papeis.ts';
import { chaveMestra } from '../src/modelo/pessoas.ts';

const EMAIL = /^[^\s@,;"]+@[^\s@,;"]+$/;
const minusculo = (e) => String(e ?? '').trim().toLowerCase();
const erro = (msg, status = 400) => Object.assign(new Error(msg), { status });

/** O papel de quem chega pela primeira vez: o Convidado. Os testes de antes do #203 (tests/setup.ts e o e2e) põem aqui
    o papel que todo mundo logado tinha antes, para continuarem a conferir o que conferiam. */
export const QUEM_CHEGA = { papel: CONVIDADO };

/**
 * @param db o SQLite do PROMeiro (a tabela papeis é criada aqui; a usuarios, de antes, ganha as colunas do papel)
 * @param o.env () => a configuração de agora (a chave-mestra CADASTRO_ADMINS)
 * @param o.relogio () => Date
 */
export function criarPapeis(db, { env = () => ({}), relogio = () => new Date() } = {}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS papeis (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      ordem INTEGER NOT NULL,
      permissoes TEXT NOT NULL,
      criado_por TEXT,
      criado_em TEXT NOT NULL,
      semeado_em TEXT
    );
  `);
  const tem = (coluna) => db.prepare('PRAGMA table_info(usuarios)').all().some((c) => c.name === coluna);
  for (const coluna of ['papel', 'papel_por', 'papel_em', 'ok_por', 'ok_em', 'ignorada_em', 'dica', 'pracas']) if (!tem(coluna)) db.exec(`ALTER TABLE usuarios ADD COLUMN ${coluna} TEXT`);

  const COLUNAS = 'email, nome, visto_em, papel, papel_por, papel_em, ok_por, ok_em, ignorada_em, dica, pracas';
  const q = {
    papeis: db.prepare('SELECT id, nome, ordem, permissoes, semeado_em FROM papeis ORDER BY ordem, nome'),
    papel: db.prepare('SELECT id, nome, ordem, permissoes, semeado_em FROM papeis WHERE id = ?'),
    criarPapel: db.prepare('INSERT INTO papeis (id, nome, ordem, permissoes, criado_por, criado_em) VALUES (?, ?, ?, ?, ?, ?)'),
    renomear: db.prepare('UPDATE papeis SET nome = ? WHERE id = ?'),
    mudarPermissoes: db.prepare('UPDATE papeis SET permissoes = ? WHERE id = ?'),
    apagarPapel: db.prepare('DELETE FROM papeis WHERE id = ?'),
    maiorOrdem: db.prepare('SELECT MAX(ordem) AS m FROM papeis'),
    semeou: db.prepare('UPDATE papeis SET semeado_em = ? WHERE id = ?'),
    pessoa: db.prepare(`SELECT ${COLUNAS} FROM usuarios WHERE email = ?`),
    pessoas: db.prepare(`SELECT ${COLUNAS} FROM usuarios ORDER BY nome COLLATE NOCASE, email LIMIT 5000`),
    doPapel: db.prepare('SELECT email FROM usuarios WHERE papel = ?'),
    registrar: db.prepare('INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (email) DO NOTHING'),
    entrou: db.prepare("UPDATE usuarios SET visto_em = ?, nome = CASE WHEN nome = '' THEN ? ELSE nome END WHERE email = ? AND visto_em = ''"),
    semPapel: db.prepare('UPDATE usuarios SET papel = ?, papel_por = NULL, papel_em = ? WHERE email = ? AND papel IS NULL'),
    atribuir: db.prepare('UPDATE usuarios SET papel = ?, papel_por = ?, papel_em = ? WHERE email = ?'),
    devolver: db.prepare('UPDATE usuarios SET papel = ?, papel_por = NULL, papel_em = ? WHERE papel = ?'),
    darOk: db.prepare('UPDATE usuarios SET ok_por = ?, ok_em = ?, ignorada_em = NULL WHERE email = ?'),
    ignorar: db.prepare('UPDATE usuarios SET ignorada_em = ? WHERE email = ?'),
    tirarOk: db.prepare('UPDATE usuarios SET ok_por = NULL, ok_em = NULL WHERE email = ?'),
    semear: db.prepare('UPDATE usuarios SET papel = ?, papel_por = ?, papel_em = ?, ok_por = ?, ok_em = ?, dica = ?, pracas = ? WHERE email = ?'),
    mudarPracas: db.prepare('UPDATE usuarios SET pracas = ? WHERE email = ?'),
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
  const lerJson = (texto, padrao) => {
    try {
      return texto ? (JSON.parse(texto) ?? padrao) : padrao;
    } catch {
      return padrao;
    }
  };
  const lerPermissoes = (linha) => lerJson(linha?.permissoes, []);
  const pracasDaLinha = (linha) => pracasLimpas(lerJson(linha?.pracas, null));

  // os papéis iniciais, na primeira partida (os que já existem não mudam: o administrador pode tê-los mexido)
  emTransacao(() =>
    PAPEIS_INICIAIS.forEach((p, i) => {
      if (!q.papel.get(p.id)) q.criarPapel.run(p.id, p.nome, i, JSON.stringify(p.permissoes), null, agora());
    }),
  );

  const mestra = () => chaveMestra(env());
  /** Um papel como a tela e as regras leem: as permissões na ordem da lista. */
  const comoPapel = (linha) => ({ id: linha.id, nome: linha.nome, fixo: ehFixo(linha.id), permissoes: permissoesLimpas(linha.id, lerPermissoes(linha)) });
  /** O papel de uma linha de pessoa: a chave-mestra é sempre administradora; o papel que sumiu, ou nenhum, é Convidado. */
  const papelDaLinha = (email, linha) => (mestra().includes(email) ? ADMIN : linha?.papel && q.papel.get(linha.papel) ? linha.papel : CONVIDADO);

  /** Os papéis com as permissões, as praças e quantas pessoas têm cada um. */
  function papeis() {
    const contagem = new Map();
    for (const p of q.pessoas.all()) {
      const id = papelDaLinha(p.email, p);
      contagem.set(id, (contagem.get(id) ?? 0) + 1);
    }
    for (const e of mestra()) if (!q.pessoa.get(e)) contagem.set(ADMIN, (contagem.get(ADMIN) ?? 0) + 1);
    return q.papeis.all().map((l) => ({ ...comoPapel(l), pessoas: contagem.get(l.id) ?? 0 }));
  }
  const umPapel = (id) => papeis().find((p) => p.id === id) ?? null;

  /** O papel da pessoa, com as permissões e as praças dela (null: todas). O Convidado com o OK vê ("ver"); sem ele, nada. */
  function daPessoa(email) {
    const e = minusculo(email);
    const linha = q.pessoa.get(e);
    const id = papelDaLinha(e, linha);
    const p = comoPapel(q.papel.get(id) ?? q.papel.get(CONVIDADO));
    if (p.id === CONVIDADO) {
      const ok = !!linha?.ok_por;
      return { papel: { id: p.id, nome: p.nome }, permissoes: permissoesDoConvidado(ok), pracas: null, ok };
    }
    return { papel: { id: p.id, nome: p.nome }, permissoes: p.permissoes, pracas: mestra().includes(e) ? null : pracasDaLinha(linha), ok: true };
  }

  /** Os e-mails com o papel de administrador (os das pessoas e a chave-mestra). */
  const admins = () => [...new Set([...q.doPapel.all(ADMIN).map((l) => l.email), ...mestra()])];
  /** Registra quem ainda não está nas pessoas (sem ter entrado: `visto_em` vazio). */
  const garantir = (e, nome = '') => q.registrar.run(e, String(nome ?? '').slice(0, 120), '', null, null, null);
  const emailValido = (email) => {
    const e = minusculo(email);
    if (!EMAIL.test(e)) throw erro('Escreva um e-mail.');
    return e;
  };
  const semeado = () => !!q.papel.get(ADMIN)?.semeado_em;
  const pessoas = () => {
    const m = mestra();
    const lista = q.pessoas.all().map((p) => {
      const papel = papelDaLinha(p.email, p);
      const grupo = papel !== CONVIDADO ? 'comPapel' : p.ignorada_em ? 'ignorada' : p.ok_por ? 'comOk' : 'esperando';
      return { email: p.email, nome: p.nome, papel, pracas: pracasDaLinha(p), por: p.papel_por ?? '', em: p.papel_em ?? '', entrouEm: p.visto_em ?? '', mestra: m.includes(p.email), ok: papel !== CONVIDADO || !!p.ok_por, okPor: p.ok_por ?? '', dica: p.dica ?? '', grupo };
    });
    for (const e of m) if (!lista.some((p) => p.email === e)) lista.push({ email: e, nome: '', papel: ADMIN, pracas: null, por: 'CADASTRO_ADMINS', em: '', entrouEm: '', mestra: true, ok: true, okPor: '', dica: '', grupo: 'comPapel' });
    return lista;
  };

  return {
    papeis,
    umPapel,
    daPessoa,
    admins,
    semeado,
    /** Os e-mails de quem tem este papel (sem a chave-mestra). */
    comOPapel: (id) => q.doPapel.all(id).map((l) => l.email),

    /** Quem entra pelo Access: na primeira vez, registrado como Convidado sem OK (ou com o papel e o OK que o
        administrador já tinha dado, adicionando antes). */
    entrou(email, nome) {
      const e = minusculo(email);
      if (!EMAIL.test(e)) return;
      const ja = q.pessoa.get(e);
      const papel = mestra().includes(e) ? ADMIN : q.papel.get(QUEM_CHEGA.papel) ? QUEM_CHEGA.papel : CONVIDADO;
      if (!ja) return void q.registrar.run(e, String(nome ?? '').slice(0, 120), agora(), papel, mestra().includes(e) ? 'CADASTRO_ADMINS' : null, agora());
      if (ja.visto_em === '') q.entrou.run(agora(), String(nome ?? ''), e);
      // quem já tinha entrado antes dos papéis e a semeadura não classificou fica com o papel de quem chega
      if (!ja.papel && semeado()) q.semPapel.run(papel, agora(), e);
    },

    /** As pessoas do PROMeiro, com o papel e o grupo: "esperando" (o Convidado sem OK), "comOk" (o Convidado com OK, sem
        função), "comPapel" e "ignorada". A chave-mestra que ainda não entrou também aparece. */
    pessoas,
    /** Quantos esperam o administrador: os Convidados sem OK e os com OK sem função, fora os ignorados. */
    esperando: () => pessoas().filter((p) => p.grupo === 'esperando' || p.grupo === 'comOk').length,

    /**
     * Dá o papel a alguém (uma pessoa, um papel). Recusa (422) mudar o próprio papel, a chave-mestra e o que deixaria o
     * PROMeiro sem administrador. Quem ainda não está nas pessoas (um e-mail digitado) entra com o papel, antes de
     * entrar no PROMeiro.
     */
    atribuir(email, papel, eu, nome = '') {
      const e = emailValido(email);
      if (!q.papel.get(papel)) throw erro('Esse papel não existe mais.', 404);
      const recusa = recusaDaTroca({ email: e, papel, eu: minusculo(eu), admins: admins(), mestra: mestra() });
      if (recusa) throw erro(recusa, 422);
      const antes = q.pessoa.get(e);
      if (!antes) garantir(e, nome);
      q.atribuir.run(papel, minusculo(eu), agora(), e);
      return { email: e, antes: antes ? papelDaLinha(e, antes) : null, depois: papel };
    },
    /** Dá o OK ao Convidado (vê tudo, sem mexer); quem não está nas pessoas entra assim, antes de entrar. */
    darOk(email, eu, nome = '') {
      const e = emailValido(email);
      if (!q.pessoa.get(e)) garantir(e, nome);
      q.darOk.run(minusculo(eu), agora(), e);
      return { email: e };
    },
    /** Tira o OK do Convidado: ele volta a esperar (na tela de espera). */
    tirarOk(email) {
      const e = emailValido(email);
      if (!q.pessoa.get(e)) garantir(e);
      q.tirarOk.run(e);
      return { email: e };
    },
    /** Ignorar quem espera (sai dos grupos de espera, até desfazer); `desfazer` o traz de volta. */
    ignorar(email, desfazer = false) {
      const e = emailValido(email);
      if (!q.pessoa.get(e)) garantir(e);
      q.ignorar.run(desfazer ? null : agora(), e);
      return { email: e };
    },

    /** Um papel novo, com as permissões dadas (só as da lista, em todas as praças). */
    criar({ nome, permissoes = [] }, por) {
      const r = nomeDoPapel(nome, papeis());
      if ('erro' in r) throw erro(r.erro);
      const id = idDoPapel(r.nome, papeis().map((p) => p.id));
      const lista = permissoesLimpas(id, Array.isArray(permissoes) ? permissoes : []);
      q.criarPapel.run(id, r.nome, (q.maiorOrdem.get()?.m ?? 0) + 1, JSON.stringify(lista), minusculo(por), agora());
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
    /** Liga ou desliga uma permissão do papel; a travada recusa (422). */
    mudarPermissao(id, permissao, liga) {
      const linha = q.papel.get(id);
      if (!linha) throw erro('Esse papel não existe mais.', 404);
      if (!ehPermissao(permissao)) throw erro('Permissão desconhecida.');
      const trava = travada(id, permissao);
      if (trava) throw erro(trava, 422);
      const lista = new Set(lerPermissoes(linha));
      if (liga) lista.add(permissao);
      else lista.delete(permissao);
      q.mudarPermissoes.run(JSON.stringify(permissoesLimpas(id, [...lista])), id);
      return umPapel(id);
    },
    /** As praças da pessoa: null (ou "todas") vale em todas; a lista limita as permissões com praça. Quem não está nas
        pessoas entra assim, antes de entrar. Devolve as de antes e as de agora. */
    mudarPracas(email, pracas, nome = '') {
      const e = emailValido(email);
      const limpas = pracasLimpas(pracas);
      if (limpas && !limpas.length) throw erro('Escolha pelo menos uma praça, ou todas.');
      const antes = q.pessoa.get(e);
      if (!antes) garantir(e, nome);
      q.mudarPracas.run(limpas ? JSON.stringify(limpas) : null, e);
      return { email: e, antes: pracasDaLinha(antes), depois: limpas };
    },
    /** Apaga o papel (os fixos não saem); quem tinha volta a Convidado sem função. Devolve quantas pessoas. */
    apagar(id) {
      if (!q.papel.get(id)) throw erro('Esse papel não existe mais.', 404);
      if (ehFixo(id)) throw erro('Esse papel não se apaga.', 422);
      return emTransacao(() => {
        const n = q.doPapel.all(id).length;
        q.devolver.run(CONVIDADO, agora(), id);
        q.apagarPapel.run(id);
        return n;
      });
    },

    /**
     * A semeadura (#203), uma vez só, pelo e-mail: os administradores salvos ficam administradores, a coordenação vira
     * Produtor e quem está numa só das tabelas de pessoas do Teable ganha o papel dela; em duas ou mais, só o OK, com a
     * dica das tabelas. Quem já tinha entrado e não é nada fica Convidado sem OK. Quem já tem papel dado por alguém não
     * muda. Devolve quantos de cada papel (null se já foi feita).
     * @param fontes { admins, coordenacao, designers, redatores, editores, usuarios }: listas de { email, nome?, praca? }
     *   (o editor leva a praça da tabela, quando há; os outros ficam com todas)
     */
    semear(fontes) {
      if (semeado()) return null;
      const porEmail = new Map();
      const juntar = (lista, chave) => {
        for (const x of lista ?? []) {
          const e = minusculo(typeof x === 'string' ? x : x?.email);
          if (!EMAIL.test(e)) continue;
          const p = porEmail.get(e) ?? { nome: '', antes: {}, pracas: [] };
          if (chave) p.antes[chave] = true;
          if (chave === 'editor' && typeof x === 'object' && typeof x?.praca === 'string' && x.praca.trim()) p.pracas.push(x.praca);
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
      return emTransacao(() => {
        for (const [email, p] of porEmail) {
          const s = papelDaSemeadura(p.antes);
          const chave = s.papel === CONVIDADO && s.ok ? 'escolher' : s.papel;
          contagem[chave] = (contagem[chave] ?? 0) + 1;
          const ja = q.pessoa.get(email);
          if (ja?.papel_por && ja.papel_por !== 'CADASTRO_ADMINS') continue;
          if (!ja) garantir(email, p.nome);
          const convidadoComOk = s.papel === CONVIDADO && s.ok;
          const pracas = s.papel === 'editor' && p.pracas.length ? JSON.stringify(pracasLimpas(p.pracas)) : null;
          q.semear.run(s.papel, s.papel === CONVIDADO ? null : 'semeadura', agora(), convidadoComOk ? 'semeadura' : null, convidadoComOk ? agora() : null, s.dica || null, pracas, email);
        }
        q.semeou.run(agora(), ADMIN);
        return contagem;
      });
    },
  };
}
