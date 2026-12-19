// Os testes do app (npm test, dentro de app-electron): o que não precisa do Electron rodando.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { maior } = require('../atualizacao.cjs');
const { enderecoValido } = require('../configuracao.cjs');

test('a versão maior, número por número', () => {
  assert.equal(maior('0.1.1', '0.1.0'), true);
  assert.equal(maior('0.1.10', '0.1.9'), true);
  assert.equal(maior('0.2.0', '0.10.0'), false);
  assert.equal(maior('0.1.0', '0.1.0'), false);
  assert.equal(maior('', '0.1.0'), false);
});

test('o endereço do PROMeiro: só https, ou http na própria máquina', () => {
  assert.equal(enderecoValido('https://promeiro.exemplo.com'), 'https://promeiro.exemplo.com/');
  assert.equal(enderecoValido('http://localhost:8787'), 'http://localhost:8787/');
  assert.equal(enderecoValido('http://promeiro.exemplo.com'), '');
  assert.equal(enderecoValido('file:///etc/passwd'), '');
  assert.equal(enderecoValido('nada'), '');
  assert.equal(enderecoValido(''), '');
});
