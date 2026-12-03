/* A partida da instância de demonstração (#428): só com DEMO=1 (servidor/index.mjs). Não abre o banco de verdade
   (`roteirista.db`), não liga nenhum conector e não faz o backup diário: os dados são fictícios e o "recomeçar" da
   Configuração volta ao começo. */
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirBanco, criarApp } from './app.mjs';
import { criarFilmes } from './filmes.mjs';
import { ignoradasNaDemonstracao, senhaDaDemoVale } from './demonstracao.mjs';
import { criarInstanciaDaDemo } from './demonstracao-instancia.mjs';

const aqui = dirname(fileURLToPath(import.meta.url));
// a pasta da demonstração fica dentro da pasta dos dados, à parte: o banco de verdade, se estiver no mesmo volume, não é tocado
const pasta = join(process.env.DADOS ?? join(aqui, '..', 'dados'), 'demonstracao');
const porta = Number(process.env.PORT ?? 80);

const linha = '='.repeat(78);
console.log(`${linha}\n[demonstração] DEMO=1: esta é a instância de DEMONSTRAÇÃO do PROMeiro.\n[demonstração] Dados fictícios, sem Trello, sem Teable e sem n8n. O banco fica em ${join(pasta, 'demonstracao.db')}.\n${linha}`);
const ignoradas = ignoradasNaDemonstracao(process.env);
if (ignoradas.length) console.warn(`[demonstração] variáveis ignoradas (a demonstração não liga conectores): ${ignoradas.join(', ')}. Pode apagar deste stack.`);
const comAccess = !!(process.env.ACCESS_TEAM_DOMAIN && process.env.ACCESS_AUD);
if (!senhaDaDemoVale(process.env))
  console.warn(
    comAccess
      ? '[demonstração] sem DEMO_SENHA (10 caracteres ou mais): só entra quem passar pelo Cloudflare Access.'
      : '[demonstração] sem DEMO_SENHA (10 caracteres ou mais) e sem o Cloudflare Access: NINGUÉM entra. Defina DEMO_SENHA no stack.',
  );

const instancia = await criarInstanciaDaDemo({
  pasta,
  env: process.env,
  abrirBanco,
  criarApp,
  estaticos: process.env.ESTATICOS ?? join(aqui, '..', 'dist'),
  modulos: { filmes: (env, deps) => criarFilmes(env, { ...deps, pasta: join(pasta, 'previas') }) },
});
// a limpeza do banco enxuto, como no servidor de sempre; sem backup
setInterval(() => {
  try {
    instancia.limpar();
  } catch (e) {
    console.error('[banco] a limpeza falhou:', e.message);
  }
}, 60 * 60 * 1000).unref();

const servidor = createServer(instancia.pedido);
servidor.on('upgrade', instancia.upgrade);
servidor.listen(porta, () => console.log(`PROMeiro (demonstração) em http://localhost:${porta} · dados em ${pasta}`));

for (const sinal of ['SIGINT', 'SIGTERM'])
  process.on(sinal, () => {
    void instancia.fechar().finally(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  });
