/* O acesso pela rede local (#213, ADR 0010): quem chega direto (pelo IP ou pelo nome da máquina, sem o Cloudflare
   Access) entra com e-mail e senha, e só o papel Administrador passa. Aqui ficam as três peças sem rede nem banco:
   a senha (scrypt nativo, com sal por senha, comparada em tempo constante), as sessões (na memória: um id aleatório
   de 32 bytes num cookie HttpOnly, com prazo renovado a cada uso) e o limite de tentativas (por IP e por e-mail, com
   espera crescente). */
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

/* ---------- a senha ---------- */

// o custo do scrypt: N=2^15, r=8, p=1 (~32 MB e ~0,1 s por conta; o limite de tentativas segura o resto)
const N = 2 ** 15;
const R = 8;
const P = 1;
const TAMANHO = 64;
const MEMORIA = 128 * N * R * 2;
/** A senha mais curta aceita. */
export const SENHA_MINIMA = 10;

const derivar = (senha, sal, n = N, r = R, p = P) =>
  new Promise((ok, falha) => scrypt(String(senha).normalize('NFC'), sal, TAMANHO, { N: n, r, p, maxmem: Math.max(MEMORIA, 128 * n * r * 2) }, (e, k) => (e ? falha(e) : ok(k))));

/** O hash guardado: "scrypt$N$r$p$sal$hash" (sal e hash em base64url). Nunca o texto. */
export async function hashDaSenha(senha) {
  const sal = randomBytes(16);
  const k = await derivar(senha, sal);
  return `scrypt$${N}$${R}$${P}$${sal.toString('base64url')}$${k.toString('base64url')}`;
}

// um hash de mentira, para quem não tem senha levar o mesmo tempo que quem tem (a resposta não diz se o e-mail existe)
let falso = null;
/**
 * A senha confere com o hash guardado? Sem hash (o e-mail não existe ou não tem senha), faz a mesma conta e diz não.
 * @returns {Promise<boolean>}
 */
export async function confereSenha(senha, guardado) {
  const partes = typeof guardado === 'string' ? guardado.split('$') : [];
  if (partes.length !== 6 || partes[0] !== 'scrypt') {
    falso ??= await hashDaSenha(randomBytes(12).toString('hex'));
    await confereSenha(senha, falso);
    return false;
  }
  const [, n, r, p, sal, hash] = partes;
  const esperado = Buffer.from(hash, 'base64url');
  const k = await derivar(senha ?? '', Buffer.from(sal, 'base64url'), Number(n), Number(r), Number(p));
  return k.length === esperado.length && timingSafeEqual(k, esperado);
}

/* ---------- as sessões ---------- */

/** O nome do cookie da sessão local. */
export const COOKIE = 'promeiro_sessao';
/** Quanto a sessão dura sem uso: 12 horas, renovadas a cada pedido. */
export const PRAZO_DA_SESSAO = 12 * 60 * 60 * 1000;

/**
 * As sessões na memória: reiniciar o servidor desloga (o admin entra de novo), e nada de sessão vai para o banco nem
 * para o backup.
 */
export function criarSessoes({ prazo = PRAZO_DA_SESSAO, agora = () => Date.now() } = {}) {
  const sessoes = new Map();
  const limpar = () => {
    const t = agora();
    for (const [id, s] of sessoes) if (s.ate <= t) sessoes.delete(id);
  };
  return {
    prazo,
    /** Abre uma sessão para o e-mail e devolve o id (32 bytes aleatórios, em base64url). `marca` é o hash da senha com
        que entrou: a senha trocada ou apagada derruba a sessão (quem lê confere). */
    abrir(email, marca = '') {
      limpar();
      const id = randomBytes(32).toString('base64url');
      sessoes.set(id, { email, marca, ate: agora() + prazo });
      return id;
    },
    /** A sessão viva ({ email, marca }), renovando o prazo; ou null. */
    ler(id) {
      const s = typeof id === 'string' ? sessoes.get(id) : null;
      if (!s) return null;
      if (s.ate <= agora()) {
        sessoes.delete(id);
        return null;
      }
      s.ate = agora() + prazo;
      return { email: s.email, marca: s.marca };
    },
    fechar(id) {
      sessoes.delete(id);
    },
    /** Fecha as sessões do e-mail (a senha mudou ou saiu), menos a `menos`. */
    fecharDe(email, menos = null) {
      for (const [id, s] of sessoes) if (s.email === email && id !== menos) sessoes.delete(id);
    },
    quantas: () => (limpar(), sessoes.size),
  };
}

/** O id da sessão no cookie do pedido, ou null. */
export function sessaoDoPedido(req) {
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]{20,100})(?:;|$)`).exec(String(req.headers.cookie ?? ''));
  return m ? m[1] : null;
}

/** O pedido veio por https (direto ou pelo proxy)? Com ele, o cookie leva o Secure. */
const porHttps = (req) => !!req.socket?.encrypted || String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim() === 'https';

/** O Set-Cookie da sessão (id e prazo em segundos) ou, sem id, o que apaga o cookie. */
export function cookieDaSessao(req, id, prazoMs = PRAZO_DA_SESSAO) {
  const partes = [`${COOKIE}=${id ?? ''}`, 'HttpOnly', 'SameSite=Strict', 'Path=/', `Max-Age=${id ? Math.floor(prazoMs / 1000) : 0}`];
  if (porHttps(req)) partes.push('Secure');
  return partes.join('; ');
}

/* ---------- o limite de tentativas ---------- */

/** Quantas erradas passam sem espera, e a espera mais longa (15 minutos). */
export const LIVRES = 3;
export const ESPERA_MAXIMA = 15 * 60 * 1000;
const GUARDA = 60 * 60 * 1000;
const CHAVES_NO_MAXIMO = 10_000;

/**
 * O limite por chave (o IP e o e-mail): depois de LIVRES erradas, cada nova dobra a espera (1 s, 2 s, 4 s…, até 15
 * minutos). Acertar zera. Fica na memória; uma chave sem erro há uma hora é esquecida.
 */
export function criarLimite({ agora = () => Date.now() } = {}) {
  const chaves = new Map();
  const esquecer = () => {
    const t = agora();
    for (const [k, c] of chaves) if (t - c.em > GUARDA) chaves.delete(k);
    // muitas chaves (um ataque de muitos e-mails): as mais antigas saem primeiro
    while (chaves.size > CHAVES_NO_MAXIMO) chaves.delete(chaves.keys().next().value);
  };
  const espera = (erros) => (erros < LIVRES ? 0 : Math.min(ESPERA_MAXIMA, 1000 * 2 ** (erros - LIVRES)));
  return {
    /** Quanto falta (ms) para poder tentar de novo, a maior espera entre as chaves; 0 = pode. */
    falta(lista) {
      const t = agora();
      return Math.max(0, ...lista.map((k) => chaves.get(k)).filter(Boolean).map((c) => c.em + espera(c.erros) - t));
    },
    errou(lista) {
      esquecer();
      const t = agora();
      for (const k of lista) {
        const c = chaves.get(k) ?? { erros: 0, em: t };
        chaves.delete(k);
        chaves.set(k, { erros: c.erros + 1, em: t });
      }
    },
    acertou(lista) {
      for (const k of lista) chaves.delete(k);
    },
  };
}
