/* Os papéis e as pessoas do PROMeiro (#203, ADR 0009), no SQLite (e por isso no backup), independentes do Teable. O
   banco fica enxuto: uma tabela de pessoas e uma de papéis.
   - usuarios: as pessoas, pelo e-mail (a tabela de quem entrou, de antes), agora com o papel (um só), quem o deu, o OK
     do Convidado e o ignorar. Quem o administrador adiciona antes de entrar tem `visto_em` vazio; ao entrar, cai com o
     papel e o OK que já tinha. Quem entra pela primeira vez é Convidado sem OK;
   - papeis: os papéis, cada um com as permissões a mais (a lista, em JSON) e o papel de base (`herda`, #215: tem tudo
     o que a base tem, e mais as dele), com os iniciais na primeira partida (src/modelo/papeis.ts). A linha do
     administrador guarda quando foi a semeadura.
   A marca "bate ponto" (#383) fica no papel (papeis.bate_ponto, 1 ou 0; os de antes e os novos nascem com 1): quem
   tem um papel sem ponto tem, na escala da arte, só os dias, sem turno e sem horário. A marca "faz plantão" (#394,
   papeis.faz_plantao, 1 ou 0; nasce com 1): sem ela, a escala não oferece o plantão a quem tem o papel.
   A praça fica na pessoa (usuarios.pracas, em JSON; vazio é "todas"): o papel diz o que ela pode, a praça diz onde, e
   só nas permissões que mudam as coisas (PERMISSOES_COM_PRACA).
   O Convidado tem dois estados: com o OK, vê tudo e não mexe em nada; sem ele, só a tela de espera.
   A semeadura (uma vez, ADR 0009): quem o PROMeiro reconhecia antes (os administradores salvos na tela, a coordenação,
   e quem está numa só das tabelas designers, editores e redatores do Teable) ganha o papel correspondente; quem está em
   duas ou mais ganha só o OK, com a dica das tabelas, para o administrador escolher o papel. Depois dela, o Teable nunca
   mais é lido para pessoas ou papéis. O SQL é portável (vale também no Postgres): sem INSERT OR REPLACE, sem
   json_extract. */
import { ADMIN, CONVIDADO, COORDENADOR_DE_DESIGN, PAPEIS_DE_PROMO, basesDe, ehDesignerIV, funcoesMisturadas, recusaDaMistura, textoDaMistura, PAPEIS_INICIAIS, PRODUTOR_DA_EDICAO, PRODUTOR_DO_DESIGN, ehFixo, ehPermissao, herdeirosDe, idDoPapel, nomeDoPapel, papelDaSemeadura, permissoesDoConvidado, permissoesDoPapel, permissoesHerdadas, permissoesLimpas, pracasLimpas, recusaDaHeranca, recusaDaTroca, travada } from '../src/modelo/papeis.ts';
import { chaveMestra } from '../src/modelo/pessoas.ts';
import { nomeComparavel } from '../src/modelo/ligarPeloNome.ts';

const EMAIL = /^[^\s@,;"]+@[^\s@,;"]+$/;
const minusculo = (e) => String(e ?? '').trim().toLowerCase();
const erro = (msg, status = 400) => Object.assign(new Error(msg), { status });

/** O papel de quem chega pela primeira vez: o Convidado. Os testes de antes do #203 (tests/setup.ts e o e2e) põem aqui
    o papel que todo mundo logado tinha antes, para continuarem a conferir o que conferiam. */
