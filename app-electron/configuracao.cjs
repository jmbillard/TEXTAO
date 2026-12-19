// O endereço do PROMeiro e o das atualizações. Nenhum dos dois mora no repositório:
// 1. gerado/configuracao.json, escrito na hora de gerar o executável (scripts/configurar.mjs, com PROMEIRO_URL e
//    PROMEIRO_ATUALIZACOES) e levado dentro do app. É o que o redator usa: o app já abre no lugar certo.
// 2. Para teste, escondido: as mesmas variáveis no ambiente de quem abre o app, ou um configuracao.json na pasta de
//    dados do app (userData). Valem por cima do que veio no executável.
const { existsSync, readFileSync } = require('node:fs');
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

module.exports = { configuracao, enderecoValido };
