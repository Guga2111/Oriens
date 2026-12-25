# Runbook de produção do Oriens

Diagnóstico, reversão, restauração e verificação pós-recuperação (D25, D72, §4.4).
Detalhes de cada operação ficam nos guias linkados; aqui ficam a ordem e as decisões.
Estado conferido em 2026-11-30 (Oriens #157).

## Contatos e papéis

| Papel | Quem | Canal |
|---|---|---|
| Dono e aprovador de deploy e restauração | CEO | Telegram (o mesmo chat dos alertas) |
| Operação e mitigação | Regis (DevOps) | Tarefa urgente no Oriens |
| Revisão técnica | Vesemir (CTO) | Tarefa do incidente |

Todo incidente vira tarefa **urgente** no Oriens, com linha do tempo, impacto,
comandos executados e resultado. Post-mortem sem culpados em até cinco dias úteis.

## Topologia

| Peça | Onde | Guia |
|---|---|---|
| API (`oriens-api`) | Contêiner na VPS, Compose em `~/projects/oriens` | [Deploy](guides/deploy.md) |
| SPA | `/var/www/oriens`, servida pelo Nginx do host | [Nginx](../ops/nginx/README.md) |
| Banco | Supabase gerenciado, plano Free, **PostgreSQL 17.6**: pausa após 7 dias sem atividade e limite de 500 MB | [Banco](guides/database-operations.md) |
| Uploads | `/opt/oriens-uploads` (bind do contêiner) | [Deploy](guides/deploy.md#anexos-privados-de-tarefas) |
| Métricas e alertas | Stack compartilhada (repositório FutspringV2, `ops/observability`) | Pasta **Oriens** no Grafana |

O CI testa as migrações em PostgreSQL 15 (`test-postgres`), e produção usa 17.6.
Alinhar o CI a 17 é uma mudança pequena, a fazer em tarefa própria; só a ida para
a 18 (D7) fica na fase 3.

## Diagnóstico

1. Leia o alerta: *Oriens API fora*, *Oriens erros 5xx*, *Disco* ou a falta de
   heartbeat avisada pelo Healthchecks.io (VPS, Docker, rede ou Grafana fora).
2. Confirme por fora: `curl -sI https://oriens.luisgosampaio.com/` (200 da SPA) e
   `curl -s -o /dev/null -w '%{http_code}' https://oriens.luisgosampaio.com/api/v1/habits/user/1`
   (401: o filtro da sessão recusa a chamada sem cookie antes do controller,
   então o 401 prova que Nginx e API respondem).
3. Na VPS: `docker ps --filter name=oriens-api`, `docker logs --tail 200 oriens-api`
   e `df -h / /opt`. No Grafana: painel `oriens-api` e, no Loki, um evento JSON por linha ([ADR 024](decisions/024-logs-json-e-id-por-requisicao.md)):
   - por nível: `{container="oriens-api"} | json | log_level="ERROR"` (ou `WARN`);
   - por requisição: `{container="oriens-api"} |= "ID" | json | traceId="ID"`, com o `traceId` do erro ou o
     `X-Request-Id` de qualquer resposta. Não crie label com o identificador: a cardinalidade é ilimitada.
     Sem resultado, a resposta pode ter vindo do Nginx ou a requisição não gerou log.
4. Banco: status do projeto no painel do Supabase. **Confira se está pausado**: o
   plano Free pausa após 7 dias sem atividade, e o uso não pode passar de 500 MB.
   A API não fica pronta sem banco, porque a prontidão exige Flyway e Hibernate validados.

## Mitigação sem aprovação prévia (D23 e D72)

Regis pode apenas: parar um contêiner, ativar a página de manutenção e **reverter
para a release anterior já validada**. Feature flag e consumidor, previstos na D72,
não se aplicam: o Oriens não tem nenhum dos dois. Ele avisa o CEO no Telegram na hora e registra na tarefa o comando e o
resultado. Qualquer correção ou versão nova espera a aprovação do CEO no
environment `production`.

Reversão: siga [Falha e rollback](guides/deploy.md#falha-e-rollback). Use a tag anterior ensaiada para restaurar a API e a SPA. O deploy não aceita mais SHA; uma versão sem tag só volta pela recuperação manual de emergência. Com migração incompatível, mantenha a manutenção e corrija para frente.
A API não lê mais `JWT_SECRET` desde o PR6 da tarefa #196, e o deploy não o recebe do GitHub. O Compose da `v1.0.0` ainda o exige: para essa tag, que está na lista fechada do `deploy.sh`, o script gera na VPS um valor descartável a cada deploy. Outra tag que exigir a variável falha. Só a volta para uma versão anterior ao PR5, como a `8319295`, pede novo login (ADR 018). A remoção do tratamento está na tarefa #208 e acontece quando a `v1.0.0` deixar de ser alvo de rollback.

## Limpeza de imagens da VPS

A VPS remove imagens sem uso todo dia às 00:11 UTC (`/etc/cron.d/docker-image-prune`); com `-a` o prune apaga também imagens etiquetadas sem container — `oriens-api:latest`, `oriens-api:previous` e os SHAs antigos, que o rollback e o guarda de [`scripts/deploy.sh`](../scripts/deploy.sh) precisam.

| Item | Situação em 2026-12-01 |
|---|---|
| Arquivo canônico | [`ops/vps/docker-image-prune`](../ops/vps/docker-image-prune) — sem `-a`, remove só imagens pendentes (sem tag) |
| Na VPS | `11 0 * * * root docker image prune -af --filter "until=24h"` — **ainda com `-a`** |
| Troca pendente | Com aprovação do CEO: copiar o canônico para `/etc/cron.d/docker-image-prune` (root, 0644). **Nada foi alterado na VPS.** |
| SHAs antigos | Sem `-a` acumulam; remova à mão (`docker image rm oriens-api:<sha>`), mantendo `latest` e `previous`. |

## Backups: estado em 2026-11-30

| Item | Situação verificada | Fonte |
|---|---|---|
| Banco (Supabase Free) | **Dump diário próprio instalado em 2026-11-30** (ver abaixo); o plano Free não tem backups nem PITR. Primeiro ponto gravado e primeiro ensaio aprovados no mesmo dia. | `ops/backup/README.md`, journal da VPS |
| VPS inteira | Snapshot semanal da Hostinger, dois retidos (21/11 e 28/11/2026, ~05h UTC). A restauração substitui a VM inteira, então não serve para restauração isolada. **É a única cópia fora da VPS** (decisão do CEO, 2026-11-30). | API da Hostinger |
| Uploads | Dump diário próprio do `tar` de `/opt/oriens-uploads`, cifrado, desde 2026-11-30 (RPO de 24 h); o snapshot semanal segue como cópia externa. | `ops/backup/README.md`, journal da VPS |
| Agendamento na VPS (cron/systemd) | `oriens-backup.timer` instalado (`03:30 America/Recife`), **desligado** até o aceite do CEO; os jobs rodam manualmente. | `systemctl status oriens-backup.timer` |

**Risco aceito pelo CEO (2026-11-30):** o backup diário fica só na VPS, sem cópia externa própria. Os uploads estão na VPS: se ela ou o disco se perderem, voltam do snapshot semanal da Hostinger (RPO de até 7 dias).
O banco fica no Supabase: perder a VPS leva só os dumps, não os dados; o RPO de até 7 dias do banco só vale se o Supabase também perder os dados.
Os dumps guardam finanças pessoais, cifrados com `age`. O snapshot também copia os dumps e estende a retenção, o que consta do inventário de dados (Iorweth).

## RPO e RTO (proposta para aprovação do CEO)

| Alvo | Proposto | Possível hoje |
|---|---|---|
| RPO do banco | 24 h (dump diário); até 7 dias se o Supabase perder os dados junto com a VPS | Instalado; timer desligado até o aceite do CEO |
| RPO dos uploads | 24 h (arquivo diário do mesmo horário); até 7 dias se a VPS se perder | Até 7 dias (snapshot da VPS) |
| RTO (API, banco e uploads) | 4 h | Não medido |

Backup diário decidido pelo CEO em 2026-11-30: dump a partir da VPS, sem custo e só local
(`ops/backup/README.md`), **instalado em 2026-11-30** na VPS; o timer está instalado e ainda
**desligado**, aguardando o aceite do CEO:

1. Às 03:30 (Recife), `pg_dump` do `postgres:17` fixado por digest, com TLS `verify-full` e
   papel só de leitura, mais o `tar` de `/opt/oriens-uploads`. Os dois são cifrados com `age`
   (a chave privada fica fora da VPS) e gravados em `/var/backups/oriens` (root, 0700).
2. Retenção de 30 dias para o banco e 14 para os uploads; o ponto mais novo nunca é apagado.
   O job recusa gravar se o disco ficar abaixo de `min_free_bytes` ou se os backups passarem
   de `max_total_bytes`, para proteger o app.
3. Métricas no textfile do node-exporter e alertas na pasta Oriens (FutspringV2 #156): falha,
   atraso de 26 h, métricas ausentes, falta de espaço, disco quase cheio e ensaio com mais de 31 dias.

## Restauração isolada

Nunca restaure direto em produção. Use um PostgreSQL 17 descartável e uma pasta
temporária, numa rede sem notificações externas.

1. Ensaio mensal: `sudo systemctl start oriens-backup-drill.service` (PR #93). Ele confere
   SHA-256, decifra e restaura banco e uploads num PostgreSQL 17 sem rede, e confere os anexos.
   Dumps do `db.py` (sem `age`) seguem [Inventário, backup e restore](guides/database-operations.md).
2. Incidente real: use o ponto em `/var/backups/oriens` ou, se a VPS se perdeu, o do snapshot
   da Hostinger restaurado numa VM à parte. Confira o SHA-256 do manifesto. Banco, num alvo
   PostgreSQL 17 vazio (sem `public`, ou com ele removido): `age -d -i CHAVE oriens.dump.age |
   pg_restore --single-transaction --exit-on-error --no-owner --no-acl -d ALVO`. O dump não leva
   grants (`--no-acl`): reaplique `ops/backup/reader-role.sql` e não conceda nada a `anon` ou
   `authenticated`, porque o Oriens não usa a API REST do Supabase. As tabelas de tokens e sessões
   vêm vazias: reautorize as conexões MCP; todos entram de novo. Uploads: `age -d` e `tar -x` numa pasta temporária.
3. Suba a API do mesmo SHA apontando para o banco e os uploads restaurados. Valide
   login, quadro, finanças e um anexo. **Antes de liberar**, [refaça as exclusões de conta](guides/database-operations.md#exclusões-de-conta-depois-do-backup).
4. Registre na tarefa: data, origem do backup, duração de cada passo e resultado.

| Data | Backup usado | Duração | Resultado |
|---|---|---|---|
| 2026-11-30 | `database/20261130T184431Z-61bf418f` e `uploads/20261130T184431Z-c096d69b` (primeiro backup, 438 kB + 195 kB cifrados) | 8,2 s (banco 8,2 s, uploads < 0,1 s; verificação 0 s) | OK: 36 tabelas, Flyway V16, 1 usuário, 2 arquivos de uploads e 1 anexo conferido. |

## Verificação pós-recuperação

- `/actuator/health/readiness` em 200 na porta 8081 (healthcheck do contêiner).
- Alvo `oriens-api` *up* no Prometheus e alertas resolvidos no Telegram.
- Login, criação e edição de tarefa, upload e download de anexo com conta de teste.
- Histórico do Flyway igual ao do SHA publicado.
- Registro na tarefa do incidente e aviso de encerramento ao CEO.

## Heartbeat e teste de alertas

O teste do heartbeat (D71) e o alerta de teste de cada tipo ficam registrados aqui
depois da publicação da stack (Oriens #158).

| Data | Teste | Resultado |
|---|---|---|
| — | Heartbeat parado em janela controlada | Pendente |

## Chaves e acessos

A chave SSH de deploy fica nos segredos do environment `production` (`VPS_SSH_KEY`
e `VPS_KNOWN_HOSTS`). Rotacione no incidente de vazamento e a cada troca de
operador, registrando a data aqui.
