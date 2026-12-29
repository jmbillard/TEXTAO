import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirBanco, criarApp } from './app.mjs';
import { BACKUPS_DE_FABRICA, fazerBackup } from './manutencao-do-banco.mjs';
import { criarFilmes } from './filmes.mjs';
import { configDoTrello, faltasDoTrello } from './trello.mjs';
import { criarVocabulario } from './vocabulario.mjs';
import { criarPauta } from './pauta.mjs';
import { criarCache } from './cache.mjs';
import { tabelaNoPg } from './tabelas-do-teable.mjs';

const aqui = dirname(fileURLToPath(import.meta.url));
const dados = process.env.DADOS ?? join(aqui, '..', 'dados');
const porta = Number(process.env.PORT ?? 80);
mkdirSync(dados, { recursive: true });

const db = abrirBanco(join(dados, 'roteirista.db'));
// o backup diário (#205): 7 dias no volume e, com BACKUP_FORA (um caminho montado fora da máquina), a mesma cópia lá
const backup = { pasta: join(dados, 'backup'), fora: String(process.env.BACKUP_FORA ?? '').trim(), manter: Number(process.env.BACKUPS) || BACKUPS_DE_FABRICA };
if (!backup.fora) console.log('[backup] sem BACKUP_FORA: o backup fica só no volume do banco (um disco perdido leva os dois)');
// variáveis que não são mais usadas (#205): a cópia do original no OneDrive saiu
for (const antiga of ['SFTP_HOST', 'SFTP_USUARIO', 'SFTP_SENHA', 'SFTP_PASTA', 'SFTP_PORTA'])
  if (process.env[antiga]) console.log(`[config] ${antiga} não é mais usada: a cópia do original no OneDrive saiu (o original fica no banco). Pode apagar.`);
/* O acesso (#213, ADR 0010): o modo de desenvolvimento (o cabeçalho do Access sem o JWT e o perfil local) só com
   DESENVOLVIMENTO=1 e nunca na imagem de produção (NODE_ENV=production); ligado, o aviso é alto */
const producao = process.env.NODE_ENV === 'production';
const desenvolvimento = process.env.DESENVOLVIMENTO === '1' && !producao;
if (process.env.DESENVOLVIMENTO === '1' && producao) console.error('[acesso] DESENVOLVIMENTO=1 ignorada: a imagem é de produção (NODE_ENV=production). Apague a variável.');
if (desenvolvimento) {
  const linha = '!'.repeat(78);
  console.warn(`${linha}\n[acesso] MODO DE DESENVOLVIMENTO: o cabeçalho do Access vale sem o JWT e o PERFIL_LOCAL vale.\n[acesso] Qualquer um na rede entra como quiser. Nunca use isto num servidor de verdade.\n${linha}`);
}
if (process.env.PERFIL_LOCAL === '1' && !desenvolvimento) console.warn('[acesso] PERFIL_LOCAL=1 ignorada: o perfil local só vale nos testes e no desenvolvimento (#213). Pode apagar.');
if (!desenvolvimento && !(process.env.ACCESS_TEAM_DOMAIN && process.env.ACCESS_AUD))
  console.warn('[acesso] sem ACCESS_TEAM_DOMAIN e ACCESS_AUD, ninguém entra pelo Cloudflare Access: o cabeçalho de e-mail sozinho não vale (#213). Só o administrador entra, pela rede local, com a senha.');
let app = null;
const manutencao = () => {
  // a limpeza vem antes, para o backup sair enxuto
  try {
    const feito = app?.limpar();
    const saiu = feito && Object.entries(feito).filter(([, n]) => n > 0);
    if (saiu?.length) console.log('[banco] limpeza:', saiu.map(([o, n]) => `${o} ${n}`).join(', '));
  } catch (e) {
    console.error('[banco] a limpeza falhou:', e.message);
  }
  try {
    const feito = fazerBackup(db, backup.pasta, backup.manter, new Date(), backup.fora);
    if (feito) console.log('backup:', feito);
  } catch (e) {
    console.error('backup falhou:', e.message);
  }
};

