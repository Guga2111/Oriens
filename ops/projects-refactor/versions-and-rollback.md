Parte de [P0 — baseline e procedimento operacional](README.md).

## Versões, primeira conta e liberação

P6 só libera frontend/API compatíveis juntos, com `ddl-auto=validate` no perfil de execução.
Não existe convivência com código antigo no novo banco. P2 deve provar respostas 410/428
seguras ao cliente antigo, incluindo POST sem chave/modo e PUT integral. Cache antigo não
autoriza perder vínculos. Registrar baseline instalada e commit de ambas as aplicações.

Bloqueios de código resolvidos em P6: JWT_SECRET externa obrigatória e compartilhada
entre emissão/verificação; startup recusa chave ausente/curta. Cadastro cria somente USER
com novo ID/hash; init-admin é negado. Perfil prod usa validate, provado em PostgreSQL.
A primeira conta é criada pelo cadastro comum; promoção administrativa é operação
restrita de manutenção. A chave real ainda precisa ser provisionada/rotacionada no alvo.

Estado e sequência final: [RELEASE.md](RELEASE.md). Registro de autorização, backup e
restore do alvo real continuam pendentes; o ensaio descartável não os substitui.

Testar cadastro/login, usuário A/B, criação dos dois modos, task sem datas, Hoje/semana, jobs
sem dados reais e rollback antes de reabrir. Não enviar notificações para usuários reais no ensaio.
Imagens em armazenamento externo permanecem; reset do banco não autoriza limpeza de uploads.

## Rollback

Antes do DROP: abortar e retomar versão anterior se nada destrutivo ocorreu.
Após reset sem novas escritas: manter manutenção, restaurar backup validado num banco de
recuperação vazio, provisionar grants, apontar **versão anterior** para esse banco,
conferir contagens/acesso e então abrir. Downgrade de código sobre schema novo não é seguro.
Após novas escritas: não restaurar automaticamente snapshot antigo; exportar estado novo,
manter manutenção e decidir correção para frente ou aceitar explicitamente perda das novas escritas.
Nunca remover backups automaticamente nem restaurar por cima de banco com registros.
