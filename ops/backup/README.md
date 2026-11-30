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
- **Cifra:** os dumps têm dados pessoais e financeiros. A chave privada `age` fica com o CEO,
  num gerenciador de senhas e numa cópia offline. Ela só entra na VPS durante o ensaio,
  em `/run` (memória), e é apagada logo depois. Quem obtiver o token do R2 não lê nada.
- **Credenciais na VPS** (root, 0600, fora do Git): `/etc/oriens-backup/r2.credentials` e
  `/etc/oriens-backup/postgres/{pg_service.conf,pgpass,root.crt}`. A senha fica só no
  `pgpass`. O script recusa arquivos legíveis por outros, `sslmode` diferente de
  `verify-full`, porta diferente de 5432 e imagem sem digest. Gire o token e a senha uma vez
  por ano e a cada troca de operador.

## Instalação (depende da autorização do CEO)

**CEO, fora da VPS:**

1. No Cloudflare (conta da FutspringV2), crie o bucket privado `oriens-backups`, sem acesso
   público nem domínio `r2.dev`. Aplique `r2-lifecycle.example.json` (ciclo de vida) e
   `r2-lock.example.json` (bloqueio de 7 dias).
2. Crie um token R2 *Object Read & Write* restrito a `oriens-backups`. Anote o ID da conta.
3. No seu computador: `age-keygen -o oriens-backup.key`. Guarde o arquivo no gerenciador de
   senhas e numa cópia offline. A linha `public key: age1…` vai para a configuração.
4. Atualize a reserva do Futspring (seção anterior) antes do primeiro envio.

**Operador na VPS, com o acesso do CEO** (credenciais digitadas pelo CEO ou trocadas por
canal seguro, nunca pelo chat):

5. Confira o AWS CLI v2 (`aws --version`) e instale o `age`: `sudo apt-get install age`.
   Em um checkout do SHA aprovado: `sudo ops/backup/install.sh`. Ele baixa a imagem fixada,
   copia os scripts e as unidades e não ativa nada.
6. Copie `config.example.json` para `/etc/oriens-backup/config.json` com o ID da conta e a
   chave pública. Crie `r2.credentials` como em `r2.credentials.example`, o
   `pg_service.conf` a partir de `pg_service.example.conf` e o `root.crt` (certificado SSL
   do painel do Supabase), todos com `sudo chmod 600`.
7. Crie o papel de leitura como `postgres`, com a senha do banco digitada no prompt, e grave a
   nova senha no `pgpass` (`db.<PROJECT_REF>.supabase.co:5432:postgres:oriens_backup_reader:<senha>`,
   0600). Se a conexão direta IPv6 falhar, use o session pooler indicado no exemplo.

   ```sh
   sudo docker run --rm -it --network=host -v "$PWD/ops/backup:/sql:ro" \
     -v /etc/oriens-backup/postgres/root.crt:/pg/root.crt:ro \
     postgres:17-alpine@sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73 \
     psql "host=db.<PROJECT_REF>.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert=/pg/root.crt"
   postgres=> \i /sql/reader-role.sql
   postgres=> \password oriens_backup_reader
   ```

8. Primeira execução: `sudo systemctl start oriens-backup.service`, depois
   `journalctl -u oriens-backup.service -n 50` e
   `cat /var/lib/node_exporter/textfile_collector/oriens_backup.prom`.
9. Faça o ensaio de restauração (próxima seção) e publique os alertas na stack de observabilidade.
10. Com o aceite do CEO: `sudo systemctl enable --now oriens-backup.timer` e
    `systemctl list-timers oriens-backup.timer`.

## Ensaio de restauração isolado (mensal)

```sh
sudo install -m 600 /dev/stdin /run/oriens-backup.key   # o CEO cola a chave privada e tecla Ctrl-D
sudo python3 /opt/oriens-backup/restore_drill.py --identity /run/oriens-backup.key \
  --metrics-dir /var/lib/node_exporter/textfile_collector
sudo shred -u /run/oriens-backup.key
```

O ensaio baixa o último manifesto e os arquivos de cada tipo. Ele confere tamanho e SHA-256 e
decifra numa pasta privada. Depois restaura num PostgreSQL 17 descartável, sem rede, porta ou
log, com `--single-transaction --exit-on-error`. A seguir, compara o número de tabelas e a
versão do Flyway com o manifesto. Por fim, extrai os uploads e confere se cada anexo ativo do
banco restaurado existe com o tamanho registrado. Ele não aceita URL de banco e nunca toca a
produção. Contêiner e texto claro são removidos mesmo em falha. O relatório JSON traz contagens
e duração por etapa: registre-o na tarefa e na tabela de ensaios do runbook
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
