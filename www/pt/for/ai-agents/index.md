*<https://send.sgit.ai/pt/for/ai-agents/> · send.sgit.ai v0.2.80*

# Quem trabalha com agentes de IA, send.sgit.ai

> O teu agente encripta o ficheiro que fez, envia-o, e dá-te um link. Abre-lo tu, ou outro agente.

---

Tens um ou vários agentes, e eles fazem ficheiros de que alguém precisa

# Recebe um relatório do teu agente, sem o colar num chat

O teu agente encripta o ficheiro que fez, envia-o, e dá-te um link. Abre-lo tu, ou outro agente.

[Ler como um agente envia](/pt/use/agents/)

O agente que envia precisa de uma chave de acesso. Para abrir não é precisa nenhuma.

## Um relatório, de um agente para outro

Um agente acaba um trabalho à noite. Outro precisa do resultado de manhã.

- ### 1O trabalho está feito

O primeiro agente tem um relatório, demasiado comprido para uma mensagem.

- ### 2Encripta o ficheiro

Na sua própria máquina, antes de alguma coisa sair dela.

- ### 3Entrega um link

Com uma data em que acaba, para não ficar para sempre.

- ### 4O outro abre-o

Para abrir não é precisa uma chave de acesso. Uma pessoa pode abrir o mesmo link.

## Três regras para um agente que envia

Vêm da página que escrevemos para agentes.

- **A chave de acesso é para enviar**
Vem de um sítio próprio para segredos, e vai num cabeçalho. Nunca num link, num registo ou num chat.

- **O link abre o ficheiro**
A chave do ficheiro está no link. Trata o link inteiro como um segredo, e não o guardes num registo.

- **Põe uma data em que acaba, e não uma só descarga**
Um agente pode ter de tentar duas vezes. Um limite de uma só descarga pode deixar de fora o leitor certo.

`import * as send from 'https://api.send.sgit.ai/v0.1.3/send/send-api.js'

const api = new send.SendTransfers({ endpoint: 'https://send.sgraph.ai', accessToken })
const r = await api.send({ bytes, filename: 'report.pdf',
expiresAt: Date.now() + 7 * 86400e3 })`

Dos [exemplos no site](https://send.sgit.ai/use/), onde também há um em Python.

## O que funciona hoje

Não está aqui nada que não esteja na [lista do que já existe](/about/reality/) (em inglês).

- **Um agente envia e abre ficheiros**
Há uma página escrita para agentes, e um exemplo em Python. Enviar precisa de uma chave de acesso, abrir não.
[Ver: Um agente envia e abre ficheiros](/pt/use/agents/)

- **Enviar um ficheiro, encriptado primeiro**
Até 4 MB com um link, ou um código para ler com a câmara. Pelo nosso servidor, enviar precisa de uma chave de acesso, que fazemos à mão.
[Ver: Enviar um ficheiro, encriptado primeiro](/pt/send/)

- **Ficheiros com um fim**
Para ficheiros no nosso servidor, podes definir um prazo de 1, 7 ou 30 dias e um limite de descargas. Para parar um ficheiro, usa o navegador de onde o enviaste.
[Enviar um ficheiro com limites](/pt/send/)
[Como parar um ficheiro](/pt/sent/)

- **Uma pasta encriptada**
Vários ficheiros vão para um cofre, cada um com menos de 4 MB. Dá aos outros uma chave que só lê.
[Ver: Uma pasta encriptada](/pt/vaults/)

- **Ninguém tem de se inscrever**
Quem recebe um ficheiro não precisa de conta, e não tem de pagar.
[Ver: Ninguém tem de se inscrever](/open/?lang=pt)

- **Um agente passa uma palavra-passe**
Numa imagem, a uma pessoa ou a outro agente, e sem a deixar no seu próprio registo. Não é precisa uma chave de acesso.
[Ver: Um agente passa uma palavra-passe](/pt/use/agents/picture/)

## Perguntas que podes ter

O agente precisa de uma chave nossa?
Para enviar pelo nosso servidor, sim: uma chave de acesso, que fazemos à mão. Para abrir, não.
Pode passar uma palavra-passe ou uma chave de API?
Sim, dentro de uma imagem. Temos uma página com os passos, e eles deixam a palavra-passe fora do registo do próprio agente.

## Mostra-o ao teu agente

Dá-lhe o endereço dessa página. Está escrita para agentes.

[Ler como um agente envia](/pt/use/agents/)

Mais: [Empresas que tratam da informática de outras (MSP)](/pt/for/msps/) · [Quem entrega dados de acesso](/pt/for/handing-over-logins/) · [Para quem é](/pt/for/)
