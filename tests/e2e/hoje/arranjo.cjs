// O arranjo em colunas do Hoje (hoje-colunas), conferido do mesmo jeito em toda vista (o visual aprovado na vista do
// designer, levado às outras): cada parte do `e2e:hoje` abre o Hoje do papel a 1440, 1024 e 390 px e chama o
// `conferirOArranjo`.
const assert = require('node:assert/strict');
const { linhasDeBaseTortas } = require('../coerencia.cjs');

/** Os grupos de cada coluna, na ordem da tela: o `data-bloco` de cada grupo e "recado" para o Recado do dia. */
const pilhasDoArranjo = (p) =>
  p.evaluate(() => {
    const ids = (classe) => [...document.querySelectorAll(`.hoje-arranjo > .${classe} :is(.hoje-grupo, .pauta-recado)`)].filter((e) => !e.closest('.saindo')).map((e) => e.dataset.bloco ?? 'recado');
    return { demandas: ids('hoje-pilha-demandas'), chegou: ids('hoje-pilha-chegou'), lado: ids('hoje-pilha-lado') };
  });

/**
 * Confere o arranjo na largura da página: 3 colunas a partir de 1280 px, 2 no tablet, 1 no celular (contando só as
 * colunas com grupo); nenhuma coluna vazia, na frente ou no fim (#636), fora a coluna única, que fica na largura de leitura (#638); nenhuma coluna estica; todo grupo é o cartão de grupo (o raio de 14 px, o título da Agenda com o
 * ícone, de 24 px, 22 no celular, e a seta na ponta; o grupo sem nada, numa linha só, #630), sem caixa dentro de caixa e com o título e o primeiro item na
 * mesma linha vertical; sem o resumo na cabeça; e nada rola para o lado.
 */
