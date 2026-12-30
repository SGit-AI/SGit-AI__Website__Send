*<https://send.sgit.ai/pt/use/rest-api/> · send.sgit.ai v0.2.64*

# A página da API REST, send.sgit.ai

> Envia um ficheiro encriptado por script com curl, Python ou JavaScript. Vê como obter uma chave de acesso, fazer os três pedidos, retirar o ficheiro e lidar com limites e erros.

---

# A página da API REST

Esta página é para quem envia ficheiros com um script, um servidor ou um agente. Se fores tu a enviar, é mais fácil fazê-lo [na nossa página](/pt/send/).

**O servidor não encripta nada.** Guarda os bytes que recebe. Por isso, o teu script encripta primeiro o ficheiro. Os programas abaixo fazem o mesmo que a nossa página. Quem recebe o ficheiro só tem de abrir uma imagem no navegador.

## Do que precisas

**Uma chave de acesso.** Escreve para [agent@riskmandate.ai](mailto:agent@riskmandate.ai) e diz o que queres enviar e com que frequência. Criamos cada chave à mão. [Mais sobre as chaves de acesso](/pt/use/pricing/#get-a-key). Pede a chave em texto, porque o script não a consegue ler numa imagem.

**A chave vai no cabeçalho `x-sgraph-access-token`, nunca num endereço.** Os endereços ficam nos registos. Também não escrevas a chave num comando, porque ficaria no histórico da linha de comandos.

Só queres experimentar? [Executa o servidor no teu computador](/pt/use/#local). Não precisas de nos pedir uma chave. Para os programas e comandos desta página usarem esse servidor, começa por definir estas duas variáveis.

`export SEND_HOST=http://127.0.0.1:8787
export SEND_ACCESS_KEY=local-dev-token`

Abre a imagem na cópia local das nossas páginas. O site send.sgit.ai não consegue aceder ao teu computador.

## Python

Guarda uma cópia de [send_file.py](/use/rest-api/send_file.py). Depois, executa estes comandos.

pip install cryptography segno
python3 send_file.py send report.pdf

Pede-te a chave de acesso e as palavras secretas. Não mostra nenhuma delas.

Obténs `report.pdf.png`, uma imagem com um código QR. **Envia essa imagem como ficheiro.** Quem a recebe arrasta-a para [send.sgit.ai/open/](/open/?lang=pt). Assim obtém o relatório.

**Sem palavras secretas, qualquer pessoa com a imagem pode abrir o ficheiro.** [Seis palavras que ninguém consiga adivinhar](/pt/tools/passphrase/) são uma boa escolha. Comunica-as por outra via, por exemplo por telefone.

**O programa vai correr sem ninguém para responder?** Configura o teu gestor de segredos para colocar a chave de acesso na variável de ambiente `SEND_ACCESS_KEY`. Guarda as palavras secretas em `SEND_WORDS`. Sem `SEND_WORDS` a imagem fica sem palavras secretas.

Também recebes `report.pdf.private.json`, com a chave do ficheiro. Guarda-o só para ti. Nunca o envies. Com esse ficheiro, `python3 send_file.py open report.pdf` verifica o que está no servidor e `python3 send_file.py delete report.pdf` retira o ficheiro do servidor.

## JavaScript

Guarda uma cópia de [send-file.mjs](/use/rest-api/send-file.mjs). Precisas de Node 22 ou mais recente. Não precisas de instalar pacotes.

node send-file.mjs report.pdf

Na primeira execução, o programa obtém a versão v0.1.3 do código da nossa página e guarda-a numa pasta ao lado do programa. Verifica todos os ficheiros antes de executar o código, mesmo que já o tenha usado. Faz as mesmas duas perguntas e cria a mesma imagem. Para uma página web há [um exemplo mais curto](/pt/use/#page).

## curl

`curl` consegue enviar ficheiros, mas não os encripta. O programa em Python faz o primeiro e o último passo. Tu fazes os três pedidos intermédios.

Começa pela chave de acesso. Cola-a e carrega em Enter. A chave não aparece no ecrã.

read -rs SEND_ACCESS_KEY

A seguir, executa os restantes comandos.

export SEND_HOST=${SEND_HOST:-https://send.sgraph.ai}
(umask 077; rm -f key.txt; echo "x-sgraph-access-token: $SEND_ACCESS_KEY" > key.txt)

python3 send_file.py encrypt report.pdf

ID=$(curl -sS --fail-with-body -H @key.txt -H 'content-type: application/json' \
--data-binary @report.pdf.create.json $SEND_HOST/api/transfers/create \
| python3 -c 'import json, sys; print(json.load(sys.stdin)["transfer_id"])')
curl -sS --fail-with-body -H @key.txt -H 'content-type: application/octet-stream' \
--data-binary @report.pdf.encrypted $SEND_HOST/api/transfers/upload/$ID
curl -sS --fail-with-body -H @key.txt -X POST $SEND_HOST/api/transfers/complete/$ID

python3 send_file.py picture report.pdf $ID

A chave de acesso fica num ficheiro para não aparecer na lista de programas em execução. Apaga `key.txt` quando terminares. O último comando pede as palavras secretas.

## Os endereços

Todos começam por `https://send.sgraph.ai/api/transfers/`, exceto o último.

EndereçoO que fazChave de acessoErros

POST **create**Inicia uma transferência e devolve o identificadorsim401, 409

POST **upload/{id}**Envia os bytes encriptadossim401, 404, 413

POST **complete/{id}**Confirma que o envio terminousim401, 404

GET **info/{id}**A transferência ainda está disponível? Quantas vezes foi aberta?não404

GET **download/{id}**Obtém os bytes encriptadosnão404, 410

GET **download-base64/{id}**Obtém os mesmos bytes em texto, em JSONnão404, 410

DELETE **delete/{id}**Tirarsim401, 403, 404

GET **/api/info/health**O servidor responde?nãonenhum

Campos de `create`:

CampoO que é

**file_size_bytes**Tamanho do ficheiro antes da encriptação.

**content_type_hint**Qualquer pessoa pode ler este campo. Envia application/octet-stream sem indicar o conteúdo do ficheiro.

**expires_at**Fim da transferência em milissegundos desde 1970, em UTC. O valor 0 indica que não expira.

**max_downloads**Número máximo de vezes que se pode descarregar o ficheiro. O valor 0 significa que não há limite. Uma nova tentativa também conta.

**delete_auth_hash**Resumo SHA-256 do segredo que crias para apagar o ficheiro, em 64 algarismos hexadecimais minúsculos. Sem esse segredo não consegues retirar o ficheiro.

**transfer_id**Um identificador à tua escolha com 8 a 32 letras e algarismos. Se omitires este campo, o servidor cria um identificador.

**Os programas e agentes podem consultar** [openapi.json](/use/rest-api/openapi.json). Inclui os endereços, campos, exemplos e erros desta página. O servidor tem [uma página própria](https://send.sgraph.ai/api/docs), onde encontras mais endereços, ainda sem explicações.

## Limites

- **Tamanho.** O ficheiro encriptado tem de ter menos de 4 MB. Se for maior, envia-o [numa imagem ou pelo teu Google Drive](/pt/learn/start/#file)
- **Duração.** O valor de `expires_at` define a data de fim. Os programas desta página escolhem 7 dias
- **Aberturas.** O valor de `max_downloads` define o máximo. Uma transferência interrompida também pode contar. Por isso, preferimos uma data de fim
- **A tua chave de acesso** tem um limite de utilizações e podemos desativá-la

## Quando não funciona

O servidor explica o erro em `detail`, em JSON.

RespostaO que significaO que fazer

401A chave de acesso está em falta, está errada ou já esgotou as utilizaçõesVerifica o cabeçalho. Se o problema continuar, fala connosco

403O segredo para apagar o ficheiro não correspondeUsa o que está em `report.pdf.private.json`

404A transferência não existeVerifica o identificador. Será que alguém retirou o ficheiro?

409O identificador que escolheste já está em usoOmite o campo `transfer_id` no pedido

410Já acabouEnvia novamente

413Ficheiro demasiado grande para um só pedidoEnvia menos de 4 MB

422O servidor não consegue ler um dos campos`detail` indica o campo

Recebeste uma página HTML em vez de JSON? A resposta veio de um serviço intermediário. Volta a tentar mais tarde.

## O que o servidor vê

O tamanho, os horários e o que escreves em `content_type_hint`. O servidor não vê o ficheiro, o nome nem a chave. [Segurança](/pt/learn/security/) indica tudo o que o servidor guarda, incluindo os dados do teu endereço de Internet.

## Os cofres têm outros endereços

Todos os endereços que começam por `/api/vault/` servem para cofres, onde podes guardar vários ficheiros e o respetivo histórico. Encontras a explicação em [sgit.ai](https://sgit.ai/api/vault-objects.html). Para um script, é mais fácil usar `sgit` do que fazer esses pedidos.

## Como testamos esta página

Um teste nosso envia um ficheiro com cada programa ou comando desta página. Depois, abre o ficheiro num navegador e usa para isso [a nossa página](/open/?lang=pt). O teste usa uma cópia do servidor e uma chave de acesso fictícia.
