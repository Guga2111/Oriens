# Catálogo de exercícios

O catálogo base da Saúde tem 165 exercícios de força, com nome, instruções e dicas em
pt-BR e uma animação do movimento. Os textos e as mídias vêm de uma fonte aberta e são
servidos pelo próprio Oriens. Ninguém os edita pela API.

## Fonte e licença

| Item | Valor |
| --- | --- |
| Fonte | [Open Exercises Dataset](https://github.com/laurentwu/open-exercises-dataset), de Laurent Wu |
| Commit fixado | [`02e4fd1a676455a4a7624d8d2d96cb8e2fd59e70`](https://github.com/laurentwu/open-exercises-dataset/tree/02e4fd1a676455a4a7624d8d2d96cb8e2fd59e70) (07/12/2026) |
| Licença de dados e animações | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Conferida em | 31/12/2026, no commit fixado |

O que foi conferido:

- `LICENSE` traz o texto da Creative Commons Attribution 4.0 International e `meta.json` declara `CC-BY-4.0`.
- O `README.md` diz “Data, animations and taxonomy: CC BY 4.0”. O código do site é MIT e não é usado aqui.
- Origem das imagens: o autor informa que gerou todas com ferramentas de IA, sem partir de arte de
  terceiros, e que o uso comercial é permitido ([issue 1](https://github.com/laurentwu/open-exercises-dataset/issues/1),
  [issue 3](https://github.com/laurentwu/open-exercises-dataset/issues/3)). Ele pede um crédito e o aviso de mudanças.

A licença permite copiar, adaptar e redistribuir, com crédito, link para a licença e indicação das mudanças.
As imagens do `free-exercise-db`, usadas no protótipo, **não** podem entrar no produto: a origem delas não é clara.

### Crédito obrigatório

> Open Exercises Dataset (https://github.com/laurentwu/open-exercises-dataset) by Laurent Wu, licensed
> under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)

O detalhe de cada exercício do catálogo traz `attribution`, com título, autor, link da fonte, licença, link
da licença e o aviso de mudanças. A tela que mostra a demonstração exibe esses campos.

Mudanças feitas pelo Oriens: seleção de 165 dos 1.157 exercícios, tradução e adaptação dos textos para
pt-BR, agrupamento dos músculos e dos equipamentos, e redução das animações.

## Arquivos

| Arquivo | Conteúdo |
| --- | --- |
| [`health/exercises.json`](../../apps/api/src/main/resources/health/exercises.json) | os exercícios, com os músculos e equipamentos como a fonte os informa |
| [`health/exercise-media/`](../../apps/api/src/main/resources/health/exercise-media) | `<id>.webp`, a animação, e `<id>-poster.webp`, o primeiro quadro parado |

As mídias somam 13,3 MB (12,6 MB de animações e 0,7 MB de quadros parados). Os originais dos mesmos
exercícios somam 22 MB. Cada quadro foi reduzido para 384 × 288, com margem branca quando a proporção era
outra, e regravado em WebP com qualidade 60, mantendo a duração.

As mídias vão dentro do JAR e a API as serve em `/api/v1/health/exercise-media/`, para quem tem sessão, com
cache privado de 30 dias. O quadro parado serve de miniatura e para quem prefere menos movimento.

## Regra de músculos

A fonte lista 24 músculos, em ordem alfabética. O Oriens usa 10 grupos:

| Grupo | Músculos da fonte |
| --- | --- |
| `CHEST` | chest |
| `BACK` | lats, upper-back, traps, lower-back |
| `SHOULDERS` | front-delts, side-delts, rear-delts, rotator-cuff |
| `BICEPS` · `TRICEPS` | biceps · triceps |
| `QUADS` | quads, adductors |
| `HAMSTRINGS` | hamstrings |
| `GLUTES` | glutes, abductors |
| `CALVES` | calves, shins |
| `CORE` | abs, obliques |
| nenhum | forearms, hip-flexors, serratus, neck |

1. **Primário:** entre os grupos que a fonte marca como primários, vale o primeiro nesta ordem: `BICEPS`,
   `TRICEPS`, `CHEST`, `SHOULDERS`, `BACK`, `HAMSTRINGS`, `QUADS`, `GLUTES`, `CALVES`, `CORE`. O braço vem antes
   porque só aparece ao lado de um grupo grande quando a variação é voltada para ele, como no supino fechado.
2. **Secundários:** os outros grupos primários e os secundários da fonte, sem repetição e sem o primário.
3. Um exercício sem primário em nenhum grupo, ou com músculo desconhecido, impede a API de subir.

O equipamento segue a mesma ideia: banco, barra fixa, paralelas e caixote são apoio, então sozinhos contam
como peso corporal. A regra está em
[`OpenExercisesMapping`](../../apps/api/src/main/java/com/oriens/oriens_api/health/adapter/openexercises/OpenExercisesMapping.java)
e é coberta por `OpenExercisesMappingTest`.

## Carga

A API carrega o arquivo ao subir, em uma transação. Cada exercício é identificado pelo `id` da fonte: subir de
novo não duplica nem troca o ID interno, e só grava o que mudou no arquivo.

Ao mudar o catálogo:

- **Nunca remova nem renomeie um `id`.** Fichas e treinos vão apontar para o exercício.
- Traga dado novo só da mesma fonte, atualizando o commit fixado e conferindo a licença nele.
- Outra fonte exige licença permissiva confirmada, aprovação e crédito próprio.
- Uma mídia trocada só aparece para quem já a viu depois de até 30 dias, por causa do cache. Se a troca corrigir
  um erro, sirva-a em outro endereço.

## Operação das fotos

As fotos dos exercícios customizados não fazem parte do catálogo. A API cria
`/opt/oriens-uploads/exercise-photos` no primeiro envio, no mesmo volume e com as mesmas permissões dos
[anexos de tarefa](deploy.md#anexos-privados-de-tarefas). [Regras de validação e acesso](security-uploads.md#fotos-privadas-de-exercício-customizado).

Cada foto é registrada em `health_exercise_photo` antes de o arquivo existir. A cada 5 minutos a limpeza apaga as
fotos **registradas** há mais de 10 minutos que nenhum exercício usa. Ela não lista o diretório: um arquivo que o
banco não conhece nunca é apagado, mesmo que a API suba com um banco vazio, antigo ou errado sobre o volume real.

Depois de um restore para um ponto anterior, as fotos enviadas desde então ficam no disco sem registro, inclusive
as de contas excluídas. A API não as mostra nem as apaga. Remova-as à mão, depois de conferir que o banco é o certo.

O envio depende do [vhost](../../ops/nginx/oriens.conf) desta versão, que aceita 3 MB na rota das fotos. Com o
vhost anterior, fotos acima de 1 MB recebem 413 do Nginx.