async function conferirOArranjo(p, onde) {
  const m = await p.evaluate(() => {
    const largura = innerWidth;
    const pilhas = [...document.querySelectorAll('.hoje-arranjo > .hoje-pilha')].filter((pi) => pi.querySelector('.hoje-grupo, .pauta-recado'));
    const grupos = [...document.querySelectorAll('.hoje-arranjo .hoje-grupo')].filter((g) => !g.closest('.saindo'));
    // #636: as colunas com grupo vão de uma borda à outra do arranjo, sem coluna vazia na frente nem no fim
    const arranjo = document.querySelector('.hoje-arranjo').getBoundingClientRect();
    const caixas = pilhas.map((pi) => pi.getBoundingClientRect());
    return {
      largura,
      vazioNaFrente: Math.round(Math.min(...caixas.map((c) => c.left)) - arranjo.left),
      vazioNoFim: Math.round(arranjo.right - Math.max(...caixas.map((c) => c.right))),
      // #638: com uma coluna só, ela fica na largura de leitura
      larguraDaUnica: caixas.length === 1 ? Math.round(caixas[0].width) : null,
      leitura: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--largura-leitura')),
      rola: document.documentElement.scrollWidth - largura,
      resumo: document.querySelectorAll('.hoje-resumo, .hoje-mesa, .hoje-bloco').length,
      colunas: new Set(pilhas.map((pi) => Math.round(pi.getBoundingClientRect().left))).size,
      comGrupo: pilhas.length,
      esticadas: pilhas
        .filter((pi) => {
          const ultimo = pi.lastElementChild.getBoundingClientRect();
          return Math.abs(pi.getBoundingClientRect().bottom - ultimo.bottom) > 1;
        })
        .map((pi) => pi.className),
      grupos: grupos.map((g) => {
        const cabeca = g.querySelector(':scope > .hoje-bloco-cabeca');
        const titulo = cabeca.querySelector('h2');
        const corpo = getComputedStyle(g.querySelector('.hoje-grupo-corpo'));
        const item = [...g.querySelectorAll('.hoje-grupo-corpo.em-linhas .hoje-lista > .vaga-y:not(.saindo) > .vaga-dentro > :first-child')].find((i) => !i.matches('.vazio-a-mao, .nada-na-busca, .vaga-y'));
        const recuo = item ? item.getBoundingClientRect().left + parseFloat(getComputedStyle(item).paddingLeft) : null;
        return {
          id: g.dataset.bloco,
          cartao: g.classList.contains('cartao-do-grupo') && getComputedStyle(g).borderTopLeftRadius === '14px' && getComputedStyle(g).borderTopStyle === 'solid',
          agenda: titulo.classList.contains('titulo-da-agenda') && !!titulo.querySelector('svg'),
          letra: getComputedStyle(titulo).fontSize,
          seta: cabeca.lastElementChild?.classList.contains('prod-grupo-chev') ?? false,
          // #630 (A-S1): o grupo sem nada é uma linha só, recolhida: sem a seta, sem a Conta e com o corpo dobrado
          vazio: g.hasAttribute('data-vazio'),
          umaLinha: !cabeca.querySelector('.prod-grupo-chev, .prod-conta') && g.dataset.recolhido !== undefined && !!cabeca.querySelector('.hoje-bloco-sub')?.textContent.trim(),
          semCaixaDentro: corpo.borderTopStyle === 'none' && corpo.backgroundColor === 'rgba(0, 0, 0, 0)',
          alinhado: recuo === null || Math.abs(recuo - titulo.getBoundingClientRect().left) <= 0.5,
        };
      }),
    };
  });
  const esperadas = Math.min(m.comGrupo, m.largura >= 1280 ? 3 : m.largura >= 768 ? 2 : 1);
  assert.equal(m.colunas, esperadas, `${onde}: ${esperadas} coluna(s) a ${m.largura} px`);
  assert.deepEqual(m.esticadas, [], `${onde}: nenhuma coluna estica`);
  // a coluna única deixa sobra no fim (fica na largura de leitura, #638); as outras vão de borda a borda
  const unicaNaLeitura = m.larguraDaUnica !== null && m.largura >= 768;
  if (unicaNaLeitura) assert.ok(m.larguraDaUnica <= m.leitura && m.vazioNaFrente <= 1, `${onde}: a coluna única na largura de leitura (${m.larguraDaUnica} px, até ${m.leitura})`);
  else assert.ok(m.vazioNaFrente <= 1 && m.vazioNoFim <= 1, `${onde}: nenhuma coluna vazia a ${m.largura} px (${m.vazioNaFrente} px vazios na frente, ${m.vazioNoFim} px no fim)`);
  assert.equal(m.resumo, 0, `${onde}: sem o resumo e sem a mesa de blocos`);
  assert.ok(m.grupos.length > 0, `${onde}: os grupos`);
  const letra = m.largura <= 600 ? '22px' : '24px';
  for (const g of m.grupos) {
    assert.ok(g.cartao && g.semCaixaDentro, `${onde}: ${g.id} no cartão de grupo, sem caixa dentro: ${JSON.stringify(g)}`);
    if (g.vazio) assert.ok(g.agenda && g.umaLinha, `${onde}: ${g.id}, sem nada, numa linha só (o título, a frase do vazio, sem a seta nem a Conta): ${JSON.stringify(g)}`);
    else assert.ok(g.agenda && g.seta, `${onde}: ${g.id} com o título da Agenda e a seta na ponta: ${JSON.stringify(g)}`);
    assert.equal(g.letra, letra, `${onde}: o título de ${g.id} no tamanho do modelo`);
    assert.ok(g.alinhado, `${onde}: o título de ${g.id} e o primeiro item na mesma linha vertical`);
  }
  assert.ok(m.rola <= 0, `${onde}: nada rola para o lado (${m.rola} px)`);
  await conferirOsAlinhos(p, onde);
}

/** Os alinhamentos finos dos grupos: o título numa linha, o recado e a linha curta na linha vertical dos vizinhos, o
    Panorama sem fio dobrado, o item com o texto no meio e o × dos Avisos embaixo da seta da cabeça. */
