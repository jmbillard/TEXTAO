# Revisões do protótipo: o menu do perfil e as Preferências

A checklist de UI do menu do perfil enxuto e da página Configuração › Preferências, tirada da alternativa B do
protótipo `menu-do-perfil`, que o usuário aprovou. Ela confere só o que se vê e o que se faz. As regras ficam nos
verbetes **Configuração** e **Preferências da pessoa** do `GLOSSARY.md`.

## Componentes

- [x] `MenuDoPerfil` é peça nova da vitrine e substitui o `Perfil` antigo da `Biblioteca` (não é cópia).
- [x] `PaginaDasPreferencias` é peça nova da vitrine, montada com as peças da Configuração: `CabecaDaPagina`,
  `SecaoDaConfiguracao`, `SeletorComIcones` e `Interruptor`.

## Decisões do usuário

- [x] O menu fica com o seletor de Tema.
- [x] As Preferências são a primeira página da coluna da Configuração; o "Configuração" do administrador abre nelas.
- [x] Quem entra abre a Configuração e vê só as páginas que pode; o Convidado vê só as Preferências.
- [x] Cada preferência fica no mesmo lugar e com a mesma chave de antes; só muda onde se mexe nela.

## Menu do perfil

- [x] De cima para baixo: o nome e o e-mail, com o "Sair" na mesma linha, à direita; os papéis; o Tema, sem título;
  o "Tour desta tela"; as linhas Preferências, Configuração e Vitrine, sem descrição.
- [x] Saem do menu: a frase da conta da empresa, o título "Fora das áreas", a Correção de grafia, a Textura, o
  Estilo, o código das versões, os enfeites, a cor e o cursor.
- [x] A Correção de grafia continua em Configuração › Edição e em `#/configuracao/grafia`.

## Página Preferências

- [x] A cabeça "Preferências", com "cada pessoa, as suas".
- [x] Aparência: o Tema, a Textura do papel e o Estilo, com as opções juntas (o seletor não se estica até a ponta).
- [x] Na tela: o código das versões e os Enfeites de Natal, cada um num interruptor.
- [x] Sua cor e seu cursor: a amostra, as cores, os 16 cursores com nome e as duas caixas de marcar.
- [x] No celular, as Preferências aparecem na lista da Configuração e abrem com o "‹ Configuração".
- [x] Abre também no navegador sem servidor.
