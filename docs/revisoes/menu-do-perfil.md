# Revisões do protótipo: o menu do perfil e as Preferências

A checklist de UI do menu do perfil enxuto e da página Configuração › Preferências, tirada da alternativa B do
protótipo `menu-do-perfil`, que o usuário aprovou (o protótipo foi apagado depois de implementado). Ela confere só o que se vê e o que se faz. As regras ficam nos
verbetes **Configuração**, **Preferências** e **Preferências da pessoa** do `GLOSSARY.md`.

## Componentes

- [x] `MenuDoPerfil` é peça nova da vitrine. O `Perfil` saiu da `Biblioteca` para o `MenuDoPerfil.tsx` e passou a
  montar o `MenuDoPerfil`.
- [x] `PaginaDasPreferencias` é peça nova da vitrine, montada com as peças da Configuração: `CabecaDaPagina`,
  `SecaoDaConfiguracao`, `SeletorComIcones` e `Interruptor`.

## Decisões do usuário

- [x] O menu fica com o seletor de Tema.
- [x] As Preferências são a primeira página da coluna da Configuração; o "Configuração" do administrador abre nelas.
- [x] Quem entra abre a Configuração e vê só as páginas que pode; o Convidado vê só as Preferências.
- [x] Cada preferência fica no mesmo lugar e com a mesma chave de antes; só muda onde se mexe nela.

## Menu do perfil

- [x] De cima para baixo: o nome e o e-mail, com o "Sair" na mesma linha, à direita; os papéis; o Tema, sem título;
  o "Tour desta tela"; os Atalhos, com a tecla "?" na ponta, nas telas que têm atalhos e menos no celular (decisão do
  usuário, 29/12/2026, #645: o "?" do canto da tela saiu; a tecla e o Ctrl+/ continuam); os Filmes, na barra do Redator e do Editor, como antes; as linhas Configuração (ou, para quem
  não vê outra página, Preferências; nunca as duas) e Vitrine, sem descrição.
- [x] Com a bolinha de novidade nas Pessoas, a linha Configuração abre a página Pessoas; sem ela, a primeira página.
- [x] Saem do menu: a frase da conta da empresa, o título "Fora das áreas", a Correção de grafia, a Textura, o
  Estilo, o código das versões, os enfeites, a cor e o cursor.
- [x] A Correção de grafia continua em Configuração › Edição e em `#/configuracao/grafia`, só com o servidor.

## Página Preferências

- [x] A cabeça "Preferências", com "cada pessoa, as suas".
- [x] Aparência: o Tema e, ao lado, o Estilo (na `EscolhaNoBalao`, na mesma altura do Tema e com o balão alinhado à
  pílula); embaixo, a Textura do papel no interruptor. As opções do Tema ficam juntas (o seletor não se estica até a
  ponta).
- [x] O Tema escolhido no menu aparece na página na hora, com as duas abertas.
- [x] Na tela: o código das versões e os Enfeites de Natal, cada um num interruptor.
- [x] Sua cor e seu cursor: a amostra, as cores, os 16 cursores com nome e as duas caixas de marcar.
- [x] No celular, as Preferências aparecem na lista da Configuração e abrem com o "‹ Configuração".
- [x] Abre também no navegador sem servidor.
