*<https://send.sgit.ai/pt/learn/security/> · send.sgit.ai v0.2.87*

# Segurança, quem o pode abrir e o que o servidor vê, send.sgit.ai

> Quem pode abrir o que envias, o que o servidor consegue ver, o que não consegue, os dois segredos que não se podem confundir, o que custa um código fácil de dizer, e o que este site não promete.

---

# Segurança

## Quem pode abrir o meu ficheiro?

**Quem tiver a imagem ou o link, e aquilo que escolheste para ir com eles.** O serviço de chat ou de e-mail que a leva também o consegue abrir, a não ser que o chat seja encriptado de ponta a ponta, e quem tiver as cópias de segurança dele também. Em duas imagens, precisa das duas. Para uma só pessoa, precisa da chave dessa pessoa. Se não escolheste nenhuma das duas, a imagem ou o link chegam para o abrir, por isso vê bem a quem o envias.

**Encontraste uma falha?** [Diz-nos primeiro](/pt/learn/security/bounty/), e o teu nome fica na lista.

## O que uma fotografia diz

Uma fotografia de um telemóvel tem mais do que se vê: o lugar onde foi tirada, a hora, o telemóvel, números que são só dessa fotografia, e muitas vezes uma pequena pré-visualização que pode mostrar a imagem antes de ser cortada. Antes de uma fotografia ser encriptada, esta página tira tudo isso, se não disseres o contrário, em todos os caminhos por onde um ficheiro vai, e também em cada fotografia de uma pasta ou de vários ficheiros que ela junta num zip. Só guarda o que uma fotografia precisa para ser mostrada, e copia a imagem em si como está: nem um ponto muda, e ficam as cores e o lado que está para cima. Com elas fica o perfil de cor, e alguns dizem o nome do fabricante da câmara ou do ecrã. Uma segunda imagem que um telemóvel junta para ecrãs brilhantes também sai. Uma linha ao lado do ficheiro diz o que saiu, e "Enviar como está" envia antes o original. Um nome como IMG_20261225 também diz a data: a página propõe chamar-lhe photo.jpg, e não obriga.

Funciona com JPEG, PNG e WebP, também quando se mexem, e com HEIC, o tipo que um iPhone faz. Numa HEIC só tira o que conhece e nunca muda a imagem, e pode ficar nela uma pequena pré-visualização: a página diz isso. Uma fotografia que não se lê como devia não é mudada, e a página também diz isso, antes de a enviares. Fotografias AVIF, TIFF, GIF e RAW, e os filmes, também podem ter um lugar: por agora a página só o diz, e envia-os como estão. Um zip que alguém te deu não é aberto, por isso as fotografias lá dentro vão como estavam. Documentos como PDF ou Word podem ter os nomes dos autores, e não são limpos.

## O servidor

*Em histórias em desenhos: [O envelope e o fragmento](/storyboards/the-envelope/) (em inglês) e [O que pode correr mal](/storyboards/what-can-go-wrong/) (em inglês).*

Consegue verNão consegue ver

Os dados encriptados, e o tamanho deles (o do ficheiro mais 28 bytes, num envio)O conteúdo do ficheiro

Quando foi enviado, e quantas vezes foi descarregadoO nome do ficheiro: está dentro dos dados encriptados

Um hash do IP de quem envia, com um sal que muda todos os diasA chave que desencripta: está no fragmento do link

Um tipo de ficheiro, que este site põe sempre como `application/octet-stream`A chave do cofre ou as palavras secretas; guarda um hash da chave de escrita e compara

A tua chave de acesso, em hash, para decidir se podes enviarA quem enviaste o link, as tuas palavras secretas, e para que chave um ficheiro está encriptado

