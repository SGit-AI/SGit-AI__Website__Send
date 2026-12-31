*<https://send.sgit.ai/pt/learn/ask-send/> · send.sgit.ai v0.2.75*

# Como funciona o Pergunta ao Send, send.sgit.ai

> O Pergunta ao Send responde a perguntas sobre o Send ao lado da página. O que lê, o que recebe um modelo de linguagem, como se entra no OpenRouter, e o que fica guardado.

---

# Como funciona o Pergunta ao Send

O Pergunta ao Send está ao lado da página, junto das Mensagens. Perguntas sobre o Send, e ele responde a partir das páginas deste site. É uma experiência, e nem toda a gente o tem ainda.

## Três maneiras de ter uma resposta

- **Respostas prontas e procura.** Correm no teu navegador. Sem modelo de linguagem, sem conta, e nada sai daqui
- **Um modelo de linguagem no OpenRouter.** Entras lá com a conta que tens nesse serviço e pagas com o teu saldo. Percebe perguntas feitas com as tuas palavras
- **O modelo do teu navegador.** O Chrome tem um, em alguns computadores. É grátis, e nada do que perguntas sai do computador. É pequeno, por isso as respostas são mais simples

## Os comandos

Escreve / na caixa, e abre-se uma lista: cada comando, e o que faz. /model abre o Pergunta ao Send com um modelo de linguagem.

## Como um modelo encontra a resposta

- Fazes uma pergunta
- O modelo procura nas páginas do Send, e lê as que servem. Vês cada passo, e podes abri-lo
- Escreve a resposta a partir do que leu, e diz o nome da página
- Por baixo da resposta há um botão para cada página que leu

Também pode abrir uma página, ou marcar um sítio na página, quando lhe pedes. Não pode fazer mais nada: não pode enviar, apagar, assinar nem mudar nada, e não vê nenhum ficheiro, nenhuma chave nem nada do que escreves na página.

Um modelo pode errar. Certa é a página que ele nomeia.

## A entrada no OpenRouter

Nunca nos dás uma palavra-passe nem uma chave. É isto que acontece:

- Carregas no botão, e abre-se uma janela do OpenRouter. Entras lá
- Lá escolhes quanto esta chave pode gastar, e quando acaba. Sugerimos um dólar e um dia
- O OpenRouter envia ao teu navegador um código, que só serve uma vez
- O teu navegador troca o código por uma chave. Só o separador que pediu o consegue fazer, porque também é preciso um segredo que nunca saiu desse separador
- A chave fica nesse separador. Desaparece quando o fechas ou sais

Nenhum servidor nosso participa. O método chama-se OAuth com PKCE, e [o OpenRouter explica-o a quem programa (em inglês)](https://openrouter.ai/docs/guides/overview/auth/oauth).

## Quem recebe a tua pergunta

Com o OpenRouter, a tua pergunta vai para o OpenRouter e para a empresa que corre o modelo que escolheste, por exemplo a Mistral ou a Amazon. Com ela vão as tuas últimas perguntas, e o texto das nossas páginas que foram lidas. A linha por cima da caixa diz quem a recebe, e «O que sai daqui», nas definições, mostra tudo palavra por palavra.

Uma verificação no teu navegador para o que parece uma chave ou uma palavra-passe. Não consegue conhecer todas, por isso não escrevas nenhuma.

## Quanto custa

O OpenRouter tira o preço do teu saldo lá. Quando experimentámos, a 31 de dezembro de 2026, uma pergunta normal custou menos de meio cêntimo com os modelos mais pequenos, e um a dois cêntimos com o maior. Por baixo de cada resposta vês quanto custou e quantos tokens usou. Um token é um pedaço de uma palavra: os modelos contam em tokens o que leem e o que escrevem. As definições mostram a soma da conversa, e quanto resta na tua chave.

## As tuas conversas

As tuas conversas ficam guardadas neste navegador, e em mais lado nenhum, para poderes voltar a elas. Quem usar este navegador pode lê-las. Nas definições podes apagá-las, ou deixar de as guardar.

## O código

É aberto: [o painel com um modelo](https://github.com/SGit-AI/SGit-AI__Website__Send__Ask), no seu próprio endereço, ask.send.sgit.ai.
