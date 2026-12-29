/*
 * O que mudou no banco (#344): o canal único das telas ao vivo. Gatilhos do SQLite anotam, numa tabela pequena, cada
 * Produção, Roteiro, campanha e dia da pauta publicada que muda, venha a mudança de onde vier (o aviso do Trello, outra
 * pessoa no PROMeiro, o Padeiro, a releitura do Teable, a leitura do card). O servidor olha a marca de tempo em tempo
 * e avisa as telas abertas com um evento só, "mudou", com os ids; cada dado do navegador que depende deles se relê
 * (src/dados/eventos.ts, `ouvirMudancas`).
 *
 * Os gatilhos só anotam a mudança de verdade: a coluna que só guarda quando foi conferida (o checklist visto, o texto
 * visto, a hora da atualização) não conta, e o roteiro só conta quando a ficha, as artes, quem revisou ou o envio mudam
 * (o texto em si tem a edição simultânea dele). A versão (a última marca) só cresce, também entre reinícios.
 */

/** As colunas da Produção que não são o que a tela mostra (marcas de conferência e de quando): não contam. */
const FORA_DA_PRODUCAO = new Set(['atualizada_em', 'checklist_visto', 'texto_visto', 'teable_registro']);
/** As colunas do Roteiro que contam (o texto, o documento da edição e a hora, não). */
const DO_ROTEIRO = ['meta', 'n_artes', 'publico', 'revisado_email', 'revisado_nome', 'versoes_lidas', 'escrito', 'escrito_de', 'dono_email'];
/** Ids demais numa rodada: o aviso diz "todas" (as telas releem o que mostram). */
export const IDS_POR_AVISO = 200;

const colunas = (db, tabela) =>
  db
    .prepare(`PRAGMA table_info(${tabela})`)
    .all()
    .map((c) => c.name);
const existe = (db, tabela) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(tabela);
/** O "mudou de verdade" entre OLD e NEW, coluna a coluna. */
const diferente = (cols) => cols.map((c) => `OLD.${c} IS NOT NEW.${c}`).join(' OR ');

/**
 * Cria a tabela e (re)cria os gatilhos. Chamado depois de todas as tabelas existirem (as colunas novas das migrações
 * entram nos gatilhos a cada subida).
 */
