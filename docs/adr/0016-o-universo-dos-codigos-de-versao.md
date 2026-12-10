# O universo dos códigos de versão é configuração, e a pauta manda

Decisão do usuário (03/12/2026, #442): "pode ter uma configuração para criar as versões, a pauta manda, mas escolhe
desse universo de possibilidades pré-setados."

## Contexto

As letras das **versões da chamada** (M, D, P, N, A, H e o MNT) estavam fixas no código. Para criar uma versão nova
(o prólogo, PRO) era preciso mexer no código. A pauta da edição traz entre parênteses, no fim da claquete, também o
que não é versão (INST, GERAL, PIL, TEASER, o nome de um quadro), e o #439 já tinha decidido que o que o PROMeiro não
conhece é nome. Além disso, o código digitado no fim do apelido valia por cima do código da pauta (#152, #334).

## Decisão

1. **O universo é uma configuração.** A Configuração › Edição tem a seção Códigos de versão: cada código com o que
   quer dizer. Os de fábrica são M, D, P, N, A, H, MNT e PRO. Todos da página leem; só o admin cria, muda e tira, com
   a conferência antes de salvar e a linha no histórico. A regra fica em `src/modelo/codigosDeVersao.ts`
   (`lerCodigoDeVersao`), a mesma no servidor e no navegador.
2. **Só vale o código do universo.** A pauta e o texto do roteiro só produzem versões que estão nele. O que está
   fora é nome (título ou complemento), nunca versão. Tirar um código faz a claquete com ele ficar com o código no nome.
3. **As letras do dia combinam; o resto é inteiro.** M, D, P, N, A e H combinam entre si (AH, PNAH), na ordem de
   exibição. MNT, PRO e todo código criado pelo admin são inteiros. DIA, MÊS e MANUT são outras grafias de D, M e MNT.
4. **A pauta manda.** O código da planilha da edição vale sobre o feito à mão no apelido (as versões à mão e o código
   digitado no fim do nome do apelido). Sem o código na pauta, o feito à mão vale sobre o texto do roteiro.

## Consequências

- A chave dos cruzamentos não muda: ela continua tirando qualquer código entre parênteses no fim, conhecido ou não.
- O código criado pelo admin não tem leitura no texto do roteiro: o roteiro só diz as letras do dia.
- O que o PROMeiro já guardou (a claquete, o que foi ao Trello e ao Teable) não muda; só a leitura muda.
