package com.oriens.oriens_api.contract;

import com.oriens.oriens_api.entity.dto.PageResponse;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import java.util.List;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Controllers used to return Spring's Page, serialized as-is. PageResponse must write the same fields and values
 * with the application's mapper, so the client and the MCP read the same JSON. Key order is compared loosely:
 * Page's order came from reflection and changed between runs; PageResponse fixes it.
 */
@SpringBootTest(properties = {
    "JWT_SECRET=synthetic-contract-test-only-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789",
    "spring.datasource.url=jdbc:h2:mem:pagewire;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "file.upload-dir=${java.io.tmpdir}/oriens-pagewire-profile",
    "file.upload-project-dir=${java.io.tmpdir}/oriens-pagewire-project"
})
class PageResponseWireTest {
    record Item(long id, String title) {}

    @MockitoBean FileStorageProjectService projectFiles;
    @MockitoBean FileStorageService profileFiles;
    @Autowired JsonMapper mapper;

    @Test
    void pageResponseWritesTheSameJsonAsSpringPage() {
        var items = List.of(new Item(1, "a"), new Item(2, "b"));
        List<Page<Item>> pages = List.of(
            new PageImpl<>(items, PageRequest.of(0, 20), 2),
            new PageImpl<>(items.subList(0, 1), PageRequest.of(1, 2, Sort.by("dueDate").descending().and(Sort.by("id"))), 5),
            new PageImpl<>(items, PageRequest.of(2, 2, Sort.by("id")), 6),
            new PageImpl<>(List.of(), PageRequest.of(3, 10), 0));
        for (Page<Item> page : pages) {
            JsonNode before = mapper.valueToTree(page);
            assertThat((JsonNode) mapper.valueToTree(PageResponse.of(page))).isEqualTo(before);
            assertThat((JsonNode) mapper.valueToTree(PageResponse.of(page.getContent(), page.getPageable(), page.getTotalElements())))
                .isEqualTo(before);
        }
    }

    @Test
    void unpagedRequestsAreRejected() {
        Page<Item> unpaged = new PageImpl<>(List.of(new Item(1, "a")));
        assertThat(((JsonNode) mapper.valueToTree(unpaged)).get("pageable").asString()).isEqualTo("INSTANCE");
        assertThatThrownBy(() -> PageResponse.of(unpaged)).isInstanceOf(IllegalArgumentException.class);
    }
}
