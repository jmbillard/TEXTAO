# Os componentes compartilhados

O catálogo das peças de UI que se repetem entre as telas (#171). A regra do usuário: **o que é reaproveitado com o
mesmo propósito se comporta igual**. Antes de criar uma peça, procure aqui. Se ela existe, use-a com o mesmo
comportamento e o mesmo movimento. Se precisar de uma variação, ela vira uma opção da peça, nunca uma cópia.

Os caminhos são relativos a `src/ui/`. O movimento de todas segue o padrão: a curva `--suave` (`SUAVE` em `cena.tsx`),
as durações `--rapido` (0.15s) e `--medio` (0.2s) e o respeito ao `prefers-reduced-motion` (`semMovimento()`, em
`util.ts`).

## Regras que valem para todas

- **Nada de "unha"** (faixa colorida na borda esquerda). O estado vai numa bolinha, numa etiqueta, no fundo
  levemente tingido ou no texto.
- **Nada de check verde.** O estado (entregue, pronto, confere) é a `BolinhaDeEstado`. O ✓ só marca a opção
  escolhida num menu ou seletor, e nunca em `--ok`.
- **Toda tela de lista ou agenda tem a busca na lupa do topo, no lugar de todas** (veja abaixo).
- **O laranja `--ultra` é o destaque**: o que é seu, o que é agora, o número da sua tarefa.

## Cards e listas

| Peça | Onde mora | O que é | Quando usar |
|---|---|---|---|
| `CardAberto` | `CardAberto.tsx` | O painel que cresce do card clicado e volta para ele, por cima de tudo. `FecharOCardAberto` é o × dele. `largura` para o painel mais largo (o card universal, 1060 px). | Para abrir qualquer card: a Agenda, a Pauta, as Produções e os Filmes; o painel do Enviar e um envio do histórico, na folha de escrita (#194). Nada de abrir em linha. |
| `ProducaoAberta` · `ClaqueteAberta` | `ProducaoAberta.tsx`, `pecasDaPauta.tsx` | O **card aberto universal** (#233): um card só para a Produção, nas Produções, na página da campanha e na Pauta (a `ClaqueteAberta` abre a Produção da claquete, com a troca de praça, as linhas da Pauta e os avisos da posição). Duas colunas no computador; a função de quem olha (o papel, `modelo/secoesDoCard.ts`) decide a ordem e o que abre, e o card guarda as seções por pessoa (`card.secoes`). Cada seção é a `Secao` dele: o rótulo com o contador à esquerda, a dobra que desliza e o resumo de uma linha fechada (a `acao` fica à vista, como o "Ver o roteiro"). As pessoas são a bolinha das iniciais na cor de cada uma (`corDe`), com o balão da pessoa. O estado do cabeçalho é um controle (o `BalaoDeEscolha` com Entrada · Produzindo · Entregue): a etapa da arte, ou o estado da edição da claquete para quem edita (na pauta, editando, editada), com a `CaixinhaDoDesfazer`. Opções: `etapa` (os botões da tela), `daPauta`, `pracas`, `alvoDoApelido`, `editarApelido` e `versoes`. | Para abrir qualquer Produção. As Alterações (#234) e os Anexos (#235) entram nele. |
| `Vagas` | `vagas.tsx` | A lista com vagas animadas: o item que entra abre a vaga e o que sai a fecha (`eixo` "y" para linhas, "x" para chips). O `vazio` entra depois que a última vaga fecha. | Toda lista em que um item entra ou sai sem trocar a tela: a Fila e, com os filtros, as colunas das Produções (#217; o card que só muda de coluna vai em `deslizam`). |
| `useDeslize` | `vagas.tsx` | O FLIP dos `[data-card]`: o que muda de lugar desliza até o lugar novo. | Quando a disposição muda (ordem, coluna). Não serve para a troca de semana (aí é a troca). |
| `CASCATA_MS` | `cena.tsx` | O passo da cascata de entrada e quantos entram nela. | Toda lista ou coluna que chega em cascata. |
| `useSaida` | `pecas.tsx` | Mantém na tela, por um tempo, o item que saiu da lista, enquanto ele recolhe. | Quando um item sai e não pode sumir de estalo. |
| `ArtesQueRecolhem` | `ArtesQueRecolhem.tsx` | A lista das artes ao lado do texto, que recolhe: o cabeçalho "N artes" (e o Ctrl+Alt+A) recolhe e abre; o corpo dobra como a dobra do "Para revisar" do celular, e o cartão vira a pílula com o número (com `antes`, o "Para revisar" fica e só o corpo dobra). A escolha é uma só para as telas, por pessoa, nas preferências (`artes.recolhida`). | A lista das artes da revisão e a da folha de escrita (lá, a coluna encolhe e a folha ganha o espaço). |
| `CartaoQueRecolhe` | `ArtesQueRecolhem.tsx` | A mesma peça do `ArtesQueRecolhem`, com o estado na mão de quem usa: o cabeçalho "N palavras" recolhe e abre, o corpo dobra e o cartão vira a pílula. O `ArtesQueRecolhem` é ele com a preferência `artes.recolhida` e o Ctrl+Alt+A. | As outras seções que recolhem: os caminhos e os blocos de decupagem do roteiro aberto (#228). |
| `Dobra` | `ArtesQueRecolhem.tsx` | O corpo que dobra do `CartaoQueRecolhe`, sozinho: as linhas da grade de 1fr a 0fr e o esmaecer; dobrado, fora do foco. | O que recolhe sem ser o cartão: os grupos das visões das Produções e o "+ N entregues" (#223). |
| `GruposDasProducoes` | `GruposDasProducoes.tsx` | A Lista das Produções (#223, #239): os grupos (por praça, por designer ou por atração) um embaixo do outro, cada um recolhendo na `Dobra`, com os cards em linhas densas; a cabeça com o retrato, a `Conta`, "N em andamento", "N atrasadas" e a barrinha da carga; os entregues em "+ N entregues"; os cards nas `Vagas`. O Kanban é o dos blocos (cada grupo vira um bloco com as colunas da etapa, `blocosDosGrupos`). Os grupos são puros (`modelo/visoesDasProducoes.ts`). | Só nas Produções. |
| `MenuDeContexto` | `MenuDeContexto.tsx` | O menu do clique direito, no ponto do clique, sempre dentro da janela. | Qualquer menu de contexto. |

## Busca

| Peça | Onde mora | O que é | Quando usar |
|---|---|---|---|
| `BuscaNaLupa` | `BuscaNaLupa.tsx` | A busca recolhida na lupa: "/" ou um clique abrem; Esc limpa e recolhe; o × é o nosso, em `--tinta3`. | A lupa do topo (`LupaDoTopo`) e as listas dentro de um painel (o acervo da ficha, os pôsteres da prévia). |
| `useBuscaDaTela` · `BuscaDaTela` · `LupaDoTopo` | `BuscaDaTela.tsx` | A busca da tela na barra do topo (#209). A tela guarda o texto com `useBuscaDaTela()` (no lugar do `useState`) e põe a `BuscaDaTela` (a dica, o rótulo, quando o "/" vale) onde oferece a busca; a `LupaDoTopo`, na barra do topo, abre e passa o texto para ela. O resultado fica na tela. | Toda tela de lista ou agenda, sem exceção. |
| `ListaDeAchados` | `ListaDeAchados.tsx` | A lista dos achados no lugar do que a tela mostrava: o topo, a dica, o fio que corre enquanto busca, as linhas em cascata. | A busca que troca a tela pelos achados (Produções, agenda de filmes, Campanhas). A `BuscaDasProducoes` com `fonte` busca sem o servidor (as Produções da edição, #236). |
| `NadaNaBusca` | `pecas.tsx` | O vazio da busca, à mão: "nada com “x”", com onde se buscou. | Toda busca sem resultado. |
| `PilulaDeFiltro` | `pecas.tsx` | A pílula de um filtro: o nome e o número pequeno; ligada, preta (`aria-pressed`). Um clique liga e desliga. | Os filtros de uma lista: as Pessoas (por papel, por praça) e as Produções ("sem designer" e "meus cards", #217). |
| `AbaComRabisco` | `pecas.tsx` | A aba das listas com abas (`abas-cad`): fechada, o ícone (ou o nome, com `mostrarNome`) e o número pequeno; ativa, o nome com o número em laranja e o rabisco que se escreve embaixo. | As abas de uma lista: as Duplicadas e os Padeiros, as Pessoas e papéis e os Roteiros. |

**O lugar da lupa** (#209; `estilos.css`, perto de `.lupa-do-topo`). A lupa mora na barra do topo do app (`.barra-topo`:
o logo, o seletor de área, os caminhos e o perfil), logo à esquerda do perfil, e fica no mesmo lugar (x e y) em todas as
telas. Ela busca na tela em que a pessoa está; trocar de tela solta a busca. Aberta, cresce para a esquerda, por cima dos
caminhos. No celular, é o quadrado de 44 px à esquerda do avatar e, aberta, cobre a barra; os caminhos rolam de lado
dentro da barra quando são muitos, para a lupa nunca sair da tela. O atalho é o "/" (o mesmo de antes): ele não vale
dentro de um campo nem do texto que se escreve, então não colide com o "/" do editor.

- toda área tem a lupa (#238): a Designer, o Redator e o Editor (a lista de roteiros da área busca pela mesma `BuscaDaTela`);
- a tela sem busca (a fila vazia, a folha de escrita) não mostra a lupa, mas a `LupaDoTopo` guarda o lugar dela;
- na folha de escrita e na revisão, não há lupa: a busca do texto é a do navegador, e buscar a lista de roteiros ali
  tiraria a pessoa da folha. A folha de escrita guarda o lugar (a barra é a mesma); a revisão tem a barra dela;
- as telas que não tinham a barra do topo (os Cadastros, a Configuração e o Montar a pauta) passam a ter a mesma barra
  (`topo`), com a lupa no lugar de todas;
- as listas dentro de um painel (o acervo da ficha, os pôsteres da prévia) continuam com a `BuscaNaLupa` delas, no painel.

O e2e confere com `lugarDaLupa` e `foraDoLugar`, de `tests/e2e/coerencia.cjs`: a ronda de `busca-no-topo.e2e.cjs`
passa por todas as telas, no computador e no celular, e exige a mesma posição em todas.

## Estado, marcas e toque à mão

| Peça | Onde mora | O que é | Quando usar |
|---|---|---|---|
| `BolinhaDeEstado` | `pecas.tsx` | O pontinho da etapa: entrada neutra, produzindo `--ultra`, aprovação, entregue `--ok`, arquivada. O estado `ok` (pronto, confere, pode) também é ela; `escrevendo` é o roteiro sendo escrito, e `salvando`/`salvou` são a marca de salvo da folha de escrita (a laranja, nunca um ✓); `falta` (`--falta`) pede atenção sem ser erro (a ilha dividida da Pauta). Tamanhos: `pequena` (6 px) e `ficha` (8 px, a classe `tam-ficha`). | Todo estado. É ela que diz "está tudo certo", nunca um ✓ verde. |
| `BolinhaDeAviso` | `pecas.tsx` | O pontinho laranja do novo para você, que surge com um pulo e uma onda (o mesmo do aviso dos Filmes no topo, `caminho-aviso`). Some quando a pessoa vê. | O comentário que cita a pessoa ou que chegou no roteiro dela (#192): na lista de "Roteiros" e no balão. No topo, o caminho usa o `caminho-aviso`. |
| `EtiquetaDaCampanha` | `EtiquetaDaCampanha.tsx` | A etiqueta da campanha, no tom dela: a primeira e "+N". Abre a página da campanha. | Onde um card mostra a campanha: agenda, Pauta, Produções, card aberto. |
| `Presentes` | `Filmes.tsx` | Quem mais está aqui agora: as bolinhas com as iniciais na cor de cada um (`corDe`), até 5 e "+N"; com `texto`, "Ana também está aqui" / "mais 2 aqui" (some no celular). | A presença de quem está junto: a prévia e a folha de escrita (#191). |
| `NumeroCirculado` | `pecas.tsx` | O número circulado à caneta em `--ultra`. | Um por tela: o número da sua tarefa. |
| `VoceAMao` | `pecas.tsx` | O "você" à mão, em `--ultra`. | Ao lado do que é seu (a sua linha na Pauta, o seu card nas Produções). |
| `RelativoAMao` | `pecas.tsx` | "hoje", "amanhã" ou "ontem" à mão. | Ao lado de um dia. |
| `Vazio` | `pecas.tsx` | O vazio curto à mão ("nada aqui", "ninguém"). `pequeno` para células e colunas estreitas. | Os vazios de lista e de coluna. Os vazios que explicam (formulários) ficam no texto comum. |
| `MarcaTexto` | `pecas.tsx` | A passada de marca-texto da claquete de prioridade. | A prioridade, onde a claquete aparece. |
| `FolhaComDiferencas` | `Comparar.tsx` | A folha com o texto e o que entrou e saiu marcado, com a anotação à mão. | A comparação da versão nova e o envio aberto no histórico da folha de escrita (#194). |
| `Riscado` | `Riscado.tsx` | O risco à mão que atravessa cada linha do texto (`riscos.ts`); com `desde`, se escreve; `className="apagado"` risca em `--tinta3`. A peça única do texto riscado (#240): nunca o `line-through` reto (o teste `riscos-a-mao` confere o CSS e o `riscosRetos` do `coerencia.cjs`, a tela). | Todo texto riscado: a arte pronta ou que já existe, o item feito, o que saiu do roteiro, o card que caiu, o de antes, o desfeito e o de fora. |
| `CaminhosDaArte` | `CaminhosDaArte.tsx` | Os caminhos da arte de uma Produção (#202), pelo registro do projeto do Padeiro: a pasta de saída em destaque (o fundo tingido de laranja; é de onde a edição pega o render) e o projeto (`.aep`, o nome em negrito), cada um com o copiar, no sistema de quem vê (#233: sem a troca Windows / Mac; sem saber, o Windows; a pasta que só existe no outro diz "só no …"). Entra subindo, um caminho depois do outro. Sem projeto do Padeiro, quem usa não põe a peça: nada aparece. | O roteiro aberto (#228). |
| `CaminhosDoCard` | `CaminhosDaArte.tsx` | Os três caminhos do card aberto universal (#233), no padrão dos caminhos da arte: as bases (o editor põe, o designer pega), a **saída da arte** em destaque e o projeto, cada um em partes (as barras do sistema em cinza, o fim em negrito, o que falta tracejado) com o copiar só no caminho inteiro. A saída e o projeto vêm das pastas da atração no cadastro (a regra em `modelo/caminhosDoCard.ts`); sem atração, a raiz e o pedaço que falta. `novo` faz as partes entrarem (a atração acabou de ser ligada); sem `projeto`, só as bases e a saída (o editor). | O card aberto universal. |
| `BotaoDeCopiar` | `CaminhosDaArte.tsx` | O copiar de um caminho: troca o texto por "Copiado" em laranja (nunca um ✓) e, na falha, "Não consegui copiar". `primario` para o destaque; `aoCopiar` para o aviso de quem usa. | Todo caminho com copiar: os caminhos da arte, as bases da edição, as pastas da ficha da atração e os dos Filmes. |
| `BasesDaEdicao` | `CaminhosDaArte.tsx` | As bases da edição (#220): `EDIT RJ / CATEGORIA / ATRAÇÃO / CLAQUETE` pela regra pura (`modelo/basesDaEdicao.ts`; a claquete sem o código das versões, #233), as barras em cinza, a claquete em laranja e a parte que falta ("CATEGORIA?") no fundo tingido de `--falta`, com o copiar travado; o copiar no sistema de quem vê. Com `trocarPraca` e `exemplo`, a troca EDIT RJ / EDIT SP (a pastilha `cda-sistema`). | A ficha da atração (no card aberto universal, as bases vão no `CaminhosDoCard`). |
| `SeletorDoOriginal` | `VisorOriginal.tsx` | O botão do original, Texto \| Original, no canto da folha (`naNav`: na linha das setas da fila), com o `VisorOriginal`. | A revisão e o roteiro aberto para ler (#228). |
| `BlocosDaDecupagem` | `RoteiroAberto.tsx` | Os blocos de decupagem do roteiro (a regra em `modelo/blocosDaDecupagem.ts`), num `CartaoQueRecolhe`: o bloco e a observação levam à linha (realçada por um instante), e cada timecode é um `BotaoDeCopiar`. | A lateral do roteiro aberto (#228). |
| `BalaoDeInfo` | `BalaoDeInfo.tsx` | O balão de fala que abre o texto ali mesmo. | A observação de uma claquete ou de uma posição. |
| `PessoaNoCard` · `Bolinha` · `BalaoDaPessoa` | `pecasDoCard.tsx` | A pessoa do card (#233): a bolinha das iniciais na cor dela e o primeiro nome; o clique abre o balão (o nome completo, o lugar da foto, o papel, o e-mail, "Tirar" com `tirar`). Com `aberto`, quem usa controla o balão (um por vez no card aberto). | O card aberto e as informações da revisão (#240). |
| `TituloDoCard` | `pecasDoCard.tsx` | O título que edita o apelido ali mesmo (#233): o clique abre o campo (Enter ou sair guarda; Esc desiste). `compacto` (#240): numa linha, a original na dica e o campo vazio volta ao original. | O card aberto e o topo da revisão. |
| `ListaDeAlteracoes` | `pecasDoCard.tsx` | As Alterações (#234): a lista própria (a `ArteDaProducao` com `alteracao`), a nota no balão de comentário e o "+ alteração". | O card aberto e as informações da revisão (#240). |
| `InformacoesDaRevisao` | `InformacoesDaRevisao.tsx` | A revisão informativa (#240): o status (a etapa da Produção, com a bolinha), o andamento (a linha do tempo), o redator (o campo com o palpite), o editor (da Pauta) e os designers com a `PessoaNoCard`, e a `ListaDeAlteracoes`, com a mesma regra do card aberto. | Só na revisão. |
| `ArteDaProducao` | `ArteDaProducao.tsx` | Uma arte da Produção, como a janela do After: a bolinha laranja numerada, a feita riscada, o fogo da complexidade e, para quem muda, apagar. Sem `marcar`, `subirFogo` e `apagar`, só para ler; com `fogo={false}`, sem o fogo (quem não é da arte); a alteração (#234) com `alteracao`, o `rotulo` sem o prefixo e o botão da nota no `extra`. | O card aberto universal: as artes e as alterações. |
| `EtiquetaDoCard` · `EtiquetasDoCard` | `Etiquetas.tsx` | A etiqueta do card (#237): a pílula do "Aguardando material" (`prod-marcador`) com a cor no fundo tingido (os seis tons das campanhas); a automática com o reloginho e o `title`. As da arte e as da edição. | O card da lista das Produções, o cabeçalho do card aberto (com o `BalaoDeEscolha` de várias escolhas para pôr e tirar) e a Configuração › Pauta e escala (a lista da edição). |
| `BalaoDaNota` · `CaixaDeComentario` · `ItemDoFio` | `ComentariosDaFolha.tsx` | O balão de comentário da escrita sem o trecho, preso à linha da alteração (#234): o fio (quem, o papel, a hora e o texto) e a caixa de escrever ("Comentar", depois "Responder"). | A nota das alterações; os comentários da folha de escrita usam as mesmas peças. |
| `IlhaDividida` | `pecasDaPauta.tsx` | A bolinha `falta` e "AVID 30 também com Fulano, das 7h às 16h", no fundo levemente tingido: dois editores na mesma sala, no mesmo turno (a regra do Montar, `ilhasOcupadas`). | A Pauta: a Minha pauta, a coluna do Dia e a ficha da claquete. |
| `Interruptor` | `pecas.tsx` | O interruptor: o trilho que acende em `--ultra` e a bolinha que desliza, com o rótulo (e a descrição) ao lado; `travado` diz o porquê e não muda; `rotulo` dá o nome ao leitor de tela quando o texto ao lado não diz tudo. Nunca um check verde. | Toda escolha de ligar e desligar: o "Mostrar o código das versões" da Pauta e as permissões de cada papel na Configuração (#203; na tabela dos papéis, #219, a célula: a herdada mais clara, com o "do Editor" à mão). |
| `BalaoDeEscolha` | `BalaoDeEscolha.tsx` | O balão de escolher, preso ao botão que abriu: a busca, o título e as opções; com `varios`, marca várias. Opções: sem a busca (`busca={false}`), o nome ao lado do título (`subtitulo`), o que vem antes das opções (`antes`), o pé (`pe`) e, com `semLista`, só o `antes` e o pé. | As ligações do quadro na Configuração, em Pessoas o papel e as praças de cada pessoa (#203), o prazo da Produção (#222) e, no card aberto universal (#233), o "+" dos designers e o balão da pessoa (o lugar da foto, o nome, o papel, o e-mail e "Tirar da Produção"). |
| `PrazoDoCard`, `BalaoDoPrazo`, `Exibe`, `useDefinirPrazo` | `PrazoDaProducao.tsx` | O prazo da Produção (#222): "prazo seg 30/11 · 15h" (em vermelho quando atrasou; no card, só quando existe, #217); para quem define, o clique abre o `BalaoDeEscolha` com as horas sugeridas e os próximos dias, e "Tirar o prazo"; a exibição à parte e menor (só no card aberto, #217); o definir muda na hora, com a `CaixinhaDoDesfazer`. Com `convidar`, quem define vê "definir o prazo" sem prazo; o `Exibe` com `vaiAoAr` diz "vai ao ar" (o cabeçalho do card universal, #233). | O card da tela de Produções e o da página da campanha (pelo `PrazoNaTela`), e o card aberto. |
| `ReaparicaoDaClaquete` | `pecasDaPauta.tsx` | A estimativa da claquete de um dia que passou (#207), no texto (a marcada no card, #233, diz "editada", sem o "provavelmente"): "provavelmente editada" ou, com a bolinha `falta`, "voltou na pauta de ter 1/12"; com `naFicha`, a frase inteira com o editor e o "(uma estimativa)", no fundo levemente tingido. Lê do contexto `ReaparicoesDaPauta`, que a Pauta calcula (`reaparicoesNaPauta`). Entra esmaecendo. | A claquete da Pauta: o card da Semana e do Dia e a ficha. |
| `FogoComTroca` | `fogo.tsx` | O fogo da complexidade, com a troca cruzada de nível. | Onde a complexidade da arte muda. |

## Tempo: agenda, período e contadores

| Peça | Onde mora | O que é | Quando usar |
|---|---|---|---|
| `Periodo` | `topoDaAgenda.tsx` | O período em partes, contando: os dias com algarismos de largura fixa, os meses que apagam na virada. `largura` "fixa" (celular) ou "suave" (computador). | Todo seletor de período (agenda, Pauta, agenda de filmes). |
| `PeriodoQueConta` | `topoDaAgenda.tsx` | O `Periodo` do celular, contando pelos dias da faixa. | A agenda no celular. |
| `periodoPorExtenso`, `periodoCurto` | `fila.ts` | O texto do período: "23 – 29 de novembro" e "25 – 26/11". Um travessão só, em todas as telas. | O texto para o leitor de tela e onde o período vai escrito. |
| `dataPorExtenso` | `util.ts` | O dia por extenso: "sexta, 27 de novembro". | Todo dia escrito por extenso. |
| `VoltarParaHoje` | `topoDaAgenda.tsx` | O "voltar para hoje": aparece fora de hoje e desliza no sentido da troca. Com `abreVaga`, abre a vaga de lado. O `sentido` vem de `useSentidoDaTroca`. | Toda navegação por dia ou semana: agenda, agenda de filmes, Pauta, Montar a pauta. |
| `TopoDoDia` | `topoDaAgenda.tsx` | O cabeçalho do dia: "QUA 25 hoje", com o hoje circulado e as marcas que se escrevem à mão. | O topo de cada dia de uma agenda. |
| `NumeroQueConta` | `topoDaAgenda.tsx` | O número que conta até o novo, com a palavra que acompanha ("1 card", "2 cards"). | Todo contador que muda à vista. |
| `ResumoQueConta` | `topoDaAgenda.tsx` | O resumo dos dias à vista ("17 cards · 9 entregues · 2 prioridades"), contando. Outras agendas dão as `palavras` delas. | O resumo ao lado do título de uma agenda. |
| `ItemQueAbre` | `topoDaAgenda.tsx` | O item que abre e fecha a vaga de lado, sem a linha pular. | Um pedaço de linha que aparece e some. |
| `useContagem`, `useEsmaeceAoMudar` | `topoDaAgenda.tsx` | A contagem até o valor novo e, com o movimento reduzido, o esmaecer no lugar dela. | Os contadores. |
| `useTrocaDeSemana`, `useTrocaDaPauta` | `trocaDeSemana.ts`, `trocaDaPauta.ts` | A troca de semana ou de dia: o que sai esmaece e o que entra chega, com os tempos `TROCA_SAI_MS` e `TROCA_ENTRA_MS`. | A troca de período de uma agenda. |
| `useGestoDaSemana` | `gestoDaSemana.ts` | O gesto de lado que passa o período, como as setas ‹ › (#230): dois dedos no trackpad (o `wheel` com `deltaX`) e o dedo no celular. Um gesto passa um só, por mais longo que seja e com a inércia (o limiar, a pausa que acaba o gesto e o intervalo até o próximo); o vertical e o diagonal quase vertical não contam; o contêiner que ainda rola para o lado (a semana estreita, a grade da Pauta, as abas) fica com o gesto. O que desliza na troca (`sinal`) acompanha o gesto de leve; com o movimento reduzido, só passa. | Toda agenda com o seletor de período: a Agenda da fila (no computador), a Agenda de filmes (por data), a Pauta (na Semana, a semana; no Dia, o dia) e o Montar a pauta. |
| `Conta` | `pecas.tsx` | A contagem da coluna, à mão e circulada, que pula de leve quando muda. | As colunas por etapa, os blocos recolhidos, a página da campanha e a cabeça dos grupos das Produções (#223). |
| `CardDaTela` | `Producoes.tsx` | O card da Produção: a claquete primeiro (com o mini-pôster do filme, #223), a atração, a campanha, as artes e o prazo, o redator e o editor, os designers com o ícone de pessoa e os botões. Com `forma` (#223): a linha densa (`linha`), o status por último (a `BolinhaDeEstado` e o rótulo) e o designer do grupo ("com Fulano"). | As Produções (o Kanban e a Lista, #239), as Produções da edição (#236: o card é a posição da pauta, `producao` diz a Produção, e o "você" vai ao lado do editor) e a página da campanha. |
| `BotaoDeMudar` | `Producoes.tsx` | O botão de mudar a etapa no card: o "Peguei" escrito; a volta e a entrega (#217) com a seta para o lado do destino, "←" na borda esquerda e "→" na direita, na mesma linha. #239: só a seta à vista, e o destino se abre no hover e no foco (o `BotaoQueSeExpande`; no toque, sempre à vista, com 44 px). | O card da Produção (`CardDaTela`), nas Produções e na página da campanha. |
| `BotaoQueSeExpande` | `pecas.tsx` | O botão (ou link, com `href`) que mostra só o ícone e abre o texto ao lado no hover e no foco, deslizando (a grade de 0fr a 1fr); no toque, o texto fica à vista; `lado` diz de que lado ele se abre. | As setas do card das Produções (#239) e o `BotaoDoTrello`. |
| `BotaoDoTrello` | `pecas.tsx` | O botão do Trello (#240), o mesmo em todo o app: o `BotaoQueSeExpande` com o ícone do quadro no azul do Trello (o token `--trello`, nos dois temas) e "Abrir no Trello"; `pequeno` nas linhas densas; sem `href`, parado, com o porquê no `title`. | Todo link para o card no Trello: o card aberto, a revisão, o card da Agenda, a agenda de filmes, o card de filme do celular e o andamento da escrita. |

## Desfazer, convites e nomes

| Peça | Onde mora | O que é | Quando usar |
|---|---|---|---|
| `CaixinhaDoDesfazer` | `desfazer.tsx` | A caixinha preta embaixo: a frase, o "Desfazer" sublinhado, o × e o trilho do tempo. Fica 8 s (`PRAZO_DO_DESFAZER`). | Toda ação que se pode desfazer. |
| `useDesfazerAdiado` | `desfazer.tsx` | O desfazer adiado: some na hora e só vai ao servidor no fim do prazo. | Apagar, remover ou ignorar nas Atrações (o "fica com", a key, a atração) e nas Pessoas. |
| `useDescarteDosRoteiros` | `descartarRoteiro.tsx` | O descartar do Roteiro escrito (#231): o `useDesfazerAdiado` no App (a caixinha continua à vista quando a folha volta à lista), o apagado fora da lista, o recusado de volta com o aviso, e fechar a página conclui. A lixeira do item é a `ficha-lixo` da fila (no celular, apagar não aparece); na folha, o "···" (o `mais-acoes` da revisão). | O descartar e o apagar do Roteiro escrito, na lista de "Roteiros" e na folha. |
| `ConviteDeArrastar`, `ConviteCompacto` | `pecas.tsx` | A área de soltar: o quadro tracejado com o título que se escreve e a versão deitada ao lado do título da fila. | Toda área de soltar arquivo (a fila, os Filmes). |
| `useSeletorDeArquivos`, `AvisoDeSoltar` | `pecas.tsx` | O seletor de arquivos escondido (`um`: um arquivo só, só os de texto; `aceitar`: outros tipos, como o .zip do pacote de pôsteres) e o cartão "Pode soltar" de quando um arquivo é arrastado sobre a tela. | Todo botão que abre arquivo e toda tela que aceita o arquivo solto (a fila, "Roteiros" e a folha vazia, #195). |
| `useComecoDeFora`, `ComecarNaFolha` | `ComecarDeFora.tsx` | Começar o Roteiro de um .docx, RTF, PDF ou colado, pela leitura da fila: o seletor, o soltar na tela, o Ctrl+V e o "Lendo…"; na folha vazia, o convite e o colado do roteiro inteiro. | A lista de "Roteiros" e a folha de escrita vazia. |
| `MenuLigar` | `pecasDosCadastros.tsx` | A busca para ligar um nome de uma lista, com o "+ Nova" preso embaixo, pelas setas e pelo Enter. | Ligar uma atração, uma campanha ou uma Produção. |
| `EscolhaDeNome` | `pecas.tsx` | Escolher um nome da lista do Teable, com busca e o palpite à mão. | O redator e o editor. |
| `ColunaDaConfiguracao` | `ColunaDaConfiguracao.tsx` | A coluna das páginas da Configuração (#218): uma linha por página (o ícone, o nome e a bolinha com quantos pedem atenção), o Sistema no pé (a bolinha só quando algo está errado). Recolhe até os ícones e as bolinhas, lembrada por pessoa (`configuracao.recolhida`); no celular, a fila de pílulas no topo. | As páginas da Configuração. |
| `CabecaDaPagina` · `casaComABusca` | `pecasDaConfiguracao.tsx` | O topo de cada página da Configuração: o título, quem vê e a linha do que precisa de atenção (em negrito) e do resto; e o "casa com a busca?" da lupa do topo, sem caixa e sem acento. Ali também moram o `TopoDaSecao`, o `CartaoDeExcecao`, a `LinhaForaDoAr` e o `DialogoDeConferir` que as páginas dividem. | Toda página da Configuração. |
| `AbaDasPessoas` · `TabelaDosPapeis` | `PessoasDaConfiguracao.tsx`, `PapeisDaConfiguracao.tsx` | A página Pessoas e papéis (#219), em duas abas (a `AbaComRabisco` com o ícone): o "Precisa de você" no topo (as vagas), a tabela densa das pessoas (os filtros em pílulas, a ordem pelas colunas com o `useDeslize`, as linhas nas `Vagas`, o nome em tinta para quem já entrou e em `--tinta3` para quem não, a marcação com a barra preta das marcadas e a `CaixinhaDoDesfazer`; "+ Adicionar pelo e-mail" no `CardAberto`) e a tabela papéis × permissões por tema (no celular, um papel por vez). As regras sem tela em `modelo/tabelaDasPessoas.ts`. | Só ali. A barra das marcadas é a ação em grupo de uma tabela: se outra tela marcar várias linhas, ela vira peça. |
| `FormDaIlha` · `IlhasRepetidas` | `IlhasNosCadastros.tsx` | O formulário da ilha (nova ou aberta) e as repetidas para juntar. Com `fechar` (a Configuração › Pauta e escala), o Cancelar fecha o formulário e a ilha aberta ganha o Remover. | As Ilhas da Pauta e escala. |
| `PaginaDasAtracoes` | `AtracoesDaConfiguracao.tsx` | A página Atrações da Configuração (#220): o aviso de cada key em duas atrações com o "fica com…" (na `CaixinhaDoDesfazer`), as claquetes sem atração recolhidas (a `LinhaSemCadastro`), os filtros por categoria (os mesmos `cfg-filtro` das Pessoas) e a tabela agrupada pela categoria, com as linhas nas `Vagas`; a ficha e a atração nova no `CardAberto`. As regras sem tela em `modelo/atracoesDaConfiguracao.ts`. | Só ali. |
| `ChipKey` · `NovaKey` · `Chips` · `EscolhaDoAcervo` · `LinhaSemCadastro` · `NovoPacote` | `pecasDosCadastros.tsx` | As peças das atrações que vieram da tela Cadastros: o chip da key (com o tirar), o "+ key" que vira campo, as keys do formulário, a escolha do acervo, a linha da key sem atração (ligar, nova, ignorar) e o novo pacote. | A página Atrações e o "Ligar a…" da fila. |
| `SecaoDaEscalaDaArte` | `EscalaDaArteDaConfiguracao.tsx` | A escala da arte (#224) na Pauta e escala: o padrão na tabela densa das Pessoas (o turno no `BalaoDeEscolha`, os dias em botões redondos), a semana num calendário curto (as setas, o `Periodo` que conta, o `VoltarParaHoje`, o `useGestoDaSemana` e a troca da Pauta, `useTrocaDaPauta`), o balão da célula (folga, troca, plantão, férias até um dia, tirar) e cada mudança na hora com a `CaixinhaDoDesfazer`. As regras em `modelo/escalaDaArte.ts`. | Só ali. |
| `ListaDosTurnos` | `TurnosDaConfiguracao.tsx` | A lista de turnos da Configuração (nome, horário, ordem, tirar, "+ Novo turno"). `qual` escolhe a da edição ou a da arte. | As seções de turnos. |
| `PopoverMarca` | `TelaEditor.tsx` | O balão de uma arte (ou etiqueta) já marcada no texto: o tipo da arte (opcional, vários), a observação, dividir e remover. | O clique numa arte do texto, na revisão e na folha de escrita (#190). |
| `Atalhos` | `Atalhos.tsx` | O "?" no canto e o cartão dos atalhos da tela (`tela`), que o "?" abre e fecha. Na folha de escrita, o "?" digitado no texto é do texto. | Toda tela com atalhos do teclado. |
| `Compartilhar` | `Compartilhar.tsx` | O painel de quem tem acesso a um roteiro: o modo (fechado ou de todos) e as pessoas, sem acesso, lendo ou escrevendo. `escrito` troca só os textos para os do Roteiro escrito no PROMeiro. | O botão de visibilidade da revisão e da folha de escrita. |

## Topo e cenas

| Peça | Onde mora | O que é | Quando usar |
|---|---|---|---|
| `SeletorComIcones` | `IconeDoSeletor.tsx` | O segmento com ícones: a opção que não está escolhida mostra só o ícone (o nome no title e no aria-label); a escolhida, o ícone e o nome. O ícone é o `IconeDoSeletor`. | Todo seletor com ícone em segmento: o Texto · Colunas · Folha da escrita e a Visualização (Lista · Kanban) e o Agrupamento (Praça · Designer · Atração) das Produções (#239). |
| `IconeDoSeletor` | `IconeDoSeletor.tsx` | O ícone de uma opção de seletor (#232): quando ela vira a escolhida, o pulinho (sobe, gira de leve e volta), o mesmo de antes do caminho do topo; com o movimento reduzido, parado. | Todo seletor com ícone: os caminhos do topo, a coluna da Configuração (o nome continua à vista), a `AbaComRabisco` e o Texto · Colunas · Folha da escrita. |
| `useTopoQueVolta` | `topoQueVolta.ts` | A barra do topo que volta (#232): rola com a página e, rolando para cima, volta presa no alto, deslizando; rolando para baixo, sai. A regra pura é `estadoDoTopo`. | A Configuração. |
| `CaminhosDoTopo` | `SeletorDeArea.tsx` | Os caminhos da linha do logo, sempre na mesma ordem e no mesmo lugar: Fila, Produções, Filmes, Campanhas; a bolinha; Roteiros, Pauta e Montar (#238). A bolinha abre as telas de todo mundo, mesmo sem nada antes: o redator vê "· Roteiros, Pauta"; o editor, "Produções · Roteiros, Pauta" (#236: `producoesEm` leva às Produções da edição). | O topo de toda tela de área. |
| `trocarComTransicao` | `util.ts` | A troca de exibição numa transição da página (o que sai esmaece, o que entra chega), direto com o movimento reduzido. | A Folha da escrita e a exibição da lista de "Roteiros" (#231). |
| `Marca` | `pecas.tsx` | A marca do app. | O topo. |
| `criarPalco`, `FraseAMao` | `cena.tsx` | O palco das cenas (anima, marca prazos, desfaz tudo e para sozinho com o movimento reduzido) e a frase à mão com o risco. | As cenas: a fila zerada e a comemoração. |
| `Icone` | `icones.tsx` | Os ícones de traço fino. | Todo ícone. O `certo` (✓) só marca a opção escolhida. |

## Voltar

| Peça | Onde mora | O que é | Quando usar |
|---|---|---|---|
| `BotaoDeVoltar` | `pecas.tsx` | O voltar (#228, #240): a seta e o nome do destino. | O roteiro aberto para ler e a revisão. |
| `origemDaLeitura`, `rotuloDaVolta` · `useFichaParaAVolta`, `Volta` | `modelo/voltaDoRoteiro.ts`, `volta.ts` | O voltar do roteiro aberto para ler (#228; a revisão também, #240, e sem origem ela volta para a Fila): o App guarda de onde a pessoa veio (o endereço, a rolagem e a ficha aberta, que a tela anuncia com `useFichaParaAVolta`) e volta para lá com o rótulo do destino; a Pauta refaz a rolagem e reabre a ficha (a `Volta`). Sem origem, Roteiros. | Toda tela que abre o roteiro para ler (a Pauta, as Produções, o card aberto) e toda tela com ficha aberta que pode ser a origem. |

## Celular

| Peça | Onde mora | O que é | Quando usar |
|---|---|---|---|
| `useTecladoNaTela` | `tecladoNaTela.ts` | Acompanha o teclado do celular pelo `visualViewport`: devolve a altura e a põe no `--teclado` da página (e `--altura-visivel`, `data-teclado="aberto"`). | O que fica no pé da tela e precisa subir com o teclado: a barra do polegar e a folha de baixo do comentário (#198). |
| `BarraDoPolegar` | `EscritaNaFolha.tsx` | A escrita no pé da tela, no lugar da margem dos tipos: os tipos (o do cursor aceso, com o "?" do palpite), o "/", a Arte e o Enviar; com seleção, o Comentar. Os toques não tiram o foco do texto. Quem só lê tem só o Comentar. | A folha de escrita no celular (#198). |