export function criarMudancas(db) {
  db.exec('CREATE TABLE IF NOT EXISTS mudancas (seq INTEGER PRIMARY KEY AUTOINCREMENT, o TEXT NOT NULL, ref TEXT NOT NULL)');
  // quantas das marcas são da pauta publicada, que nenhuma leitura das Produções olha (versaoDasProducoes)
  db.exec('CREATE TABLE IF NOT EXISTS mudancas_da_pauta (id INTEGER PRIMARY KEY CHECK (id = 1), n INTEGER NOT NULL)');
  db.exec('INSERT INTO mudancas_da_pauta (id, n) VALUES (1, 0) ON CONFLICT (id) DO NOTHING');
  const gatilhos = [];
  const anotar = (nome, quando, tabela, o, ref, condicao = '') => {
    gatilhos.push(`DROP TRIGGER IF EXISTS mudou_${nome}`);
    gatilhos.push(
      `CREATE TRIGGER mudou_${nome} AFTER ${quando} ON ${tabela} ${condicao ? `WHEN ${condicao}` : ''} BEGIN INSERT INTO mudancas (o, ref) VALUES ('${o}', ${ref}); ${o === 'pauta' ? 'UPDATE mudancas_da_pauta SET n = n + 1; ' : ''}END`,
    );
  };
  if (existe(db, 'producoes')) {
    const cols = colunas(db, 'producoes').filter((c) => !FORA_DA_PRODUCAO.has(c));
    anotar('producao_nova', 'INSERT', 'producoes', 'producao', 'NEW.id');
    anotar('producao_mudada', 'UPDATE', 'producoes', 'producao', 'NEW.id', diferente(cols));
    anotar('producao_saiu', 'DELETE', 'producoes', 'producao', 'OLD.id');
  }
  if (existe(db, 'eventos')) anotar('producao_evento', 'INSERT', 'eventos', 'producao', 'NEW.producao_id');
  if (existe(db, 'roteiros')) {
    const cols = DO_ROTEIRO.filter((c) => colunas(db, 'roteiros').includes(c));
    anotar('roteiro_novo', 'INSERT', 'roteiros', 'roteiro', 'NEW.id');
    anotar('roteiro_mudado', 'UPDATE', 'roteiros', 'roteiro', 'NEW.id', diferente(cols));
    anotar('roteiro_saiu', 'DELETE', 'roteiros', 'roteiro', 'OLD.id');
  }
  // a aprovação do roteiro (#425): cada passo muda o estado que a página, a lista e o Hoje mostram
  if (existe(db, 'aprovacoes_do_roteiro')) {
    anotar('aprovacao_do_roteiro', 'INSERT', 'aprovacoes_do_roteiro', 'roteiro', 'NEW.roteiro_id');
    anotar('aprovacao_desfeita', 'DELETE', 'aprovacoes_do_roteiro', 'roteiro', 'OLD.roteiro_id');
  }
  // o Enviar no prazo do desfazer (#645)
  if (existe(db, 'envios_segurados')) {
    anotar('envio_segurado', 'INSERT', 'envios_segurados', 'roteiro', 'NEW.roteiro_id');
    anotar('envio_solto', 'DELETE', 'envios_segurados', 'roteiro', 'OLD.roteiro_id');
  }
  if (existe(db, 'envios')) {
    anotar('envio_novo', 'INSERT', 'envios', 'roteiro', 'NEW.roteiro_id');
    anotar('envio_mudado', 'UPDATE', 'envios', 'roteiro', 'NEW.roteiro_id');
    anotar('envio_saiu', 'DELETE', 'envios', 'roteiro', 'OLD.roteiro_id');
  }
  // o que o card aberto mostra da Produção e fica fora da linha dela
  if (existe(db, 'anexos')) {
    anotar('anexo_novo', 'INSERT', 'anexos', 'producao', 'NEW.chave', "NEW.tipo = 'card'");
    anotar('anexo_mudado', 'UPDATE', 'anexos', 'producao', 'NEW.chave', "NEW.tipo = 'card'");
  }
  for (const [tabela, col] of [
    ['campanhas_producoes', 'producao_id'],
    ['etiquetas_da_producao', 'producao'],
    ['notas_das_alteracoes', 'producao'],
  ]) {
    if (!existe(db, tabela)) continue;
    anotar(`${tabela}_novo`, 'INSERT', tabela, 'producao', `NEW.${col}`);
    anotar(`${tabela}_mudado`, 'UPDATE', tabela, 'producao', `NEW.${col}`);
    anotar(`${tabela}_saiu`, 'DELETE', tabela, 'producao', `OLD.${col}`);
  }
  // a pauta publicada (#589): publicar e desfazer mudam o que a Pauta, o Hoje e as Produções da edição mostram
  if (existe(db, 'escala_publicacoes')) {
    anotar('pauta_publicada', 'INSERT', 'escala_publicacoes', 'pauta', 'NEW.dia');
    anotar('pauta_desfeita', 'UPDATE', 'escala_publicacoes', 'pauta', 'NEW.dia', 'OLD.desfeita_em IS NOT NEW.desfeita_em');
  }
  if (existe(db, 'campanhas')) {
    anotar('campanha_nova', 'INSERT', 'campanhas', 'campanha', 'NEW.id');
    anotar('campanha_mudada', 'UPDATE', 'campanhas', 'campanha', 'NEW.id', 'OLD.nome IS NOT NEW.nome');
    anotar('campanha_saiu', 'DELETE', 'campanhas', 'campanha', 'OLD.id');
  }
  db.exec(gatilhos.join(';\n'));

  const q = {
    versao: db.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'mudancas'"),
    daPauta: db.prepare('SELECT n FROM mudancas_da_pauta WHERE id = 1'),
    desde: db.prepare('SELECT seq, o, ref FROM mudancas WHERE seq > ? ORDER BY seq'),
    podar: db.prepare('DELETE FROM mudancas WHERE seq <= ?'),
  };
  const versao = () => Number(q.versao.get()?.seq ?? 0);
  /** A versão sem as marcas da pauta: publicar um dia não faz reler as Produções inteiras. */
  const versaoDasProducoes = () => versao() - Number(q.daPauta.get().n);
  let vista = versao();
  // o que sobrou de antes da subida não vira aviso (ninguém estava ouvindo)
  q.podar.run(vista);

  /**
   * O que mudou desde a última olhada, ou null se nada. Ids agrupados por tipo (sem repetir); acima de IDS_POR_AVISO,
   * `todas: true` no tipo. As marcas lidas saem da tabela.
   * @returns { versao, producoes?, roteiros?, campanhas?, pautas? } | null
   */
  function novas() {
    const agora = versao();
    if (agora === vista) return null;
    const linhas = q.desde.all(vista);
    vista = agora;
    q.podar.run(agora);
    const por = {
      producao: new Set(),
      roteiro: new Set(),
      campanha: new Set(),
      pauta: new Set(),
    };
    for (const l of linhas) if (l.ref) por[l.o]?.add(String(l.ref));
    const aviso = { versao: agora };
    for (const [o, nome] of [
      ['producao', 'producoes'],
      ['roteiro', 'roteiros'],
      ['campanha', 'campanhas'],
      ['pauta', 'pautas'],
    ]) {
      const ids = [...por[o]];
      if (!ids.length) continue;
      aviso[nome] = ids.length > IDS_POR_AVISO ? 'todas' : ids;
    }
    return aviso.producoes || aviso.roteiros || aviso.campanhas || aviso.pautas ? aviso : null;
  }
  return { versao, versaoDasProducoes, novas };
}
