# Backup diário do Oriens

Backup diário cifrado do banco (Supabase Free, PostgreSQL 17) e de `/opt/oriens-uploads`,
com cópia fora da VPS num bucket R2 privado, alerta de falha e ensaio de restauração isolado.
Decisão do CEO em 2026-11-30: dump diário a partir da VPS, sem custo (Oriens #157).
**Estado: preparado, não instalado.** Falta o acesso à VPS e as credenciais definidas pelo CEO.

## Como funciona

| Etapa | O que acontece |
|---|---|
| 03:30 (Recife) | `oriens-backup.timer` dispara o serviço, 30 min depois do backup do Futspring. `Persistent=true` recupera uma execução perdida. |
| Banco | `pg_dump -Fc --schema=public --no-owner --no-acl` no `postgres:17-alpine` fixado por digest, rede do host (IPv6), TLS `verify-full`, papel só de leitura. |
| Uploads | `tar` de `/opt/oriens-uploads`, sem os `*.part` em gravação. |
| Cifra | Os dois fluxos vão direto para o `age` (X25519). O texto claro não toca o disco. A VPS só tem a chave pública. |
| Envio | `put-object` com `Content-MD5` e conferência de tamanho por `head-object`. Até duas tentativas, sem LIST nem DELETE. Chaves únicas por data e UUID. |
| Métricas | `oriens_backup.prom` no textfile do node-exporter: sucesso, horário, tamanho, duração e armazenamento projetado. |

O banco e os uploads falham de forma independente: a falha de um não impede o outro.
Um backup em execução bloqueia outro (`flock`). A pasta de preparo é apagada ao final.

## Destino e custo: R2 na conta da FutspringV2

- **Por quê:** a conta Cloudflare já existe, já tem o AWS CLI v2 e o node-exporter preparados
  na VPS, e o R2 não cobra saída. A franquia gratuita é de 10 GB-mês, 1 milhão de operações
  classe A e 10 milhões classe B por mês ([preços](https://developers.cloudflare.com/r2/pricing/)).
- **Uso previsto:** o schema `public` tem cerca de 5 MB (dump comprimido de ~1 MB) e os uploads
  somam menos de 1 MB hoje. Com 30 dias de banco e 14 de uploads, ficam abaixo de 100 MB.
  São cerca de 8 PUTs e 8 HEADs por dia.
- **Limites locais:** `max_object_bytes` (256 MB por arquivo) e `max_projected_storage_bytes`
  (2 GB, tamanho × retenção). Acima disso, o envio é recusado e o alerta dispara.
- **Risco residual:** o R2 não tem teto de cobrança em US$ 0. Os limites locais mantêm o uso
  muito abaixo da franquia, mas não são um teto contratual.
- **Coordenação com o Futspring:** a franquia é da conta, e a cota de saída do Supabase Free é
  da organização, ambas compartilhadas. O livro de reservas do backup do Futspring precisa
  reservar em `external_reserved` o envelope do Oriens: 2 GB de armazenamento, 300 operações
  classe A e 300 classe B por mês, e 0,3 GB de saída do Supabase. Sem isso, a regra de
  escritores coordenados do Futspring bloqueia o backup de lá.
- Bucket próprio `oriens-backups` com token restrito a ele: a credencial do Oriens não lê
  nem apaga os backups do Futspring, e vice-versa.

## Retenção, criptografia e chaves

- **Retenção:** banco por 30 dias e uploads por 14 dias (regras de ciclo de vida). Bloqueio
  do bucket por 7 dias contra exclusão ou sobrescrita, inclusive com o token da VPS.
  O snapshot semanal da Hostinger também guarda a pasta de estado, que não tem dumps.
- **Cifra:** os dumps têm dados pessoais e financeiros. A chave privada `age` fica com o CEO
  (gerenciador de senhas e cópia offline) e no cofre de chaves do OpenBot, para os ensaios.
  Ela só entra na VPS durante o ensaio, em `/run` (memória), e sai logo depois. Quem obtiver
  o token do R2 não lê nada.
- **Credenciais na VPS** (root, 0600, fora do Git): `/etc/oriens-backup/r2.credentials` e
  `/etc/oriens-backup/postgres/{pg_service.conf,pgpass,root.crt}`. A senha fica só no
  `pgpass`. O script recusa arquivos legíveis por outros, `sslmode` diferente de
  `verify-full`, porta diferente de 5432 e imagem sem digest. Gire o token e a senha uma vez
  por ano e a cada troca de operador.

## Acesso do operador (mínimo)

| Item | Permissão |
|---|---|
| Usuário `oriens-backup-op` | Só chave SSH (senha bloqueada). Fora dos grupos `docker`, `sudo` e `adm`. Sem leitura de `/opt/oriens-uploads`. |
| sudo | Só os comandos exatos de [`sudoers`](sudoers): iniciar o backup e o ensaio, ativar ou desativar o timer, ver status e log das três unidades e rodar `install-secrets.sh`. |
| Escrita | `~/inbox` (credenciais a instalar) e `/run/oriens-backup-key` (chave do ensaio, em memória). |
| Banco | `oriens_backup_reader` ([`reader-role.sql`](reader-role.sql)): `SELECT` em `public`, sessão só leitura, sem escrita nem DDL, até 3 conexões. |

Os jobs rodam como root por unidades fixas (o `pg_dump` e o ensaio usam Docker). O operador não
altera código, unidades nem imagem: isso fica com root (o CEO), pelo `install.sh` de um SHA revisado.
`install-secrets.sh` move os arquivos do `inbox` para uma pasta só do root antes de copiar, para não
seguir links, e valida tudo offline (`oriens_backup.py check`). O ensaio pega a chave sem seguir
links e apaga o nome. As credenciais chegam pelo pedido de chave do OpenBot, nunca pelo chat.

## Instalação (depende da autorização do CEO)

1. **CEO, no Cloudflare** (conta da FutspringV2): crie o bucket privado `oriens-backups`, sem
   acesso público nem `r2.dev`, com `r2-lifecycle.example.json` e `r2-lock.example.json`. Crie um
   token *Object Read & Write* restrito a ele. Atualize a reserva do Futspring (seção de custo).
2. **CEO, no computador dele:** `age-keygen -o oriens-backup.key`. Guarde a chave no gerenciador
   de senhas e numa cópia offline. A chave pública (`age1…`) não é segredo.
3. **CEO, como root na VPS:** `apt-get install age`, checkout do SHA aprovado,
   `ops/backup/install.sh` e a chave SSH pública do operador em
   `~oriens-backup-op/.ssh/authorized_keys`. O certificado do Supabase vai para
   `/etc/oriens-backup/postgres/root.crt`.
4. **CEO, como root na VPS:** crie o papel com `reader-role.sql` e defina a senha com
   `\password` (fora do histórico e dos logs).
5. **CEO, no OpenBot:** preencha os pedidos de chave do operador: ID e segredo do token R2,
   senha do papel e chave privada `age`.
6. **Operador:** grava `config.json`, `r2.credentials`, `pg_service.conf` e `pgpass` no `inbox`
   (lendo os segredos dos arquivos do OpenBot, sem argumentos de comando) e roda
   `sudo /opt/oriens-backup/install-secrets.sh`. Se a conexão direta IPv6 falhar, usa o session
   pooler do exemplo.
7. **Operador:** `sudo systemctl start oriens-backup.service` e confere
   `sudo journalctl --no-pager -n 200 -u oriens-backup.service -u oriens-backup-drill.service` e
   `/var/lib/node_exporter/textfile_collector/oriens_backup.prom`.
8. **Operador:** ensaio de restauração (abaixo), registro na #157 e publicação dos alertas.
9. **Com o aceite do CEO:** `sudo systemctl enable --now oriens-backup.timer`.

## Ensaio de restauração isolado (mensal)

O operador grava a chave privada em `/run/oriens-backup-key/oriens-backup.key` (0600) e roda
`sudo systemctl start oriens-backup-drill.service`. O relatório sai no journal.

O ensaio baixa o último manifesto e os arquivos de cada tipo. Ele confere tamanho e SHA-256 e
decifra numa pasta privada. Depois restaura num PostgreSQL 17 descartável, sem rede, porta ou
log, com `--single-transaction --exit-on-error`. A seguir, compara o número de tabelas e a
versão do Flyway com o manifesto. Por fim, extrai os uploads e confere se cada anexo ativo do
banco restaurado existe com o tamanho registrado. Ele não aceita URL de banco e nunca toca a
produção. Contêiner, chave e texto claro são removidos mesmo em falha. O relatório JSON traz
contagens e duração por etapa: registre-o na tarefa e na tabela de ensaios do runbook
(`docs/runbook.md`). Restauração real em incidente: siga o runbook.

## Alertas (pasta Oriens no Grafana)

As regras ficam no repositório FutspringV2 (`ops/observability`), junto às do Oriens (#158):
backup com falha, backup com mais de 26 h, métricas ausentes, armazenamento projetado acima de
1,6 GB e ensaio com mais de 31 dias. Publique-as só depois da instalação, senão o alerta de
métricas ausentes dispara.

## Testes e reversão

- `python3 -B -m unittest discover -s ops/backup/tests -v`: testes com `docker`, `age` e S3
  falsos, incluindo falhas de envio, limites, permissões e TLS.
- O workflow `Backup` roda também o ensaio de ponta a ponta: PostgreSQL 17 com TLS
  `verify-full`, todas as migrações, dados sintéticos, papel de leitura real, `age` real e
  restauração isolada. Não usa credenciais nem gera artefatos.
- Desativar: `sudo systemctl disable --now oriens-backup.timer`. Nada é apagado; os objetos
  expiram pelo ciclo de vida. Remover o papel: `DROP ROLE oriens_backup_reader` após revogar
  os grants (`DROP OWNED BY oriens_backup_reader`).