async function conferirOsAlinhos(p, onde) {
  const tortos = await p.evaluate(() => {
    const ruins = [];
    const caixa = (e) => e.getBoundingClientRect();
    const vivos = (s) => [...document.querySelectorAll(s)].filter((e) => !e.closest('.saindo, [data-recolhido] .artes-dobra, [inert]') && caixa(e).height);
    /* o x da primeira letra de um elemento */
    const tinta = (e) => {
      const r = document.createRange();
      r.selectNodeContents(e);
      return r.getClientRects()[0]?.left;
    };
    for (const h of vivos('.hoje-grupo:not([data-vazio]) h2.titulo-da-agenda')) if (caixa(h).height > 1.6 * parseFloat(getComputedStyle(h).fontSize)) ruins.push(`o título "${h.textContent}" em duas linhas`);
    // o título na mesma altura em toda cabeça, a de uma linha e a de duas (com o turno ou o dia embaixo)
    const alturas = vivos('.hoje-grupo:not([data-vazio]) > .hoje-bloco-cabeca > h2.titulo-da-agenda').map((h) => [h.textContent, caixa(h).top - caixa(h.parentElement).top]);
    for (const [nome, y] of alturas) if (Math.abs(y - alturas[0][1]) > 0.5) ruins.push(`o título "${nome}" a ${y} px do alto da cabeça, "${alturas[0][0]}" a ${alturas[0][1]}`);
    const titulo = vivos('.hoje-pilha-demandas .hoje-grupo h2.titulo-da-agenda')[0];
    for (const r of vivos('.hoje-pilha-demandas .pauta-recado .cartao-aviso-rotulo'))
      if (titulo && Math.abs(tinta(r) - caixa(titulo).left) > 0.5) ruins.push(`o recado em ${tinta(r)}, o título em ${caixa(titulo).left}`);
    // a primeira letra da claquete na linha curta, na mesma coluna da dos itens inteiros
    for (const c of vivos('.hoje-curta .prod-claquete')) {
      const coluna = c.closest('.hoje-pilha') ?? document;
      for (const vizinho of vivos('.hoje-grupo-corpo.em-linhas .prod-card.item > .prod-identidade .prod-claquete').filter((i) => coluna.contains(i)))
        if (Math.abs(tinta(c) - tinta(vizinho)) > 0.5) ruins.push(`a claquete da linha curta em ${tinta(c)}, a do item em ${tinta(vizinho)}`);
    }
    for (const n of vivos('.hoje-numero'))
      if (parseFloat(getComputedStyle(n).borderTopWidth) && getComputedStyle(n).boxShadow.includes(' 0px -1px 0px')) ruins.push(`o fio dobrado em ${n.dataset.numero}`);
    // no computador e no tablet, com o botão ao lado, o que o item escreve fica no meio dele (no celular o botão desce)
    if (innerWidth > 700)
      for (const item of vivos('.hoje-grupo-corpo.em-linhas .prod-card.item')) {
        const partes = [...item.children].filter((x) => !x.matches('.prod-acoes, .bolinha-estado, [hidden]') && caixa(x).height);
        const sobraEmCima = Math.min(...partes.map((x) => caixa(x).top)) - caixa(item).top;
        const sobraEmbaixo = caixa(item).bottom - Math.max(...partes.map((x) => caixa(x).bottom));
        if (Math.abs(sobraEmCima - sobraEmbaixo) > 2.5) ruins.push(`o item "${item.innerText.slice(0, 30)}" com ${sobraEmCima} em cima e ${sobraEmbaixo} embaixo`);
      }
    for (const x of vivos('.aviso-curto > .hoje-aviso-tirar, .prod-card.item > .prod-acoes > .copiar-caminho-icone:only-child')) {
      const seta = x.closest('.hoje-grupo').querySelector('.hoje-bloco-cabeca > .prod-grupo-chev svg');
      const meio = (e) => caixa(e).left + caixa(e).width / 2;
      if (seta && Math.abs(meio(x.querySelector('svg') ?? x) - meio(seta)) > 1) ruins.push(`o botão "${x.getAttribute('aria-label')}" em ${meio(x)}, a seta em ${meio(seta)}`);
    }
    return [...new Set(ruins)];
  });
  assert.deepEqual(tortos, [], `${onde}: os alinhamentos`);
  assert.deepEqual(await linhasDeBaseTortas(p), [], `${onde}: os botões lado a lado na mesma linha de base`);
}

