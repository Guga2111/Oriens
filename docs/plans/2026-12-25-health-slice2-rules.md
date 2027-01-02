# Saúde, Fatia 2: regras de contagem (#332 e #333)

Complementa a [spec da Saúde](2026-12-25-health-design.md). **Nada aqui foi aprovado pelo dono.** As escolhas que mudam o produto estão em [Decisões do dono](#decisões-do-dono).

**Invariante:** nenhum número de treino já registrado muda. Fichas e sessões existentes ficam sem progressão, sem superset e sem drop set, e os cálculos de hoje dão o mesmo resultado para elas.

## Termos de hoje, mantidos

- **Série efetiva:** trabalho ou falha. Aquecimento não conta.
- **Última execução:** a última sessão encerrada com ao menos uma série efetiva do exercício, em qualquer ficha. É a mesma do preenchimento atual.
- **1RM estimado:** `carga × (1 + reps / 30)`.

## Superset

1. São 2 ou mais exercícios **vizinhos** do mesmo treino, com letras A, B, C. Vale na ficha e na sessão. Mudar na sessão não muda a ficha.
2. **Ordem:** depois de uma série efetiva, o app vai para o próximo exercício do grupo que ainda tem série por fazer, sem descanso. Se não houver nenhum adiante, a volta acabou: o descanso começa, e a volta seguinte parte do primeiro com série por fazer.
   - *2 séries de cada:* A1, B1, descanso, A2, B2, descanso.
3. **Números diferentes de séries:** quem acabou sai da volta.
   - *A com 4 e B com 3:* A1 B1, descanso, A2 B2, descanso, A3 B3, descanso, A4, descanso.
4. **Aquecimento** fica fora da volta: tem o descanso de hoje e não troca de exercício.
5. A ordem é uma sugestão. A pessoa pode marcar qualquer série, e a regra 2 parte da que foi marcada.
6. **Troca no meio:** como hoje, as séries feitas ficam no original e o novo entra logo depois com as que faltavam, no mesmo grupo.
   - *A com 4, trocado após A1:* original com 1 de 1, novo com 0 de 3, depois B.
7. **Remoção:** o grupo segue com os outros. Com um só, deixa de ser superset. Remover não inicia descanso.
8. **Contagem:** cada série conta para o próprio exercício, como hoje, em volume, séries efetivas, recorde e fadiga.
   - *Remada 70 × 8 e face pull 25 × 15:* volume 560 + 375 = 935 kg, e 1 série efetiva para cada exercício.

## Drop set

1. É **uma** série efetiva seguida de 1 a 3 reduções, sem descanso. Cada etapa é mais leve que a anterior. Aquecimento não vira drop set.
2. Um toque conclui a série com as reduções, e só então o descanso começa. Em superset, vale o fim da volta.
3. **Volume:** soma todas as etapas.
   - *60 × 10, 45 × 8 e 35 × 6:* 600 + 360 + 210 = **1.170 kg**.
4. **Séries efetivas e fadiga:** o conjunto conta **1**. No exemplo, 1 série, não 3.
5. **Recorde e 1RM:** só a primeira etapa. As reduções não criam nem superam recorde, e não entram no 1RM da Evolução.
   - *80 × 8 com redução 60 × 22:* o 1RM é 101,3 kg, da primeira etapa. A redução daria 104,0 e fica fora.
6. **RIR e progressão:** só a primeira etapa é registrada e avaliada.
7. **Preenchimento:** as reduções da última vez. Sem elas, 20% a menos por etapa, arredondado para baixo ao múltiplo de 2,5 kg, com as mesmas repetições.
   - *60 kg:* 60 × 0,8 = 48 → **47,5**; 47,5 × 0,8 = 38 → **37,5**.
8. **Comparação com a última vez:** série com todas as etapas contra a mesma série com todas as etapas.

## Progressão

Configurada por exercício da ficha: **nenhuma** (padrão e estado de toda ficha existente), **linear** ou **dupla**. Passo de carga de 0,5 a 20 kg (padrão **2,5**) e RIR mínimo para subir de 0 a 3 (padrão **1**; 0 = o RIR nunca segura).

**Base:** as séries efetivas da última execução, até o número planejado na ficha. Aquecimento, reduções e séries além do plano ficam fora. A conta usa a carga de cada série, então uma pirâmide continua pirâmide.

| Regra | Sobe um passo quando | Ao subir | Se não subir |
| --- | --- | --- | --- |
| Linear | todas as séries planejadas chegaram ao **mínimo** da faixa | reps voltam ao mínimo | mantém a carga e pede ao menos o mínimo |
| Dupla | todas chegaram ao **topo** da faixa | reps voltam ao mínimo | mantém a carga e pede 1 rep a mais, até o topo |

Exemplos com passo 2,5 e RIR mínimo 1:

| Ficha | Última vez | Sugestão |
| --- | --- | --- |
| Dupla 3 × 8–10 | 60 × 10, 10, 10 | **62,5 × 8** |
| Dupla 3 × 8–10 | 60 × 10, 9, 8 | **60 × 10, 10, 9** |
| Dupla 3 × 8–10 | 60 × 10, 10, 10, RIR 2, 1, 0 | **60 × 10**: a 3ª ficou abaixo do RIR mínimo |
| Dupla 3 × 8–10 | 60 × 10, 10 | **60 × 10**: foram 2 de 3 séries |
| Dupla 3 × 8–10 | 60 × 10, 70 × 10, 80 × 10 | **62,5 × 8, 72,5 × 8, 82,5 × 8** |
| Linear 3 × 8 | 70 × 8, 8, 8 | **72,5 × 8** |
| Linear 3 × 8 | 70 × 8, 8, 7 | **70 × 8** |
| Dupla 3 × 8–12 | sem carga, 12, 10, 9 | **12, 11, 10 reps** |

- **RIR:** uma série com RIR abaixo do mínimo segura a carga de todas. Falha vale RIR 0, mesmo com outro RIR anotado. Sem RIR anotado, só as repetições decidem.
- **Sem carga (0 kg):** só as repetições sobem, nas duas regras, até o topo. No topo, a sugestão repete e diz para aumentar a faixa ou usar carga.
- **Sem histórico:** nenhuma carga sugerida, só a faixa da ficha e a frase “Primeira vez neste exercício”.
- **Limite:** a carga sugerida para em 999 kg, como hoje.
- **Congelada no início:** regra, passo, RIR mínimo e séries planejadas são copiados para a sessão, como a faixa já é. Exercício adicionado ou trocado no treino não tem sugestão.

**Na tela:** o preenchimento com a última execução continua. A sugestão aparece ao lado, com o motivo (“3 × 10 com 75 kg na última vez, no topo da faixa.”), e só entra quando a pessoa toca em **Usar sugestão**. Ela nunca muda série concluída nem valor digitado. **Ignorar** vale só para aquele treino.

**Limite conhecido:** a última execução é por exercício, não por ficha. Com 5 reps pesadas em uma ficha e 12 leves em outra, a sugestão de uma parte da outra, como o preenchimento de hoje.

## Cardio

| Campo | Regra |
| --- | --- |
| Modalidade | obrigatória: Corrida, Caminhada, Bicicleta, Elíptico, Escada, Remo, Natação, Pular corda, Outro |
| Duração | obrigatória, 1 a 600 minutos inteiros |
| Distância | opcional, 0,01 a 300 km, até 2 casas |
| Calorias | opcional, 1 a 5.000 kcal inteiras |
| Data | hoje ou passada; vários registros no mesmo dia |

- Campo vazio é **ausente**, nunca zero. *Caminhada de 25 min e 2,4 km* aparece como “25 min · 2,4 km”, sem kcal.
- Tocar no registro edita todos os campos. Excluir fica ali e pede confirmação.
- Não entra em séries, volume, recorde, fadiga, rodízio da ficha, dias treinados nem metas da dieta. *380 kcal de corrida não mudam a meta de 2.200 kcal.*

## Medidas

| Medida (cm, até 1 casa) | Cintura | Braço | Peito | Coxa |
| --- | --- | --- | --- | --- |
| Faixa aceita | 40 a 200 | 15 a 80 | 50 a 200 | 25 a 120 |

- Todas são opcionais, com ao menos uma preenchida. Data de hoje ou passada.
- **Um registro por dia**, como a pesagem. O dia já medido abre preenchido, e salvar corrige. *Cintura 82,1 e depois 82,0 hoje:* um registro, com 82,0.
- Apagar um campo torna a medida ausente naquele dia. Ela some da lista e não vira ponto no gráfico.
- **Variação:** última menos primeira medida do período. *84,0 em 30/11 e 82,5 em 22/12:* “−1,5 desde 30 nov”. Com uma só, mostra a data dela.
- A variação é texto neutro: sem verde, vermelho ou juízo. O gráfico tem a tendência do peso em faixa própria, no mesmo eixo de datas.

## Decisões do dono

| # | Decisão | Recomendação |
| --- | --- | --- |
| 1 | RIR mínimo padrão | **1**. Quem treina até a falha nunca sobe com esse padrão e precisa escolher “Não usar” na ficha |
| 2 | Drop set vale quantas séries | **1**, com volume de todas as etapas e recorde só da primeira |
| 3 | Cardio conta como dia treinado no Resumo e no mapa de 52 semanas | **Não**. Os números atuais seguem só de musculação |
| 4 | Modalidades de cardio | **Lista fixa de 9**, com “Outro” e sem texto livre |
| 5 | Braço e coxa por lado | **Uma medida de cada**, com o lembrete de usar sempre o mesmo lado |
