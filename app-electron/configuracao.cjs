// O endereço do PROMeiro e o das atualizações.
// - O endereço do PROMeiro não vem no app (nem no repositório, nem no executável): o redator informa no primeiro
//   acesso e pode trocar depois (menu "Trocar o endereço do PROMeiro…"). Fica no configuracao.json da pasta de dados do
//   app (userData), só naquele computador.
// - O das atualizações vem no executável (gerado/configuracao.json, de scripts/configurar.mjs): o manifesto do release
//   mais recente do TEXTAO.
// - Para teste: PROMEIRO_URL, PROMEIRO_ATUALIZACOES e PROMEIRO_TESTE no ambiente de quem abre o app valem por cima.
const { existsSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

function lerJson(caminho) {
  try {
    return existsSync(caminho) ? JSON.parse(readFileSync(caminho, 'utf8')) : {};
  } catch {
    return {};
  }
}

/** Só https (ou http na própria máquina, para o teste local). */
function enderecoValido(v) {
  if (typeof v !== 'string' || !v.trim()) return '';
  try {
    const u = new URL(v.trim());
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
    return u.protocol === 'https:' || (u.protocol === 'http:' && local) ? u.href : '';
  } catch {
    return '';
  }
}

/**
 * O que o redator digitou, como endereço do PROMeiro: aceita sem o https:// e guarda só a origem
 * ("promeiro.empresa.com/hoje" vira "https://promeiro.empresa.com/"). Vazio quando não serve.
 */
function normalizarEndereco(v) {
  if (typeof v !== 'string') return '';
  let t = v.trim();
  if (!t || /\s/.test(t)) return '';
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) t = `https://${t}`;
  const valido = enderecoValido(t);
  if (!valido) return '';
  const u = new URL(valido);
  if (u.username || u.password || !u.hostname.includes('.') && !['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) return '';
  return `${u.origin}/`;
}

/** Guarda o endereço no configuracao.json da pasta de dados do app, sem mexer no resto dele. */
function guardarEndereco(app, endereco) {
  const pasta = app.getPath('userData');
  const caminho = join(pasta, 'configuracao.json');
  mkdirSync(pasta, { recursive: true });
  writeFileSync(caminho, `${JSON.stringify({ ...lerJson(caminho), endereco }, null, 2)}\n`);
}

function configuracao(app) {
  const doExecutavel = lerJson(join(__dirname, 'gerado', 'configuracao.json'));
  const daMaquina = lerJson(join(app.getPath('userData'), 'configuracao.json'));
  const env = process.env;
  return {
    endereco: enderecoValido(env.PROMEIRO_URL) || enderecoValido(daMaquina.endereco) || enderecoValido(doExecutavel.endereco),
    atualizacoes: enderecoValido(env.PROMEIRO_ATUALIZACOES) || enderecoValido(daMaquina.atualizacoes) || enderecoValido(doExecutavel.atualizacoes),
    teste: env.PROMEIRO_TESTE === '1' || daMaquina.teste === true,
  };
}

module.exports = { configuracao, enderecoValido, normalizarEndereco, guardarEndereco };
