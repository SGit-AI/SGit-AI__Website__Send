*<https://send.sgit.ai/pt/learn/> · send.sgit.ai v0.2.65*

# Como funciona: o teu ficheiro é encriptado no teu navegador, send.sgit.ai

> O que acontece a um ficheiro entre o sítio onde o largas e quem o recebe, passo a passo, com o que cada parte tem em cada passo.

---

# Como funciona

*Numa história em desenhos: [Envia um ficheiro e guarda a chave.](/storyboards/send-a-file/) (em inglês), nove desenhos, sem precisares de saber criptografia.*

*Em imagens: [As letras são a mensagem](/pt/learn/letters/), como um cartão leva uma mensagem encriptada nas letras, e um para abrir.*

*Cartas para uma só chave: [O que é uma carta, e o que ela prova](/pt/learn/what-a-letter-proves/).*

**É a primeira vez?** [Os teus primeiros cinco minutos](/pt/learn/start/) vai passo a passo.

**Alguma coisa não funciona?** [Quando alguma coisa corre mal](/pt/learn/problems/) tem as frases que vês, e o que fazer.

Quatro partes: **tu**, no teu navegador; **quem recebe**, no seu; **o servidor**, que guarda dados encriptados; e **este site**, que dá páginas e código e não recebe nada. Aqui está o que cada parte tem em cada passo.

## Enviar um ficheiro: três caminhos

O teu navegador encripta primeiro o ficheiro, seja qual for o caminho. Depois ele segue:

CaminhoQuem guarda o ficheiro encriptadoPrecisas deAté

**Numa imagem**quem leva a imagem. Nenhum servidor nosso recebe nadanada20 MB

**O teu próprio Google Drive**: [Por que razão usar o Google Drive?](/pt/learn/google-drive/)o teu Drive, até o tirares de lá. O Google não o consegue leruma conta Google100 MB

**Pelo nosso servidor**o servidor, até à data em que acaba. Não o consegue leruma chave de acessomenos de 4 MB

**Um ficheiro numa imagem** está mesmo lá dentro: os pontinhos da imagem são o ficheiro encriptado. Por isso envia-a como ficheiro ou documento. Um chat que faz dela uma fotografia torna-a mais pequena, e então o ficheiro perde-se.

## Pelo nosso servidor, passo a passo

PassoOnde aconteceTu tensO servidor tem

1. Largas um ficheiroo teu navegadoro ficheironada

2. O nome é posto à frente do ficheiro, num envelopeo teu navegadoro ficheiro e o nome, num só bloconada

3. É feita uma chave AES-256-GCM nova, e o bloco é encriptadoo teu navegadora chave, os dados encriptadosnada

4. Os dados encriptados são enviados: criar, enviar, concluirdo teu navegador para o servidora chaveos dados encriptados, o tamanho, a hora, um hash do IP, um tipo de ficheiro que é igual para todos

5. É desenhada uma imagem com o endereço do ficheiro e a chave. Um link com os dois só é feito quando o pedeso teu navegadora imagemnada

6. Entregas a imagem, por onde quiseresde ti para quem recebea imagem, e a chave nas tuas chavesos dados encriptados

7. Quem recebe abre-o: descarregar, desencriptar, tirar do envelopeo navegador de quem recebeos dados encriptados, e quantas vezes foi descarregado

O servidor não conseguiu ler o ficheiro em nenhum passo, e nunca soube o nome dele. [Segurança: o que o servidor vê](/pt/learn/security/) é a lista completa.

## Quem o consegue abrir

Escolhes isso em [Enviar](/pt/send/), para um ficheiro e para um segredo. Um segredo vai em duas imagens a partir de [Partilhar um segredo](/secret/share/?lang=pt). Entregas uma imagem. Um segredo está lá dentro, encriptado. Para um ficheiro no Google Drive ou no nosso servidor, a imagem tem o endereço do ficheiro encriptado, e a chave. Um ficheiro numa imagem está ele próprio lá dentro. Depois de um ficheiro ser enviado ainda podes mudar isto, e nada é enviado outra vez.

**Ou em duas partes:** um link num chat, só com o endereço do ficheiro, e uma imagem com a chave noutro. Cada um deles, sozinho, não abre nada.

QuemComo a chave está na imagemO que precisa de ter

Quem a tivera própria chavea imagem

Quem tiver as duas imagensa chave está numa segunda imagemas duas imagens, que tu envias em dois chats diferentes

Uma só pessoa, com a chave delaa chave, encriptada para a chave pública dessa pessoaa imagem, e o navegador que tem a sua chave privada

