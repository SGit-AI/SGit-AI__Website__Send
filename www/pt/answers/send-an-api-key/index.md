*<https://send.sgit.ai/pt/answers/send-an-api-key/> · send.sgit.ai v0.2.88*

# Como enviar uma chave de API a quem programa, send.sgit.ai

> O melhor é não enviar nenhuma. Se tiver de ser: faz uma chave nova para essa pessoa, que possa fazer pouco, encripta-a só para ela, e desliga-a no fim.

---

# Como envio uma chave de API a quem programa?

**O melhor é não enviar.** Deixa essa pessoa fazer a sua, com a sua própria conta nesse serviço. Ou põe-na onde a tua equipa guarda estas coisas, num gestor de segredos, e dá-lhe acesso lá.

**Se tiveres de enviar uma:** uma chave nova, que possa fazer pouco, encriptada só para essa pessoa. Nunca num e-mail, num pedido de apoio ou no código.

A OWASP, cujos conselhos muitas equipas de segurança seguem, di-lo numa frase: "Nunca transmitas credenciais por canais sem encriptação nem por sistemas de mensagens como o e-mail ou o SMS."

[Encriptar uma chave para uma só pessoa](/pt/use-cases/for-one-person/)

## Os passos

- **Faz uma chave nova para esta pessoa.** Assim podes desligá-la mais tarde, e mais nada para
- **Deixa-a fazer só o que é preciso:** ler e não escrever, um projeto e não todos, e com uma data de fim, se o serviço o permitir
- **A outra pessoa envia-te a chave pública dela.** Em [Pedir um segredo](/pt/use-cases/ask-for-a-secret/) recebe-a como uma imagem. Não é segredo, por isso qualquer chat serve
- **Encriptas a chave de API para ela,** em [Enviar um segredo a uma só pessoa](/pt/use-cases/for-one-person/). Recebes uma imagem, e envias essa imagem no mesmo chat. Só a chave dela a abre
- **Desliga a chave de API** quando o trabalho acabar

[Grátis*](/pt/use/credit/), sem conta. Quem encripta é o teu navegador, e nós nunca recebemos a chave. Quem programa é um agente de IA? Então [esta página](/pt/use-cases/between-agents/) foi feita para isso.

## Já saiu

Esteve num chat, num pedido de apoio ou num repositório? Então conta como roubada. O GitHub escreve: "Deves considerar imediatamente comprometido qualquer segredo que tenha saído". Tirá-la do código não chega, porque as versões antigas ainda a têm. **Primeiro desliga a chave,** depois faz uma nova, e vê nos registos do serviço se alguém a usou.

## Fontes, lidas a 28 de dezembro de 2026

- OWASP, em inglês (a tradução da frase é nossa): [Secrets Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html), a parte sobre a vida de um segredo
- Documentação do GitHub, em inglês (a tradução da frase é nossa): [Remediating a leaked secret](https://docs.github.com/en/code-security/tutorials/remediate-leaked-secrets/remediating-a-leaked-secret)

[Mais respostas curtas](/pt/answers/)
