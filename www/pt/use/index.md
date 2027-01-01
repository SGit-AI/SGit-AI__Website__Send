*<https://send.sgit.ai/pt/use/> · send.sgit.ai v0.2.81*

# Exemplos de código, envia a partir da tua página, de um script ou do teu portátil, send.sgit.ai

> Envia um ficheiro encriptado a partir da tua própria página com o nosso código publicado, ou de um script com curl, Python ou JavaScript, e experimenta tudo num portátil com o servidor em memória.

---

# Exemplos de código: envia a partir da tua página, de um script ou do teu portátil

Esta página é para quem programa. **Não programas?** [Envia um ficheiro ou um segredo a partir deste site](/pt/send/), sem conta e sem chave.

Tudo aqui fala com o mesmo servidor e nos mesmos formatos, por isso um ficheiro enviado de uma maneira abre de todas as outras, também em [Abrir](/open/?lang=pt).

Para enviar a partir do teu próprio código é preciso [uma chave de acesso](/pt/use/pricing/#get-a-key). Para enviar a partir deste site não é preciso nenhuma. O código ainda lhe chama token: `accessToken`, e o seu cabeçalho é `x-sgraph-access-token`.

## A partir de uma página

<div id="qr"></div>
<script type="module">
import * as send from 'https://api.send.sgit.ai/v0.1.3/send/send-api.js'
const api = new send.SendTransfers({ endpoint: 'https://send.sgraph.ai', accessToken })
const r   = await api.send({ bytes, filename: 'report.pdf', expiresAt: Date.now() + 7 * 86400e3 })

// The picture holds where the file is kept and its key, but no web address.
const inside = await send.secret.seal({ text: `1\n${r.transferId}\n${r.keyString}`, template: 'file', opens: 'open', endsAt: null })
const all    = new Uint8Array([...new TextEncoder().encode('file.'), ...inside])
document.querySelector('#qr').innerHTML = send.qr.toSvg(send.secret.toText(all), { size: 480, margin: 4, dark: '#000', light: '#fff' })
</script>

`accessToken` e `bytes` são teus: a chave de acesso, e o ficheiro como `Uint8Array`. `https://send.sgraph.ai` é o servidor do Send alojado por nós, aquele para onde este site envia. Nunca escrevas uma chave de acesso numa página que outros podem abrir: toda a gente a consegue ler lá. Quem recebe a imagem abre-a em [Abrir](/open/?lang=pt). **Quem a tiver consegue abrir o ficheiro.**

O caminho completo, com um cofre incluído: [Começo rápido](https://api.send.sgit.ai/start/).

## A partir de um script

[A página da API REST](/pt/use/rest-api/) tem tudo, com [Python](/pt/use/rest-api/#python), [JavaScript](/pt/use/rest-api/#javascript) e [curl](/pt/use/rest-api/#curl): como arranjar uma chave de acesso, cada endereço, os limites e os erros.

## Num portátil, com o servidor em memória

`git clone https://github.com/SGit-AI/SGit-AI__Website__Send__API
node SGit-AI__Website__Send__API/releases/v0.1.3/tests/server.mjs 8787 local-dev-token
git clone https://github.com/SGit-AI/SGit-AI__Website__Send
node SGit-AI__Website__Send/tools/serve.mjs 8000`

Um navegador pode não deixar este site chegar a um servidor no teu próprio computador, por isso abre a tua cópia local em `http://127.0.0.1:8000/`. Lá, em Definições, escolhe um servidor nesta máquina ("a server on this machine") com a chave de acesso `local-dev-token`. Funciona tudo, nada sai da máquina, e quando para esquece tudo. É o mesmo servidor com que correm os 43 testes da API.
