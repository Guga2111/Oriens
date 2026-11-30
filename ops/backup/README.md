# Backup diário do Oriens

Backup diário cifrado do banco (Supabase Free, PostgreSQL 17) e de `/opt/oriens-uploads`,
gravado na própria VPS em `/var/backups/oriens`, com alerta de falha e ensaio de restauração
isolado (Oriens #157). **Estado: instalado na VPS em 2026-11-30; timer desligado até o aceite do CEO.**

**Decisão do CEO (2026-11-30):** o backup fica só na VPS, sem custo e sem armazenamento externo.
A única cópia fora da VPS é o snapshot semanal da Hostinger. Se a VPS ou o disco se perderem,
os uploads voltam do snapshot (RPO de até 7 dias); o banco segue no Supabase, e o RPO de 7 dias
só vale se ele também perder os dados. Esse risco foi aceito; veja o runbook (`docs/runbook.md`).

## Como funciona

| Etapa | O que acontece |
|---|---|
| 03:30 (Recife) | `oriens-backup.timer` dispara o serviço, 30 min depois do backup do Futspring. `Persistent=true` recupera uma execução perdida. |
| Banco | `pg_dump -Fc --schema=public --no-owner --no-acl` no `postgres:17-alpine` fixado por digest, rede do host (IPv6), TLS `verify-full`, papel só de leitura. Sem as linhas das tabelas de tokens (`TOKEN_TABLES`): uma restauração não revive tokens, e as conexões MCP são reautorizadas. |
| Uploads | `tar` de `/opt/oriens-uploads`, sem os `*.part` em gravação. |
| Cifra | Os dois fluxos vão direto para o `age` (X25519), para cada destinatário de `age_recipients`. O texto claro não toca o disco. A VPS só tem as chaves públicas. |
| Gravação | Num diretório de preparo dentro de `/var/backups/oriens/<tipo>/`, com `fsync`. Depois, `rename` atômico para `AAAAMMDDTHHMMSSZ-<id>/` com o arquivo e o `manifest.json` (tamanho, SHA-256, origem). O SHA-256 fica também em `/var/lib/oriens-backup/last.json`. |
| Retenção | Pontos mais velhos que 30 dias (banco) e 14 dias (uploads) são apagados antes e depois de gravar. O ponto mais novo de cada tipo nunca é apagado, mesmo que os backups falhem por semanas. |
| Espaço | Antes de gravar, o job recusa se o disco ficar abaixo de `min_free_bytes` (5 GB) ou se os backups passarem de `max_total_bytes` (2 GB). Depois de gravar, confere de novo e descarta o novo ponto se passou. Cada arquivo tem até `max_object_bytes` (256 MB). |
| Métricas | `oriens_backup.prom` no textfile do node-exporter: sucesso, bloqueio por espaço, horário, tamanho, duração, total guardado, espaço livre e limites. |

O banco e os uploads falham de forma independente, inclusive por erro inesperado, e as métricas
são gravadas mesmo em falha. Um backup em execução bloqueia outro (`flock`). Sobras de preparo
de uma execução interrompida são removidas na seguinte.

Uso previsto: o schema `public` tem cerca de 5 MB (dump de ~1 MB) e os uploads menos de 1 MB.
Com a retenção, ficam abaixo de 100 MB. Ajuste os limites em `config.json` se os uploads
crescerem; confira antes o tamanho do disco (`df -h /var/backups`).

## Criptografia, chaves e credenciais

- **Cifra:** os dumps têm dados pessoais e financeiros. São dois destinatários: a chave de
  operação (CEO, no gerenciador de senhas, e cofre do OpenBot, para os ensaios) e uma chave de
  recuperação só offline. Perder as duas é perder os backups. Na rotação, troque a chave pública
  na configuração; os pontos antigos seguem com a chave antiga até expirar. A chave privada só
  entra na VPS durante o ensaio, em `/run` (memória). Só linhas `AGE-SECRET-KEY-1` são aceitas.
- **Credenciais na VPS** (root, 0600, fora do Git): `/etc/oriens-backup/postgres/{pg_service.conf,pgpass,root.crt}`.
  A senha fica só no `pgpass`. O script recusa arquivos e diretórios legíveis por outros, imagem
  sem digest e um `pg_service.conf` que não seja uma única seção `[oriens]` com host do Supabase,
  5432, o papel de leitura e `verify-full` (`localhost` só existe para o teste de CI). Gire a
  senha uma vez por ano e a cada troca de operador.
- **Riscos aceitos (registrados no inventário):** o operador lê todos os dados (senha do banco e
  chave `age`); a única cópia externa é o snapshot semanal, que também copia os dumps cifrados e
  o `pgpass` do papel de leitura; quem tem root na VPS pode apagar os backups (não há cópia
  imutável); um dado excluído segue nos backups por até 30 dias (banco) e 14 (uploads), e no
  snapshot enquanto ele existir.

## Acesso do operador (mínimo)

| Item | Permissão |
|---|---|
| Usuário `oriens-backup-op` | Só chave SSH (senha bloqueada). Fora dos grupos `docker`, `sudo` e `adm`. Sem leitura de `/opt/oriens-uploads` nem de `/var/backups/oriens`. |
| sudo | Só os comandos exatos de [`sudoers`](sudoers): iniciar o backup e o ensaio, ativar ou desativar o timer, ver status e log das três unidades e rodar `install-secrets.sh` sem argumentos. |
| Escrita | `/var/lib/oriens-backup-inbox` (`root:oriens-backup-op` 0770, fora da home: o diretório não pode ser trocado) e `/run/oriens-backup-key` (chave do ensaio, em memória). |
| Banco | `oriens_backup_reader` ([`reader-role.sql`](reader-role.sql)): `SELECT` em `public`, sessão só leitura, sem DDL, sem `BYPASSRLS` (não há RLS hoje; se a D40 ativar, o dump falha e alerta), até 3 conexões. |

Os jobs rodam como root por unidades fixas (o `pg_dump` e o ensaio usam Docker). O operador não
altera código, unidades nem imagem: isso fica com root (o CEO), pelo `install.sh` de um SHA revisado.
`install-secrets.sh` move os arquivos do inbox para uma pasta só do root antes de copiar, para não
seguir links, e valida tudo offline (`oriens_backup.py check`). As credenciais chegam pelo pedido
de chave do OpenBot, nunca pelo chat.

## Instalação (executada em 2026-11-30)

1. **CEO, no computador dele:** `age-keygen -o oriens-backup.key` (operação, no gerenciador de
   senhas) e `age-keygen -o oriens-backup-recovery.key` (recuperação, só offline). As chaves
   públicas (`age1…`) não são segredo e vão para `age_recipients`.
2. **CEO, como root na VPS:** `apt-get install age`, checkout do SHA aprovado,
   `ops/backup/install.sh` (cria `/var/backups/oriens` 0700) e a chave SSH pública do operador em
   `~oriens-backup-op/.ssh/authorized_keys`. O certificado do Supabase vai para
   `/etc/oriens-backup/postgres/root.crt`.
3. **CEO, como root na VPS:** crie o papel com `reader-role.sql` e defina a senha com
   `\password` (fora do histórico e dos logs). Confira com `\du oriens_backup_reader`.
4. **CEO, no OpenBot:** preencha os pedidos de chave do operador: senha do papel e chave
   privada `age` de operação.
5. **Operador:** grava `config.json`, `pg_service.conf` e `pgpass` no inbox (lendo os segredos dos
   arquivos do OpenBot, sem argumentos de comando) e roda `sudo /opt/oriens-backup/install-secrets.sh`.
   Se a conexão direta IPv6 falhar, usa o session pooler do exemplo.
6. **Operador:** confirma que `oriens-backup-op` não lê segredos de outros serviços
   (`find / -xdev -readable -type f 2>/dev/null | grep -E '^/(opt|etc|srv|var/www|var/backups)/'`).
7. **Operador:** `sudo systemctl start oriens-backup.service` e confere
   `sudo journalctl --no-pager -n 200 -u oriens-backup.service -u oriens-backup-drill.service` e
   `/var/lib/node_exporter/textfile_collector/oriens_backup.prom`.
8. **Operador:** ensaio de restauração (abaixo), registro na #157 e publicação dos alertas.
9. **Com o aceite do CEO:** `sudo systemctl enable --now oriens-backup.timer`.

## Ensaio de restauração isolado (mensal)

O operador grava a chave privada em `/run/oriens-backup-key/oriens-backup.key` (0600) e roda
`sudo systemctl start oriens-backup-drill.service`. O relatório sai no journal.

O ensaio lê o último ponto de cada tipo indicado em `last.json`, só dentro de `/var/backups/oriens`
e sem seguir links. Confere tamanho e SHA-256 contra o manifesto e contra o `last.json`. Decifra em
fluxo direto para o `pg_restore`, num PostgreSQL 17 descartável sem rede, porta, log nem volume,
com `--single-transaction --exit-on-error`. Compara tabelas e Flyway com o manifesto. Extrai os
uploads com o filtro `data` do `tarfile` (sem links para fora, caminhos absolutos ou dispositivos)
num tmpfs da unidade e confere cada anexo ativo do banco restaurado. Em `/run` ficam só a chave e
os uploads extraídos (confira `df -h /run`). Ele não aceita URL de banco e nunca toca a produção.
Contêiner, chave e texto claro são removidos mesmo em falha. O relatório JSON traz contagens e
duração por etapa: registre-o na tarefa e na tabela de ensaios do runbook. Restauração real em
incidente: siga o runbook.

## Alertas (pasta Oriens no Grafana)

As regras ficam no repositório FutspringV2 (`ops/observability`): backup com falha, backup com
mais de 26 h, métricas ausentes, recusa por falta de espaço, disco do backup quase cheio (livre
abaixo de 2 × `min_free_bytes`, medido pelo node-exporter a cada coleta), backups acima de 80% de `max_total_bytes` e ensaio com mais de
31 dias. Publique-as só depois do primeiro ensaio, senão os alertas de métricas ausentes e de
ensaio dispararão.

## Testes e reversão

- `python3 -B -m unittest discover -s ops/backup/tests -v`: testes com `docker` e `age` falsos,
  incluindo retenção, limites de espaço, permissões, TLS e integridade do ensaio.
- O workflow `Backup` roda também o ponta a ponta: PostgreSQL 17 com TLS `verify-full`, todas
  as migrações, dados sintéticos, papel de leitura real e `age` real. Backup e ensaio rodam por
  `systemd-run` com o endurecimento das unidades (`PrivateTmp`, `ProtectSystem=strict`,
  `RuntimeDirectory`). Não usa credenciais nem gera artefatos.
- Desativar: `sudo systemctl disable --now oriens-backup.timer`. Nada é apagado. Remover o papel:
  `DROP OWNED BY oriens_backup_reader; DROP ROLE oriens_backup_reader`.
