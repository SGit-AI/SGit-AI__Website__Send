*<https://send.sgit.ai/pt/learn/vaults-and-keys/> · send.sgit.ai v0.2.70*

# Cofres e chaves, send.sgit.ai

> O que é um cofre, o único segredo e as chaves que se tiram dele, quais se podem partilhar e quais nunca, onde deve viver cada tipo de chave, e o que fazer quando uma se perde.

---

# Cofres e chaves

*Em histórias em desenhos: [Uma pasta que se lembra](/storyboards/a-folder-that-remembers/) (em inglês) e [Onde vivem as chaves](/storyboards/where-the-keys-live/) (em inglês).*

## O que é um cofre

Um cofre é uma pasta de ficheiros, encriptada no teu navegador, com versões como no git: cada mudança é um commit, a história fica guardada, dois aparelhos podem trabalhar nele e juntar o que fizeram, e num portátil podes fazer um `sgit clone` dele. O send.sgraph.ai já enviava ficheiros; o que não tinha, e o que travava as pessoas, era um sítio para guardar as chaves dos cofres e uma maneira de pôr ficheiros em cofres a partir da página. Este site tem as duas coisas.

## Um só segredo, e as chaves que se tiram dele

ChaveO que levaParecePode ser partilhada

**A chave do cofre**ler e escrever`sgit_private_vault_<passphrase>:<vault id>`**nunca**: nem num link, nem numa página, nem num chat, nem num repositório

**A chave de leitura**só ler: quem a tiver consegue ler tudo o que está no cofre, e também todas as versões`sgit_public_read_<64 hex>:<vault id>`sim, com pessoas que podem ler tudo: é isto que leva um link para partilhar

**A chave de escrita**o que o servidor verifica antes de aceitar uma mudançanunca é mostrada; tira-se das palavras secretas, é enviada num cabeçalho, e guardada como hashnão

A chave de leitura tira-se da chave do cofre num só sentido, por isso uma chave de leitura nunca pode voltar a dar acesso para escrever. O número do cofre, depois dos dois pontos, é o endereço, e é público. [A página do sgit.ai sobre credenciais](https://sgit.ai/docs/credentials.html) tem os prefixos, e porque é que a palavra que está neles importa.

## Onde deve viver cada tipo de chave

ChaveHoje, neste siteO melhor sítio

Chaves de cofres[Chaves](/pt/keys/), em texto simples, por aparelho; exporta para as mudar de sítioum gestor de palavras-passe; [secrets.sgit.ai](https://secrets.sgit.ai), o porta-chaves que abre com uma chave-passe, quando sair; um cofre de registo onde só se pode acrescentar, como [a página do sgit.ai sobre a gestão de chaves](https://sgit.ai/docs/key-management.html) descreve

Chaves de leituraChaves, e nos links que dásqualquer sítio onde todos possam ler o cofre inteiro

Chaves de enviosChaves, com o segredo para apagaro mesmo; acabam com o envio

Chaves de acessoChaves, por servidorum gestor de palavras-passe

## A tua própria chave, para receber

As outras chaves desta página abrem um cofre ou um ficheiro. [A tua própria chave](/pt/keys/#yours) é diferente: outras pessoas encriptam coisas para ela, e só tu as abres. O teu navegador guarda-a à parte do porta-chaves, por isso não vai na exportação. Fora de uma persona está numa forma que nenhuma página consegue copiar para fora, e a única cópia é a de segurança, que guardas no momento em que fazes a chave. Numa persona pode ser copiada para fora, para que a persona possa mudar de sítio. [Quem o consegue abrir](/pt/learn/#who) explica como se usa.

As chaves públicas das outras pessoas são os [teus contactos](/pt/contacts/). Também ficam neste navegador, e não são secretas. O que importa é que cada uma seja a certa, por isso compara uma vez o texto mais comprido com a pessoa. Para experimentares o caminho todo sem nada verdadeiro, há três [agentes de teste](/test-agents/) (em inglês), com chaves privadas que publicamos de propósito.

## Quando uma chave se perde

Não há maneira de a repor. Num cofre cuja chave se perdeu já não se pode escrever; se ainda houver uma chave de leitura, pode continuar a ser lido e clonado, e o que lá está copiado para um cofre novo. Um envio cuja chave se perdeu está perdido. A tua própria chave só volta da cópia de segurança e com as palavras que a abrem. É este o preço de o servidor nunca ter uma chave, e é por isso que existe o porta-chaves: uma chave que está escrita nalgum lado é uma chave que não se perdeu.

## Quando uma chave vai parar às mãos erradas

Se for uma chave de leitura, o que está no cofre fica tão público como o sítio onde ela foi parar; pará-la não volta atrás no tempo, porque quem já foi buscar os objetos fica com eles. Se for a chave do cofre, é preciso trocar: faz um cofre novo, copia os ficheiros, partilha a nova chave de leitura, e deixa de usar o antigo. [Chaves](/pt/keys/) pode parar um envio, o que o apaga do servidor, se foi enviado deste aparelho.

## O sgit, num portátil

`pip install sgit-ai
sgit clone sgit_public_read_…:vaultid        # read-only, every file and every commit
sgit clone sgit_private_vault_…:vaultid      # read and write
sgit commit "added the report" && sgit push  # then open it here again: the browser and the CLI are two clones of one vault`

[sgit.ai](https://sgit.ai) é a documentação da linha de comandos e do formato dos cofres.
