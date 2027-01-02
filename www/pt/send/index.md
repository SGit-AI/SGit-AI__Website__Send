*<https://send.sgit.ai/pt/send/> · send.sgit.ai v0.2.88*

# Enviar um ficheiro ou um segredo, encriptado no teu navegador, send.sgit.ai

> Encripta um ficheiro ou segredo no navegador para quem tiver a imagem ou para uma só pessoa com a chave dela. Para ficheiros, podes ainda enviar duas imagens em conversas separadas.

---

# Envia um ficheiro ou um segredo, encriptado

O teu navegador encripta-o, e tu entrega-lo numa imagem. Um ficheiro abre com ela, e um segredo está dentro dela.

Esta caixa precisa de JavaScript, porque encripta no teu navegador. Liga-o e carrega a página outra vez.

Começa aqui
Drive ligado

Começar de novo

O que queres enviar?

Enviar um ficheiro

Partilhar um segredo

Larga ou cola aqui o que quiseres
Escolher um ficheiro Colar ou uma pasta
Um ficheiro, vários ficheiros ou uma pasta.

O texto que escreveste continua aqui. Recuperar

ou escreve um segredo

Não tens um ficheiro à mão? Experimenta com um exemplo: Cartão de anos Fotografia Texto curto

Trocar chaves com alguém

Mudar

Isto é um exemplo, e não um ficheiro teu. Tudo o que tem é inventado.

Como enviar

**Numa imagem** sem conta, até 20 MB: envia-a como ficheiro

** No teu próprio Google Drive** grátis*, até 100 MB

**Pelo Send** com uma chave de acesso

[Tenho uma chave de acesso](/pt/settings/)

Vai para o Drive de

Entrar com o Google Desligar

Para enviar um ficheiro pelo servidor do Send, precisas de uma chave de acesso.

