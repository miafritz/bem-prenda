BEM PRENDADA: GUIA DO SITE


COMO ABRIR NO COMPUTADOR

Abra a pasta no VS Code e inicie o Live Server no index.html.
Com dois cliques no arquivo não funciona: o navegador não deixa ler os dados.


ANTES DE PUBLICAR

1. WhatsApp
   Em data/configuracoes.json, preencha "whatsapp".
   Exemplo: "whatsapp": "51 99999-9999"

2. Foto na prévia do link
   Em index.html e em montar-pedido.html, troque
   https://SEU-SITE.com.br pelo endereço do site.

3. Foto da Nossa história
   Substitua o arquivo img/nossa-historia.png por uma foto de vocês,
   com esse mesmo nome.


COMO ADICIONAR UM SABOR

Abra data/produtos.json e ache a lista:

   "recheios"   recheios de bolo
   "massas"     massas de bolo
   "sabores"    docinhos (uma lista dos tradicionais, outra dos gourmet)

Copie uma linha, cole embaixo e troque o nome.
Toda linha termina com vírgula, menos a última:

   ANTES              DEPOIS
   "Beijinho",        "Beijinho",
   "Casadinho"        "Casadinho",
                      "Cajuzinho"

Salve o arquivo e atualize a página.
Se faltar uma vírgula, a página de pedido mostra a linha do erro.


COMO MUDAR UM PREÇO

Também em data/produtos.json. O preço vai sem aspas, com ponto nos centavos:

   35       soma R$ 35 no total
   97.50    soma R$ 97,50 no total
   0        já está incluso
   null     aparece como "sob consulta"


BOLO SIMPLES OU DE FESTA

Quem define é a decoração escolhida pelo cliente, não a quantidade de
recheios. As opções ficam em "decoracoes", no data/produtos.json.

Para aceitar bolo com 1 recheio, troque "minimo": 2 por "minimo": 1
em "quantidadeDeRecheios".


O QUE TEM EM CADA ARQUIVO

   index.html                página inicial
   montar-pedido.html        página de pedido
   data/produtos.json        sabores, tamanhos e preços
   data/configuracoes.json   WhatsApp, nome da marca e prazo mínimo
   data/categorias.json      filtros do cardápio (só aparece categoria com card)
   img/                      foto da história, prévia do link e ícone
