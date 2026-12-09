// #530: o "pôr no card" de um arquivo da conversa, para os e2e da conversa (imagem e voz). Confere a ação no arquivo (só
// o ícone, dentro dele), põe, confere a marca "no card" na mensagem e o anexo na lista do card; tira o anexo do card e a
// mensagem volta a oferecer a ação; põe de novo e o card continua com um anexo só. Com `capturar`, grava a mensagem com
// a ação, a mensagem marcada e a lista dos anexos do card.
const assert = require('node:assert/strict');

/** O card à vista: no celular (e na gaveta), a conversa cobre o card e sai pelo voltar. */
async function irAoCard(p) {
  const voltar = p.locator('.conversa-voltar');
  if (await voltar.isVisible()) {
    await voltar.click();
    await p.locator('.conversa-do-card').waitFor({ state: 'detached' });
    return true;
  }
  return false;
}

async function voltarAConversa(p, saiu) {
  if (!saiu) return;
  await p.locator('.cu-conversa').click();
  await p.locator('.conversa-do-card').waitFor();
}

/** Os anexos do card com este nome (o mesmo nome pode vir de outra volta do teste, no mesmo minuto). */
const doAnexo = (nome) => `.card-aberto .cu-anexo[data-anexo="${nome}"]`;
const anexosDe = (p, nome) => p.locator(doAnexo(nome));

/**
 * @param item o arquivo na mensagem (a caixa da miniatura, o cartão ou o player)
 * @param pegar devolve o arquivo de novo depois que a conversa fecha e abre (no celular, a lista é outra)
 */
async function porNoCard(p, pegar, rotulo, capturar) {
  let item = pegar();
  await item.scrollIntoViewIfNeeded();
  const acao = item.getByRole('button', { name: /^Pôr .+ no card$/ });
  assert.ok(await acao.isVisible(), `${rotulo}: o "pôr no card" no arquivo`);
  const nome = /^Pôr (.+) no card$/.exec(await acao.getAttribute('aria-label'))[1];
  assert.equal((await acao.textContent()).trim(), '', `${rotulo}: fora do card, só o ícone`);
  assert.equal(await acao.evaluate((b) => b.getAttribute('data-dica') ?? b.getAttribute('title')), 'Pôr no card', `${rotulo}: o nome na dica`);
  const [a, i] = await Promise.all([acao.boundingBox(), item.boundingBox()]);
  assert.ok(a.x >= i.x - 0.5 && a.x + a.width <= i.x + i.width + 0.5 && a.y >= i.y - 0.5 && a.y + a.height <= i.y + i.height + 0.5, `${rotulo}: a ação dentro do arquivo (${JSON.stringify([a, i])})`);
  const saiu0 = await irAoCard(p);
  const antes = await anexosDe(p, nome).count();
  await voltarAConversa(p, saiu0);
  item = pegar();
  await item.scrollIntoViewIfNeeded();
  if (capturar) await capturar('no-card-acao');
  await item.getByRole('button', { name: `Pôr ${nome} no card` }).click();
  const marca = item.locator('.conversa-no-card.posto');
  await marca.waitFor();
  assert.equal((await marca.textContent()).trim(), 'no card', `${rotulo}: a marca "no card" na mensagem`);
  assert.equal(await item.getByRole('button', { name: /no card$/ }).count(), 0, `${rotulo}: no card, sem a ação (não duplica)`);
  assert.equal(await item.locator('.bolinha-estado').count(), 0, `${rotulo}: o Trello recebeu, sem a bolinha da falta`);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${rotulo}: nada rola de lado com a marca`);
  if (capturar) await capturar('no-card-marcada');
  // o anexo na lista do card, com quem pôs
  const saiu = await irAoCard(p);
  await p.waitForFunction(([s, n]) => document.querySelectorAll(s).length > n, [doAnexo(nome), antes]);
  assert.equal(await anexosDe(p, nome).count(), antes + 1, `${rotulo}: um anexo novo no card`);
  const anexo = anexosDe(p, nome).last();
  await anexo.scrollIntoViewIfNeeded();
  assert.match(await anexo.textContent(), /Lia Moraes/, `${rotulo}: o anexo com quem pôs`);
  if (capturar) await capturar('no-card-anexos');
  // tirar do card: a mensagem volta a oferecer a ação; pôr de novo devolve o mesmo anexo, sem duplicar
  await anexo.locator('.cu-anexo-tirar').click();
  await p.waitForFunction(([s, n]) => document.querySelectorAll(s).length === n, [doAnexo(nome), antes]);
  await voltarAConversa(p, saiu);
  item = pegar();
  await item.getByRole('button', { name: `Pôr ${nome} no card` }).waitFor();
  assert.equal(await item.locator('.conversa-no-card.posto').count(), 0, `${rotulo}: tirado do card, a marca sai`);
  await item.getByRole('button', { name: `Pôr ${nome} no card` }).click();
  await item.locator('.conversa-no-card.posto').waitFor();
  const saiu2 = await irAoCard(p);
  await p.waitForFunction(([s, n]) => document.querySelectorAll(s).length > n, [doAnexo(nome), antes]);
  assert.equal(await anexosDe(p, nome).count(), antes + 1, `${rotulo}: pôr de novo não duplica`);
  await voltarAConversa(p, saiu2);
  return nome;
}

module.exports = { porNoCard, irAoCard, voltarAConversa };
