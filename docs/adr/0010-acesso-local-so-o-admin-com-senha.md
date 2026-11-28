# Acesso local: só o admin, com e-mail e senha

Quem abria o PROMeiro direto na rede local, sem o Cloudflare Access, não era identificado; e o servidor aceitava o
cabeçalho `cf-access-authenticated-user-email` sozinho quando o ACCESS_TEAM_DOMAIN e o ACCESS_AUD estavam vazios,
confiando que só o túnel chegava ao container. Pela rede local, qualquer um forjaria esse cabeçalho e entraria como
quem quisesse.

Agora o pedido do Access só vale com o JWT (`Cf-Access-Jwt-Assertion`) de assinatura conferida, e por isso as duas
variáveis passam a ser obrigatórias; sem elas, a partida avisa. Pela rede local, a tela de entrar (o elevador da
espera, com e-mail e senha) deixa passar só o papel **Administrador**. A senha é definida, trocada (com a atual) e
apagada pelo próprio administrador em Configuração › Pessoas. Ela é guardada na tabela `usuarios` com o scrypt nativo
do Node, com sal por senha, e comparada em tempo constante. A entrada abre uma sessão de id aleatório (32 bytes) num
cookie `HttpOnly`, `SameSite=Strict` e `Path=/` (`Secure` por https), com 12 horas renovadas a cada uso. A sessão vale
para as rotas e para o WebSocket, enquanto a pessoa for Administrador e a senha for a mesma com que entrou. O limite
de tentativas vale por IP (o do socket, nunca o `X-Forwarded-For`) e por e-mail, com 3 livres e depois 1 s, 2 s, 4 s…
até 15 minutos. A resposta é a mesma para a senha errada, o e-mail que não existe e quem não é admin.

As sessões e o limite ficam na memória: reiniciar desloga o admin, que entra de novo, e nenhum token de sessão vai
para o banco nem para o backup. O cabeçalho do Access sem JWT e o `PERFIL_LOCAL` valem só no modo de teste (o vitest,
com NODE_ENV=test, e os e2e) ou com `DESENVOLVIMENTO=1` fora da imagem de produção, que dá um aviso alto na partida.

**Consequências:** no Portainer, o ACCESS_TEAM_DOMAIN e o ACCESS_AUD precisam estar preenchidos, e o `PERFIL_LOCAL`
pode sair. As rotas públicas (o Padeiro, `/api/publico/*`, o aviso do Trello) continuam com os tokens delas.
