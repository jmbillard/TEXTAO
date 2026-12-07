# Refinar

Vale para `acabamento`, `robustez`, `telas`, `textos`, `layout`, `simplificar` e `acalmar`. Só quando o usuário pediu, só no escopo pedido.

## Regras comuns

- **Preserve**: visual, textos, comportamento e tudo fora do escopo. Pergunte (ao gestor) antes de trocar texto factual, nome de termo do domínio (`GLOSSARY.md`) ou o que a tela promete.
- **Cause, não sintoma**: classifique cada desvio antes de consertar. Token que falta (o sistema precisa do valor), implementação solta (uma peça do catálogo deve entrar no lugar), desencontro de conceito (o fluxo ou a hierarquia difere de áreas parecidas), defeito local. Conserte no nível mais estreito que resolve.
- **Peça do catálogo**: o que já existe se reaproveita, igual; a variação vira opção da peça. Nenhuma peça nova fora do catálogo, nenhum selo ou etiqueta novo.
- **Ordem**: 1. tarefa quebrada ou bloqueada, dado perdido, estado enganoso; 2. estado que falta (carregando, vazio, erro, sucesso, desligado, permissão); 3. fluxo, hierarquia, telas, desvio do sistema; 4. inconsistência visual e de movimento; 5. limpeza de código. Não perfeite um canto e deixe o resto abaixo do mesmo nível.
- **Medir antes e depois**: capturas de [conferir](conferir.md) nos quatro cantos (claro, escuro, computador, celular) e as checagens da área. Um detector limpo não é prova de qualidade: olhe o renderizado.
- **Escopo maior que o pedido**: se o conserto exigir sair do escopo, pare, relate o que viu e devolva ao gestor.

## acabamento

A passada final antes de entregar. Compare com as áreas vizinhas: mesmos termos, mesma abertura e fechamento, mesmo salvar, mesmo vazio. Alinhamento ótico e matemático à régua do projeto; mesmos papéis tipográficos com a mesma tipografia; ícones da mesma família e traço; contraste em cada estado; foco à vista, ordem do Tab, rótulos e alvos de toque. Movimento coerente e interrompível, sem acrescentar animação só para o acabamento aparecer. Código: sem sobra, valor repetido nem arquivo temporário.

## robustez

A tela só com dado perfeito não está pronta. Teste e conserte:

- **Texto**: nome, título e descrição muito longos quebram dentro da caixa (até no meio da palavra); uma linha com reticências só onde a regra da peça permite e com o texto inteiro no `title`; muito curto, vazio, acentos e emoji.
- **Quantidade**: nenhum, um e muitos itens (centenas); contagem e plural certos; a lista que rola, rola por dentro da caixa.
- **Falha**: rede fora e lenta, erro do servidor, permissão negada, conector fora do ar. O erro diz o que falhou e a saída ("Não deu para…"), mantém o que a pessoa digitou e oferece repetir. Sem conector, nada fala dele.
- **Formulário**: erro junto do campo, dizendo o que corrigir; entrada preservada; campo opcional diz "(opcional)".
- **Dois fazendo juntos**: a edição concorrente e o desfazer.
- **Acessibilidade**: tudo por teclado, nome em todo botão de ícone, estado dito ao leitor de tela, `prefers-reduced-motion`, zoom de 200%.
- **Datas e números**: pt-BR (`1.000,50`, dia/mês), fuso de São Paulo.

## telas

Adaptar é repensar a experiência para o contexto, não encolher pixels. Computador e celular são os dois alvos; a fonte também cobre tablet, impressão e e-mail, que ficam fora.

- **Celular**: uma coluna, empilhado, largura inteira; alvos de toque de 44 x 44 px, com espaço entre eles; nada que dependa de hover; texto de 16 px ou mais; o principal à vista e o resto em abas ou dobras; o que não cabe vira estrutura (a barra lateral recolhe, a tabela vira lista), nunca tipografia fluida.
- **Computador**: aproveite a largura (as duas larguras de página do catálogo), o atalho de teclado e o hover como reforço, nunca como único caminho.
- **Entre eles**: pontos de quebra pelo conteúdo, não pelo aparelho; o que reordena, recolhe, quebra ou rola em cada largura; ordem do DOM e do foco iguais à visual; teste também a largura intermediária e o texto ampliado.
- **Conferir**: as capturas e os e2e de celular de [conferir](conferir.md), não só o DevTools redimensionado.

## textos

Reescrever o texto confuso para a pessoa entender o que aconteceu, o que importa e o que fazer, sem mudar o fato, os termos do produto e a voz da casa.

