/* O banco enxuto (#205): medir, limpar o que ninguém lê mais e o backup de 7 dias com a cópia fora da máquina.

   - Medir (S0): o tamanho de cada tabela (com os índices dela), pelo dbstat do SQLite, e o de cada chave da
     teable_copia. É o que a Configuração → Banco e backup mostra no "ver tudo".
   - O ydoc parado (S1): o estado da edição simultânea repete o texto do `doc` em formato CRDT. No roteiro de fora já
     enviado e parado há mais de 30 dias, ele é esvaziado; a próxima abertura preenche a sala de novo a partir do `doc`
     e da `meta` (o mesmo caminho do "substituiu a versão anterior"). O Roteiro escrito no PROMeiro fica de fora: nele o
     ydoc é a fonte, e os comentários se ancoram nele.
   - Os históricos sem leitura (S3): o aviso de comentário visto há mais de 30 dias (ninguém lê o visto), o aviso do
     Padeiro aberto há mais de 45 (o Padeiro só reenvia os dos últimos 30) e o envio do cartão do Teams com mais de 30
     dias, menos o último mandado de cada dia (é o que a "pauta alterada" compara) e o último de todos (a Configuração
     mostra). Os passos dos Resolvidos das Pendências (#596) com mais de 7 dias: o desfazer vale só até o fim do dia do
     passo. Os roteiros, as versões e os originais ficam para sempre: nada aqui toca neles.
   - O backup (D7): uma cópia inteira por dia (VACUUM INTO), 7 dias, e a mesma cópia num destino fora da máquina
     (BACKUP_FORA, um caminho montado no volume), com a mesma retenção. Sem o destino, o backup fica só local, e a
     Configuração avisa. */

import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import * as Y from 'yjs';
import { soOTexto } from '../src/modelo/versoesDoTexto.ts';
import { docDaSala, salaComTexto } from './doc-da-sala.mjs';

const DIA = 86_400_000;
export const PRAZOS = { ydocParado: 30, avisoVisto: 30, avisoDoPadeiro: 45, cartaoDoTeams: 30, passoDasPendencias: 7 };
export const BACKUPS_DE_FABRICA = 7;
/** As chaves da teable_copia que o PROMeiro não grava mais (a pauta por chave saía das linhas da pauta, #205). */
const COPIAS_QUE_SAIRAM = ['pauta-pg'];

const antesDe = (agora, dias) => new Date(agora.getTime() - dias * DIA).toISOString();
const temTabela = (db, nome) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(nome);
const mudou = (r) => Number(r.changes ?? 0);

/**
 * Os históricos que ninguém lê mais (S3) e as cópias que não são mais gravadas. Só apaga o que o prazo passou.
 * @returns quantas linhas saíram de cada um
 */
export function limparHistoricos(db, agora = new Date()) {
  const feito = { avisosDeComentario: 0, avisosDoPadeiro: 0, cartoesDoTeams: 0, copias: 0, passosDasPendencias: 0 };
  if (temTabela(db, 'avisos_de_comentario'))
    feito.avisosDeComentario = mudou(db.prepare('DELETE FROM avisos_de_comentario WHERE visto_em IS NOT NULL AND visto_em < ?').run(antesDe(agora, PRAZOS.avisoVisto)));
  if (temTabela(db, 'avisos_do_padeiro'))
    feito.avisosDoPadeiro = mudou(db.prepare('DELETE FROM avisos_do_padeiro WHERE aberto_em < ?').run(antesDe(agora, PRAZOS.avisoDoPadeiro)));
  if (temTabela(db, 'teams_envios'))
    feito.cartoesDoTeams = mudou(
      db
        .prepare(
          `DELETE FROM teams_envios WHERE em < ?
            AND id NOT IN (SELECT id FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY dia ORDER BY em DESC) AS n FROM teams_envios WHERE estado = 'enviado') WHERE n = 1)
            AND id NOT IN (SELECT id FROM teams_envios ORDER BY em DESC LIMIT 1)`,
        )
        .run(antesDe(agora, PRAZOS.cartaoDoTeams)),
    );
  if (temTabela(db, 'pendencias_passos_itens')) {
    const antes = antesDe(agora, PRAZOS.passoDasPendencias);
    db.prepare('DELETE FROM pendencias_passos_itens WHERE passo_id IN (SELECT id FROM pendencias_passos WHERE em < ?)').run(antes);
    feito.passosDasPendencias = mudou(db.prepare('DELETE FROM pendencias_passos WHERE em < ?').run(antes));
  }
  if (temTabela(db, 'teable_copia'))
    for (const chave of COPIAS_QUE_SAIRAM) feito.copias += mudou(db.prepare('DELETE FROM teable_copia WHERE chave = ?').run(chave));
  return feito;
}

