Parte de [Configuração e operação do MCP](mcp-operations.md).

## Operação e publicação

MCP permanece **desabilitado por padrão**.

Antes de habilitar um ambiente público:

1. Identifique host, banco e operador e confira o backup e o restore isolado. O
   Flyway aplica as migrações MCP V4–V6 com as demais no startup. O Hibernate
   confere o resultado com `ddl-auto=validate`.
2. Publique API e frontend compatíveis com versões/idempotência financeira antes
   de reabrir escritores. Não mantenha instâncias financeiras antigas em paralelo.
3. Configure issuer/recurso HTTPS, origem confiável de frontend e callbacks exatos.
   A ponte atual usa cookie HttpOnly Secure/SameSite Lax: frontend e API devem ser
   do **mesmo site**, com HTTPS em ambos (subdomínios distintos são permitidos).
   Origens completamente distintas não são cobertas por essa topologia. Não
   enfraqueça CSRF/CORS/cookie para contornar uma publicação incorreta.
4. Desabilite registro de query strings de OAuth/callback, cookies, Authorization
   e corpos com credenciais no proxy/APM. Sirva a SPA com fallback para `/config`
   e `/auth`. O frontend não deve ter analytics capturando esses fluxos.
5. Confira os metadados públicos pelo endereço HTTPS publicado. Execute os dois
   clientes, autorize uma leitura sintética, recuse acesso fora do recorte, reduza
   acesso e revogue. Confirme login normal, WhatsApp e estados nos três tamanhos.
6. Habilite o flag em todas as instâncias somente após o smoke. Observe erros,
   limites e correlação sem conteúdo de domínio. A evidência loopback não prova
   certificados, proxy ou DNS públicos.

Rollback: desabilite MCP/novas autorizações em todas as instâncias e preserve
schema aditivo, versões, recibos, tombstones e histórico. O login normal continua
disponível. Volte apenas para uma API/frontend compatível com as escritas
financeiras protegidas; um escritor que ignora versões não é um rollback seguro.
Restaurar banco exige alvo novo/isolado e troca coordenada conforme o runbook.
O teste P4 verifica desligar/religar em instâncias independentes com o mesmo
PostgreSQL descartável e sem perda da autorização persistida.

## Rotação da chave de proteção

A rotação inicial invalida conexões existentes e exige nova autorização, em vez
de prometer recriptografia online não implementada. Procedimento do operador,
com alvo literal, manutenção, escritores parados e backup/restore conferido:

1. Desabilitar MCP/novas autorizações em todas as instâncias.
2. Em transação, travar conexões em ordem de ID; registrar um evento `key_rotation`
   por conexão ainda não revogada; marcar revogação, incrementar `version` e
   `policy_revision`; encerrar os fluxos temporários. Não apagar histórico.
3. Provisionar nova chave/salt no secret manager em todas as instâncias. Preservar
   a chave antiga somente sob a política de recuperação dos backups.
4. Subir o mesmo código, verificar que tokens anteriores falham e novos fluxos
   funcionam, e só então retomar conforme os gates de liberação. Autorizações
   antigas permanecem revogadas e expiram pela limpeza normal.

Não trocar a chave de somente uma instância. Não habilitar novamente grants
revogados. A execução desse procedimento em ambiente compartilhado precisa de
aprovação operacional explícita.
