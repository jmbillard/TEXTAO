# Os caminhos seguem o acervo da atração

O card "S.TARDE 3/12" ficou ligado ao filme do dia pela grade (#324). Desde o #312, o card ligado a um filme usava os
caminhos do filme sem olhar a atração: a saída e o projeto passaram a apontar para `…\FILMES\TITULOS\_C_\…`, enquanto
as bases continuavam as da Sessão da Tarde. Só que a Sessão da Tarde é um template vertical, sem identidade própria do
filme: a arte dela mora nas pastas da atração, que já estão no cadastro.

A regra já existia, mas os caminhos não a usavam: a coluna **`acervo`** das atrações (#53). Ela passa a ser a fonte
também dos caminhos do card:

- **do filme** (Tela Quente, Supercine, Sessão de Sábado…): a saída e o projeto são os do filme ligado;
- **próprio** (a Sessão da Tarde) e **sem acervo**: ficam as pastas da atração. O filme continua ligado e dá o pôster;
- o **card do próprio filme** (o da prévia) continua com os caminhos do filme, qualquer que seja a atração;
- o card ligado a um filme cuja atração não está no cadastro continua com os do filme (é o único caminho que ele tem).

A decisão é uma só, no servidor (`pastasSaoDoFilme`, que `pastasDaProducao` usa), para o card aberto, para o Hoje e
para o "pronto para abrir" do Padeiro (#397). O navegador segue o que vem:
as pastas com `doFilme` são as do filme (e a tela diz "do filme"); sem ele, são as da atração.

**Consequências:** mudar o acervo de uma atração na Configuração muda os caminhos dos cards dela ligados a filmes. Uma
sessão nova de filme precisa do acervo "do filme" no cadastro para usar as pastas do filme; sem valor, vale "próprio".