/** O ydoc tem um texto que o roteiro não tem: o que alguém escreveu sem rede e entregou, e ninguém abriu desde então. */
function temTextoSoNoYdoc({ ydoc, doc }) {
  const y = new Y.Doc();
  Y.applyUpdate(y, ydoc);
  const outro = salaComTexto(y) && soOTexto(docDaSala(y)) !== soOTexto(JSON.parse(doc));
  y.destroy();
  return outro;
}

/**
 * Esvazia o ydoc dos roteiros de fora já enviados e parados há mais de 30 dias (S1). `ocupado(id)` diz se o roteiro
 * tem sala aberta (ou alguém preenchendo a sala agora): esse fica como está, e o que tem texto só no ydoc também.
 * @returns os ids esvaziados
 */
export function esvaziarYdocsParados(db, { agora = new Date(), ocupado = () => false } = {}) {
  const ids = db
    .prepare(
      `SELECT r.id, r.ydoc, r.doc FROM roteiros r
        WHERE r.ydoc IS NOT NULL AND r.escrito IS NULL AND r.atualizado_em < ?
          AND EXISTS (SELECT 1 FROM envios e WHERE e.roteiro_id = r.id AND e.estado = 'enviado')`,
    )
    .all(antesDe(agora, PRAZOS.ydocParado))
    .filter((l) => !ocupado(String(l.id)) && !temTextoSoNoYdoc(l))
    .map((l) => String(l.id));
  const limpar = db.prepare('UPDATE roteiros SET ydoc = NULL WHERE id = ?');
  for (const id of ids) limpar.run(id);
  return ids;
}

/**
 * O tamanho do banco (S0): o arquivo (as páginas em uso e as livres), cada tabela com os índices dela (pelo dbstat),
 * da maior para a menor, e cada chave da teable_copia.
 */
export function tamanhosDoBanco(db) {
  const pragma = (p) => Number(Object.values(db.prepare(`PRAGMA ${p}`).get() ?? {})[0] ?? 0);
  const pagina = pragma('page_size');
  const arquivo = String(db.prepare('PRAGMA database_list').all().find((d) => d.name === 'main')?.file ?? '');
  const wal = arquivo && existsSync(`${arquivo}-wal`) ? statSync(`${arquivo}-wal`).size : 0;
  // o índice conta na tabela dele
  const daTabela = new Map(db.prepare("SELECT name, tbl_name FROM sqlite_master WHERE type IN ('table', 'index')").all().map((l) => [String(l.name), String(l.tbl_name)]));
  const porTabela = new Map();
  for (const l of db.prepare("SELECT name, SUM(pgsize) AS bytes FROM dbstat WHERE aggregate = FALSE GROUP BY name").all()) {
    const nome = daTabela.get(String(l.name)) ?? String(l.name);
    porTabela.set(nome, (porTabela.get(nome) ?? 0) + Number(l.bytes ?? 0));
  }
  const tabelas = [...porTabela]
    .filter(([nome]) => temTabela(db, nome) && !nome.startsWith('sqlite_'))
    .map(([nome, bytes]) => ({ nome, bytes, linhas: Number(db.prepare(`SELECT COUNT(*) AS n FROM "${nome.replace(/"/g, '""')}"`).get().n) }))
    .sort((a, b) => b.bytes - a.bytes || a.nome.localeCompare(b.nome));
  const copia = temTabela(db, 'teable_copia')
    ? db
        .prepare('SELECT chave, LENGTH(CAST(dados AS BLOB)) AS bytes, em FROM teable_copia ORDER BY bytes DESC, chave')
        .all()
        .map((l) => ({ chave: String(l.chave), bytes: Number(l.bytes ?? 0), em: String(l.em ?? '') }))
    : [];
  return { bytes: pragma('page_count') * pagina, livres: pragma('freelist_count') * pagina, wal, tabelas, copia };
}