[Tenho uma chave](/pt/settings/) Partilhar antes um segredo Usar o teu próprio Google Drive [Como obter uma chave](/pt/use/pricing/#get-a-key)

O teu segredo
0 de 1,500 bytes

Juntar um ficheiro

Transforma-se numa imagem, feita pelo teu navegador. A imagem tem espaço para 1500 bytes. Uma letra simples ocupa 1. Uma letra como é, ou um emoji, ocupa mais.

Mais escolhas

Quem a pode abrir?

Quem tiver a imagem a maneira mais simples. Os telemóveis guardam muitas vezes as imagens de um chat na galeria, e a galeria nas cópias de segurança

Duas imagens, para duas conversas diferentes uma com o ficheiro, outra com a chave. Numa só conversa, duas imagens não protegem mais do que uma

Só uma pessoa, que te deu a sua chave mais ninguém a consegue abrir, nem mesmo tu

As palavras secretas

Esconder Fazer outras palavras

Diz-lhas de outra maneira, numa chamada ou em pessoa. **Não no mesmo chat que a imagem.**

**Para: ** Mudar

Os teus contactos

A imagem com a chave pública dessa pessoa

Larga-a aqui, cola-a, ou clica para escolher. Fica neste navegador.

Ou a chave dessa pessoa em texto

Escrever a um dos nossos agentes

Guardar como contacto, com este nome

Guardar

Ainda não tens contactos. Há [agentes que podes juntar já](/pt/contacts/#ready) (num separador novo: o que escreveste fica aqui), e agentes de teste para experimentares sem nada de verdadeiro. Os teus contactos ficam neste navegador.

Pede-lhe a chave

Essa pessoa faz a chave uma vez, no navegador dela, e a página dá-lhe uma imagem para ti: a chave pública. Envia-lhe isto:

Copiar esta mensagem

Uma chave pública feita pelo sgit também serve aqui. Quem é dono dela ainda não consegue abrir neste site, porque a chave privada está no sgit.

A nossa página abre-o durante

1 dia7 dias30 diassem data de fim

É confirmada só pelo relógio do aparelho dessa pessoa, por isso é uma ajuda e não uma garantia.

Funciona

durante 1 diadurante 7 diasdurante 30 diassem data de fim

Pode ser descarregado

as vezes que quiseremuma vezcinco vezes

Onde fica o ficheiro encriptado

No servidor do Send, até à data de fim

Num cofre, que guarda todas as versões. Podes juntar ficheiros mais tarde. Vários ficheiros entram um a um, e não como zip

No teu próprio Google Drive: nunca o temos em breve

Um cofre abre a quem tiver o link, por isso ainda não pode ser para uma só pessoa.

Que cofre

Nome do cofre novo

O servidor do Send é definido. Podes mudá-lo nas [Definições](/pt/settings/).

É o endereço do SG/Send, o serviço de onde este site nasceu, e os dois usam o servidor dele. [De onde vem este site](/pt/learn/from-sgraph/)

Enviar em Mensagens Partilhar a imagem Encriptar e enviar
O teu Google Drive aceita ficheiros até 100 MB, e podes tirá-los mais tarde.
Guardar a imagem

Cancelar

Para o Google, o Send e alguns outros sites nossos são uma só aplicação: cada um consegue ver os ficheiros que os outros fizeram no teu Drive. O Send só muda e apaga os ficheiros que ele próprio fez. [Mais sobre isto](/pt/learn/security/#google-drive)
O que o Send consegue ver

O teu navegador encripta o ficheiro, e depois guarda-o no teu Google Drive. O Google fica com o ficheiro encriptado. Nós nunca o temos.

**O que o Send consegue ver no teu Drive:** só ficheiros feitos com esta entrada no Google, e mais nada de lá. O Google pede-te que aceites isto. O Send pede ao Google o teu nome, o endereço de e-mail e a fotografia, só para tos mostrar nesta página. Nunca os recebemos, e a página esquece-os quando fecha.

Para um ficheiro até 100 MB. Quem tiver o endereço pode ir buscar o ficheiro encriptado, e só a chave o abre. Fica lá até o tirares: desta maneira não há data de fim nem limite de vezes.

Encriptado no teu navegador, antes de sair do teu aparelho. [Código aberto](https://github.com/SGit-AI/SGit-AI__Website__Send)

**Recebeste uma imagem?** [Abrir](/open/?lang=pt): larga-a lá, cola-a ou escolhe-a. O desenho é o próprio segredo encriptado, e podes escolher outro ao lado. Para uma palavra-passe curta há também [Partilhar um segredo](/secret/share/?lang=pt).

**Preferes desenhos?** [O Send, em desenhos](/storyboards/) (em inglês): oito histórias desenhadas no teu navegador, quatro para toda a gente e quatro para engenheiros, de [Envia um ficheiro e guarda a chave.](/storyboards/send-a-file/) (em inglês) a [O que pode correr mal](/storyboards/what-can-go-wrong/) (em inglês).

## O que acontece a um ficheiro, numa tabela

PassoOndeO que o servidor recebe

O nome vai dentro de um envelope, à frente do ficheiroeste navegadornada

Tudo é encriptado com AES-256-GCM e uma chave novaeste navegadornada

Para uma só pessoa, essa chave também é encriptadaeste navegadornada

O ficheiro encriptado é enviado de uma vez, ou guardado num cofreo servidor que escolhesteo ficheiro encriptado, o tamanho, uma forma baralhada do IP de quem envia, e um tipo de ficheiro que é igual para todos

Ou é guardado no teu próprio Google DriveGooglenada: não passa por nós

O endereço do ficheiro encriptado e a chave vão numa imagemeste navegadornada: és tu que envias a imagem

Ou um link leva o endereço, e uma imagem a chave, para dois chats diferenteseste navegadornada: a chave não está no link

O link de antes, com a chave depois do `#`, está em "Mais escolhas"este navegadornada: os navegadores nunca enviam essa parte

Um segredo é encriptado da mesma maneira, e os bytes encriptados estão na imagem. Não recebemos nada e não guardamos nada. Quem receber a imagem consegue lê-la. O serviço de chat ou de e-mail que a leva também, a não ser que o chat seja encriptado de ponta a ponta, e quem tiver as cópias de segurança dele também. Para que não a leiam, envia duas imagens em dois chats diferentes, ou encripta para uma só pessoa com a chave dela. Não fazemos links com um segredo dentro, porque um link fica no histórico do navegador.

[Quem o consegue abrir](/pt/learn/#who) · [Como funciona](/pt/learn/) · [O que o servidor vê](/pt/learn/security/) · [Cofres e chaves](/pt/learn/vaults-and-keys/) · o código que o encripta é [api.send.sgit.ai v0.1.3](https://api.send.sgit.ai/v0.1.3/README.md), sempre a mesma versão.
