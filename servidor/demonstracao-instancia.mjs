/* A instância de demonstração (#428): quem sobe o app sem conectores, põe os dados de partida e recomeça.
   - O banco é um arquivo à parte (`demonstracao/demonstracao.db`, dentro da pasta dos dados): mesmo que alguém ligue
     DEMO=1 no volume de verdade, o `roteirista.db` não é aberto nem tocado.
   - Os dados de partida entram pelo próprio app (as mesmas rotas que as telas usam, cada pedido feito como uma das
     pessoas fictícias), para a demonstração ser o PROMeiro como ele roda sozinho, e nunca uma tabela montada à mão.
     Os pedidos são feitos por dentro (sem rede), com a sessão da demonstração.
   - Para a linha do tempo ficar crível (dias atrás, e não tudo "agora"), o relógio do processo anda durante a
     semeadura: nenhum pedido de fora é atendido nesse meio-tempo (a resposta é 503, "recomeçando").
   - Recomeçar fecha o app, apaga o banco da demonstração, abre outro e semeia de novo. As sessões ficam (quem pediu
     continua dentro). */
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { criarSessoes } from './acesso-local.mjs';
import { criarCache } from './cache.mjs';
import { MARCA_DA_DEMO, envDaDemonstracao, opcoesDaDemo } from './demonstracao.mjs';
import { semearADemonstracao } from './demonstracao-dados.mjs';

/**
 * Um pedido ao app por dentro, sem rede: o `req` é um fluxo com o corpo, e o `res` guarda o que o app respondeu.
 * @returns {Promise<{ status: number, corpo: any, cabecalhos: Record<string, string> }>}
 */
export function pedirAoApp(app, { metodo = 'GET', caminho, corpo = undefined, cookie = '' }) {
  return new Promise((ok, falha) => {
    const texto = corpo === undefined ? '' : JSON.stringify(corpo);
    const req = Object.assign(Readable.from(texto ? [Buffer.from(texto)] : []), {
      method: metodo,
      url: caminho,
      headers: { host: 'demonstracao.interna', ...(texto ? { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(texto)) } : {}), ...(cookie ? { cookie } : {}) },
      socket: { remoteAddress: '127.0.0.1' },
    });
    const cabecalhos = {};
    const partes = [];
    const ouvintes = [];
    const res = {
      statusCode: 200,
      headersSent: false,
      setHeader: (n, v) => void (cabecalhos[String(n).toLowerCase()] = String(v)),
      getHeader: (n) => cabecalhos[String(n).toLowerCase()],
      removeHeader: (n) => void delete cabecalhos[String(n).toLowerCase()],
      writeHead(status, extras = {}) {
        res.statusCode = status;
        res.headersSent = true;
        for (const [n, v] of Object.entries(extras)) cabecalhos[n.toLowerCase()] = String(v);
        return res;
      },
      write: (p) => (p !== undefined && partes.push(Buffer.from(p)), true),
      on: (evento, f) => (evento === 'finish' && ouvintes.push(f), res),
      once: (evento, f) => res.on(evento, f),
      end(p) {
        if (p !== undefined) partes.push(Buffer.from(p));
        res.headersSent = true;
        const bruto = Buffer.concat(partes).toString('utf8');
        let lido = bruto;
        try {
          lido = bruto ? JSON.parse(bruto) : null;
        } catch {
          /* não é JSON: fica o texto */
        }
        for (const f of ouvintes) f();
        ok({ status: res.statusCode, corpo: lido, cabecalhos });
      },
    };
    Promise.resolve(app(req, res)).catch(falha);
  });
}

/**
 * Faz o relógio do processo andar enquanto `f` roda: `irPara(instante)` põe o agora naquele instante (e ele segue
 * correndo dali). No fim, o relógio de verdade volta. Só a semeadura usa, com o app fechado para fora.
 */
export async function comORelogioAndando(f) {
  const DeVerdade = globalThis.Date;
  let desvio = 0;
  class Andando extends DeVerdade {
    constructor(...a) {
      if (a.length) super(...a);
      else super(DeVerdade.now() + desvio);
    }
    static now() {
      return DeVerdade.now() + desvio;
    }
  }
  globalThis.Date = Andando;
  try {
    return await f({ irPara: (instante) => void (desvio = new DeVerdade(instante).getTime() - DeVerdade.now()), agora: () => new DeVerdade(DeVerdade.now() + desvio) });
  } finally {
    globalThis.Date = DeVerdade;
  }
}