const cache = criarCache(process.env);
// as prévias de filmes (aba Filmes): as imagens das páginas e dos pôsteres ficam junto dos dados. O app faz os módulos
// da configuração (o Portainer com o que foi salvo no PROMeiro por cima) e os refaz quando ela muda
const pasta = process.env.FILMES_PASTA ?? join(dados, 'previas');
app = criarApp({ db, cache, backup, teste: desenvolvimento, filmes: (env, deps) => criarFilmes(env, { ...deps, pasta }), estaticos: process.env.ESTATICOS ?? join(aqui, '..', 'dist') });
manutencao();
setInterval(manutencao, 60 * 60 * 1000).unref();
const servidor = createServer(app);
servidor.on('upgrade', app.upgrade);
servidor.listen(porta, () =>
  console.log(`PROMeiro em http://localhost:${porta} · dados em ${dados}`),
);
// os avisos da partida falam da configuração de agora, com as tabelas do Teable já descobertas (#76): o servidor já
// atende enquanto isso; com o Teable fora, vale a última descoberta guardada
{
  const d = await app.tabelasProntas;
  if (d)
    console.log(
      `[tabelas] ${d.tabelas.filter((t) => t.id).length} tabelas achadas pelo nome na base${d.foraDoAr ? ' (da última leitura: o Teable não respondeu)' : ''}${d.avisos.length ? `; ${d.avisos.map((a) => a.texto).join('; ')}` : ''}`,
    );
}
const { env, filmes } = app.modulos();
console.log(
  filmes.ligado
    ? `[filmes] aba Filmes ligada${filmes.conferindo ? '' : ' (sem a conferência com o banco: falta a tabela filmes na base do Teable)'}${filmes.envio.ligado ? '' : `; envio desligado: falta ${filmes.envio.faltando.join(', ')}`}`
    : `[filmes] aba Filmes desligada: falta ${filmes.faltando.join(', ')}`,
);
// diz no log, logo na partida, se a ligação com o Teable está de pé
{
  const faltam = ['TEABLE_URL', 'TEABLE_TOKEN', 'TEABLE_ATRACOES'].filter((n) => !env[n]);
  if (faltam.length) console.log(`[vocabulário] Teable desligado: falta ${faltam.join(', ')}. Vale a lista embutida.`);
  else
    criarVocabulario(env, fetch, cache)
      .ler()
      .then((v) => console.log(`[vocabulário] Teable em ${env.TEABLE_URL}: ${v.programas.length} atrações, ${v.redatores.length} redatores, ${v.editores.length} editores, ${v.pauta.length} claquetes na pauta`));
}
// variáveis que não são mais usadas: o log diz o que fazer com elas
for (const [antiga, aviso] of [
  ['TEABLE_TOKEN_ESCRITA', 'agora o TEABLE_TOKEN lê e grava; ponha o token com escrita nele e apague esta'],
  ['TEABLE_PAUTA_VISAO', 'a pauta é lida do mais novo para o mais antigo, até 45 dias; pode apagar'],
])
  if (process.env[antiga]) console.log(`[config] ${antiga} não é mais usada: ${aviso}.`);
if (!process.env.REDIS_URL) console.log('[cache] sem REDIS_URL: cache e avisos da fila em memória (serve para uma instância só)');
{
  const c = configDoTrello(env);
  const faltam = faltasDoTrello(c);
  if (faltam === null) console.log('[trello] envio desligado (sem TRELLO_KEY e TRELLO_TOKEN)');
  else if (faltam.length) console.log(`[trello] envio desligado: falta ${faltam.join(', ')}`);
  else {
    const sem = [
      ...c.pracas.filter((p) => !p.entrada && !p.semOpcao).map((p) => `TRELLO_LISTA_${p.sigla} (${p.sigla} vai ${c.listas.padrao ? 'para a TRELLO_LISTA' : 'falhar: sem lista'})`),
      !c.pg.producao && 'a tabela ARTE_producao na base do Teable (sem conferir duplicados)',
      !c.teable.producao && 'TEABLE_ARTE_PRODUCAO (sem registrar a entrada)',
      c.pgInvalidos.length && `nomes inválidos no Postgres (${c.pgInvalidos.join(', ')}): use só letras, números e _`,
    ].filter(Boolean);
    console.log(`[trello] envio ligado${sem.length ? `; sem ${sem.join(', ')}` : ''}`);
    // a API key do Trello tem 32 caracteres; o token, 64 ou mais (começa com ATTA). Fora disso, quase sempre foi colado o campo errado
    if (!/^[0-9a-f]{32}$/i.test(c.chave)) console.log(`[trello] TRELLO_KEY tem ${c.chave.length} caracteres: a API key do Trello tem 32 (letras e números). Confira se não foi o "Secret" ou o token no lugar dela.`);
    if (c.token.length < 64) console.log(`[trello] TRELLO_TOKEN tem ${c.token.length} caracteres: o token do Trello tem 64 ou mais. Confira se foi o token, e não a key ou o Secret.`);
  }
}
// como sai o PDF do card, e se o acervo de artes está ligado
{
  const e = env;
  console.log(
    e.STIRLING_URL
      ? `[pdf] Word e RTF convertidos pelo Stirling em ${e.STIRLING_URL}${e.STIRLING_CHAVE ? ' (com chave)' : ' (sem STIRLING_CHAVE: se o Stirling pedir chave, a conversão falha e vai o PDF do texto do original)'}`
      : '[pdf] sem STIRLING_URL: o PDF do card sai do texto do original, com o sublinhado do redator',
  );
  const acervoNoPg = tabelaNoPg(e, 'ARTES_acervo');
  if (acervoNoPg || e.TEABLE_ACERVO)
    console.log(`[acervo] ${acervoNoPg && e.TEABLE_ACERVO ? 'ligado' : `falta ${acervoNoPg ? 'TEABLE_ACERVO (para gravar)' : 'a tabela ARTES_acervo no Postgres (para ler)'}`}`);
}
void criarPauta(env, criarVocabulario(env))
  .testar()
  .then((m) => m && console.log(`[pauta] ${m}`));

for (const sinal of ['SIGINT', 'SIGTERM'])
  process.on(sinal, () => {
    void app.fechar().finally(() => {
      db.close();
      process.exit(0);
    });
    // o `fechar` espera o envio em curso por até 5 s
    setTimeout(() => process.exit(0), 8000).unref();
  });
