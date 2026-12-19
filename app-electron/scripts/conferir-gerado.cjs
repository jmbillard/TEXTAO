#!/usr/bin/env node
// Confere o app gerado: a versão dentro do app.asar, nenhum endereço do PROMeiro dentro dele (o redator informa no
// primeiro acesso) e as atualizações apontando para os Releases do TEXTAO.
// Uso: node scripts/conferir-gerado.cjs <app.asar> <versão>
const asar = require('@electron/asar');

const [arquivo, versao] = process.argv.slice(2);
const conf = JSON.parse(asar.extractFile(arquivo, 'gerado/configuracao.json').toString());
const pacote = JSON.parse(asar.extractFile(arquivo, 'package.json').toString());
const falhas = [];
if (pacote.version !== versao) falhas.push(`a versão dentro do app é ${pacote.version}, esperava ${versao}`);
if (conf.endereco) falhas.push('o app veio com um endereço do PROMeiro dentro');
if (!asar.listPackage(arquivo).some((f) => f.replace(/\\/g, '/') === '/paginas/endereco.html')) falhas.push('faltou a página do endereço');
if (conf.atualizacoes !== 'https://github.com/jmbillard/TEXTAO/releases/latest/download/atualizacao.json') falhas.push('as atualizações não apontam para os Releases do TEXTAO');
if (falhas.length) {
  console.error(`${arquivo}: ${falhas.join('; ')}`);
  process.exit(1);
}
console.log(`${arquivo}: versão ${versao}, sem endereço dentro, com a página do primeiro acesso, atualizações ok`);