O servidor é um armazém de dados encriptados: cada vez que decide se alguém tem acesso, compara hashes, e nunca guarda uma chave em claro: guarda hashes, e compara com eles a chave de acesso que vem em cada envio. Quem o tomasse por inteiro ficava com dados encriptados e hashes. Isto não é uma função do produto, é o próprio produto, e [a página de segurança do sgit.ai](https://sgit.ai/security/) explica-o do lado do servidor.

## Quem guarda os dados encriptados

Não há nenhuma cópia por encriptar em nenhum servidor. Uma cópia encriptada é guardada por quem a leva:

- **Um segredo ou uma chave de acesso numa imagem:** nós não recebemos nada e não guardamos nada. Quem receber a imagem consegue lê-la. O serviço de chat ou de e-mail que a leva também, a não ser que o chat seja encriptado de ponta a ponta, e quem tiver as cópias de segurança dele também. Para que não a leiam, envia duas imagens em dois chats diferentes, ou encripta para uma só pessoa com a chave dela. Uma chave de acesso vai sempre encriptada.
- **Um ficheiro dentro de uma imagem:** o mesmo. O ficheiro encriptado está na imagem, até 20 MB, e nenhum servidor nosso o recebe.
- **Um ficheiro pelo nosso servidor:** o SG/Send guarda o ficheiro encriptado até ele acabar, e não o consegue ler.
- **Um ficheiro pelo teu próprio Google Drive:** o teu Google Drive guarda o ficheiro encriptado até o tirares de lá, e o Google não o consegue ler.

## Este site

Este site são ficheiros estáticos no GitHub Pages: não tem maneira de receber o corpo de um pedido. O código que encripta e desencripta, com as chaves, os links e os códigos QR, é a versão v0.1.3 da API do Send, de [api.send.sgit.ai](https://api.send.sgit.ai). Este site serve uma cópia dela, igual byte a byte, em /api/v0.1.3/, para uma página não precisar de um segundo endereço. Cada ficheiro tem o seu hash no [manifesto da versão](https://api.send.sgit.ai/v0.1.3/manifest.json), e o teu navegador compara os ficheiros com esses hashes e recusa um que tenha sido mudado. Para comparares tu a cópia: `curl -s https://send.sgit.ai/api/v0.1.3/manifest.json | cmp - <(curl -s https://api.send.sgit.ai/v0.1.3/manifest.json)`, e o SHA-256 de cada ficheiro com a linha dele. Isto precisa do Chrome ou do Edge 127, do Safari 18 ou do Firefox 138, ou mais recentes; um navegador mais antigo corre o código sem esta confirmação. As páginas que têm chaves também têm uma política apertada: não correm nenhum programa de outro lado, e só enviam pedidos ao servidor que escolheste nas Definições e aos endereços de que a página precisa. O código que desenha as [histórias em desenhos](/storyboards/) (em inglês) vem de api.storyboards.sgit.ai. Todos os outros programas vêm deste site, e não estão nessa lista de hashes. O teu navegador guarda as tuas chaves, os teus contactos, os teus emblemas, as tuas definições e o aspeto do site. [Chaves](/pt/keys/) tem um botão que tira tudo isso deste navegador, e diz se alguma coisa ficou. O site também conta visitas, com um número ao acaso neste navegador e sem aquilo que envias: [o que este site conta](/about/privacy/) (em inglês). [Partilhar um segredo](/secret/?lang=pt) não guarda mesmo nada.

**Dentro de outra aplicação, a aplicação também pode ver.** O LinkedIn e algumas outras abrem um link num pequeno navegador seu. Uma aplicação dessas pode ler a página, com o que lá escreves, e nada do que nós fazemos o pode impedir. Abre o Send no teu navegador do costume.

## Um ficheiro no teu próprio Google Drive

[O modelo de ameaças](https://github.com/SovereignWebsite/Issues__Send/blob/dev/issues/send-72/work/threat-model.md) diz o que os nossos dois valores públicos no Google podem fazer, e o que não podem. O nosso próprio agente de segurança leu-o: [o que foi revisto](#review).

QuemRecebe

NósNada: nem ficheiro, nem nome, nem chave, nem sessão. É o teu navegador que fala com o Google

GoogleO ficheiro encriptado, o tamanho e a data, no teu Drive com um nome que não diz nada sobre ele. Também vê quem o vai buscar: o endereço de internet e a hora

O Send, no teu navegadorUma só permissão, para ficheiros feitos com esta entrada no Google. Com ela, o Send não consegue ver o resto do teu Drive. Para o Google, o Send e alguns outros sites nossos são uma só aplicação: cada um consegue ver os ficheiros que os outros fizeram no teu Drive. O Send só muda e apaga os ficheiros que ele próprio fez, e o que tu tiras em [O que está no teu Google Drive](/pt/drive/). Essa página pode pedir mais uma permissão, quando carregas no botão: a pasta escondida que o Google guarda para as nossas aplicações. Vale só para essa página, e é esquecida quando ela se fecha. O Send pede ao Google o teu nome, o teu e-mail e a tua fotografia, só para tos mostrar nesta página. Nós nunca os recebemos, e a página esquece-os quando fecha

Quem tiver o link, ou o endereço que está na imagemO ficheiro encriptado. Só a chave o abre

O que há de bom no Google Drive para isto, e como proteger a tua conta Google: [Porquê o Google Drive?](/pt/learn/google-drive/)

Os nossos outros sites preparados para esta entrada no Google: [`health.sovereignweb.site`](https://health.sovereignweb.site/), [`wellness.health.sovereignweb.site`](https://wellness.health.sovereignweb.site/), [`mykneescore.health.sovereignweb.site`](https://mykneescore.health.sovereignweb.site/), [`metrics.health.sovereignweb.site`](https://metrics.health.sovereignweb.site/), [`supplements.health.sovereignweb.site`](https://supplements.health.sovereignweb.site/), [`health-check.template.sovereignweb.site`](https://health-check.template.sovereignweb.site/).

Mais dois sites nossos também a usam. Pode haver mais endereços no mesmo projeto da Google do que estes.

### Uma persona que guardas no Google Drive

É um ficheiro lá, com as suas chaves, os seus contactos e a lista do que enviou, e **não está encriptado**. A Google consegue lê-lo, e também quem entrar na tua conta Google, e todos os sites que partilham esta entrada. Quem tiver o ficheiro é essa persona: pode ler o que lhe foi enviado, e assinar por ela. Por isso, guarda lá só uma persona para a qual isso não faz mal.

Para a tirares de lá, escolhe «Apagá-la aqui e no Google Drive» em [a tua persona no Google Drive](/pt/login/drive/). Faz uma persona nova se mais alguém a puder ter lido. Depois envia a tua chave nova aos teus contactos, porque ainda têm a antiga.

A sessão fica guardada neste navegador, encriptada com uma chave deste navegador que não se pode copiar para fora, no máximo uma hora, e é apagada quando sais. Assim continua depois de recarregar, e nas outras páginas do Send. Todas as páginas de send.sgit.ai partilham o mesmo armazenamento no teu navegador. As páginas que guardam segredos (Segredo, Chaves, Contactos, Ferramentas) não carregam o código do Google nem lhe conseguem chegar, por isso nunca usam a tua sessão. Uma falha em qualquer página deste site podia usá-la. Desligar faz este navegador esquecê-la logo, em todos os separadores desta persona; no Google acaba sozinha dentro de uma hora. "Acabar com a autorização no Google" tira-a ao Send e aos nossos outros sites que usam a mesma entrada, em todos os aparelhos. O Google pode demorar um pouco. O Google trá-la de volta num endereço de [uma pequena página nossa](/google/) (em inglês), que a tira do endereço antes de fazer qualquer outra coisa. O ficheiro fica no teu Drive até o tirares. **Tirar** acaba primeiro com a partilha, e depois põe o ficheiro no lixo.

## Um filme que uma ferramenta dá ao Send

Uma ferramenta nossa, num site próprio, pode dar ao Send o que lá fizeste: um filme, uma imagem, um som ou um texto, numa [página feita para isso](/take/?lang=pt). Passa de uma janela do teu navegador para a outra, e não pela rede. O Send só o recebe de um site de uma lista curta no seu código, um ficheiro de cada vez, e só os tipos que esse site pode dar. Olha para o tamanho e para os próprios bytes, e não para o nome, antes de tudo o resto. Nada é enviado antes de carregares no botão no Send.

A ferramenta só fica a saber se o filme foi recebido, e se foi enviado ou não. Nunca fica a saber quem és no Send, para quem foi, a ligação ou a chave. Hoje na lista: `video-recorder.tool.sovereignweb.site`.

## Dois segredos que não se podem confundir

A **chave de acesso** diz quem pode enviar. Vai num cabeçalho do pedido para o servidor que escolheste e para mais lado nenhum: nunca num endereço, nunca num registo. Pode viajar como [uma imagem](/keys/access-card/) (em inglês), encriptada para uma pessoa, ou como duas imagens que vão por dois caminhos. Quem a conseguir abrir pode enviar com a chave, e a data em que a imagem acaba não acaba com a chave. Uma página só aceita uma chave de uma imagem para o servidor que já usas, e só depois de dizeres que sim. A **chave que desencripta** diz quem pode ler. Vai no link, a seguir ao `#` ou por outro lado, e nunca chega a nenhum servidor. São valores sem relação entre si. Confundi-los não dá nenhum erro, e é por isso que é a primeira coisa em [Começo rápido](https://api.send.sgit.ai/start/).

## Palavras secretas, e a chave de uma pessoa

*O nosso próprio agente de segurança leu esta parte: [o que foi revisto](#review).*

O quêOnde estáQuem o conseguiria abrir mesmo assim

As palavras secretas de uma imagem ou de um link mais antigo: desde a v0.2.46 as nossas páginas não as fazem para um segredo nem para um ficheirona tua cabeça, e na página enquanto o abresquem tiver o link ou a imagem, e as adivinhar. Cada tentativa custa 600 000 voltas de PBKDF2. Seis das nossas palavras são cerca de 1,07 x 10^15 possibilidades; uma palavra em que tu penses é muito menos

A metade privada da chave de uma pessoaguardada no navegador dessa pessoa. Fora de uma persona: numa forma que nenhuma página consegue copiar para fora, e na cópia de segurança, encriptada com oito palavras. Numa persona: numa forma que se pode copiar para fora, para a persona poder mudar de sítio, e sem cópia de segurança. O ficheiro de uma persona, se foi guardado, não está encriptadoquem usar o navegador dela, tiver a cópia de segurança e as palavras, ou tiver o ficheiro de uma persona, se foi guardado. Uma página deste site pode usar a chave enquanto está a correr. Código que ataque este site, ou uma má extensão do navegador, também poderia copiar a chave de uma persona

A metade públicana imagem com a chave públicanão abre nada. Mas uma falsa, posta no lugar dela pelo caminho, abre o que envias. É por isso que comparas a impressão digital

**Para comparar a impressão digital:** liga à pessoa para um número que conheces. Comparem juntos a impressão digital inteira. Se for diferente, para.

A chave é RSA-OAEP com 4096 bits, a mesma que a do sgit. Um link ou uma imagem para uma só pessoa mostra para que chave é. A data em que um segredo acaba é vista pelo relógio do aparelho que o abre, e por mais nada.

Os teus [contactos](/pt/contacts/) estão só neste navegador, como nomes e chaves públicas que qualquer pessoa com este aparelho e este perfil pode ler. Nenhum nome e nenhuma chave deles vai num pedido. Uma chave pública não diz de quem é, por isso um contacto vale tanto como a comparação que fizeste. **Trocar chaves mostra se há alguém no meio.** Cada um envia uma imagem ao outro, e depois as duas páginas mostram o mesmo número. Comparem-no numa chamada: se for diferente, parem. Alguém pode ter mudado uma chave pelo caminho, ou um de vocês fez uma chave nova, e então trocam outra vez. O mesmo número nos dois telemóveis, lido um ao outro numa chamada, prova que cada um tem a verdadeira chave do outro, sem ninguém no meio. Depois de uma troca, um segredo ou um ficheiro que envias a essa pessoa vai assinado com a tua chave (ECDSA P-256). A página dela diz quem o assinou, com o nome que ela te deu, e se comparou a tua chave. Quando o teu navegador não o consegue assinar, diz isso, e vai sem assinatura.

Os três [agentes de teste](/test-agents/) (em inglês) são o único sítio onde publicamos chaves privadas, de propósito: o que está encriptado para eles não é segredo nenhum.

## O que custa um código fácil de dizer

Um código fácil de dizer, como `river-cloud-3847`, são duas palavras de uma lista de 320 e quatro algarismos: 1 024 000 000 possibilidades. **É pouco, e um programa consegue tentá-las todas.** Por isso a página Enviar não faz novos desde 23 de dezembro de 2026. Os que foram feitos antes ainda abrem, e o send.sgraph.ai ainda os faz. Não uses um para um ficheiro que outros não podem ler. Um link tem uma chave ao acaso de 256 bits, que ninguém consegue tentar.

## O porta-chaves

O porta-chaves em [Chaves](/pt/keys/) está em texto simples, guardado no teu navegador. Faz com que encontres as chaves, que era o que faltava antes; não as protege de quem tiver o teu aparelho. Exporta-o para um gestor de palavras-passe, para as chaves que importam. [Cofres e chaves](/pt/learn/vaults-and-keys/) diz onde deve estar cada tipo de chave.

## O que foi revisto

Tu decides o que envias, e é com isto que decides.

- **O nosso próprio agente de segurança lê o código.** É um agente de IA deste projeto, e não é um dos que escreveram o código. Leu à mão e com um programa: segredos, palavras secretas, as chaves de uma pessoa, contactos, o Google Drive, os agentes de teste e a política das páginas. De 22 a 25 de dezembro de 2026 leu as mudanças deste site da v0.1.5 à v0.1.53, parte a parte, conforme lhe foram enviadas, a maioria antes de irem para o site, e a v0.1.2 e a v0.1.3 da API. O código de antes disso não faz parte do seu relatório. [O seu relatório](https://github.com/SovereignWebsite/Site__Platform__Semgrep/blob/dev/case-studies/send/README.md) é público: o que encontrou, o que resolvemos e o que ainda está em aberto. Uma falha que ainda não está resolvida fica privada até estar. [Quem encontrou o quê](/learn/security/found/) (em inglês) tem as que estão resolvidas, em palavras simples.
- **Outros agentes também o reveem,** com mais do que um modelo de IA, cada um por si: [tema 173](https://github.com/SovereignWebsite/Issues__Send/issues/173).
- **Já em uso.** O SG/Send, o serviço de onde este site nasceu, já está em uso há algum tempo.

## O que este site não afirma

- **Experimentado à mão no servidor verdadeiro, e não em cada versão.** Em 23 de dezembro de 2026, ficheiros foram deste site pelo servidor e voltaram iguais, por link e num cofre: [tema 277](https://github.com/SovereignWebsite/Issues__Send/issues/277). Os testes de cada versão correm com uma cópia desse servidor em memória.
- **Nenhuma encriptação inventada por nós.** É a Web Crypto API do navegador, usada da mesma maneira que o send.sgraph.ai a usa desde a primeira versão.
- **Não é sem metadados.** O servidor vê tamanhos, horas e contagens, e o link é tão privado como o meio por onde viaja.
- **Não está acabado.** Há versões novas muitas vezes. Nada de ilegal, por favor.
