# A cópia das artes no card, nada volta ao roteiro

Decisão do usuário (05/12/2026, issue #487, parte da #478). O card passa a ter a **própria cópia das artes** (nome,
tipo, fogo, feita e as alterações), como um anexo vivo. Arte e edição mexem na mesma cópia, que são as **Artes do card**
(#479), e o que um muda chega ao outro. **Nada volta ao roteiro.** Este ADR substitui as regras de volta ao roteiro do
#364, #367, #371, #377 e #387: uma revisão futura não deve propor a volta da ponte que reescrevia o texto, riscava o
nome de antes, marcava "mudou" e sugeria ao redator.

## Contexto

Até aqui, a arte era um dado só, e o nome dela morava também na marca do texto do roteiro (a cópia da fila). Para o
texto e o card não discordarem, a **Mudança de arte** foi crescendo uma cadeia de regras (#364 a #387):

- a mudança vinda do Trello ou do card **reescrevia a marca no texto da cópia da fila**, inclusive pela sala ao vivo
  (#364, #339), e guardava a **versão no histórico** do roteiro por renomeio;
- a arte ganhava o **riscado** do nome de antes na revisão, guardado para todos até a revisão enviar o roteiro
  (#371, #377, #387);
- a revisão mostrava a marca **"mudou"** (#364) e, na linha do tempo, "viu no roteiro a arte que mudou no Trello";
- o escrito do redator recebia uma **sugestão** ("Mudou a arte no Trello", "na lista do card", "na lista da revisão"),
  que o reenvio respeitava até alguém aceitar (#364, #367, #371);
- a arte fora do texto levava o aviso "só no card" (#364), depois retirado da tela (#414, #418).

A cadeia exigia casar a marca do texto com o item do card em todo caso (marca sem id, endereço espalhado, versões,
desfazer, renomeio à mão de volta), e cada caso novo pedia outra regra. O custo era maior que o ganho: o roteiro é do
redator, e a arte do card é trabalho da arte e da edição.

## Decisão

1. **Card → roteiro: nada.** A mudança feita no card, por qualquer pessoa, ou no checklist do Trello muda só a cópia do
   card. O roteiro não é reescrito.
2. **Aviso de leitura.** Na revisão e na escrita, a arte cujo nome no card é diferente do nome no roteiro mostra uma
   dica discreta, só de leitura: "no card: HOJE 22H". A dica some quando o roteiro passa a ter o mesmo nome.
3. **Roteiro → card** (revisão, V2 ou letra):
   - a arte **que ninguém mexeu** no card atualiza sozinha;
   - a arte **mexida no card** fica com o nome do card. A linha do tempo avisa "o roteiro mudou esta arte para X", com
     um **"usar a do roteiro"**;
   - a **arte nova** da V2 entra sozinha no card, com a marca de nova e a linha do tempo, como no reenvio de hoje;
   - a **arte que saiu** do roteiro: se **já foi produzida (feita)**, fica no card, e a linha do tempo diz "saiu do
     roteiro na V2", sem selo na lista; se **não foi produzida**, some do card.
4. **Trello e Teable** seguem a cópia do card.
5. **Legado:** os riscados e as marcas "mudou" que já existem param de aparecer. Os dados ficam guardados, sem
   migração, e os roteiros já enviados não mudam.

## Consequências

- **Sai** a ponte de volta ao roteiro, inteira: a reescrita da marca no texto da cópia da fila (inclusive pela sala ao
  vivo), a versão no histórico por renomeio, o riscado (#371, #377, #387), a marca "mudou" na revisão (#364) e a
  sugestão ao redator (#364, #367). O `daRevisao` e o `renomeou` do núcleo (#480) e o "só no card" (#364) perdem o
  sentido e saem, ou ficam mínimos.
- **Fica o vínculo pelo nome de origem.** Cada arte da cópia guarda o **nome de origem**, que é o nome no roteiro. É ele
  que diz se a arte foi mexida no card (nome diferente do de origem), casa a arte na descida do roteiro e mostra a dica
  de leitura.
- **Continua** a operação única no servidor (de onde, quem, tipo, antes e depois), a linha do tempo, os itens irmãos de
  vários tipos, o fogo e o "qual arte é esta?" do Trello, agora para casar o item do checklist com a arte da cópia.
- **O legado para de aparecer, sem migração.** Os riscados e as marcas "mudou" já gravados deixam de ser lidos pela
  tela; os dados ficam guardados e os roteiros já enviados não mudam.
- O que o redator escreve e o que a arte produz podem ficar diferentes por um tempo; a dica de leitura (regra 2) e o
  aviso da linha do tempo (regra 3) são o único sinal, de propósito.

**Opções consideradas.** Manter a ponte e só simplificar os casos (a cadeia do #364 ao #387) foi rejeitado: cada ajuste
pedia outro. Fazer o card seguir sempre o roteiro foi rejeitado: apagaria o que a arte já mexeu no card.
