# ADR 024 · Logs em JSON e identificador por requisição

- **Status:** aceito (decisão do dono, 2026-12-25)
- **Substitui:** [ADR 017](017-erros-em-problem-details.md), só na parte em que `traceId` é gerado por erro | **Substituído por:** —
- **Data:** 2026-12-25
- **Tarefa:** [Oriens #181](https://oriens.luisgosampaio.com/tasks?task=181), etapa 1
- **Decisores:** dono do produto (desvio da D53)

## Contexto

A API escrevia texto no stdout, com uma exceção espalhada em dezenas de linhas no
Loki. `traceId` só existia na resposta de erro e no log dos 5xx: as outras linhas da
mesma requisição, como a falha de uma fonte do catálogo, não tinham como ser
ligadas a ela. O padrão SaaS pede logs JSON (D26) e OpenTelemetry (D53).

## Decisão

- **JSON nativo do Spring Boot**, só no perfil `prod`, no formato ECS. É o que o Alloy
  da stack compartilhada já lê para extrair o nível. Um evento por linha, com a pilha
  limitada a 50 quadros por exceção e 8 KiB, da causa raiz para fora.
  Desenvolvimento e testes continuam em texto.
- **Um UUID por requisição**, criado pela API. O mesmo valor vai no campo `traceId` de
  toda linha de log da requisição, em `X-Request-Id` de toda resposta, no `traceId`
  do Problem Details e no `requestId` das ferramentas e da auditoria MCP.
  O `X-Request-Id` recebido é ignorado.
- Quem cria é uma válvula do Tomcat (`RequestIdValve`), e não um filtro: o Tomcat
  registra a exceção que escapa dos filtros depois que todos já terminaram.
- Trabalho em outra thread leva o identificador (`RequestId`). Tarefas agendadas ficam sem.
- O identificador não vira label do Loki nem tag de métrica: a cardinalidade é ilimitada.
- **OpenTelemetry adiado** (desvio da D53): há um serviço só e nenhum armazenamento de
  rastros documentado. Rever se surgir um segundo serviço.

## Alternativas consideradas

- **Codificador JSON de terceiros ou `logback-spring.xml`.** Mais uma dependência ou
  arquivo para o que três propriedades resolvem.
- **Formato Logstash.** Campos mais curtos, mas o Alloy não extrairia o nível sem
  mudança na stack compartilhada.
- **Aceitar o `X-Request-Id` de quem chama.** Deixaria alguém de fora escolher o que
  vai para o log e repetir valores.

## Consequências

- `docker logs` em produção mostra JSON; a leitura confortável é pelo Loki.
  [Buscas prontas](../runbook.md#diagnóstico)
- Ficam sem identificador as respostas que não chegam à aplicação: as do próprio Nginx,
  as do Tomcat a um HTTP malformado e as da porta interna de gestão.
- As mensagens de exceção registradas por bibliotecas continuam no log, como antes.
  `WorkExceptionHandler` segue omitindo as suas.