/* ---------- o backup ---------- */

const DO_BACKUP = /^roteirista-\d{4}-\d{2}-\d{2}\.db$/;
const backupsEm = (pasta) => (existsSync(pasta) ? readdirSync(pasta).filter((f) => DO_BACKUP.test(f)).sort() : []);
/** Deixa só os `manter` mais novos. */
function podar(pasta, manter) {
  const todos = backupsEm(pasta);
  for (const f of todos.slice(0, Math.max(0, todos.length - manter))) unlinkSync(join(pasta, f));
}

/**
 * O backup do dia: uma cópia inteira e compacta do banco (VACUUM INTO) em `pasta`, uma vez por dia, ficando os
 * `manter` mais novos. Com `fora` (o destino montado fora da máquina), a cópia do dia vai para lá também (copiada com
 * outro nome e renomeada, para nunca ficar pela metade), com a mesma retenção. O destino tem que existir: um caminho
 * que não está montado não é criado (seria uma pasta dentro do próprio container). A falha no destino não desfaz o
 * backup local: vai para o log e a Configuração avisa.
 * @returns o caminho do backup novo, ou null se o de hoje já existia
 */
export function fazerBackup(db, pasta, manter = BACKUPS_DE_FABRICA, hoje = new Date(), fora = '') {
  mkdirSync(pasta, { recursive: true });
  const nome = `roteirista-${hoje.toISOString().slice(0, 10)}.db`;
  const destino = join(pasta, nome);
  const novo = !existsSync(destino);
  if (novo) {
    db.exec(`VACUUM INTO '${destino.replace(/'/g, "''")}'`);
    podar(pasta, manter);
  }
  if (fora)
    try {
      copiarParaFora(destino, fora, nome, manter);
    } catch (e) {
      console.error(`[backup] a cópia fora da máquina (${fora}) falhou: ${e instanceof Error ? e.message : e}`);
    }
  return novo ? destino : null;
}
function copiarParaFora(origem, fora, nome, manter) {
  if (!existsSync(fora)) throw new Error('o destino não existe: o volume não está montado');
  const la = join(fora, nome);
  if (!existsSync(la)) {
    const pela = join(fora, `.${nome}.copiando`);
    copyFileSync(origem, pela);
    renameSync(pela, la);
  }
  podar(fora, manter);
}

/**
 * O que a Configuração mostra do backup: quantos dias guarda, os backups locais e os de fora (com o último e se está
 * em dia, isto é, se o último local já está lá). Sem `fora`, `fora` é null: o backup fica só local.
 */
export function estadoDoBackup({ pasta, fora = '', manter = BACKUPS_DE_FABRICA }) {
  const ler = (p) => {
    const nomes = backupsEm(p);
    return { quantos: nomes.length, bytes: nomes.reduce((s, f) => s + statSync(join(p, f)).size, 0), ultimo: nomes.at(-1)?.slice(11, 21) ?? null };
  };
  const local = ler(pasta);
  if (!fora) return { manter, local, fora: null };
  if (!existsSync(fora)) return { manter, local, fora: { quantos: 0, bytes: 0, ultimo: null, emDia: false, erro: 'o destino não existe: o volume não está montado' } };
  const la = ler(fora);
  return { manter, local, fora: { ...la, emDia: !!la.ultimo && la.ultimo === local.ultimo } };
}
