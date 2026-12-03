// Ponta a ponta da tela de produções (#109), rodado à parte do vitest: `npm run e2e:producoes`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable falso
// (tests/fixtures/teable-falso.mjs): a produção da arte, fictícia, carregada como Produções do PROMeiro. Quem abre não é
// administrador (a tela é de todo mundo que entrou). No computador, claro e escuro: a entrada no topo da fila, ao lado
// da Agenda, e o endereço próprio na área Designer; um bloco por praça na ordem das praças (as de fábrica),
// com as colunas Entrada · Produzindo · Entregue lado a lado dentro dele e a contagem de cada uma; os cards na ordem do prazo (no
// mesmo prazo, a ALTA primeiro, com o marca-texto da agenda), com a claquete, a atração, as artes, os designers e o
// prazo; o Entregue só com os dos últimos 3 dias; a arquivada fora; as sem card (a linha sem card, o filme) no bloco
// delas; a releitura a cada minuto, como a agenda; e a volta para a agenda. No celular, claro e escuro, as praças e as
// etapas uma embaixo da outra, sem rolar para o lado.
//
// #119, os blocos: a 1920px (claro) os quatro blocos cabem lado a lado e usam a largura toda; a 1440px (escuro) ficam
// lado a lado com a área rolando para o lado até a última praça; numa janela baixa, o topo do bloco e o das colunas
// ficam presos em cima ao rolar para baixo; no card estreito, nada passa da borda (a claquete quebra, não é cortada).
// No tablet, cabe um bloco inteiro e a área rola para o lado entre as praças. Nenhum pedido ao Trello, nem do navegador nem do servidor.
//
// #110, os botões: a Lia (ligada ao designer pelo e-mail no cadastro de designers) pega o card da Entrada ("Produzir")
// e volta o de Produzindo e o de Entregue para a Entrada; a mudança aparece na hora e fica depois de recarregar; o
// Trello de mentira recebe só escritas (o membro do card, mover de lista), nunca uma leitura; quando ele recusa, a tela
// volta atrás e mostra o motivo; a Produção sem card muda sem ir ao Trello. Quem não está ligado vê a tela sem os
// botões, com a explicação de a quem pedir. No celular, os botões têm 44px.
//
// #111, entregar: o card de Produzindo tem "Entregar". A Festa (1 arte, nenhuma marcada no checklist) vai para Entregue
// sem aviso (#382: Entregue vale como pronto) e, no Trello, para a saída da praça, sem marcar o checklist; entregue,
// mostra só "1 arte", sem a contagem. A Cozinha (sem card, sem a lista de artes) é entregue direto, sem ir ao Trello.
//
// #112, arrastar e desfazer: no computador, a Lia arrasta o card entre as colunas do mesmo bloco, e o efeito é o dos
// botões: pegar (entra no card do Trello), entregar direto da Entrada sem aviso (#382); com o card no ar, só as colunas do bloco dele para onde ele pode ir ficam marcadas,
// e soltar no bloco de outra praça não muda nada. Depois de cada mudança, a caixinha de desfazer: "Desfazer" volta o
// card na hora e faz o contrário no Trello (sai do card, volta para a entrada), e o desfeito fica depois de recarregar;
// quando o Trello recusa o desfazer, o card volta para onde a mudança o deixou, com o motivo. No celular, o card não se
// arrasta: a mudança é pelos botões, e a caixinha de desfazer tem os botões de 44px.
//
// #113, recolher e abrir: a Lia recolhe o bloco do RJ e o do G5, e cada um vira uma coluna estreita com a sigla e a
// contagem de cada coluna, e os outros blocos ficam com a largura; o servidor guarda (a preferência da pessoa), e depois
// de recarregar continuam recolhidos; a outra pessoa vê todos abertos; no celular, o recolhido é uma linha. Mostrar o
// bloco de novo também fica guardado. Um clique no card abre a Produção na própria tela: a linha do tempo (com o que a
// Lia fez), as artes do checklist e o link do card no Trello (a sem card, sem o link); fecha no ×, no Esc e fora, e o
// foco volta para o card. O clique num botão do card e o arrasto não abrem. Nada é lido do Trello.
//
// #146, a contagem das artes feitas: a arte marcada pela janela do After (aqui, já guardada na Produção) aparece no
// card como "1/3 artes" (#284), pela mesma regra da janela, sem faixa colorida na borda esquerda.
//
// #159, o topo, as praças e o movimento: o logo, o seletor de área e o perfil ficam no mesmo lugar (no máximo 1 px) na
// fila, nas Produções, nos Filmes e na Pauta, também no meio da troca de tela; sem o texto de explicação. No máximo 3
// praças abertas (a G5, o RJ e o SP; o INTER fechado, com o nome na vertical): abrir a quarta fecha a aberta há mais
// tempo, com a largura deslizando. A Produzindo vazia é fina e se abre ao arrastar e ao "Produzir", deslizando. O Entregue
// tem as divisórias por dia ("hoje", "ontem", "qua 25/11"). O contorno da coluna-alvo fica por cima do nome dela, e os
// cantos ficam certos com a área rolando. As praças se arrumam arrastando (mouse e toque), as vizinhas deslizando, e a
// ordem fica guardada por pessoa. Nada de "unha".
//
// #161, o espaço e a busca: com o mouse sobre o card da Entrada, o espaço faz o mesmo que o "Produzir" (o card desliza
// para a Produzindo, a Lia entra no card do Trello, a caixinha de desfazer abre); de novo, no card que já é dela, nada; com
// o foco na lupa, o espaço é do campo. A lupa do topo busca pela claquete, pela atração e pela pessoa, sem caixa nem
// acento, e acha também o entregue de 5 dias atrás, que os blocos não mostram, com o dia da entrega; a lista chega em
// cascata e sai esmaecendo, e os blocos voltam; um clique abre a Produção. No celular, a lupa toma a linha do título.
//
// #179, o filtro por campanha: pelo botão "Campanha" (a busca sem acento; a etiqueta do card abre a página, #171); as praças de sempre
// só com as Produções da campanha, e as contagens acompanham; o nome ao lado do título; o Esc e o × tiram; lembrado por
// pessoa; a campanha renomeada mostra o nome novo e a apagada não filtra mais. No celular, o botão tem 44px.
//
// #223, as visões: o seletor Lista · Por designer · Por atração e o do layout (empilhado · raias), com a opção que não
// está escolhida só no ícone; a escolha lembrada por pessoa. Por designer, o Sem designer primeiro (as Produções e os
// filmes sem designer à parte), a Produção de dois designers uma vez só (no primeiro, "com" o outro) e os VTs no fim; Por
// atração, as categorias com as atrações dentro. Em todas, a claquete primeiro e o status por último; os entregues em
// "+ N entregues"; os filtros e a busca valem; trocar de visão desliza os cards; com o movimento reduzido, nada anima. No
// computador, no tablet e no celular, claro e escuro, sem rolar a página para o lado e sem unha.
//
// #301, os títulos das colunas das artes ("arte", "complexidade" e "IA"), alinhados às colunas, só para quem tem o fogo e
// com ao menos um item; a IA de cada arte desligada (sem clique, sem guardar nada).
//
// #456, em partes: a bateria é um arquivo por assunto na pasta `producoes/` (a montagem comum, com o servidor de teste, o
// banco e o Trello falsos, é a `producoes/comum.cjs`, e a lista das partes, a `producoes/partes.cjs`). Rodada inteira
// (sem nada), este arquivo sobe cada parte num processo, com o seu servidor, o seu Vite e as suas portas, várias ao
// mesmo tempo, e no fim diz quantos "ok" saíram e quanto cada parte levou:
//   NODE_PATH=$(npm root -g) npm run e2e:producoes
// Com PARALELO=n, quantas partes ao mesmo tempo (o padrão é o número de processadores menos um, para a máquina respirar; PARALELO=1 é a fila de antes).
// Com PARTE=nome, só aquela parte. Com SO=nome, só um pedaço, num servidor só: o nome de um passo (o mesmo do DESDE=) ou
// um dos atalhos de `producoes/atalhos.cjs` (SO=botoes, SO=recolher, SO=c3…). Com DESDE=passo, a parte que tem o passo
// roda a partir dele (para repetir depois de uma falha). Cada parte e cada passo terminam com o tempo que levaram.
// Cada parte arruma o próprio palco: um passo não pode depender do que outra parte deixou no banco.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:producoes
// Com CAPTURAS=pasta, grava as capturas de cada tela (densidade 2). Com VIDEO=pasta, grava o vídeo do movimento (#159).
const { spawn } = require('node:child_process');
const { cpus } = require('node:os');
const { PARTES, carregar, todasAsFuncoes, parteDoPasso } = require('./producoes/partes.cjs');