- Leia o caminho inteiro, não frases soltas. Ache o nome ambíguo, o jargão, o rótulo vago, a consequência que falta, o termo escrito de dois jeitos, a repetição entre título, introdução e ajuda.
- Para cada estado: o único fato que importa agora, a ação seguinte, o contexto que muda a decisão. Diga cada ideia uma vez.
- **Ação**: verbo e objeto quando o resultado não é óbvio; o mesmo substantivo para o mesmo conceito no app todo. Destrutiva: nomeia o objeto e a consequência, prefere desfazer a confirmar; confirmação nomeia a ação nos dois lados, nunca "Sim" e "OK".
- **Erro**: o que falhou, por que (se for útil) e como sair; sem código interno como mensagem principal; sem culpar quem usa.
- **Vazio**: distingue primeiro uso, sem resultado, filtro e falha, e dá a próxima ação útil. Carregando nomeia a operação real. Sucesso de rotina é curto.
- **Ajuda**: responde a uma dúvida que a tela provoca, em vez de repetir o controle; o detalhe raro fica atrás de uma dobra. Rótulo é permanente; placeholder é exemplo. Link tem sentido fora do contexto.
- Cabe nas larguras reais e a 200% de zoom; o plural e o valor dinâmico certos. Termo do domínio, no `GLOSSARY.md`.
- Texto novo que cria um selo ou uma etiqueta, não: "nem todo conceito ganha etiqueta".

## layout

Transforma a prioridade do produto em ordem de leitura, agrupamento, ritmo e espaço usável. Diagnostique o problema estrutural antes de mover caixas. Numa ferramenta, a estrutura previsível e a densidade estável são afordância.

- **Avaliar**: ordem de leitura (olho semicerrado), agrupamento (proximidade antes de contêiner), ritmo (intervalos curtos e generosos de propósito, não um só valor repetido), estrutura (os itens repetidos são mesmo equivalentes, ou só o padrão do framework?), densidade para a frequência de uso, adaptação entre larguras, extremos (texto longo, vazio, camadas, elementos presos).
- **Aplicar**: agrupe por significado; use uma escala de espaço documentada (base de 4), não valores soltos; `gap` para o ritmo entre irmãos; hierarquia pela prioridade do produto, não pelo padrão; o responsivo é estrutural; alvos de toque usáveis mesmo com marca pequena. Preserve o mundo visual: o layout muda a estrutura dentro dele.
- **Conferir**: o olho semicerrado ainda mostra primário, secundário e grupos; o caminho é claro em todo tamanho; foco, toque e leitor de tela seguem a ordem visual.

## simplificar

Tirar o que não merece o lugar: elemento redundante, informação repetida, ruído decorativo, complexidade só de enfeite. Simplicidade é tirar obstáculo entre a pessoa e o objetivo, não tirar função.

- Ache a fonte da complexidade (elementos demais, variação sem propósito, tudo à vista de uma vez, borda, sombra e fundo sem função, hierarquia confusa, opção demais) e a essência (a única tarefa principal; o que é necessário, o que se esconde, o que se junta).
- Cortes: ação secundária e informação repetida; uma ação principal, poucas secundárias; o resto fica atrás de uma dobra; menos cor decorativa (as semânticas ficam, com pista que não seja só cor); uma família de fonte, poucos tamanhos e pesos; aninhamento raso; sem cartão onde espaço e alinhamento bastam; passos a menos; padrão sensato em vez de pergunta; texto mais curto, voz ativa, dito uma vez.
- Código: CSS morto, peça sem uso, estilos fundidos, variantes sem uso.
- **Não**: tirar função necessária ou informação de que a pessoa decide, sacrificar rótulo e nome acessível, apagar toda a hierarquia, simplificar um domínio que é complexo de verdade. Tirou uma opção? Diga no relatório o que saiu, por que e se precisa de outro caminho de acesso.

## acalmar

Reduzir a intensidade do que está alto demais, sem perder a personalidade nem ficar genérico. Na ferramenta, a tela some mais ainda dentro da tarefa.

- **Cor**: menos saturação e variedade, neutros fazendo mais, o destaque `--ultra` só para o que é seu, o que é agora e o número da tarefa; tons neutros com matiz, não cinza puro; nunca cinza sobre cor.
- **Peso**: pesos menores (900 para 600, 700 para 500), hierarquia por peso, tamanho e espaço, não por cor; bordas mais finas ou fora; mais ar.
- **Enfeite**: gradiente, sombra, textura e brilho sem função; formas e raios sem extremo; menos camadas. Sombras só dos cinco tokens.
- **Movimento**: distâncias menores, curva suave (`--suave`), sem quique nem elástico; some o que não é estado.
- **Composição**: saltos de escala menores, alinhar ao grid o que escapou, ritmo de espaço uniforme.
- **Não**: igualar tamanho e peso de tudo (a hierarquia fica), tirar toda cor, deixar tudo pequeno e leve, esconder o que é ação. Quieto não é cinza: ainda precisa de ponto de vista.
- **Conferir**: ainda se faz a tarefa com facilidade; ainda tem caráter; a leitura longa cansa menos.
