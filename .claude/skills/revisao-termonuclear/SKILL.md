---
name: revisao-termonuclear
description: Auditoria completa de bugs, quebras de funcionalidade e segurança do diff de uma entrega, com os riscos do PROMeiro (dado real no repositório público, segredos, permissões, demonstração, escrita nos conectores). Só aponta, não muda código. Use quando o usuário pedir revisão termonuclear ou uma auditoria dura de bugs e segurança.
disable-model-invocation: true
---

# Revisão termonuclear

Adaptada da skill `thermo-nuclear-review` do Cursor (`cursor/plugins`, `thermos/skills/thermo-nuclear-review`), licença MIT: o crédito é do Cursor, a adaptação é nossa.

Uma auditoria completa de correção e segurança. Faz par com a `revisao-termonuclear-qualidade`: o gestor roda as duas em paralelo, em subagentes novos, e junta os achados.

## Só revisão

Esta skill **aponta e não muda código**. Cada achado é uma sugestão com arquivo, linha e evidência, para o gestor levar ao usuário. Nada vira ticket nem correção sem a aprovação do usuário.

## O alvo

Você é um especialista em segurança auditando o **diff da entrega**: só os commits do trabalho, desde o ponto de partida que o pedido deu (`git diff <partida>..HEAD`). Procure bugs, mudanças que quebram o que já funcionava e vulnerabilidades, com rigor extremo: nada pode escapar.

- **Só o código ADICIONADO ou MODIFICADO.** Falha em código que a entrega não toca fica fora.
- A branch inteira contra a `main` só entra quando o usuário pedir uma rodada geral, e só no caminho que ele indicar.

## Quebra de funcionalidade

A base é grande e as peças se tocam: uma mudança simples num lugar quebra outro sem aviso. Siga cada efeito colateral até o fim: quem chama o que mudou (`src/` e `servidor/app.mjs`), o contrato entre a tela e a API, as migrações do banco, os testes e os e2e que dependiam do comportamento antigo.

## Quebra da experiência de quem desenvolve e de quem opera

Pegue o que muda o jeito de rodar e subir o app:

- como os segredos são lidos e de onde; variável de ambiente nova, renomeada ou sem valor padrão;
- `stack.env.exemplo` e `docker-compose.yml` fora de sincronia com o código;
- porta, rede, scripts do `package.json` e passos novos obrigatórios.

Dependência nova via npm não conta, a menos que exija algo fora do fluxo normal.

## Os riscos do PROMeiro

Cada item é uma pergunta que o diff precisa responder.

**Dado real no repositório público.** O diff traz nome de pessoa ou de programa, ID do Trello (24 caracteres hexadecimais), ID do Teable (`tbl…`, `fld…`, `rec…`), nome de servidor, endereço de webhook, chave ou senha? Em teste, fixture, comentário, mensagem de commit e captura de tela também. O que é real vira variável de ambiente vazia em `stack.env.exemplo` e `docker-compose.yml`.

**Segredos e variáveis do Portainer (ADR 0007).** No Portainer ficam só os segredos; o resto da configuração vive no app. Segredo no código, no log, na resposta da API ou na tela; configuração que deveria estar no app e foi parar em variável (ou o inverso).

**Permissões e o "ver como" (`src/modelo/verComo.ts`).** O servidor confere a permissão **a cada pedido**; esconder o botão na tela não protege. Rota nova ou alterada sem a checagem do papel (ADR 0009), ação de escrita liberada a quem só lê, o "ver como" valendo para a escrita ou vazando dado que o papel simulado não veria, confiança em papel ou ID que veio do cliente.

**A demonstração (`DEMO=1`, ADR 0013).** Com `DEMO=1` o app nunca abre o banco de verdade e nunca recebe conector. Procure caminho novo que ignora o `DEMO`, que abre o banco real, que chama Trello, Teable ou n8n, ou que exige variável que a demonstração não tem. Funcionalidade que depende de conector precisa degradar com elegância, e a senha da demonstração é a única exceção de acesso (ADR 0010).

**Escrita nos conectores.** Trello, Teable e n8n só recebem escrita nos fluxos autorizados (ADR 0006, ADR 0013); em todo o resto, leitura. Escrita nova, método `PUT`/`POST`/`DELETE` num cliente de conector, ou fluxo que escreve sem o gatilho do usuário. Sem o conector configurado, o PROMeiro tem de seguir funcionando (ADR 0013).

**O resto do básico.** Injeção (SQL, comando, caminho com `..`), XSS, SSRF, upload e caminho de arquivo, autenticação e sessão, CORS, dado sensível em log ou em erro devolvido à tela.

**Vazamento de funcionalidade atrás de bloqueio.** Funcionalidade que devia ficar atrás de papel, flag, `DEMO` ou etapa (rótulos `etapa:*`) e que ficou acessível por outro caminho: rota direta, outra tela, a API.

## Quebra intencional

Se o achado de risco alto é justamente o objetivo do trabalho (remover uma funcionalidade ou uma salvaguarda) e o escopo é bem delimitado, não gaste o tempo do usuário com ele. Aponte se parecer que ele não pesou todas as consequências, ou se a mudança parecer maliciosa.

## Não exagere

Prioridade alta que não é alta faz o usuário parar de ouvir. Calibre cada severidade com honestidade. Siga o problema de ponta a ponta, da tela ao servidor e ao banco, até ter confiança total antes de apontar.

## Regras críticas

- **Pesquisa terminada.** Nunca apresente um achado com a pesquisa pela metade ("o cliente tem o problema X, mas se o servidor tratar, está certo"): se o código do servidor está aqui, leia e confirme.
- **Olhos frescos primeiro.** Termine a auditoria independente antes de olhar qualquer discussão de PR.
- Rigor extremo, cuidado e atenção: nada pode escapar.

## PR e BugBot (opcional)

Só quando **houver PR** da branch e você tiver achado de risco médio ou alto, depois da auditoria. Leia a discussão com `gh api` REST (o `gh pr` não funciona aqui): `gh api repos/jmbillard/TEXTAO/pulls/<n>/comments`, `.../pulls/<n>/reviews` e `.../issues/<n>/comments`. Se o BugBot ou outra pessoa achou algo que você perdeu, avalie se vale; se achou o mesmo, veja o que mais aproveitar. Marque no relatório o que veio de lá. Sem PR, pule este passo.

## A saída

Para o gestor levar ao usuário. Cada achado traz **severidade**, **arquivo:linha**, a **evidência** (o caminho seguido, de ponta a ponta) e a **sugestão**, em português, do mais grave ao mais leve. Nenhum vira ticket nem correção sem a aprovação do usuário.

**Pronto quando:** cada linha adicionada ou modificada do diff foi lida, cada risco da seção "Os riscos do PROMeiro" foi respondido (mesmo que seja "não se aplica", com o motivo em uma linha) e o relatório diz de que ponto de partida o diff foi tirado.