export const QUEM_CHEGA = { papel: CONVIDADO };
/** A migração do #218: as ilhas inteiras na permissão "ilhas" e as campanhas no Produtor da edição. */
const MIGRACAO_DAS_ILHAS = 'ilhas-e-campanhas-218';
/** A migração do #222: a permissão nova do prazo nos dois Produtores e em quem já mudava o prazo (a de atribuir arte). */
const MIGRACAO_DO_PRAZO = 'prazo-222';
/** A migração do #224: a permissão nova da escala da arte no Produtor do design e no administrador. */
const MIGRACAO_DA_ESCALA_DA_ARTE = 'escala-arte-224';
/** A migração do #211: a permissão nova de pedir arte (o pedido avulso) em quem atribui arte, em quem edita e no administrador. */
const MIGRACAO_DO_PEDIDO = 'pedir-arte-211';
/** A migração do #373: a Escala da edição sai da pauta, e quem montava a pauta ganha as duas. */
const MIGRACAO_DA_ESCALA_DA_EDICAO = 'escala-edicao-373';
/** A migração do #394: o Produtor do design e o Designer IV (se existe) deixam de bater ponto. */
const MIGRACAO_DO_PONTO = 'sem-ponto-394';
const MIGRACAO_DO_APROVAR = 'aprovar-roteiro-425';
/** A migração do #431: o Coordenador e o Diretor de promo nascem no banco que já existe. */
const MIGRACAO_DOS_PAPEIS_DE_PROMO = 'papeis-de-promo-431';
/** A migração do #438: o Coordenador de design nasce no banco que já existe. */
const MIGRACAO_DO_COORDENADOR_DE_DESIGN = 'coordenador-de-design-438';
/** A migração do #438 (as marcas): o Coordenador de design não bate ponto, e o plantão segue o do Produtor do design. */
const MIGRACAO_DO_PONTO_DO_COORDENADOR = 'ponto-do-coordenador-de-design-438';
/** Os papéis de fábrica que, no banco que já existe, nascem só pela migração deles (uma vez só: o apagado não volta). */
const NASCEM_PELA_MIGRACAO = [
  { migracao: MIGRACAO_DOS_PAPEIS_DE_PROMO, ids: PAPEIS_DE_PROMO, ticket: '#431', oque: 'com o aprovar roteiro' },
  { migracao: MIGRACAO_DO_COORDENADOR_DE_DESIGN, ids: [COORDENADOR_DE_DESIGN], ticket: '#438', oque: 'com tudo do Produtor do design' },
];

/**
 * #438: as marcas "bate ponto" e "faz plantão" do papel foram mudadas à mão: o histórico da Configuração (a tabela
 * dela, se já existe) tem a mudança de alguma das duas com o nome do papel.
 */
