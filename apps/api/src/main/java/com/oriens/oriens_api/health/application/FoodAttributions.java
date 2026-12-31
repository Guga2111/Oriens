package com.oriens.oriens_api.health.application;

import com.oriens.oriens_api.health.application.FoodViews.Attribution;
import com.oriens.oriens_api.health.domain.FoodSource;

import java.util.List;
import java.util.stream.Stream;

/** The credit of each shared source. Its licence and what it demands: docs/guides/food-catalog.md. */
final class FoodAttributions {
    private static final List<Attribution> ALL = List.of(
        new Attribution(FoodSource.TACO, "Tabela Brasileira de Composição de Alimentos (TACO), 4ª edição revisada e ampliada, 2011",
            "NEPA – UNICAMP", "https://nepa.unicamp.br/publicacoes/tabela-taco-excel/",
            "Reprodução permitida com citação da fonte", "https://nepa.unicamp.br/publicacoes/tabela-taco-pdf/",
            "Alimentos sem calorias ou macros publicados ficaram de fora. As porções não vêm da TACO."),
        new Attribution(FoodSource.OPEN_FOOD_FACTS, "Open Food Facts", "Colaboradores do Open Food Facts", "https://openfoodfacts.org",
            "Open Database License (ODbL) 1.0", "https://opendatacommons.org/licenses/odbl/1-0/",
            "Contém dados do Open Food Facts, disponíveis sob a Open Database License. Só produtos do Brasil com calorias e macros, com valores arredondados."));

    private FoodAttributions() {}

    static List<Attribution> of(Stream<FoodSource> sources) {
        List<FoodSource> used = sources.distinct().toList();
        return ALL.stream().filter(credit -> used.contains(credit.source())).toList();
    }
}
