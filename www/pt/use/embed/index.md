*<https://send.sgit.ai/pt/use/embed/> · send.sgit.ai v0.2.67*

# Pôr no teu site, send.sgit.ai

> Põe no teu próprio site uma caixa de enviar, uma página de abrir ou uma entrega por QR, fixando a mesma versão que este site usa; o que fixar, o que verificar, e o que fica na tua origem.

---

# Pôr no teu site

O código que encripta e desencripta não está neste site. É [api.send.sgit.ai](https://api.send.sgit.ai) v0.1.3, e qualquer página de qualquer origem o pode importar da mesma maneira:

<script type="module">
import * as send from 'https://api.send.sgit.ai/v0.1.3/send/send-api.js'
</script>

Um script carregado desse endereço corre na origem da **tua** página, por isso o porta-chaves, o ramo do clone e tudo o que os módulos guardam ficam no armazenamento do teu site; o endereço da API não tem maneira de receber nada. As três coisas a acertar:

- **Fixa a versão** num só ficheiro, e copia o seu [manifesto da versão](https://api.send.sgit.ai/v0.1.3/manifest.json) para o lado dele; faz com que a tua compilação recuse uma referência a esse endereço que não seja dessa versão. Este site fá-lo em `tools/api.json` e `tools/check.py`.
- **Deixa a chave de acesso fora da página.** Pertence a quem envia, no navegador dessa pessoa, colada uma só vez em alguma coisa como [Definições](/pt/settings/). Uma chave de acesso no código da página é uma chave que toda a gente tem.
- **Constrói o link na tua página de abrir.** `send.link.transferLink({ openUrl: 'https://your.site/open/', ... })`, e lê-o lá com `send.link.parseFragment(location.hash)`. Ou aponta para `https://send.sgit.ai/open/`, que abre tudo o que for feito com estes formatos.

Os módulos deste site (`assets/app/send.js`, `open.js`, `vaults.js`, `keys.js`, `settings.js`) são pequenos módulos ES simples, sem framework; copia os que quiseres do [repositório](https://github.com/SGit-AI/SGit-AI__Website__Send) e mantém a importação da versão fixada. [A página para programadores](https://api.send.sgit.ai/for-developers/) no site da API, em inglês, tem as notas de cada módulo e o que corre em Node.
