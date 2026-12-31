# Deploy do Oriens

O [workflow Deploy](../../.github/workflows/deploy.yml) executa manualmente na
`main`, com uma tag publicada no formato `vX.Y.Z`. Apenas `Guga2111` pode
disparar ou reexecutar o workflow. O [ADR 016](../decisions/016-release-por-tag.md)
define o deploy por digest. O [ADR 007](../decisions/007-deploy.md) registra a
topologia do host.

## Aprovação do CEO

O job `deploy` usa o environment `production`. Com o CEO como revisor
obrigatório, a execução para em *Waiting* antes de buscar segredos ou publicar
(D20, D23). O CEO abre o run em **Actions**, clica em **Review deployments**,
marca `production` e escolhe **Approve and deploy** ou **Reject**. Sem decisão,
o GitHub cancela a espera em 30 dias. O workflow serializa os deploys em produção.
Registre a aprovação, a tag, o digest e o link do run na tarefa do Oriens.

Configuração, só pelo CEO, em **Settings → Environments → production**:
`Required reviewers` = `Guga2111`, `Prevent self-review` desmarcado (o próprio
CEO faz o merge), `Allow administrators to bypass configured protection rules`
desmarcado e `Deployment branches and tags` = `Selected branches and tags`: `main`.

**Emergência (D23 e D72).** O rollback automático do script roda dentro do job
já aprovado. Regis pode reverter sem aprovação prévia para a release anterior
validada, identificada pelo SHA e pelo ID da imagem registrados (`previous`), seguindo
[Falha e rollback](#falha-e-rollback) direto na VPS. Ele avisa o CEO no Telegram na hora e
registra o comando na tarefa do incidente. Versão nova sempre espera a aprovação.

## Destinos

- O [Compose de produção](../../ops/compose/docker-compose-prod.yml) sobe a imagem
  `oriens-api` com tag do commit em `~/projects/oriens`, com limite de 768 MiB de RAM.
  Os uploads persistem em `/opt/oriens-uploads`, e a API usa a rede compartilhada
  `observability`. O Nginx no host alcança a API por `127.0.0.1:${API_PORT}`.
  O Prometheus acessa `oriens-api:8081`
  pela rede Docker, sem publicar a porta de gerenciamento no host.
- O cliente estático é publicado em `/var/www/oriens`. O Nginx do VPS serve esse
  diretório e encaminha a API e as rotas MCP/OAuth. O operador administra a
  configuração do Nginx no VPS. [Instalação e rollback do Nginx](../../ops/nginx/README.md)

## Fluxo

1. Atualize o [par da volta automática](#falha-e-rollback). Em **Actions → Deploy → Run workflow**, selecione `main` e informe a tag estável publicada.
   O workflow confere os dois atores (disparo e reexecução), o commit da tag no histórico da `main`
   e os hashes do manifesto atestado por `release-artifacts.yml` no SHA da tag. As notas servem para consulta.
2. Após os [checks](../../.github/workflows/checks.yml), o Trivy no digest autenticado e a aprovação em `production`, o workflow
   reconfere o commit da tag e extrai seu Compose e vhost. O [validador](../../scripts/deploy_release.py) confere o tar.gz da SPA.
3. O [script](../../scripts/deploy.sh) prepara `.env.next` via SSH com chave de host fixada, confere o SHA-256 da SPA na VPS
   e faz pull anônimo de `ghcr.io/guga2111/oriens-api@sha256:…`. Confere digest, revisão OCI e healthcheck antes da troca.
   O arquivo recebe os [Secrets opcionais do catálogo do Lazer](../../.env.example) configurados no GitHub.
4. Com `ORIENS_NGINX_APPLY=true`, o instalador aplica o vhost antes da troca da API. O vhost do [ADR 023](../decisions/023-remocao-do-caminho-antigo.md)
   só serve versões que atendem em `/api/v1`: [não publique sobre a v1.8.0](../../ops/nginx/README.md#versão-anterior-sem-apiv1). Requer `API_PORT=8080` e `WEB_ROOT=/var/www/oriens`. [Instalação e rollback do Nginx](../../ops/nginx/README.md).
5. Os assets idênticos permanecem intactos e as substituições usam troca atômica. O Compose (`up --wait`) aguarda até
   360 s por HTTP 200 em `/actuator/health/readiness`. Com a API pronta, o script promove a configuração e o `index.html`.
   Em falha, restaura a configuração da imagem ativa ou tenta o rollback autorizado para a imagem anterior.

### Chave de anexos

Na janela autorizada, como usuário SSH do deploy na VPS, use `umask 077` e `openssl rand -hex 32` com saída redirecionada
para o novo arquivo `~/projects/oriens/.attachment-signing-secret` de modo `0600`. Preserve um arquivo já provisionado.
O script o inclui em `.env.next` antes de validar o Compose. A chave fica na VPS, fora dos logs. Preserve o arquivo
privado no procedimento de recuperação do host. O deploy não fornece `JWT_SECRET` e descarta um valor que tenha sobrado no
`.env` da VPS. Uma tag cujo Compose exija a variável é recusada no runner, antes do primeiro acesso à VPS.

## Falha e rollback

O script só publica tags (`scripts/deploy.sh publish-tag`). Para reverter, dispare o workflow com a tag anterior ensaiada,
mantendo API e SPA da mesma release. A política de aprovação de cada deploy e a exceção de emergência permanecem vigentes.

**Alvos de rollback em 26/12/2026:** `v1.9.0`, `v1.10.0` e `v1.11.0`, que têm o mesmo Compose e schema (V29) da `v1.12.0`,
atendem em `/api/v1` e já rodaram em produção. O ensaio da volta segue pendente (#177). A `v1.0.0` não é mais alvo: o Compose
dela exige `JWT_SECRET`. Da `v1.1.0` à `v1.8.0`, o script aceita, mas [só há o caminho antigo](../../ops/nginx/README.md#versão-anterior-sem-apiv1): não são alvo.

Na falha de prontidão, o script guarda os últimos 64 KiB do log, um evento JSON por linha (a primeira pode vir cortada), em `.deploy-last-readiness.log` no host (modo `0600`), antes da reversão.
Consulte a amostra por canal restrito. Se a imagem em execução diverge da `latest`, o script aborta e registra IDs e revisões.
A configuração ativa, `latest` e a SPA anterior ficam disponíveis. Preserve as imagens necessárias na política de limpeza.
O vhost já instalado continua no mesmo upstream. Para atualizar o scan depois de uma falha, faça novo despacho na `main`.

**Volta automática.** Antes de disparar cada deploy, grave o par no ambiente `production` do GitHub, com os SHAs completos dos
commits das tags (`git rev-parse 'vX.Y.Z^{commit}'`). Uma variável de mesmo nome no repositório seria ignorada. O comando é
`gh variable set ROLLBACK_COMPATIBLE_PAIR --env production --body "<nova>:<em produção>"`.
As duas versões precisam funcionar com o mesmo banco. Confira se há migração entre as tags com
`git diff --stat <anterior> <nova> -- apps/api/src/main/resources/db`. Sem migração, basta a anterior já ter rodado em produção
com esse schema. Com migração, prove o par em PostgreSQL isolado com dados representativos. Sem prova, apague a variável.
Um par malformado interrompe o deploy antes da VPS. Ausente ou de outras versões, só faz diferença se a API nova não ficar pronta
ou a ativação falhar: o script para a API nova, não sobe a anterior e registra `Rollback automático indisponível ou falhou`.
A API fica fora do ar até a recuperação manual. Com o par certo, recria a anterior com o Compose e o `.env` dela, se a tag local
e o rótulo OCI do SHA anterior identificarem a imagem `latest` e ela tiver healthcheck. Confira a prontidão no log do job.
Republicar a versão ativa dispensa o par.

Em recuperação manual, mantenha as escritas suspensas. Identifique o SHA e o ID da imagem exata, os checksums/histórico do
Flyway e a configuração da versão. Ensaie a volta com um movimento de carteira e seu lançamento já vinculados. A V15 mantém o
lançamento acessível ao escritor anterior ao PR #51. Esse escritor pode editar o valor e a data do lançamento sem atualizar o
movimento. Valide que a edição direta é recusada e que valores, datas e vínculo coincidem antes de reabrir escritas. Inclua
metadados e arquivos de anexos no ensaio. [PR #51](https://github.com/Guga2111/Oriens/pull/51)

Com a versão comprovada e a recuperação autorizada, aponte `oriens-api:latest` para o SHA aprovado e recrie só `api` com a
configuração e o `.env` compatíveis em `~/projects/oriens`. Reponha a distribuição correspondente se a extração da SPA já
tiver começado. Valide API, uploads, rotas e métricas antes de liberar tráfego. Com incompatibilidade, mantenha manutenção e
corrija para frente. Uma restauração do banco e do volume exige decisão explícita sobre as escritas posteriores ao backup.
[Backup e restore](database-operations.md) · [Operação do MCP](mcp-operations.md).

## Prova isolada

Os testes executam o shell local e remoto com substitutos para Docker, SSH e
SCP. Um build ou `docker save` falharia como comando inesperado. Valide na raiz com os comandos abaixo.

```sh
bash -n scripts/deploy.sh
bash -n apps/api/healthcheck.sh
python3 -B -m unittest discover -s scripts/tests -p 'test_deploy*.py' -v
```

## Inventário de entradas

| Entrada | Consumidor conhecido |
|---|---|
| `apps/api/Dockerfile` | Build local de desenvolvimento e geração da imagem no workflow Release |
| `ops/compose/docker-compose.dev.yml` | Setup local com PostgreSQL de desenvolvimento |
| `ops/compose/docker-compose-prod.yml` | Publicação da API no VPS via workflow Deploy |
| `ops/compose/docker-compose.yml` | Modelo histórico de ECR/EC2 com placeholder de conta. Removido após confirmar a ausência de consumidores no repositório |
| `deploy-oriens.sh` | Citado no plano histórico de observabilidade. Verificar presença e consumidores no inventário autorizado da VPS |

## Anexos privados de tarefas

A API guarda os arquivos em `/opt/oriens-uploads/task-attachments`, no volume
persistente do Compose. O diretório precisa ser gravável pelo container e fica
fora dos diretórios estáticos do Nginx. O backup precisa incluir esse diretório
e os metadados do PostgreSQL do mesmo ponto de recuperação. Teste o restore
com os dois antes de depender dele. [Backup e restore do banco](database-operations.md)

Na primeira adoção, inventarie o bind existente durante manutenção e faça o
backup antes de ajustar permissões. Mantenha o mesmo caminho e os arquivos dos
diretórios `profile-pictures`, `projects-pictures`, `task-attachments` e `exercise-photos`.
Para um host novo, crie a raiz com `sudo install -d -m 0750 -o 10001 -g 10001 /opt/oriens-uploads`.
Em um host existente, o operador deve conceder ao UID/GID `10001:10001` acesso
de leitura aos arquivos e travessia, leitura e escrita nos diretórios, sem
ampliar o acesso a outros usuários. O pré-teste do deploy rejeita tipos
inesperados, inclusive links, e falha antes de substituir a API se o bind
estiver ausente ou inacessível.

O Nginx limita o corpo do upload binário nessa rota a 20 MiB.
O download conserva `Range`. Os logs de acesso preservam o caminho,
sem a query assinada, e a rota de download descarta o error log da requisição.

Para verificar o ambiente, envie e abra uma imagem e um vídeo com uma conta de teste.
Em seguida, resolva um anexo pelo MCP e confirme o download por HTTPS. O diretório e as
referências persistem ao recriar a API. Arquivos removidos do documento ou uploads
pendentes ficam disponíveis para reedição por 24 horas. A rotina de limpeza também
recolhe arquivos de tarefas excluídas. Em um restore, siga a [ordem das fotos de exercício](exercise-catalog.md#operação-das-fotos).
