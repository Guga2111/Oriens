# ADR 028 · Pacote `health/` por funcionalidade

- **Status:** aceito
- **Substitui:** — | **Substituído por:** —
- **Data:** 2026-12-31
- **Tarefa:** [Oriens #322](https://oriens.luisgosampaio.com/tasks?task=322)
- **Decisores:** dono do produto (escopo e arquitetura da [spec de Saúde](../plans/2026-12-25-health-design.md) em
  2026-12-25; schema, contrato, fórmula e limites em 2026-12-28)

## Contexto

O [ADR 019](019-pacote-entertainment-por-funcionalidade.md) deixou o Lazer como o único pacote da API
organizado por funcionalidade e pede outro ADR para um módulo novo seguir o mesmo desenho. A Saúde vai
reunir perfil, pesagens, treinos e dieta, com regras de cálculo próprias, e consumir o Open Food Facts e
catálogos de exercícios e de alimentos.

## Decisão

O módulo fica em `com.oriens.oriens_api.health`, com o desenho do ADR 019:

- **`domain`**: as entidades JPA e os cálculos puros, sem Spring nem banco (`HealthPlan`, `WeightTrend`).
- **`application`**: os serviços, os limites do plano, os repositórios Spring Data e as visões. As portas
  das fontes externas entram aqui com a tarefa que trouxer a primeira fonte.
- **`adapter/<fonte>`**: um pacote por fonte externa. A fundação (#322) não tem nenhuma, então ele não existe ainda.
- **`web`**: controllers e comandos de entrada.

Valor derivado não é guardado. A tendência do peso sai de todas as pesagens a cada leitura. O plano sai do
perfil com o peso e o dia da última edição, que ficam na linha do perfil. Toda escrita de Saúde trava antes
a linha da conta (`UserRepository.lockWrites`), a mesma trava de `WorkCreationService`.

As regras transversais valem dentro do pacote, como no ADR 019.

## Alternativas consideradas

- **Camadas globais.** Misturariam os adapters e os cálculos de Saúde com o núcleo de trabalho e finanças.
- **Guardar a tendência em cada pesagem.** Leria menos linhas, mas corrigir uma pesagem antiga obrigaria a
  regravar todas as seguintes, com risco de deixar uma para trás. Uma conta tem no máximo 366 pesagens por
  ano, lidas em uma consulta pelo índice da chave única.
- **Guardar as metas calculadas.** Elas são função do que já está na linha. Uma mudança futura na fórmula
  altera as metas de perfis já salvos; se isso não for desejado, a entrega que mudar a fórmula decide.

## Consequências

- Os pacotes `entertainment/` e `health/` seguem a organização por funcionalidade. Outro módulo ainda exige ADR.
- Os controllers entram em `assignableTypes` do `WorkRequestBodyAdvice`, para o JSON estrito.
- As escritas de Saúde de uma mesma conta acontecem uma de cada vez.
