# Ambiente efêmero de E2E

[`scripts/e2e.sh`](../../scripts/e2e.sh) sobe uma cópia descartável da produção,
roda o Playwright e destrói tudo no fim, inclusive em falha:

- a imagem da API construída da árvore atual, com o perfil `prod`;
- PostgreSQL 17 vazio, em memória, migrado pelo Flyway;
- a SPA compilada atrás do Nginx 1.24 com o [vhost versionado](../../ops/nginx/oriens.conf),
  em `https://localhost`. O cookie de sessão `__Host-` exige HTTPS.

O script troca só o domínio do vhost por `localhost`, para que um erro de
configuração nunca alcance a produção. Os includes do Certbot e o certificado
são gerados na hora, assim como as senhas e chaves. A definição dos contêineres
fica em [`docker-compose.e2e.yml`](../../ops/compose/docker-compose.e2e.yml).

## Uso local

Com Docker, `openssl` e as portas 443 e 8080 livres (pare o Compose de
desenvolvimento), na raiz:

```sh
(cd apps/client && bun ci && bun run playwright install chromium)
scripts/e2e.sh smoke.spec.ts --project=desktop
scripts/e2e.sh
```

Os argumentos vão para o `playwright test`; sem eles, roda a suíte completa.
`make e2e` continua usando o Vite e a [API local](setup.md#cliente).
Antes do Playwright, o script confere que o Nginx responde em HTTP/2 e que um cliente
só com HTTP/1.1 continua atendido.
Em falha, os traces e o log dos contêineres (`stack.log`) ficam em
`apps/client/test-results/`.

## Limites de login

O vhost mantém os limites de produção: 10 logins e 5 cadastros por minuto por
IP. O navegador sempre passa pelo Nginx. A preparação dos testes (contas e dados)
chama a API em `127.0.0.1:8080`, e a maioria dos cenários reaproveita a sessão
aberta ali. Use login pela tela só quando ele for o objeto do teste. Só o limite
por IP da própria API sobe neste ambiente, porque a preparação e o navegador
chegam a ela pelo mesmo IP do Docker.

## No CI

O workflow [E2E](../../.github/workflows/e2e.yml) é informativo e não faz parte
dos checks obrigatórios da [política de merge](merge-policy.md).

| Check | Quando roda | Escopo |
|---|---|---|
| `e2e (smoke)` | Todo PR para a `main`, com meta de até 5 minutos | Login, criação de tarefa e capa de projeto que abre no navegador |
| `e2e (full)` | PR de release (`release-please--branches--main`) e acionamento manual | Suíte completa em desktop e mobile |

Para acionar à mão: `gh workflow run e2e.yml --ref <branch>`. Em falha, baixe o
artefato `e2e-smoke` ou `e2e-full`, guardado por sete dias, e abra o trace com
`bun run playwright show-trace <trace.zip>` em `apps/client`. Ele só contém contas e credenciais
geradas no job, que deixam de existir com o ambiente. Os cenários de
administração ficam pulados, porque não há conta ADMIN sintética.