function marcasMexidasAMaoNo(db, nome) {
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'configuracao_historico'").get()) return false;
  const marcas = [`Papéis · ${nome} · bate ponto`, `Papéis · ${nome} · faz plantão`];
  return db
    .prepare('SELECT linhas FROM configuracao_historico')
    .all()
    .some((h) => {
      try {
        return JSON.parse(h.linhas).some((l) => marcas.includes(l?.oque));
      } catch {
        return false;
      }
    });
}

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
      semeado_em TEXT,
      herda TEXT
    );
  `);
  if (!db.prepare('PRAGMA table_info(papeis)').all().some((c) => c.name === 'herda')) db.exec('ALTER TABLE papeis ADD COLUMN herda TEXT');
  // #383: a marca "bate ponto"; os papéis que já existem seguem batendo
  if (!db.prepare('PRAGMA table_info(papeis)').all().some((c) => c.name === 'bate_ponto')) db.exec('ALTER TABLE papeis ADD COLUMN bate_ponto INTEGER NOT NULL DEFAULT 1');
  // #394: a marca "faz plantão"; todos nascem fazendo
  if (!db.prepare('PRAGMA table_info(papeis)').all().some((c) => c.name === 'faz_plantao')) db.exec('ALTER TABLE papeis ADD COLUMN faz_plantao INTEGER NOT NULL DEFAULT 1');
  // as migrações dos papéis que rodam uma vez só (#218), pelo nome
  db.exec('CREATE TABLE IF NOT EXISTS papeis_migracoes (nome TEXT PRIMARY KEY, em TEXT NOT NULL)');
  // o banco sem papel nenhum ainda: os iniciais já nascem com os ajustes
  const novo = !db.prepare('SELECT id FROM papeis LIMIT 1').get();
  const tem = (coluna) => db.prepare('PRAGMA table_info(usuarios)').all().some((c) => c.name === coluna);
  for (const coluna of ['papel', 'papel_por', 'papel_em', 'ok_por', 'ok_em', 'ignorada_em', 'dica', 'pracas']) if (!tem(coluna)) db.exec(`ALTER TABLE usuarios ADD COLUMN ${coluna} TEXT`);

  const COLUNAS = 'email, nome, visto_em, papel, papel_por, papel_em, ok_por, ok_em, ignorada_em, dica, pracas';
  const q = {
    papeis: db.prepare('SELECT id, nome, ordem, permissoes, semeado_em, herda, bate_ponto, faz_plantao FROM papeis ORDER BY ordem, nome'),
    papel: db.prepare('SELECT id, nome, ordem, permissoes, semeado_em, herda, bate_ponto, faz_plantao FROM papeis WHERE id = ?'),
    mudarPonto: db.prepare('UPDATE papeis SET bate_ponto = ? WHERE id = ?'),
    mudarPlantao: db.prepare('UPDATE papeis SET faz_plantao = ? WHERE id = ?'),
    criarPapel: db.prepare('INSERT INTO papeis (id, nome, ordem, permissoes, criado_por, criado_em, herda) VALUES (?, ?, ?, ?, ?, ?, ?)'),
    mudarBase: db.prepare('UPDATE papeis SET herda = ?, permissoes = ? WHERE id = ?'),
    renomear: db.prepare('UPDATE papeis SET nome = ? WHERE id = ?'),
    mudarPermissoes: db.prepare('UPDATE papeis SET permissoes = ? WHERE id = ?'),
    apagarPapel: db.prepare('DELETE FROM papeis WHERE id = ?'),
    maiorOrdem: db.prepare('SELECT MAX(ordem) AS m FROM papeis'),
    migrou: db.prepare('SELECT nome FROM papeis_migracoes WHERE nome = ?'),
    migrar: db.prepare('INSERT INTO papeis_migracoes (nome, em) VALUES (?, ?)'),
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

  /** Os papéis como as regras da herança leem: as permissões a mais e a base. */
  const crus = () => q.papeis.all().map((l) => ({ id: l.id, nome: l.nome, herda: l.herda ?? null, permissoes: permissoesLimpas(l.id, lerPermissoes(l)) }));

  emTransacao(() => {
    /* O Produtor dividido em dois (#215), uma vez só: no banco de antes (com o Produtor e sem o Produtor da edição), o
       Produtor vira o Produtor do design, com o Designer de base. Ninguém perde acesso: com alguém nele, as permissões
       dele ficam (só saem as que já vêm do Designer, que continuam valendo, herdadas); vazio, ele fica com as a mais
       dos iniciais. O nome só muda se ainda é o de antes (o administrador pode tê-lo renomeado). */
    const antigo = q.papel.get(PRODUTOR_DO_DESIGN);
    if (antigo && !q.papel.get(PRODUTOR_DA_EDICAO)) {
      const inicial = PAPEIS_INICIAIS.find((p) => p.id === PRODUTOR_DO_DESIGN);
      const base = q.papel.get(inicial.herda) && !recusaDaHeranca(PRODUTOR_DO_DESIGN, inicial.herda, crus()) ? inicial.herda : null;
      const comAlguem = q.doPapel.all(PRODUTOR_DO_DESIGN).length > 0;
      const daBase = new Set(base ? permissoesDoPapel(base, crus()) : []);
      const proprias = comAlguem ? permissoesLimpas(PRODUTOR_DO_DESIGN, lerPermissoes(antigo)).filter((p) => !daBase.has(p)) : inicial.permissoes;
      q.mudarBase.run(base, JSON.stringify(proprias), PRODUTOR_DO_DESIGN);
      if (antigo.nome === 'Produtor') q.renomear.run(inicial.nome, PRODUTOR_DO_DESIGN);
      console.log(`[papéis] o Produtor virou o Produtor do design (#215), ${comAlguem ? 'com as permissões que tinha' : 'vazio: com as iniciais'}; o Produtor da edição nasce sem ninguém`);
    }
    // os papéis iniciais, na primeira partida (os que já existem não mudam: o administrador pode tê-los mexido)
    PAPEIS_INICIAIS.forEach((p, i) => {
      // os de promo (#431) e o Coordenador de design (#438), no banco que já existe, só pela migração deles
      if (!novo && NASCEM_PELA_MIGRACAO.some((m) => m.ids.includes(p.id))) return;
      if (!q.papel.get(p.id)) q.criarPapel.run(p.id, p.nome, i, JSON.stringify(p.permissoes), null, agora(), p.herda ?? null);
    });
    /* O ajuste dos papéis (#218), uma vez só: remover e juntar ilhas saem do "apagar" e vão para a permissão "ilhas", e
       o Produtor da edição ganha as campanhas. Ninguém perde acesso: o papel que podia apagar (e por isso remover
       ilhas) sem ter as ilhas ganha as ilhas. No banco novo, os iniciais já vêm certos: só marca. */
    if (!q.migrou.get(MIGRACAO_DAS_ILHAS)) {
      if (!novo) {
        const todos = crus();
        for (const p of todos) {
          if (p.id === ADMIN || p.id === CONVIDADO) continue;
          const tem = new Set(permissoesDoPapel(p.id, todos));
          const mais = [...(tem.has('apagar') && !tem.has('ilhas') ? ['ilhas'] : []), ...(p.id === PRODUTOR_DA_EDICAO && !tem.has('campanhas') ? ['campanhas'] : [])];
          if (!mais.length) continue;
          q.mudarPermissoes.run(JSON.stringify(permissoesLimpas(p.id, [...p.permissoes, ...mais])), p.id);
          console.log(`[papéis] ${p.nome} ganhou ${mais.join(' e ')} (#218: remover ilhas é das ilhas; o Produtor da edição cria campanhas)`);
        }
      }
      q.migrar.run(MIGRACAO_DAS_ILHAS, agora());
    }
    /* O prazo da Produção (#222), uma vez só: a permissão nova "prazo" nasce nos dois Produtores e no administrador (que
       pode tudo). Ninguém perde acesso: antes, quem atribuía arte mudava o prazo no card aberto, e o papel que atribui arte
       ganha o prazo também (o administrador desliga na Configuração, se quiser). No banco novo, os iniciais já vêm
       certos: só marca. */
    if (!q.migrou.get(MIGRACAO_DO_PRAZO)) {
      if (!novo) {
        for (const { id } of crus()) {
          if (id === CONVIDADO) continue;
          // relido a cada papel: o que herda de um que acabou de ganhar já tem
          const todos = crus();
          const p = todos.find((x) => x.id === id);
          const tem = new Set(permissoesDoPapel(id, todos));
          if (!p || tem.has('prazo') || !(tem.has('producoes') || [ADMIN, PRODUTOR_DA_EDICAO, PRODUTOR_DO_DESIGN].includes(id))) continue;
          q.mudarPermissoes.run(JSON.stringify(permissoesLimpas(id, [...p.permissoes, 'prazo'])), id);
          console.log(`[papéis] ${p.nome} ganhou o prazo (#222: definir o prazo das Produções é uma permissão própria)`);
        }
      }
      q.migrar.run(MIGRACAO_DO_PRAZO, agora());
    }
    /* A escala da arte (#224), uma vez só: a permissão nova "escala da arte" nasce no Produtor do design e no
       administrador (que pode tudo). Ninguém perde acesso: antes, ninguém editava a escala da arte. No banco novo, os
       iniciais já vêm certos: só marca. */
    if (!q.migrou.get(MIGRACAO_DA_ESCALA_DA_ARTE)) {
      if (!novo) {
        for (const id of [ADMIN, PRODUTOR_DO_DESIGN]) {
          const todos = crus();
          const p = todos.find((x) => x.id === id);
          if (!p || permissoesDoPapel(id, todos).includes('escala-arte')) continue;
          q.mudarPermissoes.run(JSON.stringify(permissoesLimpas(id, [...p.permissoes, 'escala-arte'])), id);
          console.log(`[papéis] ${p.nome} ganhou a escala da arte (#224)`);
        }
      }
      q.migrar.run(MIGRACAO_DA_ESCALA_DA_ARTE, agora());
    }
    /* O pedido avulso (#211), uma vez só: a permissão nova "pedir arte" nasce no Designer, no Editor (e por isso nos dois
       Produtores, que herdam deles) e no administrador. Ninguém perde acesso: antes, ninguém pedia arte sem roteiro. No
       banco que já existia, ganha quem atribui arte ou edita chamadas (o Designer, o Editor e os papéis que o
       administrador criou com essas permissões) e o administrador; o Redator continua pela Fila. No banco novo, os
       iniciais já vêm certos: só marca. */
    if (!q.migrou.get(MIGRACAO_DO_PEDIDO)) {
      if (!novo) {
        // as bases antes de quem herda delas: o Produtor que herda do Editor já ganha pela base, sem repetir
        const ordem = crus().sort((a, b) => basesDe(a.id, crus()).length - basesDe(b.id, crus()).length);
        for (const { id } of ordem) {
          if (id === CONVIDADO) continue;
          // relido a cada papel: o que herda de um que acabou de ganhar já tem
          const todos = crus();
          const p = todos.find((x) => x.id === id);
          const tem = new Set(permissoesDoPapel(id, todos));
          if (!p || tem.has('pedir-arte') || !(id === ADMIN || tem.has('producoes') || tem.has('editar'))) continue;
          q.mudarPermissoes.run(JSON.stringify(permissoesLimpas(id, [...p.permissoes, 'pedir-arte'])), id);
          console.log(`[papéis] ${p.nome} ganhou o pedir arte (#211: o pedido avulso na Entrada das Produções)`);
        }
      }
      q.migrar.run(MIGRACAO_DO_PEDIDO, agora());
    }
    /* A Escala da edição (#373), uma vez só: as posições do dia, as ausências, o Repetir e os turnos da edição saem da
       pauta e viram a permissão "Escala da edição". Ninguém perde acesso: todo papel que monta a pauta (a dele ou pela
       base) ganha a nova também. No banco novo, os iniciais já vêm certos: só marca. */
    if (!q.migrou.get(MIGRACAO_DA_ESCALA_DA_EDICAO)) {
      if (!novo) {
        // as bases antes de quem herda delas: o papel que herda de um que ganhou já tem, sem repetir
        const ordem = crus().sort((a, b) => basesDe(a.id, crus()).length - basesDe(b.id, crus()).length);
        for (const { id } of ordem) {
          if (id === CONVIDADO) continue;
          const todos = crus();
          const p = todos.find((x) => x.id === id);
          const tem = new Set(permissoesDoPapel(id, todos));
          if (!p || !tem.has('pauta') || tem.has('escala-edicao')) continue;
          q.mudarPermissoes.run(JSON.stringify(permissoesLimpas(id, [...p.permissoes, 'escala-edicao'])), id);
          console.log(`[papéis] ${p.nome} ganhou a Escala da edição (#373: as posições, as ausências e o Repetir saíram da pauta)`);
        }
      }
      q.migrar.run(MIGRACAO_DA_ESCALA_DA_EDICAO, agora());
    }
    /* Aprovar roteiro (#425), uma vez só: a permissão nova nasce só no administrador (que pode tudo); a quem mais a
       direção escolher, o administrador dá na Configuração. Ninguém perde acesso: antes, ninguém aprovava roteiro. No
       banco novo, o administrador inicial já vem com ela: só marca. */
    if (!q.migrou.get(MIGRACAO_DO_APROVAR)) {
      if (!novo) {
        const p = crus().find((x) => x.id === ADMIN);
        if (p && !p.permissoes.includes('aprovar-roteiro')) {
          q.mudarPermissoes.run(JSON.stringify(permissoesLimpas(ADMIN, [...p.permissoes, 'aprovar-roteiro'])), ADMIN);
          console.log(`[papéis] ${p.nome} ganhou o aprovar roteiro (#425)`);
        }
      }
      q.migrar.run(MIGRACAO_DO_APROVAR, agora());
    }
    /* O Coordenador e o Diretor de promo (#431) e o Coordenador de design (#438), uma vez só cada migração: nascem no
       fim da lista, com a base e as a mais dos iniciais (o Redator e o aprovar roteiro; o Produtor do design, sem nada a
       mais). Os papéis já salvos não mudam; o que tem o mesmo nome (criado à mão) fica, e o de fábrica não nasce. No
       banco novo, já vieram com os iniciais: só marca. */
    for (const { migracao, ids, ticket, oque } of NASCEM_PELA_MIGRACAO) {
      if (q.migrou.get(migracao)) continue;
      if (!novo) {
        for (const id of ids) {
          const inicial = PAPEIS_INICIAIS.find((p) => p.id === id);
          const igual = q.papeis.all().find((l) => l.id === id || nomeComparavel(l.nome) === nomeComparavel(inicial.nome));
          if (igual) {
            console.log(`[papéis] ${inicial.nome} não nasceu (${ticket}): já existe o ${igual.nome}`);
            continue;
          }
          const base = q.papel.get(inicial.herda) && !recusaDaHeranca(id, inicial.herda, crus()) ? inicial.herda : null;
          q.criarPapel.run(id, inicial.nome, (q.maiorOrdem.get()?.m ?? 0) + 1, JSON.stringify(inicial.permissoes), null, agora(), base);
          console.log(`[papéis] ${inicial.nome} nasceu (${ticket}), ${oque}`);
        }
      }
      q.migrar.run(migracao, agora());
    }
    /* O ponto (#394), uma vez só: o Produtor do design e o Designer IV (o papel que o administrador criou com esse nome,
       se existe) deixam de bater ponto. Vale também no banco novo (o Produtor do design inicial). Depois, o
       administrador liga e desliga à vontade: a migração não volta. */
    if (!q.migrou.get(MIGRACAO_DO_PONTO)) {
      for (const l of q.papeis.all()) {
        if ((l.id !== PRODUTOR_DO_DESIGN && !ehDesignerIV(l.nome)) || l.bate_ponto === 0) continue;
        q.mudarPonto.run(0, l.id);
        console.log(`[papéis] ${l.nome} deixou de bater ponto (#394)`);
      }
      q.migrar.run(MIGRACAO_DO_PONTO, agora());
    }
    /* As marcas do Coordenador de design (#438), uma vez só, depois do ponto do Produtor do design (#394): igual a ele,
       não bate ponto, e o plantão segue o do Produtor do design. Vale no banco novo (ele nasce com as marcas de todo
       papel novo) e no banco em que ele já nasceu, só se ninguém mexeu nas marcas dele à mão (nenhuma mudança delas no
       histórico da Configuração). Sem o papel de fábrica (apagado, ou o do mesmo nome criado à mão), nada muda. */
    if (!q.migrou.get(MIGRACAO_DO_PONTO_DO_COORDENADOR)) {
      const coordenador = q.papel.get(COORDENADOR_DE_DESIGN);
      const produtor = q.papel.get(PRODUTOR_DO_DESIGN);
      if (coordenador && !marcasMexidasAMaoNo(db, coordenador.nome)) {
        const plantao = produtor ? produtor.faz_plantao : coordenador.faz_plantao;
        if (coordenador.bate_ponto !== 0) q.mudarPonto.run(0, COORDENADOR_DE_DESIGN);
        if (coordenador.faz_plantao !== plantao) q.mudarPlantao.run(plantao, COORDENADOR_DE_DESIGN);
        console.log(`[papéis] ${coordenador.nome} ficou com as marcas do Produtor do design (#438): sem ponto, ${plantao ? 'faz' : 'sem'} plantão`);
      } else if (coordenador) console.log(`[papéis] as marcas do ${coordenador.nome} ficaram como estão (#438): mexidas à mão`);
      q.migrar.run(MIGRACAO_DO_PONTO_DO_COORDENADOR, agora());
    }
  });

  const mestra = () => chaveMestra(env());
  /** Um papel como a tela e as regras leem: tudo o que ele pode (as a mais e as da base, #215), as a mais, a base e as
      que vêm dela, na ordem da lista. */
  const comoPapel = (linha, todos = crus()) => ({
    id: linha.id,
    nome: linha.nome,
    fixo: ehFixo(linha.id),
    permissoes: permissoesDoPapel(linha.id, todos),
    proprias: todos.find((p) => p.id === linha.id)?.permissoes ?? [],
    herda: linha.herda && todos.some((p) => p.id === linha.herda) ? linha.herda : null,
    herdadas: permissoesHerdadas(linha.id, todos),
    batePonto: linha.bate_ponto !== 0,
    fazPlantao: linha.faz_plantao !== 0,
  });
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
    const todos = crus();
    return q.papeis.all().map((l) => ({ ...comoPapel(l, todos), pessoas: contagem.get(l.id) ?? 0 }));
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
    // #326: o papel que mistura o Redator (o conflito de antes) vem marcado em quem o tem, para o administrador resolver
    const todos = crus();
    const misturas = new Map(todos.map((p) => [p.id, textoDaMistura(funcoesMisturadas(p.id, permissoesDoPapel(p.id, todos)))]));
    const lista = q.pessoas.all().map((p) => {
      const papel = papelDaLinha(p.email, p);
      const grupo = papel !== CONVIDADO ? 'comPapel' : p.ignorada_em ? 'ignorada' : p.ok_por ? 'comOk' : 'esperando';
      const mistura = misturas.get(papel) || undefined;
      return { email: p.email, nome: p.nome, papel, pracas: pracasDaLinha(p), por: p.papel_por ?? '', em: p.papel_em ?? '', entrouEm: p.visto_em ?? '', mestra: m.includes(p.email), ok: papel !== CONVIDADO || !!p.ok_por, okPor: p.ok_por ?? '', dica: p.dica ?? '', grupo, ...(mistura ? { mistura } : {}) };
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
      // #326: o papel que mistura o Redator (o conflito de antes) fica com quem já tem, mas não se dá a mais ninguém
      const mistura = funcoesMisturadas(papel, permissoesDoPapel(papel, crus()));
      if (mistura.length) throw erro(`O ${q.papel.get(papel).nome} junta ${textoDaMistura(mistura)}: o Redator não se mistura com o Editor nem com o Designer. Desligue uma na aba Papéis, ou escolha outro papel.`, 422);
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

    /** Um papel novo, com as permissões dadas (só as da lista, em todas as praças) e, se quiser, o papel de base (#215). */
    criar({ nome, permissoes = [], herda = null }, por) {
      const r = nomeDoPapel(nome, papeis());
      if ('erro' in r) throw erro(r.erro);
      const id = idDoPapel(r.nome, papeis().map((p) => p.id));
      const base = herda ? String(herda) : null;
      const recusa = recusaDaHeranca(id, base, [...crus(), { id, nome: r.nome, herda: base }]);
      if (recusa) throw erro(recusa, 422);
      const daBase = new Set(base ? permissoesDoPapel(base, crus()) : []);
      const lista = permissoesLimpas(id, Array.isArray(permissoes) ? permissoes : []).filter((p) => !daBase.has(p));
      const mistura = recusaDaMistura(crus(), [...crus(), { id, nome: r.nome, herda: base, permissoes: lista }]);
      if (mistura) throw erro(mistura, 422);
      q.criarPapel.run(id, r.nome, (q.maiorOrdem.get()?.m ?? 0) + 1, JSON.stringify(lista), minusculo(por), agora(), base);
      return umPapel(id);
    },
    /**
     * O papel de base (#215): o papel passa a ter tudo o que a base tem, e mais as a mais. As a mais que já vêm da base
     * saem da lista dele (continuam valendo, herdadas; e, se a base perder uma, ele perde junto). Sem base (null), ele
     * fica com tudo o que podia, como a mais: ninguém perde acesso ao tirar a base. Recusa (422) o ciclo e os papéis
     * fora da herança.
     * @returns { papel, antes } a base de antes (id ou null)
     */
    mudarBase(id, base) {
      const linha = q.papel.get(id);
      if (!linha) throw erro('Esse papel não existe mais.', 404);
      const nova = base ? String(base) : null;
      const recusa = recusaDaHeranca(id, nova, crus()) ?? recusaDaMistura(crus(), crus().map((p) => (p.id === id ? { ...p, herda: nova } : p)));
      if (recusa) throw erro(recusa, 422);
      const todos = crus();
      const agoraPode = permissoesDoPapel(id, todos);
      const daBase = new Set(nova ? permissoesDoPapel(nova, todos) : []);
      q.mudarBase.run(nova, JSON.stringify(agoraPode.filter((p) => !daBase.has(p))), id);
      return { papel: umPapel(id), antes: linha.herda ?? null };
    },
    /** #383: liga ou desliga a marca "bate ponto" do papel. Devolve o papel e a marca de antes. */
    mudarPonto(id, liga) {
      const linha = q.papel.get(id);
      if (!linha) throw erro('Esse papel não existe mais.', 404);
      q.mudarPonto.run(liga ? 1 : 0, id);
      return { papel: umPapel(id), antes: linha.bate_ponto !== 0 };
    },
    /** #394: liga ou desliga a marca "faz plantão" do papel. Devolve o papel e a marca de antes. */
    mudarPlantao(id, liga) {
      const linha = q.papel.get(id);
      if (!linha) throw erro('Esse papel não existe mais.', 404);
      q.mudarPlantao.run(liga ? 1 : 0, id);
      return { papel: umPapel(id), antes: linha.faz_plantao !== 0 };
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
      if (permissoesHerdadas(id, crus()).includes(permissao)) throw erro(`Essa vem do ${q.papel.get(linha.herda)?.nome ?? 'papel de base'}: muda lá, ou troque a base.`, 422);
      const lista = new Set(lerPermissoes(linha));
      if (liga) lista.add(permissao);
      else lista.delete(permissao);
      const limpas = permissoesLimpas(id, [...lista]);
      const mistura = recusaDaMistura(crus(), crus().map((p) => (p.id === id ? { ...p, permissoes: limpas } : p)));
      if (mistura) throw erro(mistura, 422);
      q.mudarPermissoes.run(JSON.stringify(limpas), id);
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
    /**
     * A ação em grupo (#219): o papel ou as praças de várias pessoas, numa transação (uma recusa no meio não muda
     * ninguém). Cada mudança é { email, papel } ou { email, pracas }.
     * @returns o que mudou de cada uma ({ email, antes, depois }), na ordem
     */
    emGrupo(mudancas, eu) {
      return emTransacao(() => mudancas.map((m) => (m.papel !== undefined ? this.atribuir(m.email, String(m.papel), eu) : this.mudarPracas(m.email, m.pracas ?? null))));
    },
    /** Apaga o papel (os fixos não saem); quem tinha volta a Convidado sem função. Devolve quantas pessoas. */
    apagar(id) {
      if (!q.papel.get(id)) throw erro('Esse papel não existe mais.', 404);
      if (ehFixo(id)) throw erro('Esse papel não se apaga.', 422);
      const herdeiros = herdeirosDe(id, crus()).filter((h) => q.papel.get(h)?.herda === id);
      if (herdeiros.length) throw erro(`O ${herdeiros.map((h) => q.papel.get(h)?.nome ?? h).join(' e o ')} herda dele: troque a base antes de apagar.`, 422);
      return emTransacao(() => {
        const n = q.doPapel.all(id).length;
        q.devolver.run(CONVIDADO, agora(), id);
        q.apagarPapel.run(id);
        return n;
      });
    },

    /**
     * A semeadura (#203), uma vez só, pelo e-mail: os administradores salvos ficam administradores, a coordenação vira
     * Produtor da edição (#215) e quem está numa só das tabelas de pessoas do Teable ganha o papel dela; em duas ou mais, só o OK, com a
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