/** Semeia o app: cada pedido é feito como uma pessoa da demonstração, com uma sessão dela, por dentro. */
export async function semearOApp(app, sessoes, { hoje = new Date() } = {}) {
  // uma sessão por pedido: o relógio anda dias entre um e outro, e a sessão de antes já teria vencido
  const pedir = async (email, metodo, caminho, corpo) => {
    const id = sessoes.abrir(email, MARCA_DA_DEMO);
    try {
      return await pedirAoApp(app, { metodo, caminho, corpo, cookie: `promeiro_sessao=${id}` });
    } finally {
      sessoes.fechar(id);
    }
  };
  // o registro de cada ação da semeadura (centenas de linhas) fica de fora do log da partida
  const registrar = console.log;
  console.log = () => {};
  try {
    return await comORelogioAndando(({ irPara }) => semearADemonstracao({ hoje, irPara, pedir }));
  } finally {
    console.log = registrar;
  }
}

/**
 * A instância: `pedido` e `upgrade` para o servidor http, `recomecar` e `fechar`.
 * @param o.pasta a pasta dos dados da demonstração (o banco fica nela)
 * @param o.env as variáveis do Portainer (as de conector são ignoradas)
 * @param o.abrirBanco, o.criarApp os do servidor (servidor/app.mjs)
 * @param o.estaticos a pasta do site compilado
 */
export async function criarInstanciaDaDemo({ pasta, env, abrirBanco, criarApp, estaticos = null, memoria = false, modulos = {}, log = console.log }) {
  const portainer = envDaDemonstracao(env);
  const sessoes = criarSessoes();
  const arquivo = memoria ? ':memory:' : join(pasta, 'demonstracao.db');
  if (!memoria) mkdirSync(pasta, { recursive: true });
  let atual = null;
  let recomecando = null;
  const soquetes = new Set();

  const apagarOBanco = () => {
    if (memoria) return;
    for (const sufixo of ['', '-wal', '-shm', '-journal']) rmSync(arquivo + sufixo, { force: true });
    rmSync(join(pasta, 'previas'), { recursive: true, force: true });
  };
  async function levantar({ semear }) {
    const db = abrirBanco(arquivo);
    const app = criarApp({
      db,
      env: portainer,
      estaticos,
      // nada de Redis nem de modo de teste: o cache fica na memória desta instância
      cache: criarCache({}),
      teste: false,
      sessoes,
      demo: opcoesDaDemo(portainer, { recomecar, rodada: randomUUID() }),
      // nada sai para a rede: sem conectores, ninguém chama; se chamar, falha aqui
      buscarNoTeable: semRede,
      buscarNoGitHub: semRede,
      buscarNoTeams: semRede,
      ...modulos,
    });
    await app.papeisProntos;
    if (semear) {
      const feito = await semearOApp(app, sessoes);
      log(`[demonstração] dados de partida: ${Object.entries(feito).map(([o, n]) => `${n} ${o}`).join(', ')}`);
    }
    return { app, db };
  }
  async function derrubar() {
    const velho = atual;
    atual = null;
    if (!velho) return;
    for (const s of soquetes) s.destroy();
    soquetes.clear();
    await velho.app.fechar().catch(() => {});
    velho.db.close();
  }
  /** Volta aos dados de partida. Pedidos repetidos enquanto recomeça esperam o mesmo recomeço. */
  function recomecar() {
    recomecando ??= (async () => {
      try {
        await derrubar();
        apagarOBanco();
        atual = await levantar({ semear: true });
        log('[demonstração] recomeçou: de volta aos dados de partida');
      } finally {
        recomecando = null;
      }
    })();
    return recomecando;
  }

  // a primeira subida: o banco que já existe continua (a demonstração segue de onde parou); sem ele, os dados de partida
  const novo = memoria || !existsSync(arquivo);
  atual = await levantar({ semear: novo });
  if (!novo) log('[demonstração] o banco da demonstração já existia: segue de onde parou (o recomeçar da Configuração volta ao começo)');

  const ocupada = (res) => {
    res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'retry-after': '2' });
    res.end(JSON.stringify({ erro: 'A demonstração está recomeçando. Só um instante.', recomecando: true }));
  };
  return {
    sessoes,
    env: portainer,
    app: () => atual?.app ?? null,
    db: () => atual?.db ?? null,
    pedido: (req, res) => (atual ? atual.app(req, res) : ocupada(res)),
    upgrade(req, socket, head) {
      if (!atual) return void socket.destroy();
      soquetes.add(socket);
      socket.on('close', () => soquetes.delete(socket));
      return atual.app.upgrade(req, socket, head);
    },
    recomecar,
    /** Espera o recomeço em curso, se houver (os testes). */
    pronta: () => recomecando ?? Promise.resolve(),
    limpar: () => atual?.app.limpar(),
    async fechar() {
      await recomecando?.catch(() => {});
      await derrubar();
    },
  };
}

const semRede = async (url) => {
  throw new Error(`a demonstração não sai para a rede: ${url}`);
};
