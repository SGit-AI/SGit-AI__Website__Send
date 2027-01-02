*<https://send.sgit.ai/pt/tools/read-a-key/> · send.sgit.ai v0.2.87*

# Ler uma chave: o tipo, o tamanho e a impressão digital, send.sgit.ai

> Cola uma chave pública, PEM, OpenSSH ou JWK, e vê de que tipo é, que tamanho tem, e a sua impressão digital. Verifica se duas chaves são iguais. Grátis*, no teu navegador. Nada do que escreves ou fazes é enviado ou guardado, sem anúncios.

---

[Todas as ferramentas](/pt/tools/)
[Cartão](/pt/tools/cards/)[Palavra-passe](/pt/tools/password/)[Palavras secretas](/pt/tools/passphrase/)[Par de chaves](/pt/tools/key-pair/)[Ler uma chave](/pt/tools/read-a-key/)[UUID](/pt/tools/uuid/)[Fotografia](/pt/tools/photo-data/)[Dentro de uma imagem](/pt/tools/see-inside/)[Mais pequena](/pt/tools/smaller-photo/)[Tapar](/pt/tools/cover-part-of-a-picture/)[Recortar](/pt/tools/crop-a-photo/)

# Ler uma chave

Que chave é esta, e é igual a outra?

Esta página precisa de JavaScript, porque lê a chave no teu navegador. Liga-o e carrega a página de novo.

##
Cola uma chave pública

Escolher um ficheiro ou uma imagem

##
Compara-a com outra chave

Escolher outro ficheiro ou imagem

## O Send consegue encriptar uma coisa para esta chave

Depois só quem tem essa chave a consegue abrir. Compara primeiro com essa pessoa a impressão digital mais comprida, numa chamada. Um clique leva a chave para lá, já com essa pessoa escolhida. Vai numa nota deste separador, nunca num endereço.

Encriptar uma coisa para ela

Esvaziar as duas caixas

## Como posso comparar duas chaves públicas?

Cola uma chave pública em cada caixa. O resultado indica se são iguais. Não te diz a quem pertencem.

## O que lê

- PEM, o texto que começa por `-----BEGIN PUBLIC KEY-----`, e o mesmo num ficheiro DER

- uma linha de OpenSSH, como `ssh-ed25519` ou `ssh-rsa`

- um JWK, o ficheiro que o sgit dá, e um link ou uma imagem do Send com uma chave pública

Não lê chaves PGP, nem a chave dentro de um certificado.

## O que te diz uma impressão digital

É um nome curto para uma chave, feito com SHA-256. A mesma chave tem a mesma impressão digital, em todas as formas. Não diz de quem é a chave. Pede a quem a tem que te leia a mais comprida, numa chamada.

A curta está escrita como o Send e o sgit a escrevem. Quando comparamos duas caixas, comparamos as chaves inteiras.

## Nunca dês uma chave privada

Se colares uma aqui, tiramo-la logo da caixa e não guardamos nada dela. Quando conseguimos, mostramos a impressão digital da metade pública, para veres que chave pública lhe pertence. Essa metade não é secreta.

Nada do que escreves ou fazes é enviado, e nada fica guardado. [Como verificar isso](/pt/tools/#check)

## Tens uma palavra-passe para alguém?

[Envia-a a essa pessoa](/pt/use-cases/send-a-password/), encriptada numa imagem.