- **Quem a tiver** é o mais simples. O serviço de chat ou de e-mail que leva a imagem muitas vezes também a consegue abrir.
- **Duas imagens** protegem mais, quando vão em dois chats diferentes. No mesmo chat, duas não protegem mais do que uma.
- **Uma pessoa** faz uma chave uma só vez, em [Chaves](/pt/keys/). Tem duas metades. A metade pública é uma chave que dá a toda a gente, numa imagem. A metade privada é a única coisa que abre, e fica no seu navegador. Se limpar o navegador e não tiver cópia de segurança, o que foi encriptado para essa pessoa fica encriptado.
- **É mesmo a chave dessa pessoa?** Quem conseguir mudar o link que te enviaram pode pôr lá outra chave. Por isso compara a impressão digital com essa pessoa, numa chamada. É curta: `sha256:` e 16 letras e algarismos.
- **Quem enviou isto?** Toda a gente que tem a metade pública de alguém pode encriptar uma coisa para essa pessoa. Depois de trocares chaves com alguém ("Trocar chaves com alguém" na [página inicial](/pt/)), o que lhe envias também vai assinado com a tua chave, e a página dessa pessoa diz de quem é, e se ela comparou a tua chave. Quando o teu navegador não consegue assinar, diz isso, e vai sem assinatura. Sem assinatura, nada diz quem enviou.

## Enviar um segredo

Um segredo é curto, por isso cabe numa imagem. O teu navegador encripta-o, e desenha uma imagem com o segredo encriptado: as marcas pequenas e coloridas do desenho são o segredo, por exemplo no anel de Saturno, ou nas asas de uma borboleta. A própria imagem diz que cor quer dizer o quê, onde começar e em que sentido seguir. Envias a imagem em qualquer chat, com o endereço simples da página que a abre. Nós não recebemos nada e não guardamos nada. Quem receber a imagem consegue lê-la. O serviço de chat ou de e-mail que a leva também, a não ser que o chat seja encriptado de ponta a ponta, e quem tiver as cópias de segurança dele também. Para que não a leiam, envia duas imagens em dois chats diferentes, ou encripta para uma só pessoa com a chave dela. **Nunca pomos um segredo num link.** Um link fica no histórico de um navegador, e um chat pode cortá-lo. Para quem não consegue ver uma imagem, e para um agente, há o mesmo em texto encriptado para colar.

Uma imagem da página Enviar tem lugar para 1500 bytes, cerca de 1500 letras simples. Para mais do que isso, envia um ficheiro. Os links com um segredo lá dentro, feitos antes de 23 de dezembro de 2026, ainda abrem, até à data em que acabam.

Uma chave de acesso para enviar ficheiros também pode ir numa imagem: [Dar uma chave de acesso a alguém](/keys/access-card/) (em inglês). Vai sempre encriptada, e a nossa página pergunta antes de um navegador ficar com ela.

Ninguém pode retirar um segredo. Podes escolher uma data em que acaba, e depois dela a nossa página recusa abri-lo. Isso é visto só pelo relógio do aparelho que o abre, por isso é uma ajuda e não uma garantia.

## Enviar antes para um cofre

Os passos 1 a 3 são os mesmos, para cada ficheiro. Em vez de um só envio, os ficheiros são juntos a um cofre: cada ficheiro passa a ser um objeto encriptado, a própria lista da pasta é encriptada entrada a entrada, um commit aponta para a árvore, e tudo é publicado com um compare-and-swap, para que dois aparelhos nunca escrevam um por cima do outro. O link leva a **chave de leitura**, tirada da chave do cofre num só sentido: abre todos os ficheiros e todas as versões, e não pode mudar nada. A **chave do cofre** fica entre [as tuas chaves](/pt/keys/). [Cofres e chaves](/pt/learn/vaults-and-keys/) tem o resto.

## Maneiras de entregar

[Queres enviar uma palavra-passe?](/secret/share/?lang=pt) Em «Mais escolhas», escolhe um modelo e durante quanto tempo a página abre a imagem.

FormaLevaServe para

A imagemo endereço e a chave, ou o próprio ficheiro ou segredoqualquer chat. É o que a página te dá

Um link com a chave`#id/key`, uma chave ao acaso com 43 caracteresum link numa mensagem; um código QR num ecrã

Um código fácil de dizer`river-cloud-3847`: o número do ficheiro e a chave tiram-se os dois deleabrir o que foi enviado antes de 23 de dezembro de 2026. A página Enviar já não faz novos

Um link com uma chave encriptada`#id/s.…`: a chave, encriptada para uma só pessoa, ou com palavras secretas antes da v0.2.46quando outros podem ver o link; [quem o pode abrir](#who)

Um link e uma chave, separados`#id` por um lado, a chave por outroquando um só lado não deve chegar

[Códigos QR e códigos fáceis de dizer](/pt/learn/qr-codes/) explica o que se ganha e o que se perde com cada um.

## O que corre onde

As páginas são deste site. O código que encripta e desencripta é [api.send.sgit.ai](https://api.send.sgit.ai) v0.1.3, fixado pelo endereço, com uma lista do hash de cada ficheiro copiada para este repositório e verificada antes de cada publicação. O servidor é o servidor SG/Send que escolheres em [Definições](/pt/settings/): o que já está pronto a usar em `send.sgraph.ai`, o teu próprio, ou [um em memória no teu portátil](/pt/use/#local).
