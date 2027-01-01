# Alimentos: fontes, licenças e busca

A busca de alimentos da Saúde junta três origens, cada uma em sua tabela, e nunca mistura valores de duas:

| Ordem | Origem (`source`) | Tabela | Valores |
| --- | --- | --- | --- |
| 1 | Alimentos da pessoa (`CUSTOM`) e refeições salvas | `health_food_custom`, `health_saved_meal` | por porção, como a pessoa cadastrou |
| 2 | TACO (`TACO`) | `health_food_catalog` | por 100 g |
| 3 | Open Food Facts, produtos do Brasil (`OPEN_FOOD_FACTS`) | `health_food_open_food_facts` | por 100 g ou 100 ml |

## Licenças

Só entra fonte com licença confirmada. As aprovações são do dono e valem para as condições abaixo.

| Fonte | Licença e onde foi conferida | Estado |
| --- | --- | --- |
| [TACO, 4ª edição, 2011](https://nepa.unicamp.br/publicacoes/tabela-taco-excel/), NEPA/UNICAMP | “É permitida a reprodução parcial ou total desta obra, desde que citada a fonte”, no texto do [PDF](https://nepa.unicamp.br/publicacoes/tabela-taco-pdf/) | Liberada |
| [Open Food Facts](https://openfoodfacts.org) | Banco sob a [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), conteúdo sob a [DbCL](https://opendatacommons.org/licenses/dbcl/1-0/), nos [termos de uso](https://world.openfoodfacts.org/terms-of-use) | Aprovada em 31/12/2026, só os dados |
| Instrução Normativa Anvisa 75/2020, Anexo V retificado em 13/10/2022 | Ato oficial, sem proteção autoral ([Lei 9.610/98](https://www.planalto.gov.br/ccivil_03/leis/l9610.htm), art. 8º, IV) | Aprovada em 31/12/2026, só para porções |
| TBCA (USP) | Não permite este uso | **Proibida.** Nenhum dado dela entra |
| Tabela de medidas caseiras da POF (IBGE) | Nenhuma permissão de reprodução encontrada | Fora |

### Crédito obrigatório

A busca e as refeições salvas devolvem `attributions`, um crédito por fonte usada, com título, autor, link,
licença, link da licença e mudanças. A tela que mostra os alimentos exibe esses campos com os links.

### Condições do Open Food Facts

- Só dados. Nenhuma foto de produto, nem endereço de imagem, é pedida, guardada ou devolvida.
- A cópia local fica em **tabela própria**. Com origens na mesma tabela, bastaria uma atualização para completar
  um registro com dado de outra. Separada, também dá para entregar a cópia sem nada da TACO ou das pessoas.
- `health_food_open_food_facts` é um banco derivado e continua sob a **ODbL 1.0**. As mudanças são: seleção de
  produtos do Brasil com calorias e macros, uma casa decimal, marca sem o prefixo de idioma e porção só na unidade do produto.

**Pedido de cópia:** a ODbL dá a quem usa o Oriens o direito de pedir o banco derivado. Entregue só essa tabela, que não
tem dado de conta nem de quem buscou, junto com o aviso “Contém dados do Open Food Facts, disponíveis sob a Open
Database License (ODbL) 1.0” e os dois links acima:

```sh
psql "$DATABASE_URL" -c "\copy (select barcode, name, brand, unit, kcal, protein_g, carbs_g, fat_g, fiber_g, serving_amount, fetched_at from health_food_open_food_facts order by barcode) to 'oriens-open-food-facts.csv' csv header"
```

## TACO

[`health/taco.json`](../../apps/api/src/main/resources/health/taco.json) tem 592 dos 597 alimentos da planilha oficial
(`sha256` no próprio arquivo), consultada em 31/12/2026. Os valores usam o arredondamento da tabela publicada:
calorias inteiras e macros com uma casa. Os 592 foram comparados com o PDF da mesma edição, sem diferença.

| Na planilha | No Oriens |
| --- | --- |
| `Tr` (traço) | 0: a TACO usa para valores que arredondam para zero ou ficam abaixo do limite de medição |
| `NA` (não aplicável) | 0: o nutriente não se aplica ao alimento, como a fibra da carne e a proteína do óleo |
| `*` (em reavaliação) ou em branco | ausente, nunca zero |
| Carboidrato negativo, obtido por diferença | 0, como o PDF publica |

Sem calorias ou algum macro, o alimento fica de fora: iogurte sabor abacaxi, leite desnatado UHT, leite integral,
aguardente de cana e coco verde cru. Sem fibra, entra com `fiberG` nulo. `otherNames` são nomes que o Oriens
acrescentou só para a busca, como “arroz branco” e “macaxeira”.

A carga roda ao subir a API, em uma transação, e identifica o alimento pelo número da TACO. Repetir não duplica, não troca
o ID e só grava o que mudou. **Nunca remova um número do arquivo:** refeições apontam para ele.

## Porções

A TACO não traz medidas caseiras. As porções ficam em
[`health/taco-portions.json`](../../apps/api/src/main/resources/health/taco-portions.json), uma lista explícita, sem casamento por
nome. Cada porção guarda a própria origem, separada da origem dos nutrientes:

- **`ANVISA`, 118 alimentos:** gramas do Anexo V, com a linha do ato em `category`. O ato sugere o utensílio, mas não diz
  quantas colheres ou fatias são, então o nome é só “1 porção”.
- **`ORIENS`, 7 alimentos:** referência do Oriens, do protótipo aprovado: arroz branco cozido (4 colheres de sopa, 100 g), feijão
  carioca cozido (1 concha média, 120 g), pão francês (50 g), banana-prata (70 g) e ovo de galinha inteiro, cru ou cozido (50 g).
- **Os outros 467** aceitam só gramas.

Regras para acrescentar uma: a categoria e o estado (cru, pronto, em conserva) precisam bater claramente; na dúvida, só
gramas. Mililitro não vira grama: o ato dá óleos, leite fluido, bebida láctea e sucos em ml, e eles ficaram sem porção.

A fonte é o Anexo V **retificado no DOU nº 195, de 13/10/2022**, na
[versão compilada](https://visa.jundiai.sp.gov.br/wp-content/uploads/2024/08/IN_75_2020-requisitos-para-rotulagem-nutricional.pdf)
publicada pela Vigilância Sanitária de Jundiaí, consultada em 31/12/2026. As gramas de todas as porções `ANVISA` foram conferidas
com ela. O anexo [original](https://www.in.gov.br/en/web/dou/-/instrucao-normativa-in-n-75-de-8-de-outubro-de-2020-282071143), de
2020, trazia só o número, em uma coluna “g ou ml”. A retificação definiu a unidade de cada linha, e por isso iogurte e leite
fermentado (200 g), creme de leite e leite de coco (15 g), mel, melado, glicose e leite condensado (20 g) têm porção.

## Open Food Facts: como a API consulta

- Um endereço só, fixo no código: `POST https://search.openfoodfacts.org/search`, o serviço de texto que a
  [documentação](https://openfoodfacts.github.io/openfoodfacts-server/api/) indica. Não segue redirecionamento e lê até 512 KB.
- Saem do Oriens apenas as palavras ou o código buscado, no corpo do pedido. Elas não vão para o log.
- No máximo 10 chamadas por minuto, o limite publicado para buscas. Depois de uma falha, 1 minuto sem chamar.
- A busca espera até 2 segundos. Sem resposta, devolve o que há no Oriens com `partial: true` e o aviso em `notice`.
- Uma resposta vale por 1 hora em memória. Os produtos ficam na tabela e continuam aparecendo com a fonte fora do ar.
- Produto sem código, nome, calorias ou macro, ou com valor impossível, é descartado.

| Configuração | Uso |
| --- | --- |
| `OPEN_FOOD_FACTS_CONTACT` | Contato que a fonte pede no `User-Agent`. Vazio por padrão |
| `ORIENS_HEALTH_OPENFOODFACTS_ENABLED=false` | Desliga a consulta. A busca segue com os dados locais e `partial: true`. O compose não a repassa: declare-a em `environment` da API |

## Recentes e mais usados

`GET /health/foods/recent` monta a lista na hora, a partir das refeições marcadas no último ano e do que a pessoa criou. Nada é
gravado para isso. Ela vem no formato da busca, com `attributions` dos alimentos; cada refeição salva traz as dela, e a tela
mostra as duas.

## Cardápios e dias registrados

O item de um cardápio e o de um dia guardam cópia dos valores e a origem, em `source` e `credits`. As respostas trazem
`attributions` com as fontes dessas cópias, inclusive as de dentro de uma refeição salva, e a tela **precisa** mostrar. Uma
carga nova da TACO ou do Open Food Facts não muda o que já foi copiado. O contrato está na
[spec](../plans/2026-12-25-health-design.md#contrato-de-cardápio-diário-água-resumo-e-evolução-326).

## Fotos de refeição

Seguem as regras das [fotos privadas](security-uploads.md#fotos-privadas-da-saúde), no diretório
`/opt/oriens-uploads/meal-photos`. A mesma foto pode ser usada por mais de uma linha: o arquivo só sai quando nenhuma
tabela de `MealPhotoFiles.TABLES` aponta para ele: a refeição salva (`health_saved_meal`) ou um dia registrado
(`health_nutrition_entry`). O envio acima de 1 MB depende do [vhost](../../ops/nginx/oriens.conf) desta versão.