const segundos = (ms) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;

/** Roda `passos` (lista de [nome, função]) num servidor montado só para eles. */
async function rodar(rotulo, passos) {
  const { montar } = require('./producoes/comum.cjs');
  const c = await montar();
  let falhou = false;
  try {
    for (const [nome, executar] of passos) {
      const ini = Date.now();
      await executar(c);
      console.log(`passo ${nome}: ${segundos(Date.now() - ini)}`);
    }
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await c.descer();
  }
  process.exit(falhou ? 1 : 0);
}

/** Uma parte: os passos dela, a partir do `DESDE=` quando ele é de um passo desta parte. */
function passosDaParte(parte) {
  const { passos } = carregar(parte);
  const desde = process.env.DESDE;
  const i = desde ? passos.findIndex(([nome]) => nome === desde) : 0;
  return i < 0 ? passos : passos.slice(i);
}

/** A rodada inteira: cada parte num processo (no máximo `PARALELO` ao mesmo tempo). */
async function orquestrar() {
  const alvo = process.env.DESDE ? [parteDoPasso(process.env.DESDE)] : PARTES;
  if (alvo.includes(undefined)) {
    console.error(`DESDE=${process.env.DESDE}: nenhum passo com esse nome. Os passos: ${PARTES.flatMap((p) => carregar(p).passos.map(([n]) => n)).join(', ')}`);
    process.exit(2);
  }
  const limite = Math.max(1, Number(process.env.PARALELO) || cpus().length - 1);
  const inicio = Date.now();
  const resultados = [];
  const fila = [...alvo];
  const filhos = new Set();
  const rodarUma = (parte) =>
    new Promise((fim) => {
      const ini = Date.now();
      const filho = spawn(process.execPath, [__filename], { env: { ...process.env, PARTE: parte }, stdio: ['ignore', 'pipe', 'pipe'] });
      filhos.add(filho);
      let oks = 0;
      const linhas = (fluxo, saida) => {
        let resto = '';
        fluxo.on('data', (d) => {
          const partes = (resto + d).split('\n');
          resto = partes.pop();
          for (const l of partes) {
            if (/^ok\b/.test(l)) oks++;
            saida(`[${parte}] ${l}`);
          }
        });
        fluxo.on('end', () => resto && saida(`[${parte}] ${resto}`));
      };
      linhas(filho.stdout, console.log);
      linhas(filho.stderr, console.error);
      filho.on('close', (codigo) => {
        filhos.delete(filho);
        resultados.push({ parte, oks, codigo, ms: Date.now() - ini });
        console.log(`[${parte}] ${codigo === 0 ? 'terminou' : `FALHOU (saída ${codigo})`} em ${segundos(Date.now() - ini)}, ${oks} ok`);
        fim();
      });
    });
  const trabalhador = async () => {
    for (let parte = fila.shift(); parte; parte = fila.shift()) await rodarUma(parte);
  };
  process.on('SIGINT', () => { for (const f of filhos) f.kill('SIGINT'); });
  await Promise.all(Array.from({ length: Math.min(limite, alvo.length) }, trabalhador));
  const total = resultados.reduce((s, r) => s + r.oks, 0);
  const ruins = resultados.filter((r) => r.codigo !== 0);
  console.log(`\n${'parte'.padEnd(16)}${'tempo'.padStart(10)}${'ok'.padStart(5)}`);
  for (const r of resultados.sort((a, b) => b.ms - a.ms)) console.log(`${r.parte.padEnd(16)}${segundos(r.ms).padStart(10)}${String(r.oks).padStart(5)}${r.codigo === 0 ? '' : '  FALHOU'}`);
  console.log(`${'total'.padEnd(16)}${segundos(Date.now() - inicio).padStart(10)}${String(total).padStart(5)}  (${Math.min(limite, alvo.length)} ao mesmo tempo)`);
  if (ruins.length) console.error(`\nFalharam: ${ruins.map((r) => r.parte).join(', ')}. Para repetir uma: PARTE=${ruins[0].parte} (e DESDE=passo).`);
  process.exit(ruins.length ? 1 : 0);
}

const { SO, PARTE } = process.env;
if (SO) {
  const atalhos = require('./producoes/atalhos.cjs');
  const F = todasAsFuncoes();
  const passo = PARTES.flatMap((p) => carregar(p).passos).find(([nome]) => nome === SO);
  const executar = atalhos[SO] ? (c) => atalhos[SO](c, F) : passo?.[1];
  if (!executar) {
    console.error(`SO=${SO}: não conheço. Os atalhos: ${Object.keys(atalhos).join(', ')}; ou o nome de um passo.`);
    process.exit(2);
  }
  void rodar(SO, [[SO, executar]]);
} else if (PARTE) {
  if (!PARTES.includes(PARTE)) {
    console.error(`PARTE=${PARTE}: não conheço. As partes: ${PARTES.join(', ')}.`);
    process.exit(2);
  }
  void rodar(PARTE, passosDaParte(PARTE));
} else void orquestrar();
