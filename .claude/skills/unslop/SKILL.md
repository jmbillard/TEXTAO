---
name: unslop
description: Tira os vícios de escrita de IA de todo texto que você escreve: relatório ao usuário, mensagem de commit, corpo de issue e de comentário, documento (`docs/`, GLOSSARY, ADR), texto de tela novo e briefing para agente. Use antes de entregar qualquer texto, ou quando o usuário pedir para "tirar o cheiro de IA".
---

# Tirar o vício de IA do texto

Adaptada da skill `unslop` do Cursor (`cursor/plugins`, `pstack/skills/unslop`), licença MIT: o crédito é do Cursor, a adaptação é nossa. É a irmã da `deslop`, que cuida do código; esta cuida do texto.

Passe o texto pelas regras abaixo e reescreva o que bater. Preserve o sentido e o tom que o texto pede.

Os números das regras são ids estáveis, citados por outras skills. Regra removida deixa o buraco.

Em texto que a pessoa vê na tela, a regra de UI do `CLAUDE.md` e o `GLOSSARY.md` prevalecem sobre estas regras. As regras 17 (títulos só com a primeira maiúscula) e 19 (aspas retas) valem para texto novo: não reescreva texto de tela existente só por causa delas.

3. Sem oração de gerúndio no fim que não acrescenta fato ("destacando…", "garantindo…", "refletindo…").
5. Sem atribuição vaga ("especialistas acreditam", "dizem que"). Nomeie a fonte ou apague.
7. Sem vocabulário de IA: além disso, ademais, crucial, fundamental, essencial, aprimorar, fomentar, cenário, panorama, robusto, vibrante, destacar, evidenciar, mergulhar, testemunho de, sublinhar, rico em.
8. Escreva "é" ou "tem", não "serve como", "se destaca como", "conta com", "apresenta", "possui".
9. Sem "não apenas X, mas também Y". Diga o ponto.
10. Não force ideias em três.
11. Um nome por coisa. Repita o nome em vez de trocar por sinônimo.
12. Sem "de X a Y" quando X e Y não estão numa escala real.
13. Sem travessão, meia-risca nem hífen no lugar de travessão, e sem parênteses no lugar dele. Use ponto ou vírgula.
14. Dois-pontos vão antes de uma lista ou de um exemplo, nunca no meio da frase como conector.
15. Não ponha em negrito todo nome próprio ou sigla.
16. Sem rótulo em negrito com dois-pontos que repete a linha ("**Desempenho:** o desempenho melhorou…"). Abertura em negrito que termina em ponto e traz detalhe novo está certa.
17. Títulos só com a primeira letra maiúscula (e nomes próprios).
18. Sem emoji decorativo.
19. Aspas retas.
20. Sem frases de chatbot ("Espero ter ajudado!", "Me avise se…", "Fico à disposição").
22. Sem abertura de elogio ou concordância ("Ótima pergunta!", "Você tem toda razão"). Responda direto.
23. Corte enchimento. "A fim de" vira "para". Apague "vale ressaltar que", "é importante notar que", "cabe destacar que".
24. No máximo uma ressalva, e com "pode".
25. Sem conclusão genérica. Diga o plano ou o fato específico.
26. Sem substantivo de metáfora abstrata: substrato, cunha, vetor, nexo, primitiva, arcabouço, superfície, andaime, paradigma, catraca, norte, motor de crescimento. Use a palavra concreta.
27. Diga o que faz, não como soa. Nomeie o mecanismo ou o número. Corte a frase que apareceria igual na documentação de outro projeto.
28. Uma ideia por frase. Divida a frase que o leitor precisa reler.
29. Voz ativa. Nomeie quem age, salvo se for desconhecido ou não importar.
30. Corte advérbios ou use um verbo mais forte. Dê o número.
31. Use a palavra simples: "usar", não "utilizar" nem "alavancar".
32. Sem metáfora, aforismo, código personificado ou verbo figurado onde existe frase literal.
33. Escreva frases inteiras, com artigos e verbos. Escreva por extenso as setas e as abreviações.

## Onde vale

Todo texto que sai da sua mão: o relatório ao usuário, a mensagem de commit, o corpo de issue e de comentário, os documentos (`docs/`, `GLOSSARY.md`, ADR), o texto de tela novo e o briefing para outro agente. Passe a skill no texto pronto, antes de entregar.
