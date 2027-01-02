# Nginx do Oriens

O [vhost do Oriens](oriens.conf) deriva da configuração ativa do Nginx 1.24.0
no Ubuntu, conferida em leitura na VPS. O arquivo ativo fica em
`/etc/nginx/sites-available/oriens`, com o link existente em `sites-enabled`.
O Certbot administra os certificados e os includes TLS referenciados pelo
vhost. A adoção na VPS depende da aprovação do operador.
[Plano de release e rollout](../../docs/plans/2026-11-26-safe-deploy-release.md)

O vhost encaminha a API a `127.0.0.1:8080`. `/api/v1/` chega à API sem mudança.
As imagens em `/api/profile-pictures/` e `/api/projects-pictures/` chegam sem o
`/api`. Qualquer outro caminho em `/api/` responde 404 no próprio Nginx
([ADR 023](../../docs/decisions/023-remocao-do-caminho-antigo.md)), e
`test_nginx_vhost.py` falha se outra rota de `/api` passar a ser encaminhada.
O upload binário de anexo de tarefa aceita até 20 MiB no proxy. A API aplica
seu próprio limite por tipo. Avatares, capas e fotos de exercício aceitam até
3 MB. O acesso HTTP e HTTPS registra `$uri`, sem query
ou Referer. A SPA e as rotas de links assinados e de MCP/OAuth descartam o
error log da requisição porque seus diagnósticos podem incluir a linha completa.
Os status HTTP continuam no access log, as demais rotas HTTPS herdam o error log
do host e o Prometheus continua na rede `observability`.

## Instalação e rollback

O CD prepara a candidata quando `ORIENS_NGINX_APPLY=true` no ambiente
`production`. Durante o rollout autorizado, provisione uma cópia revisada do
instalador como `/usr/local/sbin/oriens-install-nginx`, pertencente a `root` e
gravável só por `root`. O usuário SSH do deploy precisa poder executar apenas
essa invocação sem argumentos e sem senha. O `""` na regra limita os
argumentos. Restrinja o ambiente `production` a releases revisadas, pois a
configuração recebida é interpretada pelo Nginx com privilégios do host.

```sudoers
USUARIO_DEPLOY ALL=(root) NOPASSWD: /usr/local/sbin/oriens-install-nginx ""
```

O instalador usa Bash, `flock` e a configuração padrão do Nginx. Recebe o
vhost por stdin e testa a configuração ativa. Quando há alteração, guarda uma
cópia em diretório privado ao lado do arquivo, substitui o vhost e executa
`nginx -t` antes de solicitar o reload. Se o teste ou o comando de reload falhar,
restaura o arquivo anterior. Se já tiver solicitado um reload, valida e solicita
outro para a configuração restaurada. Confira a resposta HTTPS e o log do
master para provar que o reload entrou em vigor.

Após um reload aceito, confira as rotas e os logs pelos critérios do plano de
rollout. Em falha, use o `previous.conf` indicado pelo instalador e repita o
teste de HTTPS. No host, com uma revisão conferida do script, execute:

```sh
sudo bash scripts/install-nginx.sh CAMINHO_DO_BACKUP /etc/nginx/sites-available/oriens
```

Preserve as cópias de configuração e os certificados nas respectivas áreas
protegidas do host.

### Versão anterior sem `/api/v1`

A v1.8.0 e as anteriores só atendem no caminho antigo, que este vhost recusa. Não
publique esta versão direto sobre elas: publique antes uma que atenda em `/api/v1`.
Se isso acontecer, o app fica sem API desde a troca do vhost até a API e a SPA novas
entrarem. Se a API nova não ficar pronta, o rollback do deploy restaura a API, mas não
o vhost, e o app continua fora. Reinstale o `previous.conf` com o comando acima para
voltar ao par anterior. O mesmo vale para reverter manualmente até a v1.8.0.

## HTTP/2

O `listen 443 ssl http2` usa a sintaxe do Nginx 1.24. A diretiva `http2 on;` só existe
a partir da 1.25.1, e a 1.24 a recusa no `nginx -t`.

**Vale para o servidor todo.** Na 1.24, a opção pertence ao endereço e à porta. Todo site
que escuta em `443` no mesmo endereço passa a oferecer HTTP/2, mesmo sem `http2` no
próprio `listen`, e o `nginx -t` não avisa. Um `listen` em outro endereço, como
`[::]:443`, não muda. Quem só fala HTTP/1.1 continua atendido. O WebSocket de outro site,
como o `/api/live/` do Grafana, segue em HTTP/1.1: o navegador abre uma conexão à parte.

Depois do deploy, confira cada site do servidor. A primeira linha deve dar `2`, e a
segunda, `1.1`. Se a primeira der `1.1` num site que também atende em IPv6, repita com
`-4`. Abra também um painel do Grafana e veja se ele atualiza ao vivo.

```sh
curl -sI --http2 -o /dev/null -w '%{http_version}\n' URL
curl -sI --http1.1 -o /dev/null -w '%{http_version}\n' URL
```

Para desfazer, reinstale o `previous.conf` da troca com o comando de
[Instalação e rollback](#instalação-e-rollback) e repita a conferência: a primeira linha
volta a `1.1` em todos os sites, salvo se outro vhost também declarar `http2`. O próximo
deploy com `ORIENS_NGINX_APPLY=true` reinstala o vhost da tag publicada, então reverta
também a linha no repositório.

## Teste isolado

```sh
bash -n scripts/install-nginx.sh
python3 -B -m unittest discover -s scripts/tests -p 'test_install_nginx.py' -v
```

A prova de integração usa o vhost versionado, imagens locais e rede Docker
interna, e repete os fluxos em HTTP/1.1 e em HTTP/2. Na raiz, construa a API e uma
imagem de teste com Nginx do Ubuntu 24.04.

```sh
docker build -t oriens-api:proxy-proof apps/api
printf '%s\n' 'FROM ubuntu:24.04' \
  'RUN apt-get update && apt-get install -y --no-install-recommends nginx openssl curl' \
  | docker build -t oriens-nginx:proxy-proof -
python3 -B scripts/tests/prove_nginx.py oriens-api:proxy-proof oriens-nginx:proxy-proof
```

Com a imagem da release anterior como terceiro argumento, a prova percorre sobre
o mesmo banco a ordem do deploy: vhost novo com a API anterior, API nova e volta à
API anterior. A imagem anterior precisa atender em `/api/v1`.