/** #645: no celular, o botão sozinho no item fica à direita, no tamanho do dedo, ao lado do texto. No resumo, sempre na coluna
    da direita e no meio da altura do item; no roteiro, com o nome sem ganhar linha por isso (`data-ao-lado` só quando ele cabe
    ao lado) e um vão de 4 px entre os dois. Confere nas larguras de celular e devolve quantos itens têm o botão. */
async function conferirOBotaoAoLado(p, onde) {
  const deAntes = p.viewportSize();
  let quantos = 0;
  for (const largura of [360, 375, 390, 412]) {
    await p.setViewportSize({ width: largura, height: deAntes.height });
    // o ResizeObserver mede de novo o item na largura nova
    await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    const lido = await p.evaluate(() => {
      const itens = [...document.querySelectorAll('.hoje-arranjo .prod-card.item')].filter((i) => !i.closest('.saindo, [data-recolhido]') && i.querySelector(':scope > .prod-acoes > :is(.hoje-ir-montar, .hoje-continuar, .hoje-atribuir):only-child'));
      const tortos = [];
      for (const item of itens) {
        const nome = item.querySelector(':scope > .prod-identidade');
        const botao = item.querySelector(':scope > .prod-acoes > *').getBoundingClientRect();
        const caixa = item.getBoundingClientRect();
        const resumo = item.matches('.hoje-resumo-item');
        const ao = resumo || item.hasAttribute('data-ao-lado');
        const quem = item.innerText.slice(0, 40);
        const doLado = [...item.children].filter((x) => !x.matches('.prod-acoes, .bolinha-estado') && (ao || x !== nome) && x.getBoundingClientRect().height && x.innerText.trim());
        if (doLado.some((x) => x.getBoundingClientRect().right > botao.left - 4)) tortos.push(`${quem}: o texto encostado no botão ou por baixo dele`);
        if (doLado.length && Math.min(...doLado.map((x) => x.getBoundingClientRect().top)) > botao.bottom - 8) tortos.push(`${quem}: o botão noutra linha`);
        if (Math.abs(botao.height - 44) > 0.5) tortos.push(`${quem}: o botão com ${botao.height} px`);
        if (Math.abs(caixa.right - parseFloat(getComputedStyle(item).paddingRight) - botao.right) > 1) tortos.push(`${quem}: o botão fora da margem direita`);
        if (resumo) {
          const fora = (botao.top + botao.bottom - caixa.top - caixa.bottom) / 2;
          if (Math.abs(fora) > 1) tortos.push(`${quem}: o botão a ${fora} px do meio do item`);
          continue;
        }
        if (!ao && botao.top - nome.getBoundingClientRect().bottom < 3.9) tortos.push(`${quem}: o botão a ${botao.top - nome.getBoundingClientRect().bottom} px do nome`);
        const comBotao = nome.offsetHeight;
        item.removeAttribute('data-ao-lado');
        if (comBotao > nome.offsetHeight) tortos.push(`${quem}: o nome ganhou linha`);
        if (ao) item.setAttribute('data-ao-lado', '');
      }
      return { quantos: itens.length, tortos };
    });
    assert.deepEqual(lido.tortos, [], `${onde} a ${largura} px: o botão ao lado do texto`);
    quantos = lido.quantos;
  }
  await p.setViewportSize(deAntes);
  return quantos;
}

module.exports = { conferirOBotaoAoLado, pilhasDoArranjo, conferirOArranjo, conferirOsAlinhos };
