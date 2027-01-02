*<https://send.sgit.ai/pt/tools/key-pair/> · send.sgit.ai v0.2.88*

# Fazer um par de chaves: uma chave pública e uma chave privada, send.sgit.ai

> Cria uma chave pública e uma chave privada no teu navegador, RSA de 4096 bits ou ECDSA P-256, em ficheiros PEM com a sua impressão digital. Grátis*. Nada do que escreves ou fazes é enviado ou guardado, sem anúncios, sem conta.

---

[Todas as ferramentas](/pt/tools/)
[Cartão](/pt/tools/cards/)[Palavra-passe](/pt/tools/password/)[Palavras secretas](/pt/tools/passphrase/)[Par de chaves](/pt/tools/key-pair/)[Ler uma chave](/pt/tools/read-a-key/)[UUID](/pt/tools/uuid/)[Fotografia](/pt/tools/photo-data/)[Dentro de uma imagem](/pt/tools/see-inside/)[Mais pequena](/pt/tools/smaller-photo/)[Tapar](/pt/tools/cover-part-of-a-picture/)[Recortar](/pt/tools/crop-a-photo/)

# Fazer um par de chaves

Duas chaves que pertencem uma à outra: uma chave pública que dás, e uma chave privada que guardas.

Esta página precisa de JavaScript, porque faz as chaves no teu navegador. Liga-o e carrega a página de novo.

Para que é?

**Para encriptar e abrir** As pessoas encriptam uma coisa com a tua chave pública, e só a tua chave privada a abre. RSA, 4096 bits. É o tipo que o Send usa.

**Para assinar** Assinas com a tua chave privada, e as pessoas verificam com a tua chave pública. ECDSA, P-256.

Fazer o meu par de chaves

## O teu par de chaves está feito

Impressão digital, o nome deste par

Mais comprida, para comparar numa chamada

## A chave pública

Dá-a a quem quiseres. Não é secreta.

Copiar a chave pública
Guardar num ficheiro

## A chave privada

**Só para ti.** Quem a tiver consegue abrir tudo o que foi encriptado para ti. Quem a tiver consegue assinar em teu nome. Mais ninguém a pode ter, e ninguém precisa de ta pedir.

Guarda-a agora. Quando esta página se fecha, desaparece, e nós não a conseguimos trazer de volta.

Guardá-la, encriptada com palavras
Mostrar a chave privada

1. Escreve estas palavras, ou põe-nas num gestor de palavras-passe. Abrem a cópia de segurança.

2. Guarda o ficheiro, num sítio diferente do das palavras.

Guardar a cópia de segurança

Esta é a própria chave, sem encriptar. Ninguém pode ver o teu ecrã agora.

Copiar a chave privada
Guardar sem encriptar

## Usá-la no Send

Assim as pessoas podem enviar-te uma coisa que só tu consegues abrir. Primeiro guarda a cópia de segurança acima, encriptada com palavras. Depois um clique leva a chave para a página Chaves, ainda encriptada. Essa página pede as palavras uma vez, e guarda a chave neste navegador. Depois recebes a tua chave pública, uma imagem para dares.

Guardá-la no Send

Guarda primeiro a cópia de segurança.

## E agora?

O Send não usa chaves para assinar. Este par funciona com programas que leem ficheiros PEM, como o openssl.

Fazer outro par de chaves

## Qual das chaves devo enviar a outra pessoa?

Escolhe «Copiar a chave pública». Guarda a chave privada só para ti.

## Como se faz

O teu navegador faz as duas chaves, com os seus próprios números ao acaso. Escrevemo-las em texto na forma habitual, PEM: `PUBLIC KEY` e `PRIVATE KEY` (PKCS #8). O openssl lê-as, e o par RSA é do tipo que o sgit faz.

A impressão digital é um nome curto para o par, feito a partir da chave pública com SHA-256. É a chave certa? Compara a mais comprida, numa chamada.

Esta página não faz chaves SSH nem PGP. Para SSH, o `ssh-keygen` no teu próprio computador faz isso.

Nada do que escreves ou fazes é enviado, e nada fica guardado. O teu navegador pergunta antes de sair desta página quando não guardaste a chave privada. [Como verificar que nada do que fazes é enviado](/pt/tools/#check)

## Tens uma coisa para outra pessoa?

Uma chave privada nunca é para outra pessoa. Uma palavra-passe é: [Envia-a a essa pessoa](/pt/use-cases/send-a-password/), encriptada numa imagem.
