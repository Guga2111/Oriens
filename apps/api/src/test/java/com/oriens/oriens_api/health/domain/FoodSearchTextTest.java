package com.oriens.oriens_api.health.domain;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class FoodSearchTextTest {
    @Test
    void theNameComesFirstAndWhatIsMissingIsLeftOut() {
        assertThat(FoodSearchText.of(" Pão,  de QUEIJO, assado", null, "Marca")).isEqualTo("pao, de queijo, assado\nmarca");
    }

    @Test
    void aSearchKeepsOnlyTheWordsThatTell() {
        assertThat(FoodSearchText.terms("Peito de Frango, grelhado")).containsExactly("peito", "frango", "grelhado");
        assertThat(FoodSearchText.terms("ovos das codornas")).as("plurals").containsExactly("ovo", "codorna");
        assertThat(FoodSearchText.terms("gás mas")).as("a short word is no plural").containsExactly("gas", "mas");
        assertThat(FoodSearchText.terms("de")).as("nothing else to look for").containsExactly("de");
        assertThat(FoodSearchText.terms(" ,; ")).isEmpty();
        assertThat(FoodSearchText.terms(null)).isEmpty();
    }
}
