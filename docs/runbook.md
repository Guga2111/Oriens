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
| Banco | Supabase gerenciado, plano Free, **PostgreSQL 17.6** | [Banco](guides/database-operations.md) |
| Uploads | `/opt/oriens-uploads` (bind do contêiner) | [Deploy](guides/deploy.md#anexos-privados-de-tarefas) |
| Métricas e alertas | Stack compartilhada (repositório FutspringV2, `ops/observability`) | Pasta **Oriens** no Grafana |

O CI testa as migrações em PostgreSQL 15 (`test-postgres`), e produção usa 17.6.
A diferença de major fica registrada para a fase 3 (D7).

## Diagnóstico

1. Leia o alerta: *Oriens API fora*, *Oriens erros 5xx*, *Disco* ou a falta de
   heartbeat avisada pelo Healthchecks.io (VPS, Docker, rede ou Grafana fora).
2. Confirme por fora: `curl -sI https://oriens.luisgosampaio.com/` e
   `curl -s -o /dev/null -w '%{http_code}' https://oriens.luisgosampaio.com/api/user/me`
   (esperado 401 sem sessão).
3. Na VPS: `docker ps --filter name=oriens-api`, `docker logs --tail 200 oriens-api`
   e `df -h / /opt`. No Grafana: painel `oriens-api` e Loki `{container="oriens-api"}`.
4. Banco: status do projeto no painel do Supabase. A API não fica pronta sem banco:
   a prontidão exige Flyway e Hibernate validados.

## Mitigação sem aprovação prévia (D23 e D72)

Regis pode apenas: parar um contêiner, desligar uma feature flag, pausar um
consumidor, ativar a página de manutenção e **reverter para a release anterior já
validada**. Ele avisa o CEO no Telegram na hora e registra na tarefa o comando e o
resultado. Qualquer correção ou versão nova espera a aprovação do CEO no
environment `production`.

Reversão: siga [Falha e rollback](guides/deploy.md#falha-e-rollback). Aponte
`oriens-api:latest` para o SHA anterior validado e recrie só `api` com o `.env`
compatível. Com migração incompatível, mantenha a manutenção e corrija para frente.

## Backups: estado em 2026-11-30

| Item | Situação verificada | Fonte |
|---|---|---|
| Banco (Supabase Free) | **Sem backup automático.** O plano Free não tem backups diários nem PITR. A recomendação do Supabase é exportar com `pg_dump` e guardar fora. Nenhum dump agendado do Oriens foi encontrado nos repositórios. | API do Supabase e [docs de backup](https://supabase.com/docs/guides/platform/backups) |
| VPS inteira | Snapshot semanal da Hostinger, dois retidos (21/11 e 28/11/2026, ~05h UTC). A restauração substitui a VM inteira, então não serve para restauração isolada. | API da Hostinger |
| Uploads | Só no snapshot semanal da VPS. Não há cópia própria de `/opt/oriens-uploads`. | Idem |
| Agendamento na VPS (cron/systemd) | **Não verificado:** sem acesso SSH do operador. | Pendente |

O risco aceito na D25 (backup na mesma VPS) não cobre o banco: ele fica fora da
VPS e hoje não tem nenhuma cópia.

## RPO e RTO (proposta para aprovação do CEO)

| Alvo | Proposto | Possível hoje |
|---|---|---|
| RPO do banco | 24 h (dump diário) | Indefinido (sem backup) |
| RPO dos uploads | 24 h (arquivo diário do mesmo horário) | Até 7 dias (snapshot da VPS) |
| RTO (API, banco e uploads) | 4 h | Não medido |

Para atingir a proposta (mudança em produção, depende de aprovação):

1. Dump diário com `scripts/projects-refactor/db.py backup` a partir da VPS, num
   diretório fora dos volumes, com retenção de 7 dias e sidecar SHA-256.
2. `tar` diário de `/opt/oriens-uploads` no mesmo horário, com a mesma retenção.
3. Métrica de sucesso no textfile do node-exporter e alerta de atraso, como já
   existe para o Futspring na stack compartilhada.

## Restauração isolada

Nunca restaure direto em produção. Use um PostgreSQL 17 descartável e uma pasta
temporária, numa rede sem notificações externas.

1. Banco: siga [Inventário, backup e restore](guides/database-operations.md). O
   `db.py restore` confere o checksum, exige banco vazio e confirma as contagens.
2. Uploads: `tar -xpf uploads-AAAAMMDD.tar -C /tmp/restore` e confira, por amostra,
   se os arquivos existem para as referências de anexos do banco restaurado.
3. Suba a API do mesmo SHA apontando para o banco e os uploads restaurados. Valide
   login de teste, quadro, finanças e o download de um anexo.
4. Registre na tarefa: data, origem do backup, duração de cada passo e resultado.

| Data | Backup usado | Duração | Resultado |
|---|---|---|---|
| — | — | — | Pendente: não há backup de banco nem acesso do operador à VPS. |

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
