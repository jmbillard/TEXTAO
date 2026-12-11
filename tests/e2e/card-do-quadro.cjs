// O card das Produções no quadro por etapa (#520), para as baterias que só precisam achar e abrir o card (as do card
// aberto: designer, rolagem, texto, apagar, seletor…). A Entregue começa recolhida: o ajudante abre a coluna se o card
// estiver nela (e, na tela da edição, que segue com os blocos das praças, abre o bloco recolhido). As baterias das Produções (`producoes/comum.cjs`) têm os seus, com o quadro na opção Trello.

/** O card (leve) cujo texto tem `texto`, sem a cópia que está saindo da vaga. */
const cardDoQuadro = (p, texto) => p.locator('.prod-card:not(.saindo .prod-card)', { hasText: texto }).first();

/** Espera o card no quadro, abre a coluna recolhida dele, se for o caso, e clica na atração para abrir o card. */
async function abrirOCardDoQuadro(p, texto, { timeout = 30000, clicar = true } = {}) {
  const c = cardDoQuadro(p, texto);
  await c.waitFor({ state: 'attached', timeout });
  if (!(await c.isVisible())) {
    // o quadro (a Entregue recolhida) ou, na tela da edição, que ainda tem os blocos, a praça recolhida
    const coluna = c.locator('xpath=ancestor::section[contains(@class,"quadro-coluna")]');
    if (await coluna.count()) {
      if (await coluna.getAttribute('data-recolhida') !== null) await coluna.locator('.quadro-coluna-nome').click();
      // o subgrupo do dia recolhido (na Entregue, os dias de mais de dois dias atrás começam assim)
      const dia = c.locator('xpath=ancestor::div[contains(@class,"quadro-subgrupo")]/div[contains(@class,"prod-dia")][@data-recolhido]');
      if (await dia.count()) await dia.locator('.prod-dia-botao').click();
    } else await c.locator('xpath=ancestor::*[contains(@class,"prod-bloco") and contains(@class,"recolhido")]').click();
    await c.waitFor({ state: 'visible', timeout });
  }
  await c.scrollIntoViewIfNeeded();
  if (clicar) {
    await c.locator('.prod-atracao, .prod-leve-atracao').first().click();
    // o ponteiro fica onde clicou, e o card aberto cobre aquele ponto: sem sair dele, o hover abriria a dica de algo no card
    await p.mouse.move(0, 0);
  }
  return c;
}

module.exports = { cardDoQuadro, abrirOCardDoQuadro };
